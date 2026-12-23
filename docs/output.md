# Stream output

[Back to the README](../README.md)

The guide can send its picture and sound over your network, so a TV box, VLC or a browser on another device can play
it. Turn it on under **Stream output** on the [remote page](remote.md), or in `config.json`. It is off until you do.

**HLS and HTTP:** other devices connect to the guide's computer.

| Open | For |
|---|---|
| `http://<guide computer>:8090/` | watching in a browser (starts muted; unmute with the player's controls) |
| `http://<guide computer>:8090/guide.m3u8` | HLS, for players and apps |
| `http://<guide computer>:8090/guide.ts` | MPEG-TS for VLC, IPTV apps and tuners, with less delay than HLS |

There is no password on the stream, so use it only on a network you trust.

**UDP:** the guide sends MPEG-TS to an address you give. That is one device, such as `udp://192.168.1.50:1234`, or a
multicast group that any device can join, such as `udp://239.1.1.1:1234`. In VLC, open `udp://@:1234` for the first and
`udp://@239.1.1.1:1234` for the second. `rtp://` addresses work too. Multicast over Wi-Fi is often slow or blocked.

Both can be on at once; the picture is encoded only once.

| `output` key | Values |
|---|---|
| `hls` | `true` or `false` (default) |
| `port` | the port for HLS and HTTP, default `8090` |
| `host` | `"0.0.0.0"` (default: reachable from your network) or `"127.0.0.1"` (this computer only) |
| `udp` | a `udp://` or `rtp://` address with a port; `""` (default) sends nothing. ffmpeg's options can follow, such as `?ttl=4` |
| `fps` | 10 to 60 (default 30). 60 is smoother and uses more CPU |
| `bitrate` | video bitrate, e.g. `"3M"` (default) or `"2500k"` |

- The stream is H.264 and AAC at 720x480 (640x480 with `"aspect": "tv"`), whatever size the window has.
- It goes on while the guide restarts after a change, and when the window is covered. Don't minimize the window, and
  don't let the computer go to sleep.
- `M` mutes the video in the stream too.
- It needs ffmpeg, as [video input](video.md) does.
- In [Docker](docker.md) HLS is always on, and UDP can be set on the remote page or in `docker-compose.yml`.
