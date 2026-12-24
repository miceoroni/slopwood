# Scenes, messages and weather

[Back to the README](../README.md)

After each trip through the channels the guide shows a summary or banner, the weather and the station break.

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
| `espanol` | Espanol Prevue Grid | your `espanol.channels` under "Programación en Español" |

The black theme has only `movies`, the one summary its Gold package defined (`"blackStyle": "genre"`
adds `group`).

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
           "tvguideBanner", "ppv", "source", "specials", "ondemand", "group", "events", "espanol"],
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
- `promos` and `titles.promo` are for the website promo in the [station break](#station-break).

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
| `weather.background` | who the panel is from: `network` (TV Guide Network), `channel` (TV Guide Channel), a [sponsor](#weather-sponsors) or `turns` |
| `weather.sponsors` | the panels that take turns, in that order, with `turns`; default `["ricola", "oxiclean", "kaboom", "proactiv"]` |
| `weather.contact` | optional e-mail or site, sent to weather.gov as its terms ask |

### Weather sponsors

Pick one on the [remote page](remote.md) under **Weather**, or with `weather.background`. These are the original
panels, with their addresses and phone numbers as they were. They are for the silver and black themes; yellow and
blue have a weather panel of their own, without a sponsor.

| `weather.background` | Original file |
|---|---|
| `ricola` | `Weather_BKG_Ricola` |
| `oxiclean` | `Weather_BKG_OxiClean` |
| `oxiclean2`, `oxiclean3` | `Weather_BKG_OxiClean_A` and `_B`: "What's your Stain Story?" and "Tell us your Stain Story!" |
| `kaboom` | `Weather_BKG_Kaboom` |
| `proactiv` | `Weather_BKG_Proactive_1462`; the other six files differ only in the phone number |

With `turns` (**Take turns** on the remote page) the next panel in `weather.sponsors` shows each time the weather comes by,
starting with the first when the guide restarts. The original took turns the same way when several sponsors were booked for
the date; here there are no dates.

### Your own sponsors

Upload an image on the remote page under **Weather**, or copy it to `custom/sponsors/` (with Docker `guide-data/custom/sponsors/`).
It can be PNG, JPEG, GIF or WebP, up to 2 MB. The file name is the sponsor's name; in `config.json` it is `own:` and that
name, for example `"background": "own:Joe's Pizza"`.

- **A logo** is scaled to fit on white at the left of the panel, beside the forecast on TV Guide Network's background.
- **A whole panel** is any image at least seven times as wide as it is high. It fills the panel, so make it 720 × 72.
  The four forecast boxes are 76 wide and start at x 297, 389, 479 and 573. Their text is white.

An upload is shown from then on, or joins the others if they take turns.

## Station break

After the last channel (and any summary or banner, and the weather) the grid scrolls through the station break:
- **silver, blue, and black with `"blackStyle": "genre"`:** the [website promo](#website-promo), the copyright line, the
  time slots again and the date;
- **yellow, and black in the Gold style, or any theme with the promo turned off:** the copyright line, the red "You're
  watching" banner, the logo, the time slots and the date. Gold has a logo panel only for Pop, a cable company or an
  uploaded logo, and its copyright line comes after the banner.

As in the 2009 captures, each red bar pushes the header's red part up as it arrives and then becomes the header; the
clock box stays put.

### Website promo

"Visit us online at www.tvgn.tv" with a promo graphic (SBE Promo in the original) is the station break, in place of
the "You're watching" banner and the logo. It comes after every trip through the channels. It holds for 2 seconds
(`pauses.promo`). In page mode it is a page of its own.

- A cable company's panel or an uploaded logo, when you choose one, takes the promo picture's place under the tab.
- `summaries.promos` lists your own promos, which take turns. `image` is a 720x72 picture in `assets/images`
  (`promo_tvgn.png` and `promo_pop.png` are included) and `channel` is optional tune-in text. With no `promos`, the
  TV Guide (or Pop, with `"logo": "pop"`) one is shown.
- `summaries.titles.promo` replaces the text of its tab.
- `"disable": ["promo"]` turns it off and brings back the "You're watching" banner and the logo. A `promo` left in `summaries.show` from an older `config.json` does nothing.

## Turning scenes off

List anything you don't want in `disable`:

```json
"disable": ["ppv", "promo", "events", "weather", "logo"]
```

Names: any summary/banner key from the table under [Summaries and banners](#summaries-and-banners), plus `weather`, `messages` (your message blocks),
`promo` (the website promo), `banner` (the red "You're watching" bar), `logo`, `copyright` (the `footer` line) and `dateline`.
The time-slot bar in the station break always stays, so the header can hand back to the listings.
`summaries.show` still sets which scenes take turns and in what order; `disable` wins over it.
