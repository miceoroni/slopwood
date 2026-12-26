# Hollywood listings guide

The scrolling TV listings from TV Guide Network's "Hollywood" software, rebuilt to run on today's computers.
You give it an XMLTV file and, if you like, a video stream. The sizes, fonts and artwork come from the
original software.

![The four themes: silver, black, yellow and blue](docs/images/themes.png)

## Start

**Without installing anything else:** get the [download for Windows, macOS or Linux](docs/downloads.md).

**From the source:** you need [Node.js](https://nodejs.org) 22.12 or newer, on Windows, macOS or Linux.

    npm install
    npm run sample    # makes demo listings; skip it if you have an xmltv.xml
    npm start

To use your own listings, put `xmltv.xml` in this folder, next to `package.json`. The guide picks up changes
by itself. It can also [fetch listings for you](docs/listings.md).

**Keys:** `F` or `F11` full screen, `Esc` leaves it, `M` mutes the video.

**If something doesn't work**
- **Linux, no video:** install ffmpeg, e.g. `sudo apt install ffmpeg`.
- **Linux, a message about the "SUID sandbox helper":** start with `npm start -- --no-sandbox`.
- **Windows or macOS asks about network access:** allow it, or video and the remote page only work on that computer.

## Change how it looks

While the guide runs, open `http://<guide computer>:8080/` in any browser on your network. From there you can
change the theme, video input, scrolling, logo, weather, messages and listings.

There is no password until you [set one](docs/remote.md). Everything is saved in `config.json`, which you can
also [edit by hand](docs/settings.md).

## Run it in Docker

    docker compose up -d --build

Then watch at `http://<docker host>:8090/`. The stream has no password, so keep it on your own network.
See [Docker](docs/docker.md).

## More

| Page | What's in it |
|---|---|
| [Downloads](docs/downloads.md) | the ready-to-run versions, and where they keep your settings |
| [Settings](docs/settings.md) | every `config.json` setting, guide and row heights, scrolling and pauses |
| [How the grid scrolls](docs/scrolling.md) | speeds, header changes and pauses, as in the original programs |
| [Themes](docs/themes.md) | the four looks, their variants, and the holiday cells |
| [Your own themes](docs/custom-themes.md) | a theme folder with your artwork, colors, fonts and sizes |
| [Scenes, messages and weather](docs/scenes.md) | summaries, banners, your own messages, the weather, the station break |
| [The top half](docs/top-half.md) | the SWO cycle: What's On Now, Sports, Prime Time and so on instead of video |
| [The mini guide](docs/mini-guide.md) | full-screen video with a two-channel strip at the bottom, as during live shows |
| [The original SWO](docs/swo.md) | what TV Guide's software-only guide was and how it worked |
| [Listings](docs/listings.md) | downloading, uploading, the built-in zap2it grabber, XMLTV fields |
| [Video input](docs/video.md) | UDP, HTTP and HLS sources, with a test command |
| [Stream output](docs/output.md) | sending the guide out over UDP, HLS or HTTP |
| [Remote control and statistics](docs/remote.md) | the web page, its password, and the statistics pages |
| [Docker](docs/docker.md) | addresses, files and settings of the container |
| [Updating](docs/updating.md) | coming from the version in the `app` folder |
| [How it was rebuilt](docs/how-it-works.md) | how the text is drawn, what is missing, how to run the checks |

Third-party licences are in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
