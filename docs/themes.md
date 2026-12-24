# Themes

[Back to the README](../README.md)

Pick one with `theme` in `config.json` or on the remote page. You can also [make your own](custom-themes.md).

![The four themes](images/themes.png)

## Silver

`silver` is the default: the TV Guide Network and Pop grid (`GRID240` in the original database), under a 720x240
video. Movies are purple, sports green, and long listings get taller rows.

## Black

`black` is the 2010 TV Guide Network "Gold" package from
the same database as silver: 720x366 video, an 18-line header and two 36-line rows in DIN Medium, flat black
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
- **Scenes:** the movie summary in Gold's plain style, the sponsored group, the
  weather, and the website promo as its station break.
- **One repair:** the art for two- and three-line movie rows is plain black in the original files,
  unlike the taller ones, so those rows use the ordinary purple movie cell and the four-line art.

## Blue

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
- **Logo:** with the website promo turned off, the station-break logo is the TV Guide Network panel unless you choose another.
- **Extra scenes from the satellite packages:** what's coming up on one channel, the sponsored
  group, an events panel and Programación en Español. The website promo is its station break.

### Arial Bold for the call letters

On air the call letters were in Windows' Arial Bold. It is a licensed font, so the guide ships with a
look-alike, Liberation Sans Bold. To use the real one, which Windows and macOS include:

    pip install freetype-py fonttools
    python3 scripts/make-screen-fonts.py --arial-bold

(On Windows type `python` or `py` for `python3`.) If Arial Bold isn't installed, put the path of its file
after `--arial-bold`. This writes `custom/arial-bold-17.woff`; restart the guide to see it, and delete
the file to go back. With Docker it goes in `guide-data/custom/`. Keep the file to yourself: it is
made from Arial, and git ignores `custom/`.

## Yellow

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
