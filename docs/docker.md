# Docker

[Back to the README](../README.md)

The guide can run in a container, with no desktop on the machine. It runs on a virtual 720x480
screen, and the container sends that screen and its sound out as a stream.

    docker compose up -d --build

| Open | For |
|---|---|
| `http://<docker host>:8090/` | watching the guide in a browser (starts muted; unmute with the player's controls) |
| `http://<docker host>:8090/guide.ts` | MPEG-TS for VLC, IPTV apps and tuners |
| `http://<docker host>:8090/guide.m3u8` | the same as HLS |
| `http://<docker host>:8080/` | the remote control page |

The stream has no password, so publish port 8090 only on a network you trust. The remote page's
password is set as usual (see [Remote control](remote.md)).

**Your files** are in `guide-data/` next to `docker-compose.yml`: `config.json`, `messages.json`,
`xmltv.xml` and `custom/`. The first start creates the two `.json` files. They stay when the image
is rebuilt. [Your own themes](custom-themes.md) go in `guide-data/custom/themes/`. To bring settings from an existing install, copy its files there before the first start.
For listings, copy an `xmltv.xml` in, use any source on the remote page, or make a demo one:

    docker compose exec -u guide guide node scripts/make-sample.js

The guide notices a changed file within a few seconds, also on Docker Desktop (Windows, macOS) and
network drives, which don't report changes themselves.

**Video input** comes in on UDP port 6767 of the Docker host. `video.url` has to be
`udp://0.0.0.0:6767` here, which is what a new `config.json` gets; change it if you copied one with
`127.0.0.1`. HTTP and HLS sources need nothing special. Multicast needs `network_mode: host` (Linux).

**Settings** under `environment` in `docker-compose.yml`:

| Variable | Meaning |
|---|---|
| `TZ` | time zone of the guide's clock and time slots, e.g. `America/New_York` (default `America/Chicago`) |
| `STREAM_FPS` | 10 to 60 (default 30). 60 is smoother and uses more CPU |
| `STREAM_BITRATE` | video bitrate, e.g. `3M` (default) or `2500k` |
| `STREAM_URL` | also send the MPEG-TS to a `udp://` or `rtp://` address. Multicast needs `network_mode: host` (Linux) |
| `GUIDE_NOW` | preview another time, e.g. `2026-12-12T20:32` |

The three `STREAM_` settings are also on the remote page, under **Stream output**; one that is set here wins.

To keep these files outside the guide's folder without Docker, set `GUIDE_DATA` to another folder. It is
made if needed and starts with the shipped settings.
