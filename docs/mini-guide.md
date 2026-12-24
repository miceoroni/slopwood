# The mini guide

[Back to the README](../README.md)

During live shows TV Guide Network gave the whole screen to the picture and swapped the scrolling grid for a
strip along the bottom: two channels at a time, with what is on each now and next.

![The mini guide, red and black](images/mini-guide.png)

Pick it on the remote page under **Guide size and scenes**, or in `config.json`:

```json
"guide": "MINI GUIDE",
"miniGuide": {
  "seconds": 6,
  "messages": ["Live at the Academy Awards with Lisa and Joey"]
}
```

| Setting | Values |
|---|---|
| `guide` | `MINI GUIDE` (red, 2008) or `MINI GUIDE BLACK` (2010) |
| `miniGuide.seconds` | how long two channels stay up, 2 to 60 |
| `miniGuide.messages` | texts for the red bar, up to 20, which take turns. Empty: `message` ("You're watching..."). The black one has "Now" and "Next" there |

It works with every theme. Scenes, message blocks, weather, the logo, the [SWO cycle](top-half.md) and the scroll
settings belong to the full guide and don't show. A [theme of your own](custom-themes.md) can replace the artwork,
`bg_tickerbar_message.png` (red) and `hg_tickerbar.png` (black), 720x90 each.

## Where it comes from

- **Red:** a recording from the 2008 Academy Awards. The art is the original's own; typeface, size and positions
  were fitted to the recording. Its pages are cuts, 6.0 seconds apart.
- **Black:** the scene `TickerBarListing 2Line` in the 2010 database, with its stored positions, fonts and colors.
- **What it lists** follows the original's `usp_bar_minigrid_display`: for each channel, the first two programmes
  that end after the current half hour starts (moving on at :18 and :48, like the grid), by their short titles
  when the listings have them. Channels with only "Off Air" are passed over, and the first channel follows the last.

Two things are guesses: a title too long for its column ends after the last word that fits, and channel numbers of
more than two digits push the name to the right (the recording shows only two-digit ones).
