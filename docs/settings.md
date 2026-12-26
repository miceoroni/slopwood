# Settings

[Back to the README](../README.md)

Settings are in `config.json`. Restart the guide after editing it by hand. The [remote page](remote.md) changes
most of them for you, without a restart.

## All settings

| Key | Values |
|---|---|
| `theme` | `silver` (TV Guide Network/Pop grid under a 720x240 video), `black` (the 2010 TV Guide Network "Gold" look: a two-row black strip under a 720x366 video), `yellow` (TV Guide Channel's yellow grid) or `blue` (TV Guide Channel's blue grid, about 2004-2007), or the folder name of [your own theme](custom-themes.md) |
| `blackStyle` | black theme only: `gold` (plain cells) or `genre` (purple movies, green sports, 48-line rows) |
| `blueHeader` | blue theme only: `times` (cable: times and local clock) or `nownext` (Dish/DirecTV: Now / Next / Later, clock in ET) |
| `aspect` | `native` (720x480 pixel for pixel) or `tv` (squeezed to 640x480, as on an SD set) |
| `video.url` | `udp://`, `rtp://`, `http(s)://` MPEG-TS, or an `http(s)://…m3u8` HLS playlist; `""` turns video off |
| `video.fit` | `cover` (fill, cropping top and bottom), `contain` (whole picture, black sides), `stretch`, `original` (the crop stored in the guide's database) |
| `video.letterbox` | `true` (default): show the feed as the original's letterbox, cropping a 4:3 feed to its widescreen band (lines 60-410, from the guide's LetterboxOverlay art) and fitting it in the window with black around it, as on air in 2018. A widescreen feed is fitted whole. `false` uses `video.fit` |
| `video.enhanced` | `false` (default). `true` is the Tulsa card's "Enhanced Scroll" display: the picture is narrowed to the 500-pixel window at x 110-609 between the grey side bars of `hg_enhanced_bars_b.png`, as in a QEMU capture of the real card. Works with any theme |
| `video.volume` | 0 to 1 |
| `output` | sends the guide out over UDP or HLS, see [Stream output](output.md) |
| `miniGuide` | `seconds` and `messages` of the [mini guide](mini-guide.md), for `"guide": "MINI GUIDE"` |
| `topHalf` | what the space above the guide shows: `"mode": "video"` or `"swo"`, see [The top half](top-half.md) |
| `scrollMode` | `scroll` (as the original program did it, see [How the grid scrolls](scrolling.md)) or `page` (3-row cuts, as in the software demo) |
| `speed` | 0 to 9, the original's own setting, see [Scroll speed](#scroll-speed) |
| `pageSeconds` | how long each page stays up |
| `remote` | the web page, see [Remote control](remote.md) |
| `logo` | `network` (TV Guide Network banner), `pop`, `cable` (a cable company's panel, see `cableCompany`), `custom` (the image uploaded from the remote page, `logoFile`) or `none`; change `message` to match |
| `cableCompany` | which panel `"logo": "cable"` shows: an id from `lib/cobrands.js`, such as `comcast`, `cox` or `brighthouse`. The panels are TV Guide Network's own from 2008, with the company's logo beside the network's |
| `specialCells` | `auto` (default), `off`, or `christmas`, `halloween`, `oscar`, `finale` or `shark` to have that one all year. See [Special cells](themes.md#special-cells) |
| `message` | text of the red "You're watching" banner in the station break; `""` leaves it out. The themes with a [website promo](scenes.md#website-promo) show that instead, unless it is turned off |
| `footer` | the grey copyright line. `@year` becomes the year. `""` gives the network's own: `"Copyright © @year TV Guide Networks, Inc."`, or with `"logo": "pop"` the original's stored `"Copyright © @year  Pop Media Networks, LLC"`. `"disable": ["copyright"]` leaves it out |
| `guide` | how much of the screen the guide takes, see [Guide height](#guide-height) |
| `rows` | row heights, see [Row heights](#row-heights) |
| `pauses` | where the scroll stands still, see [Scroll pauses](#scroll-pauses) |
| `disable`, `summaries`, `weather` | the scenes between trips through the channels, see [Scenes](scenes.md) |
| `xmltv`, `zap2it` | where listings come from, see [Listings](listings.md) |

## Previewing another date

For an old listings file, tell the guide what time it is:

    GUIDE_NOW="2026-12-12T20:32" npm start          # macOS / Linux
    $env:GUIDE_NOW="2026-12-12T20:32"; npm start    # Windows PowerShell

## Guide height

`guide` sets how much of the screen the guide takes, using the grid sizes stored in the original
database (top and bottom line in the 720x480 frame). The video fills the space above it.

| `guide` | Grid lines | Notes |
|---|---|---|
| `GRID240` | 240-460 | silver default (264-480 with the [SWO cycle](top-half.md)) |
| `GRID 206` | 206-480 | taller guide, shorter video |
| `GRID268` | 268-460 | |
| `GRID` | 322-480 (black: 322-448) | |
| `GRID366` | 366-480 | |
| `GRID SCROLLING164` | 322-448 | |
| `GRID SCROLLING118` | 366-456 | black default |
| `GRID SCROLLING90` | 394-460 | a thin strip |
| `GRID TRANSPARENT118` | 366-460 | |
| `MINI GUIDE` / `MINI GUIDE BLACK` | 394-480 / 390-480 | not a grid: a strip over full-screen video, see [The mini guide](mini-guide.md) |
| `GRID PAGING118` / `GRID PAGING90` | 366-480 / 394-480 | the original paged these; set `scrollMode` to `page` to match |
| `GRID FullScroll` | 24-480 | nearly full screen; no video |

Any size works with any theme. For your own size, give the lines:
`"guide": { "top": 300, "bottom": 470 }`. Leave `guide` empty for the theme's default. In page mode
a page holds as many rows as fit.

## Row heights

```json
"rows": { "height": 72, "channels": { "HBO": 96, "QVC": 32 } }
```

`height` sets every listing row (default 48 in silver, 36 in black); `channels` sets individual
channels by call letters, number or XMLTV id. Program text uses as many lines as fit; rows under 44
in silver show "HBO 17" on one line. Expanded movie and sports rows can still grow taller than the
height you set. In a taller row the channel box keeps its normal size at the top, as in the original
(except in the plain black grid, whose box fills the row). In page mode a page holds as many rows of your height as fit.

## Scroll speed

`speed` is the original's `scroll_speed`. The picture moves by whole lines, counted in NTSC fields
(59.94 a second), and stands still in between.

| `speed` | Lines, every so many fields | Lines a second |
|---|---|---|
| 0 | 2 / 7 | 17.1 |
| 1 | 2 / 6 | 20.0 |
| **2** | 1 / 3 | 20.0 (default: the original's own setting, and the speed of the Mexican recording) |
| 3 | 2 / 5 | 24.0 |
| 4 | 2 / 4 | 30.0 |
| 5 | 1 / 2 | 30.0 |
| 6 | 2 / 3 | 40.0 |
| 7 | 2 / 2 | 59.9 |
| 8 | 1 / 1 | 59.9 |
| 9 | 2 / 1 | 119.9 |

On a 60 Hz screen each frame counts as one field, so every step lasts the same number of frames.

A `config.json` from before `speed` existed still works: `continuous` and `tulsa` both scroll as above, at the
speed nearest to the old `scrollSpeed` or `tulsa` step.

## Scroll pauses

The scroll can stand still for a moment at chosen points: the original's "hold" settings
(`grd_vw_*_hold_*`, 3 seconds each). It stops with a row exactly under the header, and the time counts
from there. Every rule is `false`, `true` (use `pauses.seconds`) or a number of seconds. Page mode ignores them; it uses `pageSeconds`.

```json
"pauses": {
  "seconds": 3,
  "eachRow": false,
  "screenful": false,
  "everyRows": 0,
  "expandedRows": false,
  "messages": false,
  "weather": true,
  "logo": true,
  "promo": 2,
  "copyright": false,
  "headerChange": { "ppv": true, "movies": 5 },
  "fullSet": { "kids": true }
}
```

| Rule | Holds when |
|---|---|
| `eachRow` | each listing row reaches the top (under the header) |
| `screenful` | the channels, each time a new screenful has come up, as in the Mexican recording. The row that is cut off at the bottom counts as shown, as it did there |
| `everyRows` | a number: pause after every N listing rows (3 = after the 3rd, 6th, 9th...), counted from the top of the lineup. 0 = off |
| `expandedRows` | a taller movie/sports row reaches the top |
| `messages` | one of your message blocks reaches the top |
| `weather`, `logo`, `copyright` | the weather panel takes the header / the logo or the copyright line reaches the top |
| `promo` | the www.tvgn.tv promo takes the header (2 s, as stored) |
| `headerChange.<scene>` | a summary or banner's tab has taken over the header |
| `fullSet.<scene>` | a screenful of a summary or banner has come up (or all of it, when it is shorter) |

The defaults are the holds the original made with the settings in its database: the weather, the logo, the promo and
the On Demand list (`headerChange.ondemand`). The database has `continue` for movies, specials, kids, the group and
the banners, and the program takes only `true` as yes, so it scrolled through those. Give a scene `true` or
seconds to hold there.
