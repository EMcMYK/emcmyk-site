// ascii-waitlist: what the public sees at ascii.home.emcmyk.fyi.
// Tailnet devices never reach this Worker (Pi-hole sends them to Caddy on the NUC),
// so everyone here gets the "members only" page with a waitlist form.
//
// Privacy: emails go into D1 and nowhere else. There is no page or API that lists them.
// Spam: hidden honeypot field, a signed time stamp (too fast or too old is refused),
// same-site check, small body limit, 5 tries per hour per visitor, 500 sign-ups per day.

import page from './waitlist.html';

const SITE = 'https://ascii.home.emcmyk.fyi';
const MIN_AGE_MS = 3 * 1000;          // humans take longer than 3 seconds to type an email
const MAX_AGE_MS = 60 * 60 * 1000;    // the form is good for an hour
const TRIES_PER_HOUR = 5;
const SIGNUPS_PER_DAY = 500;
const MAX_BODY = 2048;

const MESSAGES = {
  '':       { state: 'idle', text: '' },
  joined:   { state: 'ok',   text: "You're on the list. I'll email you when it opens up." },
  bad:      { state: 'err',  text: "That doesn't look like an email address. Try again?" },
  expired:  { state: 'err',  text: 'That form sat open a while. Try once more.' },
  slow:     { state: 'err',  text: 'Too many tries from here. Give it an hour.' },
  full:     { state: 'err',  text: 'The list is closed for today. Try again tomorrow.' },
  broken:   { state: 'err',  text: "Something broke on my end. Try again later." },
};

const HEADERS = {
  'content-type': 'text/html; charset=utf-8',
  'cache-control': 'no-store',
  'x-robots-tag': 'noindex, nofollow',
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'referrer-policy': 'no-referrer',
  'content-security-policy':
    "default-src 'none'; style-src 'unsafe-inline' https://fonts.googleapis.com; " +
    "font-src https://fonts.gstatic.com; img-src data:; form-action 'self'; " +
    "base-uri 'none'; frame-ancestors 'none'",
};

let ready = null;   // tables are made once per Worker instance

async function setup(db) {
  await db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT NOT NULL)'),
    db.prepare('CREATE TABLE IF NOT EXISTS signups (email TEXT PRIMARY KEY, created_at TEXT NOT NULL)'),
    db.prepare('CREATE TABLE IF NOT EXISTS hits (who TEXT NOT NULL, at INTEGER NOT NULL)'),
    db.prepare('CREATE INDEX IF NOT EXISTS hits_who_at ON hits (who, at)'),
  ]);
  // A random secret made on first use, so there is nothing to set up by hand.
  const salt = [...crypto.getRandomValues(new Uint8Array(32))].map(b => b.toString(16).padStart(2, '0')).join('');
  await db.prepare('INSERT OR IGNORE INTO meta (k, v) VALUES (?, ?)').bind('salt', salt).run();
  const row = await db.prepare('SELECT v FROM meta WHERE k = ?').bind('salt').first();
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(row.v),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return key;
}

async function hmac(key, text) {
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(text));
  return [...new Uint8Array(sig)].map(b => b.toString(16).padStart(2, '0')).join('');
}

function render(token, msgKey, status = 200) {
  const m = MESSAGES[msgKey] || MESSAGES[''];
  const html = page
    .replaceAll('{{TOKEN}}', token)
    .replaceAll('{{STATE}}', m.state)
    .replaceAll('{{MESSAGE}}', m.text);
  return new Response(html, { status, headers: HEADERS });
}

export function validEmail(raw) {
  const email = String(raw || '').trim().toLowerCase();
  if (email.length < 6 || email.length > 254) return null;
  // one @, something before it, a dot in the domain, no spaces or angle brackets
  if (!/^[^\s@<>"]{1,64}@[^\s@<>"]+\.[a-z]{2,}$/.test(email)) return null;
  return email;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    let key;
    try {
      key = await (ready ??= setup(env.DB));
    } catch (e) {
      ready = null;
      return new Response('Waitlist is offline right now.', { status: 503, headers: { ...HEADERS, 'content-type': 'text/plain' } });
    }
    const fresh = async () => { const ts = String(Date.now()); return ts + '.' + await hmac(key, ts); };

    if (request.method === 'GET' || request.method === 'HEAD') {
      if (url.pathname !== '/') return Response.redirect(SITE + '/', 302);
      return render(await fresh(), '');
    }
    if (request.method !== 'POST' || url.pathname !== '/join') {
      return new Response('Not allowed', { status: 405, headers: { allow: 'GET, POST' } });
    }

    // Only accept the form from this page.
    const origin = request.headers.get('origin');
    const site = request.headers.get('sec-fetch-site');
    if ((origin && origin !== SITE) || (site && site !== 'same-origin')) {
      return new Response('Forbidden', { status: 403 });
    }
    const len = Number(request.headers.get('content-length') || 0);
    if (len > MAX_BODY) return new Response('Too large', { status: 413 });
    const body = await request.text();
    if (body.length > MAX_BODY) return new Response('Too large', { status: 413 });
    const form = new URLSearchParams(body);

    // Bots fill the hidden field. Pretend it worked so they move on.
    if (form.get('website')) return render(await fresh(), 'joined');

    // Signed time stamp: proves the form came from this page, and not too fast or too late.
    const [ts, sig] = String(form.get('t') || '').split('.');
    const age = Date.now() - Number(ts);
    if (!ts || !sig || sig !== await hmac(key, ts) || !(age >= 0) || age > MAX_AGE_MS) {
      return render(await fresh(), 'expired', 400);
    }
    if (age < MIN_AGE_MS) return render(await fresh(), 'joined');   // too fast for a person

    const db = env.DB;
    const now = Date.now();
    const ip = request.headers.get('cf-connecting-ip') || 'unknown';
    const who = await hmac(key, 'ip:' + ip);   // never store the raw address
    try {
      await db.prepare('DELETE FROM hits WHERE at < ?').bind(now - 24 * 3600 * 1000).run();
      const tries = await db.prepare('SELECT COUNT(*) AS n FROM hits WHERE who = ? AND at > ?')
        .bind(who, now - 3600 * 1000).first();
      if (tries.n >= TRIES_PER_HOUR) return render(await fresh(), 'slow', 429);
      await db.prepare('INSERT INTO hits (who, at) VALUES (?, ?)').bind(who, now).run();

      const email = validEmail(form.get('email'));
      if (!email) return render(await fresh(), 'bad', 400);

      const today = new Date(now).toISOString().slice(0, 10);
      const count = await db.prepare('SELECT COUNT(*) AS n FROM signups WHERE created_at >= ?').bind(today).first();
      if (count.n >= SIGNUPS_PER_DAY) return render(await fresh(), 'full', 429);

      // Same answer whether the email was new or already there, so nobody can test addresses.
      await db.prepare('INSERT OR IGNORE INTO signups (email, created_at) VALUES (?, ?)')
        .bind(email, new Date(now).toISOString()).run();
      return render(await fresh(), 'joined');
    } catch (e) {
      return render(await fresh(), 'broken', 500);
    }
  },
};
