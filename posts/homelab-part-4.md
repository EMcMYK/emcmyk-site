<!-- date: 2027-01-05 -->
# Home lab, part 4: Private HTTPS names with Caddy and Tailscale

## Too many numbers

By late November I had a handful of apps across three machines. Homedash and Open WebUI on the nuc. Pi-hole and ntopng on netpi. An image generator on r7.

Each one lived at an address plus a port number. I kept a list, and I still opened the wrong one. My browser also warned me on every visit, because none of them had a real certificate.

Tailscale got me partway. It gives each machine a name, so I could type the machine instead of its address. But I still had to remember which port went with which app.

What I wanted was simple: type dash, chat or pihole in front of a name I own, and land on the right app with the lock icon showing. And I wanted those names to work only for me.

## Picking a domain

I'd never bought a domain on Cloudflare before. I looked at a .com, then at the cheaper endings like .xyz, .site and .lol. I went with emcmyk.fyi. It was cheap, and it didn't look spammy.

The lab apps all live under home.emcmyk.fyi. That keeps the bare emcmyk.fyi free for a public site, which is where this blog now lives.

## Why I skipped Cloudflare Tunnel

The obvious move was Cloudflare Tunnel. It connects an app at home to Cloudflare, and Cloudflare puts it on the internet under your domain. No open ports on your router.

That's the part I didn't want. A tunnel makes the apps reachable from the public internet, even if there's a login in front. My Pi-hole and network dashboards have no business being one password away from the whole world.

I'd also hoped a tunnel could carry the Minecraft server for my nephew. But Cloudflare's free tunnels are built for web pages, not game traffic. A free relay called playit didn't work either, so my nephew joins through a Tailscale share.

So I went the other way. The names are public, but the address they point to is a Tailscale address. That address means nothing to a device that isn't on my tailnet. Anyone else who looks up the name gets an address they can't reach.

## How I set it up

Caddy is a small web server that handles certificates on its own. It runs in Docker on the nuc and sits in front of every app. Here's the flow:

```
my phone or Mac (Tailscale on)
        |
        |  "where is dash.home.emcmyk.fyi?"
        v
Cloudflare DNS  --->  "the nuc's Tailscale address"
        |
        v
Caddy on nuc  ---  checks the name, shows the certificate
        |
        +--> dash, chat          (apps on nuc)
        +--> pihole, ntop        (apps on netpi)
        +--> images, lab         (apps on r7)
        +--> unknown name        (dropped)
```

The steps, in plain language:

1. **One DNS record.** In Cloudflare I added a single wildcard record for anything under home.emcmyk.fyi. It points at the nuc's Tailscale address. It's set to DNS only (the gray cloud), so Cloudflare doesn't proxy any traffic.
2. **A custom Caddy build.** Regular Caddy can't talk to Cloudflare's DNS. So the AI walked me through a small Docker build that adds the Cloudflare plugin.
3. **One certificate for everything.** Let's Encrypt usually checks that your server is reachable from the internet. Mine isn't, on purpose. Instead, Caddy proves I own the domain by adding a temporary DNS record through a Cloudflare API token. That gets one wildcard certificate that covers every name.
4. **One block per app.** Caddy's settings file has a short block for each name, saying where that app really lives.

A block looks roughly like this:

```
@dash host dash.home.emcmyk.fyi
handle @dash {
    reverse_proxy <homedash's local address>
}
```

Adding an app now means one new block and a reload. No DNS change. I added lab.home.emcmyk.fyi myself this month, pointing at a project on r7.

The Cloudflare token sits in a locked-down file on the nuc, with a copy in my password manager. Caddy renews the certificate itself, about a month before it expires. The nuc's weekly update job rebuilds Caddy with the latest base image and plugin.

This works away from home too. Pi-hole is also my Tailscale DNS, so lookups go through it wherever I am.

## What broke and how it got fixed

**ntopng lost track of who was visiting.** After the switch, every visit to my apps looked like it came from the nuc. That makes sense: Caddy makes the request on my behalf. The fix was Caddy's access log, which records which device opened which app. One read-only command shows the last 20 visits as a tidy table.

**The front door needed its own rule.** The wildcard covers names like dash.home.emcmyk.fyi, but not home.emcmyk.fyi by itself. I wanted that address to be a landing page for the lab, styled like the rest of the site.

Now there are two answers to the same name. On my tailnet, a local DNS record in Pi-hole sends it to the nuc and the real landing page. Everywhere else, a small Cloudflare Worker answers with a members-only page. It started as a 503 "unavailable" error, and I switched it to 403 Forbidden. That felt more honest: it's not down, it's just not for you.

**Names I don't use.** I set up names for search and Minecraft too, but I don't use them. Picking names before you need them is easy. Keeping the list honest is the harder part.

## The result

I type a short name and get the right app, with a real lock icon, on my phone or Mac, at home or away. Nobody outside my tailnet can reach any of it. And I don't keep a list of port numbers anymore.

Next up, after a week off for the holidays: the nuc, with its Docker apps, automatic updates and backups.
