# How the grid scrolls

[Back to the README](../README.md)

`lib/scroll.js` is written after the original programs, read from their machine code (Hollywood 5.2.16.0). This page
says what they do, where that was found, and where this guide differs. No original code is in this repository.

| Program | What it does for the scroll |
|---|---|
| `UVSTBCard.dll` | sets the speed on the STB Tulsa card, fills the scroll buffers, stops on the right line |
| `UVPrevueGrid.dll` | starts and stops the two scrolls (rows and header), times the holds |
| `UVScene.dll` | lays out the rows and decides where the holds are |

## Speed

`SetScrollSpeed` in `UVSTBCard.dll` turns `scroll_speed` 0 to 9 into the card's "pixels per step" and "verticals per
step": the [table in the settings](settings.md#scroll-speed). `UVPrevueGrid.dll` has the same ten as thousandths of a line a
second (17126, 19980, 19980, 23976, 29970, 29970, 39960, 59940, 59940, 119880), which agrees.

The database has `scroll_speed` 2: one line every three fields, 19.98 lines a second. The recording from Los Mochis,
Mexico (2009) ran at that speed too: at 19.98 lines a second, the distances between its stops come out as whole
rows, to within about a line. An earlier version of these pages gave it as 1 line every 4 fields, which was wrong.

`EVD_scroll_speed` (4) and `FULL_scroll_speed` (8) are numbers from the same table: 2 lines every 4 fields and
1 line every field. They are for a grid that has been moved down or up while it runs, and only when
`variable_scroll_speed` is on. It is off in the database, and this guide has no such moves, so they are not used here.

## Rows and header

- Rows are added to a buffer below the picture and the card moves the picture over it by whole lines. It never goes past
  the last row that is ready.
- The header has a buffer of its own. A new header is put in both: it comes up with the rows, and when its top reaches the
  header, the header's buffer starts to scroll as well. The new header pushes the old one out, line by line, while the rows go on.
  The header stops once the new one is in place.

## Holds

A hold belongs to a row (or a set of rows). The card is told beforehand on which line to stop, so the row's top is exactly
under the header whatever the step. The program then starts the scroll again after `pause_time` seconds.
A hold for a header change is at the first row under that header, so the header is just in place.

"Full set" holds: rows are counted until their height fills the grid, and the scroll holds with the first of them
at the top. The row that fills the grid counts even if part of it is cut off, so it is seen whole only while it passes.
The next set starts with the row after it. In the Mexican recording the channels scroll like this: 3 seconds still, then two or three
channels on. Its stops are a test in `test/guide.test.js`.

The stored settings say `true`, `false` or `continue`. `UVScene.dll` compares them with `true` only, and none of the programs
looks for `continue`. So these hold: the weather, the logo and On Demand for 3 seconds, the promo for 2.

## Where this guide differs

- `everyRows` is this guide's own, and so is a time for each hold.
- When a summary is longer than the grid, every full screenful of it can hold. The original has slightly different rules for
  summaries and for listings; here one rule serves both.
- An unknown `scroll_speed` gives 6 in the original and 2 here.
- The original leaves the last line off a row with an odd height. Here it stays, so with a step of 2 lines
  the last step before a hold can be 1 line.
- Pages (`scrollMode` `page`) are as they were.
