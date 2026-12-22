<!-- date: 2026-12-29 -->
# Home lab, part 3: the Pi as a router, with bridge mode, a USB adapter and the old router demoted to Wi-Fi

## Why the Pi became the router

In part 2, netpi ran Pi-hole and ntopng, but my TP-Link was still the router. That meant the Pi only saw DNS lookups. It knew which device asked for which site name, but not how much data moved or where it went.

I wanted that per-device picture without spending much. I looked at tapping the line or mirroring traffic from a switch. The cheapest path was to put the Pi in the middle and make it the router. Then every packet between my house and the internet has to pass through it.

The only new hardware was a USB 3 Ethernet adapter, which sells for about $15.

## How it's wired now

The switch happened on Nov 6, 2026. Here's the path from the internet to every device in the house:

```
          internet
             |
   cable modem (bridge mode)
             |
      USB adapter (eth1)
   +---------------------+
   |        netpi        |  router, firewall,
   |                     |  Pi-hole DHCP + DNS,
   |                     |  ntopng watching eth0
   +---------------------+
    built-in port (eth0)
             |
     TP-Link (Wi-Fi only)
             |
   phones, laptops, nuc, r7
```

It took four changes:

1. **The modem went into bridge mode.** The cable company's box normally routes and does Wi-Fi itself. In bridge mode it just hands the internet connection to one device, the Pi.
2. **The Pi got a second network port.** A Raspberry Pi 4 has only one Ethernet port. The USB adapter, in one of the blue USB 3 ports, became the internet side. The built-in port became the home side.
3. **The Pi took over the router's jobs.** Forwarding is switched on, so traffic can pass from one port to the other. A firewall blocks anything the internet sends that nobody asked for. Pi-hole now hands out home addresses (DHCP) as well as answering lookups.
4. **The TP-Link was demoted.** It's in access point mode now, so it only does Wi-Fi.

The forwarding switch is one line in a settings file:

```
# Lets the Pi pass traffic between its two ports
net.ipv4.ip_forward=1
```

As always, the AI walked me through each step, and I pasted the commands. Every command started with a comment saying what it does, so I knew what I was approving.

## What broke and how it got fixed

**Docker got in the way.** Docker writes its own firewall rules, and they blocked traffic passing through the Pi. The fix was telling Docker to leave the firewall alone (`"iptables": false` in its settings). Now the Pi's own firewall is the only one.

**Pi-hole needed permission to hand out addresses.** DHCP from inside a Docker container needs an extra network permission (NET_ADMIN) in Pi-hole's compose file.

**An old rule stopped making sense.** Pi-hole had a rule to ask the old router for home device names. Once Pi-hole ran DHCP itself, it already knew those names, so the rule came out.

**The Pi shouldn't depend on itself.** The Pi's own lookups go to public DNS servers, not to Pi-hole. If Pi-hole falls over, the Pi can still update and download a fix.

**IPv6 is on my list.** With IPv6 on, devices can go around Pi-hole. I turned it off on the TP-Link back when it was the router. Checking that nothing hands it out now that the Pi routes is still on my to-do list.

**Speed.** I measured 150 to 210 Mbps on the Pi itself, and about 120 Mbps on my Mac over Wi-Fi.

## Living with a Pi as the router

The big trade-off: if netpi goes down, the whole house goes down. So the Pi checks itself every 5 minutes and posts to Discord if something's wrong.

Updates reboot it in the early hours. The house is offline for 1 to 2 minutes, and I'm asleep, so I'm fine with that.

When the internet does drop, my runbook has a short order of things to try:

1. Run a quick test from the Mac. If a ping fails, it's routing or the modem. If only a name lookup fails, it's Pi-hole.
2. Reboot the Pi and wait 2 minutes.
3. Still down? Unplug the modem for 30 seconds, then wait 3 to 5 minutes.

There's also a written undo plan. It turns off Pi-hole's DHCP, sets the TP-Link back to router mode, and moves the modem cable back to it. Four steps, and the house is back to how it was. Knowing it's there made the switch a lot less scary.

One thing the Pi still can't see is Wi-Fi devices talking to each other. That traffic stays inside the access point and never reaches the Pi. Seeing it would take an access point that can run OpenWrt, and mine can't.

Next week: private HTTPS names with Caddy and Tailscale, and why I skipped Cloudflare Tunnel.
