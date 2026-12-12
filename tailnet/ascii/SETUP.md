# Prompt mode on the tailnet

`index.html` here is the prompt-to-ASCII tool. It is not part of the public site (Cloudflare Pages only publishes `public/`). Caddy on the NUC serves it at ascii.home.emcmyk.fyi to tailnet devices only, and passes the picture requests to the r7 image server. Everyone else gets the waitlist Worker in `workers/ascii-waitlist`.

Replace these two placeholders before running anything:
- `R7_LAN_IP` is r7's home network address (the image server listens on port 1235).
- `NUC_TAILSCALE_IP` is the NUC's Tailscale address.

Order matters: the Pi-hole record goes in before the Worker gets its custom domain, so your own devices never see the waitlist.

## 1. Put the page on the NUC

```
# Makes a new folder for the page inside Caddy's site folder (creates a folder, changes nothing else)
mkdir -p ~/docker/caddy/conf/site/ascii

# Downloads the page from GitHub into that folder (creates or replaces one file)
curl -fsSL https://raw.githubusercontent.com/EMcMYK/emcmyk-site/main/tailnet/ascii/index.html -o ~/docker/caddy/conf/site/ascii/index.html
```

## 2. Add the Caddy site

```
# Saves a copy of the Caddyfile first (creates one backup file)
cd ~/docker/caddy && cp conf/Caddyfile conf/Caddyfile.bak-ascii

# Adds the ascii.home.emcmyk.fyi site to the end of the Caddyfile (changes the Caddyfile)
cat >> conf/Caddyfile <<'CADDY'

ascii.home.emcmyk.fyi {
	import access_log
	@tailnet remote_ip 100.64.0.0/10
	handle @tailnet {
		handle /v1/images/generations {
			request_body {
				max_size 16KB
			}
			reverse_proxy R7_LAN_IP:1235
		}
		handle /files/* {
			reverse_proxy R7_LAN_IP:1235
		}
		handle {
			root * /etc/caddy/site/ascii
			file_server
		}
	}
	handle {
		abort
	}
}
CADDY

# Checks the new Caddyfile, then reloads Caddy. If the check fails, puts the backup back (changes nothing if it fails)
docker compose exec -T caddy caddy validate --config /etc/caddy/Caddyfile && docker compose exec -T caddy caddy reload --config /etc/caddy/Caddyfile || { cp conf/Caddyfile.bak-ascii conf/Caddyfile; echo "Restored the old Caddyfile"; }
```

## 3. Pi-hole

In Pi-hole, open Local DNS, then DNS Records. Add `ascii.home.emcmyk.fyi` pointing to `NUC_TAILSCALE_IP`.

Check from a tailnet device: https://ascii.home.emcmyk.fyi should show the tool. Type a prompt; the first picture after a break takes about a minute while r7 loads the model.

## 4. Cloudflare Worker (the waitlist)

Workers & Pages, Create, Import a repository, pick emcmyk-site. Name `ascii-waitlist`, root directory `workers/ascii-waitlist`, deploy command `npx wrangler deploy`, production branch `main`.

If the first deploy fails asking for a D1 database id: Storage & Databases, D1, Create, name it `ascii-waitlist`. Copy its id into `workers/ascii-waitlist/wrangler.toml` as `database_id = "..."` under `[[d1_databases]]` and deploy again.

## 5. Test

- Phone on cellular, Tailscale off, private tab: https://ascii.home.emcmyk.fyi shows the waitlist. Join with your own email.
- Tailscale on (and Pi-hole as DNS): the same address shows the tool.
- If a tailnet device gets the waitlist, its browser may be using its own "secure DNS". Turn that off or use a private tab.
