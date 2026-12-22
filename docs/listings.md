# Listings

[Back to the README](../README.md)

The guide reads `xmltv.xml`. Copy one in by hand, or let it keep itself up to date in one of three ways.
Use only one of them at a time, or they take turns replacing each other's file.

## Keeping it up to date

Set it up on the [remote page](remote.md) under **Listings source**, or in `config.json`. A new file only replaces
`xmltv.xml` after it has been read successfully and has channels. A failed or half-finished grab
leaves the guide as it was. The guide reloads by itself when the file changes.

### Download

Set `xmltv.url` to an http(s) address, plain or `.gz`.
- It is fetched at start and then every `xmltv.refreshMinutes` (default 60, at least 5).
- An unchanged file isn't downloaded again (ETag / Last-Modified).
- **Fetch now** on the remote page grabs it straight away.
- Stock zap2it-GuideScraping run with `-w` serves `http://<its computer>:9000/xmlguide.xmltv`.

### Upload

Press **New token** on the remote page; uploads stay off until you do. The grabber
then sends the file (plain or gzip):

    curl -T guide.xml -H "Authorization: Bearer <token>" http://<guide computer>:8080/api/xmltv

- `PUT` or `POST` both work.
- The reply is JSON with the channel and programme counts, or the reason the file was refused.
- **Off** on the remote page removes the token.

A grabber that can run a command after it finishes can use the curl line above.

### Zap2it, built in

The guide can fetch zap2it (Gracenote) listings itself, with no separate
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

## XMLTV fields used

Channel: `display-name`, `lcn`. Programme: `start`, `stop`, `title`, `sub-title` (sports),
`desc`, `date`, `category`, `credits/actor`, `rating/value` (letters such as `TV-14 LV` get a second badge),
`new`, `subtitles` (CC badge), `video/quality` (HD badge), `star-rating` (Movie Picks).

- Call letters show at most six characters, the longest in the original's listings. Longer ones lose an
  `HD`, `SD` or `DT` ending first, so `FREFMHD` shows as `FREFM`. Settings that name a channel still match
  the full name.
- A second, shorter `title` in the same language is the short title. Half-hour cells use it, and so do
  banners when the full title is over 32 characters.
- `star-rating` values such as `3/4` or `7/10` become whole stars out of four. A `system` that names TV
  Guide counts as TV Guide's rating, one that names viewers, users, IMDb or TMDb as viewers', and
  anything else as critics'.

- Category picks the cell color: Movie/Film purple, Sports green, Children/Kids/Family blue,
  PPV purple, anything else grey.
- A time with no zone offset is read as UTC, per the XMLTV spec.
