# How it was rebuilt

[Back to the README](../README.md)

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
stands in for it, unless you add [your own copy](themes.md#arial-bold-for-the-call-letters).

## Not reproduced

- The graphics around the video: ad bars, lower thirds, mortises and the ticker's news and sports lines (its
  listings are the [mini guide](mini-guide.md)).
- Pay-per-view order numbers, event codes and prices, which XMLTV has no fields for.
- The ads and local promos that a cable company could put in the top half of the SWO guide.
- The original layout of the Movie Picks banner. Its art and its rules are in the files, but no copy of
  the scene is, so the text sits where the HOT List banner has it and the star strips go under it.

The scroll (its speeds, steps, header changes and holds) follows the original programs: see [How the grid scrolls](scrolling.md).

## Checks

    npm test         # the logic, in a second
    npm run smoke    # runs the real guide for a minute: listings, video, a changed file, all four themes

GitHub runs both on Windows, macOS and Linux for every pull request, and starts the container on Intel and
ARM. On a Linux machine without a screen use `xvfb-run npm run smoke -- --no-sandbox`.
