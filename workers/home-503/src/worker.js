// home.emcmyk.fyi for anyone NOT on the tailnet.
// Tailnet and home devices get the NUC's private address from Pi-hole and never reach this Worker.
// Everyone else lands here and gets the "members only" 503 page, for every path.
import page from './503.html';

export default {
  async fetch() {
    return new Response(page, {
      status: 503,
      headers: {
        'content-type': 'text/html; charset=utf-8',
        'cache-control': 'no-store',
        'retry-after': '86400',
        'x-robots-tag': 'noindex, nofollow',
        'x-content-type-options': 'nosniff',
        'x-frame-options': 'DENY',
        'referrer-policy': 'no-referrer',
      },
    });
  },
};
