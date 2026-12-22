<!-- date: 2026-12-22 -->
# Home lab, part 2: netpi, Pi-hole and ntopng, and seeing what's on your network

## What it is and why

When I started this in November, I had two questions. Can I block ads for every device in the house at once? And what is actually talking on my network?

I had a Raspberry Pi 4 I'd never used. It became netpi, and two programs on it answer those questions:

- **Pi-hole** handles lookups. Every time a device wants a site, it first asks where that site is. Pi-hole answers, or refuses if the site is on a blocklist.
- **ntopng** handles traffic. It watches data go by and shows which device is talking to what, and how much.

## How I set it up

I don't code, so I did this with AI, one step at a time:

1. **The Pi itself.** I installed Raspberry Pi OS Lite, which has no desktop. There's no screen or keyboard on it, so I type to it from my Mac over SSH. It got a fixed address, so other devices always know where to find it.
2. **Docker.** Each program runs in its own container, with its own folder and one settings file. If something breaks, I can restart that one piece.
3. **Pi-hole.** Then I told my router to send every device to Pi-hole for lookups. I put it in both the primary and secondary DNS slots. A different server in the second slot would give devices a way around it.
4. **IPv6 off.** With it on, devices could bypass Pi-hole.
5. **ntopng.** Also in Docker, with a dashboard I open in a browser.
6. **Tailscale.** This is a private network between my own devices. I set Pi-hole as its DNS, so my phone gets the same ad blocking away from home.

Soon after, I added Unbound, which encrypts the lookups that leave the house. Here's what happens now when my phone opens a site:

```
  phone: "where is this site?"
               |
               v
       Pi-hole on netpi
               |
       on a blocklist?
         |           |
        yes          no
         |           |
         v           v
      blocked     Unbound
                     |
                     |  encrypted
                     v
                 public DNS
```

## Making sense of what you see

Both tools show a lot at once. These habits make it readable:

- **Name your devices.** Pi-hole lets you add a comment to each device. "Ed's iPhone" tells me a lot more than a number does.
- **Stop phones from changing identity.** iPhones and Macs can use a private Wi-Fi address that changes. I set mine to Fixed for the home network, so the names stay matched to the right device.
- **Use both tools together.** If ntopng flags something odd, I look for the server name in the alert. Then I check what that device looked up in Pi-hole around the same time.
- **See who owns the other end.** ntopng can show which company an address belongs to. A mystery address might just be a big hosting company like Amazon.
- **Expect to see yourself.** ntopng flagged my own visits to my own dashboards. They're harmless.

My most-blocked site, by far, is Apple's iCloud Private Relay (mask.icloud.com in the log). It's a privacy feature that sends Safari traffic and lookups through outside servers. I have it turned off, and my phone still tries to reach it constantly. The block has to stay for Pi-hole to work right. With Private Relay on, those lookups would go around Pi-hole, and it can't block what it never sees.

## What broke and how it got fixed

**Docker can make every device look the same.** Docker normally puts a program behind its own small network. Pi-hole would then see one Docker address instead of my actual phones and laptops. One line in its settings file avoids that by having it use the Pi's network directly:

```
network_mode: host
```

**The ntopng dashboard froze.** Its data folders belonged to the wrong user on the Pi, so it couldn't save anything. Giving the folders to the right user fixed it.

**ntopng was on the wrong clock.** It was showing UTC, which is hours ahead of Philly. Setting the time zone in its settings file fixed that.

**ntopng didn't know what "home" was.** It warned that local networks weren't configured. The fix was telling it which addresses are mine. That also turned on extra checks for my own devices.

**My browser couldn't reach the Pi.** Brave gave me an "address unreachable" error, but the Pi was fine. It was a Mac privacy setting. Brave needed permission under Privacy & Security, then Local Network.

**I got an alert for a link I never opened.** I traced it to an email that came in overnight. The surprising part is that I hadn't opened the email either. It was a tracking link, and my email was preloading links and images on its own. I changed my email settings so it doesn't do that anymore.

## What it still couldn't see

Pi-hole covered the whole house at this point. ntopng didn't. My old router was still moving all the traffic, so ntopng could only see the Pi's own. I could see which sites my other devices looked up, but not how much data they used or where it went.

To see every device, the Pi had to sit in the middle of everything.

Next week: the Pi as a router, with bridge mode, a USB adapter, and the old router demoted to Wi-Fi.
