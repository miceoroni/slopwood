# Video input

[Back to the README](../README.md)

The top 720x240 of the frame plays whatever arrives on `video.url` (default `udp://127.0.0.1:6767`),
normally MPEG-TS. (For the original's own screens there instead, see [The top half](top-half.md).) To try it, run this in another terminal:

    ffmpeg -re -f concat -safe 0 -stream_loop -1 -i playlist.txt -filter_complex "[0:v:0]scale=720:480[v1];[0:a:0]aresample=48000[a1]" -map "[v1]" -map "[a1]" -c:v mpeg2video -b:v 6M -maxrate 6M -bufsize 1835k -c:a mp2 -b:a 192k -f mpegts "udp://127.0.0.1:6767?pkt_size=1316"

  where `playlist.txt` lists the files to loop, one `file 'name.mp4'` line each. Labelled filter
  outputs such as `[v1]` must be mapped with `-map`, or ffmpeg stops with "unconnected output".
  Without `-b:v`, ffmpeg sends MPEG-2 at about 200 kb/s, which looks very blocky.

- For multicast use the group address, e.g. `udp://239.1.1.1:1234`. `udp://@:1234` also works.
- **HTTP sources** work too:
  - MPEG-TS over HTTP, e.g. `http://192.168.1.20:8080/stream.ts` (an IPTV box, VLC's or
    ffmpeg's HTTP output, a TVHeadend channel URL);
  - an HLS playlist, e.g. `https://example.com/live/index.m3u8`. An address with `.m3u8` in it is
    read as HLS, even with a `?token=...` query after it.
- HTTP sources reconnect if the connection drops. A live HLS stream starts three segments from the
  end, as players do. Recorded files and finished playlists play at normal speed and start over
  when they end.
- Expect HLS to run a few seconds behind live: it arrives a segment at a time.
- ffmpeg does the receiving. On Windows and macOS `npm install` fetches a copy (`ffmpeg-static`).
  On Linux install it with your package manager (e.g. `sudo apt install ffmpeg`); the bundled Linux
  build crashes on network input. `video.ffmpegPath` overrides either.
- The stream reconnects by itself after it stops. Expect a second or two of delay.
- The default address only accepts streams sent from this computer. To receive from another machine,
  use `udp://0.0.0.0:6767`, which accepts packets from your whole network. On Windows, allow ffmpeg through the firewall if asked.
