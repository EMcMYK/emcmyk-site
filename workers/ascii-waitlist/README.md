# ascii-waitlist

What the public sees at ascii.home.emcmyk.fyi: a "members only, for now" page with an email waitlist for prompt mode of ascii_art.gen.

How the split works (same as home-503):
- Public DNS: ascii.home.emcmyk.fyi is this Worker's custom domain, so the internet gets the waitlist page.
- Pi-hole local DNS: ascii.home.emcmyk.fyi points at the NUC's Tailscale address, so tailnet devices get the real tool from Caddy (see tailnet/ascii/).

What it stores: only the email and the time it was added, in a D1 database named ascii-waitlist. Visitor addresses are never stored; the rate limit keeps a one-way hash for a day. There is no page or API that lists the emails.

Spam protection: a hidden honeypot field, a signed time stamp in the form (too fast or older than an hour is refused), a same-site check, a 2 KB body limit, 5 tries per hour per visitor and 500 sign-ups a day. The answer is always "You're on the list", so nobody can test which addresses are already on it.

Cloudflare Workers Builds deploys this folder (root directory workers/ascii-waitlist, deploy command `npx wrangler deploy`). The D1 database is created on the first deploy.

To see who signed up (from a computer with Node, signed in with `npx wrangler login`), or paste the SELECT into the D1 console in the dashboard:

```
npx wrangler d1 execute ascii-waitlist --remote --command "SELECT email, created_at FROM signups ORDER BY created_at"
```
