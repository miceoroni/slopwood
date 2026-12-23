# Remote control and statistics

[Back to the README](../README.md)

## Remote control

While the guide runs, open `http://<guide computer>:8080/` in any browser on the network. The menu
on the left (on a phone, behind the **☰** button at the top right) opens one section at a time. A section with changes you haven't
saved is marked **not saved** in the menu; saving another section doesn't lose them. The page lets you:
- turn on the **[stream output](output.md)** (HLS and UDP);
- change the **video input** (address, fit, letterbox, enhanced side bars);
- pick the **theme**, including [your own](custom-themes.md);
- set the **guide size**: any of the GRID sizes in the [Guide height](settings.md#guide-height) table, or the theme's
  default. A small preview shows where the video and the guide go;
- choose what the **top half of the screen** shows: the video or the [SWO cycle](top-half.md), with its screens,
  artwork and times;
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
- set the **weather**: search by city ("Tulsa, OK") or ZIP code and pick a result, or type
  latitude/longitude; set the name shown, °F/°C and the
  [sponsor](scenes.md#weather-sponsors), or turn weather off. The search uses
  Open-Meteo's free geocoder (US places only, since weather.gov is US-only), from the guide
  computer, so that computer needs internet access;
- edit the **message blocks**: the text, the channel it sits after or before (or the top or bottom
  of the lineup), and optional from/until times;
- **refresh the listings** (read `xmltv.xml` and `messages.json` again) or **restart the guide**.

How changes take effect:
- Changes are saved to `config.json` and `messages.json`, so they stay after a restart.
- A new theme, input, logo, guide size, scene list, top half, weather sponsor or scrolling setting restarts the guide page (a second's blank).
- Other weather settings and messages update in place.

The `remote` section of `config.json`:

| `remote` key | Values |
|---|---|
| `enabled` | `true` (default) or `false` |
| `port` | default `8080` |
| `host` | `"0.0.0.0"` (default: reachable from your network) or `"127.0.0.1"` (this computer only) |
| `password` | `""` = none. Set one if other people share your network; the browser then asks for it (any user name) |

## Statistics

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
