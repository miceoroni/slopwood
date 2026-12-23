# Your own themes

[Back to the README](../README.md)

A theme of your own is a folder with only what you change. It stands on one of the four
[built-in themes](themes.md), and everything you leave out comes from that one. Updates don't touch it.

## Start with the example

![The example theme, Ocean](images/custom-theme.png)

1. Copy the folder `examples/themes/ocean` to `custom/themes/`, in the guide's folder. With Docker, copy it to
   `guide-data/custom/themes/`. Make the folders if they aren't there.
2. Rename the copy, for example to `my-theme`. Use letters, digits, spaces, `-` and `_`.
3. Reload the [remote page](remote.md). The theme is in the list under Theme. Pick it and press **Save theme**.

After each change to its files, press **Save theme** or restart the guide from the remote page to see it. With
Docker nothing has to be rebuilt. If something in the theme can't be used, its card on the remote page says what,
and the guide uses the base theme for that part.

| In the folder | What it is |
|---|---|
| `theme.json` | name, base theme, colors, fonts and sizes |
| `images/` | your artwork |
| font files | any `.ttf`, `.otf`, `.woff` or `.woff2` named in `theme.json` |
| `theme.css` | optional: your own CSS, for anything `theme.json` can't do |

## theme.json

Every line is optional.

```json
{
  "name": "My theme",
  "about": "Shown under the name on the remote page",
  "base": "silver",
  "sizes": { "rowHeight": 56, "channelWidth": 160 },
  "colors": {
    "background": "#02101f",
    "listings": { "text": "#ffffff", "shadow": "#000000" },
    "movies": "#ffe9a8"
  },
  "fonts": {
    "listings": { "file": "MyFont.ttf", "size": 19 },
    "header": "MyFont.ttf"
  }
}
```

`base` is `silver`, `black`, `yellow` or `blue`. A black theme can also set `blackStyle`, and a blue one
`blueHeader`, with the values in [Settings](settings.md); otherwise your settings decide.

### Colors and fonts

Both use these names:

| Name | Text it changes |
|---|---|
| `listings` | all programme cells |
| `movies`, `sports`, `family`, `ppv` | the cells of that kind, over `listings` (not in the plain black grid) |
| `header`, `clock` | the bar at the top, and its clock |
| `channel` | channel names and numbers |
| `bars` | the date line, copyright line and summary title bars |
| `messages`, `summaries`, `banners`, `weather` | those scenes |

- A color is `"#ffe9a8"`, `"rgb(255 233 168)"` or a name such as `"gold"`. To set the shadow too, give
  `{ "text": ..., "shadow": ... }`. `"shadow": "none"` turns it off.
- `colors.background` is the color behind the cells.
- `listings` also replaces the base theme's own colors for movies, sports and pay-per-view. On yellow, where those
  are white, set them again.
- A few words keep their own color, such as the times in yellow and blue summaries.
- A font's `size` is in lines of the 480-line picture. Without it the base theme's size stays. The built-in fonts
  were fitted to the pixels at one size each, so others look a little softer.

### Sizes

In lines and pixels of the 720x480 picture.

| Name | Values |
|---|---|
| `top`, `bottom` | the lines the guide starts and ends at, 0-440 and 60-484. The video fills the space above |
| `rowHeight` | 24-200 |
| `headerHeight` | 16-60 |
| `channelWidth` | 80-300 |
| `columnWidth` | one half hour, 100-210. Made narrower if three don't fit beside the channels |

The guide size and row heights in your settings go before the theme's.

## Artwork

Put an image in `images/` with **the same name** as the one in `assets/images/` that it replaces, and make it the same
size in pixels. Cells are stretched to fit, so for those a small plain-colored image works too. Images in a
subfolder, such as `cells/`, go in the same subfolder.

| | Silver | Blue | Yellow | Black |
|---|---|---|---|---|
| Time-slot bar | `ngnd_tab_header_timebox_full.png` | `hgnd_tab_header_timebox_full.png` | `psnd_header_timebox_full.png` | `ognd_tab_header_timebox_full.png` |
| Behind the clock | `ngnd_tab_clock_fixed.png` | `hgnd_tab_clock_fixed.png` | `psnd_clock_fixed.png` | `ognd_tab_clock_fixed.png` |
| Channel box | `ng_channel_box_fixed.png` | `hg_channel_box_fixed.png` | `ps_channel_box_fixed.png` | `ogs_channel_box_fixed.png` |
| Cells, 1 to 3 half hours | `ng_grid_program_1x2.png` to `_3x2` | `hg_grid_program_1x2.png` to `_3x2` | `ps_grid_program_1x2.png` to `_3x2` | `ogs_grid_program_1x1.png` to `_3x1` |
| Movie cells | `ng_movies_grid_program_...` | `hg_movies_grid_program_...` | `ps_movies_grid_program_...` | |
| Taller movie rows | `ng_movies_expanded_program_3x2.png` to `_3x6` | the same with `hg_` | `ps_movies_expanded_program_3x2.png` to `_3x7` | |
| Messages | `ng_message_channel_sx1.png` to `_sx6` | `hg_`, to `_sx5` | `ps_`, to `_sx3` | `og_`, to `_sx4` |

Sports, family and pay-per-view cells are named like the movie ones, with `sports`, `family` (yellow: `childrens`) and
`ppv`. The black grid's `genre` style takes its cells from the files that start with `bg_`. [`renderer/themes.js`](../renderer/themes.js) lists what
each theme uses.

`logo_network.png` and `logo_pop.png` replace the logos in the station break.

## theme.css

It is loaded after the guide's own [`renderer/style.css`](../renderer/style.css). Start each rule with `#guide` so that it wins:

```css
#guide .cell .text { letter-spacing: 0; }
```

The names in the guide's CSS can change with an update. Those in `theme.json` are meant to stay.
