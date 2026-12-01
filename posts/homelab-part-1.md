<!-- date: 2026-12-01 -->
# Home lab, part 1: how one Raspberry Pi turned into a home lab

## Why I started

I'm an artist. I paint florals and houses and make stickers, and until this fall my home network was whatever box the cable company gave me. I grew up tinkering with computers, but I never learned to code.

In November I finally set up a Raspberry Pi I'd owned but never used. A month later it's the router for my house. It also has company now: an old mini PC, a rebuilt desktop, and a small crew of Discord bots that tell me what my network is doing.

I built almost all of it by working through it with AI, one step at a time. This series is the record of how, including the parts that broke.

## The first Pi: netpi

The goal was simple: block ads for every device in the house, and see what's actually talking on my network. The Pi, named netpi, got four jobs:

- **Raspberry Pi OS Lite,** with no screen, managed over SSH
- **Pi-hole** for network-wide ad blocking
- **ntopng** for a per-device view of the traffic
- **Tailscale** so I can reach it from my phone anywhere, and keep Pi-hole's ad blocking when I'm away from home

Soon after, the Pi became the router. The cable modem went into bridge mode and plugs into the Pi through a USB Ethernet adapter. The old router now only does Wi-Fi. That means the Pi sees every device's traffic, not just its DNS lookups.

I also added Unbound, so my DNS lookups leave the house encrypted instead of in plain text for my internet provider to read.

## How it grew

One machine turned into three, each with its own job:

| Machine | What it is | What it runs |
| --- | --- | --- |
| netpi | Raspberry Pi 4 | The router, Pi-hole, ntopng, the alert translator |
| nuc | Intel NUC 10, an old crypto node I wiped | Docker apps: Open WebUI for chat, SearXNG for private search, homedash, Obsidian notes sync, a Minecraft server for my nephew |
| r7 | A rebuilt Ryzen desktop with a Radeon graphics card | The local AI models behind the bots, plus Hermes Agent |

The desktop took some work just to boot: one of its memory channels is dead, so it runs on the other one at a slower speed. It still does the heavy AI lifting.

I also built **homedash,** a small dashboard that shows memory, CPU, temperature and waiting updates for all three machines, with restart buttons I can use from my phone.

Once I had a handful of apps, I got tired of remembering port numbers. So I bought emcmyk.fyi and set up Caddy to give each app a real HTTPS name. Those names only work on my own Tailscale devices, which keeps the apps off the public internet.

## The Discord layer

Discord is how the lab talks to me. I already had it on my phone, it's free, and the push-notification app I tried first kept giving me trouble. Now almost everything reports to a Discord server only I'm in.

```
ntopng spots something  --->  alert translator  --->  local AI on r7
                                     |                      |
                                     |   <-- plain English -+
                                     v
                              Discord #ntopng
```

### The alert translator

ntopng raises alerts in network jargon, like "HTTP Susp. User-Agent." The alert translator catches each one and asks the local AI model what it means. The model sends back a short title, a severity (Low, Medium or High), and two to four plain sentences: what happened, the likely cause, whether to worry, and a next step if one is needed. The raw alert goes underneath, in case I want the details.

It also keeps the noise down. The first alert of its kind gets a full explanation, and repeats within the hour roll into one hourly roundup. If something fires 10 times in 10 minutes, it posts right away. If the AI doesn't answer, it posts the raw alert so nothing gets lost.

### The network explainer

This is a Discord bot with its own channel, #network-recap. Every day at noon it posts a recap: what got blocked, and which devices talked to what. I can also ask it questions in plain English, like "recap the last 6 hours" or "what did my phone look up last night?" It reads Pi-hole and ntopng to answer, and it only answers me.

### Health checks and chores

- **Pi self-check** every 5 minutes, since the Pi going down takes the whole house offline
- **New-device alerts** from Pi-hole whenever something unfamiliar joins the network
- **Backup alerts** if a weekly backup fails
- **A monthly update summary** after the AI model updates, which are tested and rolled back automatically if they break
- **Reminders** for the chores a machine can't do: copy backups to my Mac, update the Wi-Fi router's firmware, clean up the notes database, and dust the machines every 6 months

### My AI agent

Hermes Agent runs on r7 and lives in Discord too. It sends me a morning brief, watches for sales at a local art center, and open art calls in my area, and checks Etsy trends every week for my sticker shop.

Each bot also got its own avatar, so I can tell at a glance who's talking.

## Building it with AI

I don't write the code. I describe what I want, the AI walks me through it one step at a time, and I paste commands into a terminal, sometimes from my phone over Tailscale. Every command starts with a plain-English comment saying what it does and whether it changes anything, so I know what I'm approving. Everything goes into a runbook doc as I go, so future me knows how it all fits together.

Plenty broke along the way:

- **The AI model kept moving.** The alert translator started on Qwen 3.5 35B on the NUC. Then I switched to Gemma 4 26B to free up memory, and finally moved both bots to Qwen 3.8 on r7, because the NUC was too slow.
- **The memory leak.** The model server on the NUC slowly grew to about 27 GB of memory. A nightly restart was the band-aid until the AI moved off that machine.
- **The bold problem.** The model kept putting the whole alert in bold. The fix was to have it return fixed fields (title, severity, explanation) and let the program handle the formatting.
- **Quiet or broken?** After I turned off a noisy check, the alerts went silent for four hours, and I couldn't tell whether the network was quiet or the translator had died. Checking the translator's logs is now the first thing I do.
- **The Minecraft tunnel.** A free tunnel service wouldn't work with the server, so my nephew connects through a Tailscale share limited to just the game.

## Coming up in this series

1. **netpi:** Pi-hole and ntopng, and seeing what's on your network
2. **The Pi as a router:** bridge mode, a USB adapter, and a TP-Link demoted to Wi-Fi
3. **Private HTTPS names** with Caddy and Tailscale, and why I skipped Cloudflare Tunnel
4. **The NUC:** Docker apps, automatic updates and backups
5. **The Discord bots** in detail: the alert translator and the network explainer
6. **A Minecraft server for my nephew,** and the guide I wrote for his parents
7. **r7:** local AI models and agents on a rebuilt desktop
8. **What I'd tell a beginner** about building a home lab with AI
