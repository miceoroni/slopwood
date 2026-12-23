# The top half

[Back to the README](../README.md)

The space above the guide shows your [video](video.md), or the cycle of screens that TV Guide's software-only
guide (SWO, "TV Guide Software Only") had there for cable systems without the network's picture.
[The original SWO](swo.md) describes that software.

![The six screens](images/top-half.png)

Turn it on from the [remote page](remote.md) under **Top half of the screen**, or in `config.json`:

```json
"topHalf": {
  "mode": "swo",
  "show": ["now", "sports", "primetime", "family", "next", "movies"],
  "brand": "tvguide",
  "seconds": 30,
  "primeTime": ["20:00", "23:00"]
}
```

| `topHalf` key | Values |
|---|---|
| `mode` | `video` (default) or `swo` |
| `show` | the screens, in the order they take turns. The default is the original's order. A screen may be listed twice |
| `brand` | the artwork: `tvguide`, `prevue` or `spanish` |
| `seconds` | how long a screen stays, 6 to 300. Its programmes share the time: with three, ten seconds each |
| `primeTime` | when prime time starts and ends, in 24-hour time. In Central and Mountain time use `["19:00", "22:00"]` |

The video input keeps playing behind the screens, so you can send music or a radio station there. Set `video.url`
to `""` for silence, or press `M` to mute it.

With the silver theme and no `guide` size of your own, the grid moves to lines 264-480, as in the original. The other
themes keep their sizes. A guide that leaves less than 100 lines above it has no room for the screens.

## What each screen names

Up to three programmes, one after another, each with its channel, title, rating, time and channel number.
Sports also name the teams or the round.

| Screen | Programmes |
|---|---|
| `now` What's On Now | on now for at least five more minutes, or starting within the half hour |
| `sports` Sports | sports starting in the next eight hours; those that name the teams or event, if there are any |
| `primetime` Prime Time | in tonight's prime time, the earliest first; after it ends, tomorrow's |
| `family` Children's/Family | children's and family programmes starting within the hour, or up to 2 1/2 hours ahead when there are fewer than three |
| `next` What's On Next | the next programme on a channel, within two hours |
| `movies` Movies | the same as `family`, for movies. Pay-per-view is left out |

`now`, `next` and `primetime` name one programme a channel and go through your lineup, three channels a visit. The
others start with the titles they showed longest ago. News, paid programming and adult programmes are left out. A
screen with nothing to name shows a plain TV Guide or Prevue picture instead.

## How it was rebuilt

The pictures, the text's size, place and colors, the order and the 30 seconds come from the SWO installer and its
database, the rules from its stored procedures. All of it was compared with stills from a recording of an SWO system of
July 2019. Where they differ, or say nothing:

- The database asks for a page transition between programmes. The recording cuts, and so does this.
- The recording has its text in Arial, probably because that computer lacked the font. This uses the stored DIN Bold.
- XMLTV has no programme subtypes, so categories and titles decide what counts as news and the like.
- The software came without its prime-time hours, so 8 to 11 PM is an assumption.
- "Tomorrow" before a time is from the original's language file, but the recording has no programme of the next day to check it against.
