---
layout: "@/layouts/PagesMarkdown.astro"
title: Configuring an annoying Dell SAN
description: "I got to use reverse engineering tricks and link-local addresses in the real world. Waowwie."
date: 2026-12-09
---

I've been reminded that perfection is the enemy of completion so here, have a low effort blog post sitting uncommitted for a little over a month :)

For a couple of months at my work we've had a Dell Unity 350F SAN that we've been wanting to configure for our VM storage. It was donated to the college I work at by one of our professors, but getting ownership in Dell's system transfered had been taking months and I got impatient.

I spent a few hours looking for a download for the configuration software and found Google Drive download link on a [persian website](https://bineshpardazesh.com/%D8%AF%D8%A7%D9%86%D9%84%D9%88%D8%AF-%D9%86%D8%B1%D9%85-%D8%A7%D9%81%D8%B2%D8%A7%D8%B1-unityconnectionutility/) that led to Google Drive. I installed it in a VM and made sure it wasn't malware.

Interestingly it has a way of configuring the SANs without a direct connection. It asks you to plug in a FAT32 formatted flash drive and it writes a file (IW_CONF_3.TXT) to the root containing the following:

```ini
TYPE=CONFIGURE
FRIENDLYNAME=unity1
PROTO_VERSION=3
IPV4_CONFIGTYPE=static
MGMTADDRESS=192.168.2.2|255.255.255.0|192.168.2.1
IPV6_CONFIGTYPE=auto
```

One could totally just hand write one of these, which I strongly recommend you do if you find yourself here also trying to acquire this software. The SAN writes back `iw_resp.txt` on the drive once it's accepted the configuration. 

```ini
TYPE=CONFIGURE-ACK
FRIENDLYNAME=unity1
IPV4_CONFIGTYPE=static
IPV6_CONFIGTYPE=auto
MGMTADDRESS=fe80::260:1600:47e0:11a8|64|
MODELNAME=Unity 350F
PROTO_VERSION=3
SERIALNUM=APM001REDACTED
SP_ID=SP_B
STATUS=Configuration completed
SW_REV=Version 4.2.3.9670635
```

Our SAN was just not showing up on the network.

I ended up plugging into it directly and using that link local IPv6 address to try to connect to it. I pinged it and it was online at least.

Firefox and Chrome won't let me navigate right to [https://[fe80::260:1600:47e0:11a8]/](https://[fe80::260:1600:47e0:11a8]/) even with the interface specified. Someone on StackOverflow suggested that you can locally forward a TCP port with ssh -L like so:

```bash
sudo ssh -L "443:[fe80::260:1600:47e0:11a8%enp195s0f3u1c2]:443" adryd@localhost
```

*I ran this as root cause I want to bind port 443. It would keep redirecting me if I used a different port. I know there are better ways to do this and I don't care*

That would let me access the frontend for the configuration interface but it was erroring trying to connect to <https://1.2.3.4/>. Copying the URL and navigating to it with the host changed to localhost did work. 

<Picture 
  src={import("./_image-3.png")} 
  alt={"Screenshot of Chrome dev tools showing failed requests to 1.2.3.4"}
/>
<Picture 
  src={import("./_image-4.png")} 
  alt={"Screenshot of my browser loading the page referenced in the last screenshot successfully if I change 1.2.3.4 to localhost"}
/>

It seems like the client script fetches the backend IP address from `https://localhost/config/runtimeConfig.json` and uses that from then on

```json
{
  ...
  "IP": "1.2.3.4",
  "PROTOCOL": "https:",
  ...
}
```
*Response from https://localhost/config/runtimeConfig.json*

To solve this I found where in the client script requests were being made, and I added a conditional breakpoint that replaces 1.2.3.4 in the URL with localhost.

![

<Picture 
  src={import("./_image-5.png")} 
  alt={'A conditional breakpoint at the start of a function named request. The breakpoint executes l.url=l.url.replace("1.2.3.4", "localhost"); 1==0;'}
/>

Yay!! I can now access the config interface.

<Picture 
  src={import("./_image-6.png")} 
  alt={"a screenshot of the fully loaded Dell EMC Unity management utility"}
/>

Turns out it just needed a reboot for the IP address change to apply; but I couldnt find a way to reboot it from the chassis.