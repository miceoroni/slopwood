# Ready-to-run downloads

[Back to the README](../README.md)

These need no Node.js. Unpack the one for your computer from the [releases](https://github.com/miceoroni/slopwood/releases)
and start it:

| Computer | File ends in | Start |
|---|---|---|
| Windows | `windows-x64.zip` | `Hollywood Guide.exe` |
| Mac, Apple chip | `macos-arm64.zip` | `Hollywood Guide` |
| Mac, Intel | `macos-x64.zip` | `Hollywood Guide` |
| Linux, Intel or AMD | `linux-x64.tar.gz` | `./hollywood-guide` |
| Linux, ARM | `linux-arm64.tar.gz` | `./hollywood-guide` |

## The first start

The app is not signed with a paid certificate, so your system warns about it once.
- **Windows:** press **More info**, then **Run anyway**.
- **macOS:** try to open it, then go to **System Settings > Privacy & Security** and press **Open Anyway**.
- **Linux:** video needs ffmpeg, e.g. `sudo apt install ffmpeg`. On a message about the "SUID sandbox helper", start it
  with `./hollywood-guide --no-sandbox`.

If Windows or macOS asks about network access, allow it, or video and the remote page only work on that computer.

## Your settings and listings

They are in a folder called `Hollywood Guide` in your home folder (on Windows, `C:\Users\<you>\Hollywood Guide`), made at the
first start. The other pages call it the data folder, or "this folder": `config.json`, `messages.json`, `xmltv.xml` and `custom`
all go there. To use another folder, set `GUIDE_DATA` to it.

It starts with demo listings. Put your own `xmltv.xml` there to replace them, or [fetch listings](listings.md) from the
remote page. The demo is renewed at a start when it is a day old; your own file is left alone.

**Updating:** quit the guide, unpack the new download and delete the old one. Your folder stays as it is.

## Making them

`npm run package` makes the one for the computer it runs on, in `dist`. It takes your `config.json` along, so use a fresh copy
of the repository. On GitHub, the **Downloads** workflow makes and tries all five.
