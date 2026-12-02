# home-503

The page the public sees at home.emcmyk.fyi: a "members only" 403 (forbidden) with a logon prompt that always says no.

How the split works:
- Public DNS: home.emcmyk.fyi is this Worker's custom domain, so the internet gets the 403 page.
- Pi-hole local DNS: home.emcmyk.fyi points at the NUC's Tailscale address, so tailnet and home devices get the real landing page from Caddy.
- The *.home names (dash, chat, pihole, ntop, mc) are untouched: still a DNS-only record to the Tailscale address.

Cloudflare Workers Builds deploys this folder (root directory workers/home-503, deploy command `npx wrangler deploy`).
