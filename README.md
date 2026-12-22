# Hollywood listings guide

The scrolling grid from TV Guide Network's "Hollywood" software, rendered by Electron from `xmltv.xml`.
Geometry (720x220), fonts, text styling, artwork and program text order come from the original
installer and database.

## Run

    npm install
    npm start

It runs on Windows, macOS and Linux and needs [Node.js](https://nodejs.org) 22.12 or newer.

- **Linux:** install ffmpeg for the video (`sudo apt install ffmpeg`). If the guide stops with a message
  about the "SUID sandbox helper" (Ubuntu 23.10 and later), start it with `npm start -- --no-sandbox`.
- **macOS:** allow incoming connections if asked, or video and the remote page only work on the Mac itself.
- **Windows:** the same goes for the firewall's question.

Put your `xmltv.xml` in this folder (next to `package.json`). The guide reloads when the file changes.
No file handy? `npm run sample` writes a demo one around the current time.

`F` or `F11` toggles full screen, `Esc` leaves it, `M` mutes the video.

### Updating from the version in the `app` folder

The guide used to be in `app/`; it is now at the top of the repository. Stop the guide, update, then run
`npm install` and `npm start` here.
- `xmltv.xml` and an uploaded logo left in `app/` are moved over at the first start. So are `config.json` and
  `messages.json` if they are still there; the ones they replace are kept as `*.before-move`.
- If `git pull` refuses because you changed `config.json` or `messages.json`, run `git stash`, `git pull`,
  `git stash pop`. Git carries your changes to the new place.
- **Docker:** move your data folder yourself before starting: `mv app/guide-data guide-data`
  (PowerShell: `Move-Item app/guide-data guide-data`). The container can't see the old one.

## Docker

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
password is set as usual (see Remote control).

**Your files** are in `guide-data/` next to `docker-compose.yml`: `config.json`, `messages.json`,
`xmltv.xml` and `custom/`. The first start creates the two `.json` files. They stay when the image
is rebuilt. To bring settings from an existing install, copy its files there before the first start.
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
| `STREAM_URL` | also send the MPEG-TS to a `udp://` or `rtp://` address |
| `GUIDE_NOW` | preview another time, as below |

To keep these files outside the guide's folder without Docker, set `GUIDE_DATA` to another folder. It is
made if needed and starts with the shipped settings.

## Guide height

`guide` sets how much of the screen the guide takes, using the grid sizes stored in the original
database (top and bottom line in the 720x480 frame). The video fills the space above it.

| `guide` | Grid lines | Notes |
|---|---|---|
| `GRID240` | 240-460 | silver default |
| `GRID 206` | 206-480 | taller guide, shorter video |
| `GRID268` | 268-460 | |
| `GRID` | 322-480 (black: 322-448) | |
| `GRID366` | 366-480 | |
| `GRID SCROLLING164` | 322-448 | |
| `GRID SCROLLING118` | 366-456 | black default |
| `GRID SCROLLING90` | 394-460 | a thin strip |
| `GRID TRANSPARENT118` | 366-460 | |
| `GRID PAGING118` / `GRID PAGING90` | 366-480 / 394-480 | the original paged these; set `scrollMode` to `page` to match |
| `GRID FullScroll` | 24-480 | nearly full screen; no video |

Any size works with either theme. For your own size, give the lines:
`"guide": { "top": 300, "bottom": 470 }`. Leave `guide` empty for the theme's default. In page mode
a page holds as many rows as fit.

## Video input

The top 720x240 of the frame plays whatever arrives on `video.url` (default `udp://127.0.0.1:6767`),
normally MPEG-TS. To try it, run this in another terminal:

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

## Listings from another computer

`xmltv.xml` can keep itself up to date, so it doesn't have to be copied by hand. Set it up on the
remote page under **Listings source**, or in `config.json`. Either way, a new file only replaces
`xmltv.xml` after it has been read successfully and has channels. A failed or half-finished grab
leaves the guide as it was. The guide reloads by itself when the file changes.

**Download.** Set `xmltv.url` to an http(s) address, plain or `.gz`.
- It is fetched at start and then every `xmltv.refreshMinutes` (default 60, at least 5).
- An unchanged file isn't downloaded again (ETag / Last-Modified).
- **Fetch now** on the remote page grabs it straight away.
- Stock zap2it-GuideScraping run with `-w` serves `http://<its computer>:9000/xmlguide.xmltv`.

**Upload.** Press **New token** on the remote page; uploads stay off until you do. The grabber
then sends the file (plain or gzip):

    curl -T guide.xml -H "Authorization: Bearer <token>" http://<guide computer>:8080/api/xmltv

- `PUT` or `POST` both work.
- The reply is JSON with the channel and programme counts, or the reason the file was refused.
- **Off** on the remote page removes the token.

A grabber that can run a command after it finishes can use the curl line above.

**Zap2it, built in.** The guide can fetch zap2it (Gracenote) listings itself, with no separate
grabber. This is a port of zap2it-GuideScraping. Set it up on the remote page under **Zap2it
grabber**:
1. Enter your ZIP code(s).
2. Press **Find providers** and pick your cable, satellite or antenna lineup. Over-the-air
   (`DFLT`) is the default.
3. Optionally list only the channels you want.
4. Turn it on.

Once it's on:
- It grabs at start and then every `refreshHours` (default 12), covering 6 hours back to
  `guideDays` ahead (default 2).
- It makes one request per three hours of listings, two seconds apart, so a 2-day grab takes about
  a minute.
- A failed grab is retried after an hour, and the guide keeps the listings it already has.
- **Grab now** runs it straight away; the card shows progress and the result.

The `zap2it` section of `config.json`:

| `zap2it` key | Values |
|---|---|
| `enabled` | `false` (default) or `true` |
| `zipCode` | `"55555"`, or several: `"55555, 44444"` |
| `country` | `USA` or `CAN` |
| `lineupId`, `headendId`, `device` | the provider; `DFLT` / `lineupId` / `-` is over-the-air |
| `channels` | only these: call letters, numbers or zap2it channel IDs, comma separated; `""` = all |
| `guideDays` | 1-14 (default 2) |
| `refreshHours` | 1-168 (default 12) |
| `username`, `password` | a zap2it account, only needed when `lineupId` is blank (the account's lineup is then used). Stored in `config.json` |

Use only one of the three ways at a time (zap2it, a listings address, or uploads), or they'll take
turns replacing each other's file.

## Remote control (web page)

While the guide runs, open `http://<guide computer>:8080/` in any browser on the network. The page
lets you:
- change the **video input** (address, fit, letterbox, enhanced side bars);
- pick the **theme**;
- set the **guide size**: any of the GRID sizes in the table under Guide height, or the theme's
  default. A small preview shows where the video and the guide go;
- switch between **scrolling, Tulsa scrolling and paging**. For either kind of scrolling you set the speed and the pauses, including
  **pause every N rows** (`pauses.everyRows`, counted from the top of the lineup, for
  `pauses.seconds`). For paging you set the seconds per page;
- switch **scenes** on and off: each summary, banner and station-break piece. This writes
  `disable`; scenes that the current theme doesn't have are greyed;
- choose the **station-break logo**: the built-in TV Guide Network or Pop logo, one of 176 cable
  companies' panels, your own uploaded image, or none. Uploads can be PNG (transparency works), JPEG, GIF or WebP, up to 2 MB, and are
  saved as `custom/logo.*`. The image is centred on the logo panel and scaled down to fit it: 116
  lines tall in silver, 190 in yellow (on its tan panel), and 90 in black, which gets a logo panel
  only when you upload one;
- set the **weather location**: search by city ("Tulsa, OK") or ZIP code and pick a result, or type
  latitude/longitude; set the name shown and °F/°C, or turn weather off. The search uses
  Open-Meteo's free geocoder (US places only, since weather.gov is US-only), from the guide
  computer, so that computer needs internet access;
- edit the **message blocks**: the text, the channel it sits after or before (or the top or bottom
  of the lineup), and optional from/until times;
- **refresh the listings** (read `xmltv.xml` and `messages.json` again) or **restart the guide**.

How changes take effect:
- Changes are saved to `config.json` and `messages.json`, so they stay after a restart.
- A new theme, input, logo, guide size, scene list or scrolling setting restarts the guide page (a second's blank).
- Weather and messages update in place.

The `remote` section of `config.json`:

| `remote` key | Values |
|---|---|
| `enabled` | `true` (default) or `false` |
| `port` | default `8080` |
| `host` | `"0.0.0.0"` (default: reachable from your network) or `"127.0.0.1"` (this computer only) |
| `password` | `""` = none. Set one if other people share your network; the browser then asks for it (any user name) |

### Statistics

`http://<guide computer>:8080/stats` shows plain tables with no script or style sheet, and reloads
itself every 30 seconds. The same password applies.

| Page | What it has |
|---|---|
| `/stats` | running time, settings, video input, system health, memory, scenes shown, the latest grid pulls and events |
| `/stats/log` | the event log since the guide started (the last 1,000), all or one type |
| `/stats/pulls` | every grid pull in the last 24 hours, with its row count |
| `/stats/memory.csv` | memory use, one line every 15 minutes |
| `/stats/report.xml` | the health reports |
| `/api/stats` | everything as JSON |

The setup bundle has no web pages in it. It has the programs that fed one: a Health Monitor service that
sent its reports to `HealthMonitorWebServices/ReportService.asmx`, on a server that isn't in the files.
What comes from the original:
- the health reports (`DriveSpace`, `Heartbeat.DG`, `DbHealth.1`), with their value names, units and XML elements;
- the event numbers, types, categories and message texts, from its message files (spelling kept);
- the grid pull log and its rules, from `usp_grd_LegacyProgramListing`: the first empty pull is an error,
  and "still" empty ones are logged once an hour;
- the memory report's three figures, its 15 minutes and the CSV column names.

What is this guide's own: the page layout, the count of scenes and rows shown, and what the figures measure.
"Pagefile" is the memory of all the guide's processes, a grid pull counts the programmes in the grid's 90
minutes, and `DbHealth.1` is about `xmltv.xml`. The figures start again when the app does.

The page uses Bootstrap from `node_modules`, so it works without internet access. Run `npm install`
once after updating.

## Themes

`silver` is the TV Guide Network/Pop grid. `black` is the 2010 TV Guide Network "Gold" package from
the same database: 720x366 video, an 18-line header and two 36-line rows in DIN Medium, flat black
cells with no genre colours, and its own grey badges. Its sizes, fonts and colours come from the
database's `GRID SCROLLING118` layout. The clock ("3:11pm"), the plain "3:00" time slots and the
channel names' spacing follow Pop as it aired in April 2016. A recording from January 2016 gave the
arrows' place, and the station break: the `footer` line takes over the header, above the Pop logo
(`"logo": "pop"`).

Set `"blackStyle": "genre"` for the other black grid in that database: `GRID366` of the Channel OSG
package, last changed in January 2012. The remote page has the same switch under Theme.
- **Layout:** 720x366 video, the grid in `[0,366,720,484]`, Gold's 18-line header and clock, and
  48-line rows that grow for movies and sports.
- **Cells:** black, with purple movies (pay-per-view too) and green sports, from the `bg` art set.
  The text is DIN Bold 19 with a one-pixel shadow.
- **Scenes:** the movie summary in Gold's plain style, the sponsored group, the website promo, the
  weather and a logo.
- **One repair:** the art for two- and three-line movie rows is plain black in the original files,
  unlike the taller ones, so those rows use the ordinary purple movie cell and the four-line art.

`blue` is TV Guide Channel's blue grid, from about 2004-2007, built from the `hg` art set and the
blue packages in the guide database: PCTV for cable, and Dish and DirecTV for satellite.
- **Layout:** the grid's rectangle is `[0,252,720,484]`, with a 24-line header and 47-line cells.
- **Cells:** dark navy, purple for movies and PPV, green for sports, blue for family. The text is
  white with a dark shadow, centred in the cell.
- **Channel boxes:** the number over the call letters, on light steel blue. The box keeps its size at
  the top of a taller row.
- **Cell text:** title, rating, "(8:15 pm)" for off-the-half-hour starts, then year, actors, HD, CC
  and running time.
- **Weather:** "Today" and "3-Day Forecast", with the `*_hybrid` icons and temperatures.
- **Checked on air:** the clock with seconds, the channel boxes, the header titles and the weather
  follow a recording of the cable version (Tampa, May 2004).
- **Header:** set `"blueHeader": "nownext"` for the satellite header. Its bar has "Now / Next /
  Later" in place of times, and the clock reads "4:05 ET". The remote page has the same switch
  under Theme.
- **Font:** Humanist 521 BT Bold, the blue packages' own font (`assets/fonts/humanist521-bold.otf`).
- **Headers:** "You're watching", the summary tabs and weather sit on
  `hgnd_tab_header_timebox_full_sl`, the same bar as the time slots without the half-hour dividers.
- **Logo:** the station-break logo is the TV Guide Network panel unless you choose another.
- **Extra scenes from the satellite packages:** what's coming up on one channel, the sponsored
  group, an events panel, the website promo and Programación en Español.

`yellow` is TV Guide Channel's "yellow grid" from about 1999-2001, from the Hollywood build in
`packagesetup15.exe`. It has:
- a gold time-slot header;
- red channel boxes;
- rounded yellow programme cells, red for movies, green for sports and purple for pay-per-view;
- black badges on yellow and white ones on colour.

Its look comes from the "Gold" package in the guide database of the SWO ("software only")
distribution, from late 2026:
- **The grid's rectangle:** `[0,252,720,484]`.
- **Fonts:** Humanist 777 Bold 22 with letter-spacing 1 for listings and the header's times (19 is
  stored for those, 22 is what went out on air); Zurich Bold Condensed 20 for the clock; Humanist 19
  for the other bars.
- **Colours:** black text with a gold (180,138,61) 2-pixel shadow on yellow, and white text with
  dark red, green or purple shadows on movies, sports and PPV.
- **Channel box:** the number over the call letters in Zurich Condensed 17.
- **Cell templates:** "(8:15)" first for off-the-half-hour starts, quoted movie titles, the year,
  actors, synopsis and running time.
- **Summaries:** times in #FAE94B, and header texts such as "Summary of Digital PPV Channels" and
  "Local Weather".
- **Weather scene:** laid out on WthrCell3 as stored.

The art is from `packagesetup15.exe`.

What it shows:
- Summaries: movies, sports, premium movies, pay-per-view, HOT List and what's coming up on one channel.
- The weather uses its two-box weather cell and big/little icons.
- The station break ends on its TV Guide Channel logo panel.
- With the shipped default banner text it says "You're watching TV Guide Channel".
- No NEW or HD badges, since that art didn't exist yet.

## Tulsa scrolling

`"scrollMode": "tulsa"` scrolls the way the STB Tulsa card did in the original machines. The card moved
the picture in hardware by whole lines, counted in NTSC fields (59.94 a second), and held it still in
between. `continuous` instead moves a fraction of a line on every frame.

| `tulsa` | Lines a second | Source |
|---|---|---|
| `{ "lines": 1, "fields": 3 }` | 20.0 | default; measured in the 2009 US capture |
| `{ "lines": 1, "fields": 4 }` | 15.0 | the Mexican capture, and `EVD_scroll_speed = 4` in the database |
| `{ "lines": 1, "fields": 2 }` | 30.0 | the Prevue demo in the card's SDK |
| `{ "lines": 1, "fields": 8 }` | 7.5 | `FULL_scroll_speed = 8`, for GRID FullScroll |

The database also has a plain `scroll_speed = 2`. It gives no units for these speeds; reading them as fields per
line is an inference from the card's SDK and the Mexican capture.

`lines` is the card's `lScrollPixelsPerStep` (1 to 8 here) and `fields` its `dwScrollVerticalsPerStep`
(1 to 60 here). On a 60 Hz screen each frame counts as one field, so every step lasts the same number
of frames. The scroll pauses below work in this mode too.

## Scroll pauses

The scroll can stand still for a moment at chosen points, like the original's "hold" settings
(`grd_vw_*_hold_*`, 3 seconds each). Every rule is `false`, `true` (use `pauses.seconds`) or a
number of seconds. Page mode ignores them; it uses `pageSeconds`.

```json
"pauses": {
  "seconds": 3,
  "eachRow": false,
  "everyRows": 0,
  "expandedRows": false,
  "messages": false,
  "weather": true,
  "logo": true,
  "promo": 2,
  "copyright": false,
  "headerChange": { "ppv": true, "movies": 5 },
  "fullSet": { "kids": false }
}
```

| Rule | Holds when |
|---|---|
| `eachRow` | each listing row reaches the top (under the header) |
| `everyRows` | a number: pause after every N listing rows (3 = after the 3rd, 6th, 9th...), counted from the top of the lineup. 0 = off |
| `expandedRows` | a taller movie/sports row reaches the top |
| `messages` | one of your message blocks reaches the top |
| `weather`, `logo`, `copyright` | the weather panel takes the header / the logo or the copyright line reaches the top |
| `promo` | the www.tvgn.tv promo takes the header (2 s, as stored) |
| `headerChange.<scene>` | a summary or banner's tab takes over the header |
| `fullSet.<scene>` | a summary or banner has come fully into view |

Defaults follow the database: header-change holds for `movies`, `specials`, `kids`, `ondemand`,
`group` and the four spotlight banners; full-set holds for `movies`, `specials`, `kids` and the
spotlight banners (`moviePicks` holds like them). List a scene with `false` to stop its hold, or with seconds to add one.

## Row heights

```json
"rows": { "height": 72, "channels": { "HBO": 96, "QVC": 32 } }
```

`height` sets every listing row (default 48 in silver, 36 in black); `channels` sets individual
channels by call letters, number or XMLTV id. Program text uses as many lines as fit; rows under 44
in silver show "HBO 17" on one line. Expanded movie and sports rows can still grow taller than the
height you set. In a taller row the channel box keeps its normal size at the top, as in the original
(except in the plain black grid, whose box fills the row). In page mode a page holds as many rows of your height as fit.

## Turning scenes off

List anything you don't want in `disable`:

```json
"disable": ["ppv", "promo", "events", "weather", "logo"]
```

Names: any summary/banner key from the table below, plus `weather`, `messages` (your message blocks),
`banner` (the red "You're watching" bar), `logo`, `copyright` (the `footer` line) and `dateline`.
The time-slot bar in the station break always stays, so the header can hand back to the listings.
`summaries.show` still sets which scenes take turns and in what order; `disable` wins over it.

## Summaries and banners

After each trip through the channels the guide shows one of the original's extra scenes, taking
turns (`perPass` sets how many per trip). A scene with nothing to show is skipped, so the ones that
need settings simply don't appear until you set them up.

| Scene (`summaries.show` key) | Original scene | Shows |
|---|---|---|
| `movies` | Condensed Movie Summary | movies coming up, time and channel in pink; pay-per-view ones say PPV |
| `sports` | Digital Sports Summary | sports coming up, each under its own "ESPN 26 at 8:00p" tab |
| `kids` | Digital Kids Summary | Children/Kids/Family, with age badges |
| `hotlist` | Source Summary (silver) | new episodes in channel order, "Here's what's hot on TV tonight" |
| `plex` | Digital Plex Summary | movies on premium channels (HBO, Cinemax, Showtime, Starz, Encore, TMC, Epix, MGM...) |
| `ppv` | Digital PPV Summary | Pay-Per-View movies (category, or a channel name with PPV) |
| `specials` | Condensed SBE Summary | programmes in the "Special" category |
| `hdtv` | HDTV Summary | programmes marked HD (not in the default list) |
| `source` | Source Summary (yellow, blue) | "TBS on channel 13": what's coming up on one of your `source` channels, a different one each time. Blue lists each show's next three showings |
| `hotlistBanner` | Hotlist Banner | the HOT List title picture, then a banner for each new episode |
| `familyBanner` | FamilyFaves Banner | its title picture, then kids/family programmes with age-group backgrounds |
| `moviePicks` | MoviePicks Banner | "How does it rate? Check our MovieScore", then movies with their star ratings from viewers, critics and TV Guide. Needs `star-rating` in the listings |
| `sportsBanner` | SportsStop Banner | its title picture, then sports events that name the teams or event, with a background for each sport |
| `tvguideBanner` | TVGuide Banner | what's on `tvguideChannel`, with that show's logo art when it is a TV Guide Network show. Only while the show has a description and ten minutes or more to run |
| `ondemand` | Movie Summary | your `onDemand` titles, up to six |
| `group` | SponsoredGroup Summary | the next three airings of `group.show` |
| `events` | Banner Summary | an Olympics-style events panel from `events` |
| `promo` | SBE Promo | "Visit us online at www.tvgn.tv" with a promo graphic |
| `espanol` | Espanol Prevue Grid | your `espanol.channels` under "Programación en Español" |

The black theme has only `movies`, the one summary its Gold package defined (`"blackStyle": "genre"`
adds `group` and `promo`).

How programmes are picked follows the original's stored procedures and settings:
- **How far ahead:** a summary looks an hour ahead, then 90 minutes, then two hours, and stops at the
  first window with something in it. `movies` goes on to 2 1/2 hours, until it has five. `hotlist` and
  `source` look four hours ahead, the banners two, the Sports Stop banner six, and `specials` a day,
  then a week or more (the guide keeps two days of listings in memory, so that is the limit).
- **How many:** at most five, each title once. When more would fit the time, the ones shown longest ago
  go first, so a long list takes turns.
- **Left out:** programmes rated X or Adult.

`lookahead` sets your own window in minutes, for example `{ "sports": 360 }`. `banners` sets how many
programmes a banner scene shows, 1 to 5.

```json
"summaries": {
  "show": ["movies", "hotlistBanner", "sports", "familyBanner", "kids", "moviePicks", "sportsBanner", "hotlist", "plex",
           "tvguideBanner", "ppv", "source", "specials", "ondemand", "group", "events", "promo", "espanol"],
  "perPass": 1,
  "banners": 5,
  "lookahead": { "sports": 360 },
  "source": ["TBS", "USA", "HBO"],
  "titles": { "movies": "Movies Tonight" },
  "premium": "^(hbo|max|sho|starz)",
  "tvguideChannel": "TVGN",
  "onDemand": [{ "title": "The Dark Knight", "year": "2008", "rating": "PG-13" }, "Casablanca"],
  "group": { "title": "Look-A-Like Marathon", "show": "Look-A-Like" },
  "events": { "title": "Winter Games", "logo": "olymp_nbc.png", "channel": "NBC 4",
              "from": "2026-02-06T19:00", "until": "2026-02-22T23:00",
              "events": ["Figure Skating", "Alpine Skiing", "Speed Skating", "Bobsled", "Curling", "Hockey"] },
  "promos": [{ "image": "promo_tvgn.png", "channel": "TVGN 46" }],
  "espanol": { "channels": ["UNIV", "TELE"] }
}
```

- `titles` replaces any tab title. The defaults are the ones stored in the original's settings, such as
  "Movies Coming Up on Digital Cable" and "Summary of Digital PPV". Only "Specials" and "Movie Picks"
  are ours.
- `premium` is a regular expression for the premium channels' call letters.
- `events.logo` can be `olymp_nbc.png`, `olymp_usa.png`, `olymp_msnbc.png`, `olymp_cnbc.png`,
  `olymp_bravo.png`, `olymp_telemundo.png` or `olymp_hd.png`; the panel disappears after `until`.
- `promos[].image` is a 720x72 picture in `assets/images` (`promo_tvgn.png` and `promo_pop.png` are
  included). With no `promos`, the TV Guide (or Pop, with `"logo": "pop"`) one is shown.

## Message blocks

Put your own messages between channels by editing `messages.json` (next to `xmltv.xml`). The guide
reloads when you save it, so no restart is needed. Each block is a full-width bar like the original's
"Message Channel" rows, sized for its text: up to 6 lines in the silver theme, 4 in the black one.

```json
[
  { "text": "Welcome to Channel 5 Cable", "at": "start" },
  { "text": "Order HBO today and get your first month free.\nCall 1-800-555-0199.", "before": "HBO" },
  { "text": "Local basketball Fridays at 7 on IPTV", "after": "12" },
  { "text": "Holiday movie marathon tonight on TBS", "after": "TBS", "from": "2026-12-24T17:00", "until": "2026-12-26" }
]
```

| Key | Meaning |
|---|---|
| `text` | the message; `\n` starts a new line |
| `before` / `after` | the channel it sits next to: call letters, number or XMLTV channel id (use one) |
| `at` | `start` or `end` of the lineup, instead of `before`/`after` |
| `from`, `until` | optional local date and time it shows between; a date alone means midnight |

Mistakes (a channel that doesn't exist, a missing `text`, a bad date) are printed in the terminal
and that block is skipped; the rest of the guide carries on.

## Weather

Set `weather.lat` and `weather.lon` in `config.json` to show local weather from the National Weather
Service (api.weather.gov, US locations only). To find them, search your town on weather.gov: the
forecast page's address ends in `lat=...&lon=...`.

As in the original (`usp_grd_weather_display`), the panel shows the city, "Today" with the current
conditions, and the next three days with high/low, without degree signs. It scrolls through after
the last channel, and the scroll holds on it for 3 seconds. In page mode it is a page of its own.
The data refreshes every 15 minutes. If weather.gov can't be reached for 3 hours, the panel is left
out until it can.

| Key | Values |
|---|---|
| `weather.lat`, `weather.lon` | your location; leave `null` to turn weather off |
| `weather.city` | header text; empty uses the city weather.gov returns, e.g. `Davenport, IA` |
| `weather.units` | `F` or `C` |
| `weather.background` | `network` (TV Guide Network panel) or `channel` (TV Guide Channel panel) |
| `weather.contact` | optional e-mail or site, sent to weather.gov as its terms ask |

## Station break

After the last channel (and any summary or banner, and the weather) the grid scrolls through: the `footer` line, the red banner, the logo, the
time slots again and the date (the black theme has a logo panel only for Pop, a cable company or an
uploaded logo, and its `footer` line comes after the banner). As in the 2009 captures, each red bar pushes the header's red part up
as it arrives and then becomes the header; the clock box stays put.

## Settings (`config.json`, restart to apply)

| Key | Values |
|---|---|
| `theme` | `silver` (TV Guide Network/Pop grid under a 720x240 video), `black` (the 2010 TV Guide Network "Gold" look: a two-row black strip under a 720x366 video), `yellow` (TV Guide Channel's yellow grid) or `blue` (TV Guide Channel's blue grid, about 2004-2007) |
| `blackStyle` | black theme only: `gold` (plain cells) or `genre` (purple movies, green sports, 48-line rows) |
| `blueHeader` | blue theme only: `times` (cable: times and local clock) or `nownext` (Dish/DirecTV: Now / Next / Later, clock in ET) |
| `aspect` | `native` (720x480 pixel for pixel) or `tv` (squeezed to 640x480, as on an SD set) |
| `video.url` | `udp://`, `rtp://`, `http(s)://` MPEG-TS, or an `http(s)://…m3u8` HLS playlist; `""` turns video off |
| `video.fit` | `cover` (fill, cropping top and bottom), `contain` (whole picture, black sides), `stretch`, `original` (the crop stored in the guide's database) |
| `video.letterbox` | `true` (default): show the feed as the original's letterbox, cropping a 4:3 feed to its widescreen band (lines 60-410, from the guide's LetterboxOverlay art) and fitting it in the window with black around it, as on air in 2018. A widescreen feed is fitted whole. `false` uses `video.fit` |
| `video.enhanced` | `false` (default). `true` is the Tulsa card's "Enhanced Scroll" display: the picture is narrowed to the 500-pixel window at x 110-609 between the grey side bars of `hg_enhanced_bars_b.png`, as in a QEMU capture of the real card. Works with any theme |
| `video.volume` | 0 to 1 |
| `scrollMode` | `continuous` (smooth scroll), `tulsa` (whole-line steps, see Tulsa scrolling) or `page` (3-row cuts, as in the software demo) |
| `scrollSpeed` | native pixels per second (`continuous` only) |
| `tulsa` | `{ "lines": 1, "fields": 3 }`: the step for `scrollMode` `tulsa` |
| `pageSeconds` | how long each page stays up |
| `remote` | the web page, see Remote control |
| `logo` | `network` (TV Guide Network banner), `pop`, `cable` (a cable company's panel, see `cableCompany`), `custom` (the image uploaded from the remote page, `logoFile`) or `none`; change `message` to match |
| `cableCompany` | which panel `"logo": "cable"` shows: an id from `lib/cobrands.js`, such as `comcast`, `cox` or `brighthouse`. The panels are TV Guide Network's own from 2008, with the company's logo beside the network's |
| `specialCells` | `auto` (default), `off`, or `christmas`, `halloween`, `oscar`, `finale` or `shark` to have that one all year. See Special cells |
| `message` | text of the red "You're watching" banner in the station break; `""` leaves it out |
| `footer` | grey line just before the banner. `@year` becomes the year, so the original's stored line is `"Copyright © @year  Pop Media Networks, LLC"`; `""` leaves it out |

To preview another date (for an old listings file):

    GUIDE_NOW="2026-12-12T20:32" npm start          # macOS / Linux
    $env:GUIDE_NOW="2026-12-12T20:32"; npm start    # Windows PowerShell

## XMLTV fields used

Channel: `display-name`, `lcn`. Programme: `start`, `stop`, `title`, `sub-title` (sports),
`desc`, `date`, `category`, `credits/actor`, `rating/value` (letters such as `TV-14 LV` get a second badge),
`new`, `subtitles` (CC badge), `video/quality` (HD badge), `star-rating` (Movie Picks).

- A second, shorter `title` in the same language is the short title. Half-hour cells use it, and so do
  banners when the full title is over 32 characters.
- `star-rating` values such as `3/4` or `7/10` become whole stars out of four. A `system` that names TV
  Guide counts as TV Guide's rating, one that names viewers, users, IMDb or TMDb as viewers', and
  anything else as critics'.

- Category picks the cell color: Movie/Film purple, Sports green, Children/Kids/Family blue,
  PPV purple, anything else grey.
- A time with no zone offset is read as UTC, per the XMLTV spec.

## How the text is drawn

The original drew its text with Windows GDI: letters fitted to whole pixels, whole-pixel spacing, a
hard two-pixel shadow, then a slight vertical blur against interlace flicker. A browser fits letters
differently, so `assets/fonts/screen` holds each typeface already fitted at each size the guide uses
(families such as `'DIN Bold 19'` in `renderer/fonts.css`). To use another size, add it to `SIZES` in
`scripts/make-screen-fonts.py` and run the script; it needs Python with `freetype-py` and `fonttools`.

The gaps between title, rating, year and actors follow the stored templates. Silver was checked
against the Tulsa card's own output, yellow against on-air captures and black against stills of Pop
in January and April 2016, and blue against stills of a recording from May 2004. Blue's call letters
were in Windows' Arial Bold, which can't be shipped: Liberation Sans Bold, made to the same widths,
stands in for it.

## Special cells

In silver and blue, some programmes get a cell of their own, as TV Guide Network did from 2007 to
2010 (`lib/occasions.js`):

| Cells | When | Which programmes |
|---|---|---|
| `christmas`: snow | December | the 757 programmes the original marked in 2007 and 2008, and any with a holiday word in the title, episode or category |
| `halloween`: cobwebs | October 17-31 | the 901 marked programmes, and any with words such as "haunted", or in the category horror |
| `oscar`: gold | February 1 to March 8 | the 216 marked Oscar winners, and Academy Awards shows |
| `finale`: flames | April 16 to May 25 | the marked finales, and any called a season or series finale |
| `shark`: a fin | July and August | anything with "shark" in the title. The art was in the files but no rule for it, so this one is ours |
| a picture of the show | always | 20 promoted shows, such as "Idol Tonight" and "The Closer", when they fill one or two half hours |

The lists, dates and rule come from the original's database (`cel_gridcell_*`, `usp_gridcell_update`);
the word matching is added so that today's listings get the cells too. `specialCells` turns them off
or keeps one all year, and the remote page has the same choice under Theme.

## Checks

    npm test         # the logic, in a second
    npm run smoke    # runs the real guide for a minute: listings, video, a changed file, all four themes

GitHub runs both on Windows, macOS and Linux for every pull request, and starts the container on Intel and
ARM. On a Linux machine without a screen use `xvfb-run npm run smoke -- --no-sandbox`.

## Not reproduced

- The graphics around the video: ad bars, lower thirds, mortises and the ticker.
- Pay-per-view order numbers, event codes and prices, which XMLTV has no fields for.
- The original layout of the Movie Picks banner. Its art and its rules are in the files, but no copy of
  the scene is, so the text sits where the HOT List banner has it and the star strips go under it.

Scroll speed is measured from the reference video: the database's speed setting has no stated unit.
