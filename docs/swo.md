# The original SWO

[Back to the README](../README.md)

SWO is short for **TV Guide Software Only**, a version of the TV Guide Channel for cable systems that showed the
listings without the network's picture. Where the TV Guide Channel had its programmes, SWO had a cycle of still
screens that named what was on. This page is about the original. To show the same cycle in this guide, see
[The top half](top-half.md).

What follows comes from an SWO installer of 2014, the databases inside it, a set of data files made for SWO systems,
and stills from a recording of a system on the air in July 2019. The software itself was not run. Anything that is a
guess says so, and [the last section](#what-is-not-known) lists the gaps.

## One program, several channels

The program that drew the guide was called Hollywood. SWO was not a separate program: it was Hollywood with
other settings. Its database lists the products it could be: TV Guide Channel, TV Guide International, ScreenTV, LFG
Interactive, PCTV, and SWO, which appears there under the names "CCTV" and "International".

| | TV Guide Channel | SWO |
|---|---|---|
| Frame | 720x480 | 640x480 |
| Grid | starts at line 252 | lines 264 to 480 |
| Above the grid | the network's video | still screens, or the cable company's own ads |

SWO also left out the channel's information bar. The movie, sports and weather summaries were still in the software,
but were switched off by default.

It needed no video card for the network's feed. Setup only checked that an ordinary Windows PC's graphics card could
do a few DirectDraw operations and show the right display mode.

## The top half

Six kinds of screen took turns, 30 seconds each: What's On Now, Sports, Prime Time, Children's/Family, What's On Next
and Movies. In the recording each names three programmes, ten seconds apiece. The artwork came in three sets: TV Guide,
Prevue and Spanish.

![The six screens in the TV Guide, Prevue and Spanish artwork](images/swo-artwork.png)

The running order was a playlist, which the software called a **screenplay**. It covered seven days in steps of 30
seconds, which makes 20,160 steps. Each step named a picture and the database procedure that chose the programmes. A
procedure for a pay-per-view screen exists too, but the playlist never calls it.

If there was nothing to name, a plain picture with a promotion took the place of the programmes.

### The cable company's own ads

A small extra program, Graphic Ad Management, let the cable company add its own PNG or TGA pictures to the top half.
The one shown longest ago came up first. The default allowance was 9 MB of pictures. The program came in English and
Mexican Spanish.

## The grid

The bottom half was the usual three half-hour columns, in the silver style. After the last channel came two extra rows:

- a copyright line, followed by the number of the system. In the installer the bar above it reads "Software Only Guide"
- a logo, TV Guide or Prevue, under "You're watching TV Guide"

By 2019 the network was called Pop, and the recording reads "Copyright © 2019 Pop Media Networks, LLC" and "You're
watching Pop", still with the TV Guide logo.

The settings in the installer have the grid scroll. In the recording it changes four channels at a time, with a cut
every ten seconds, together with the programme above it.

## How the listings arrived

Setup offered two ways to receive data: the internet, which was the default, or a satellite receiver connected to the
PC's network card. The satellites on offer were Galaxy 15 and SatMex 5.

The software's own names for the next part are a travel theme:

1. The data arrived as a **tour bus**, a compressed XML file. Each set of tables, scripts or settings in it was a
   **tourist**.
2. The bus was unpacked at the **tour stop**, a database for new arrivals.
3. Each tourist's version was compared with the one already there. A version the system already had was skipped.
4. New data went on to the databases that the guide used.

The databases have film and theatre names, like most of the software:

| Database | Holds |
|---|---|
| `tour_stop` | what has just arrived |
| `on_loc` | the current version of everything, on location |
| `on_stage` | what is being prepared for the screen |
| `now_showing` | what the guide is showing |

Buses carried more than listings. The files looked at here also hold the playlist, the stored procedures, settings and
updated program parts, so a system could be changed without a visit.

## The parts

| Part | Job |
|---|---|
| Hollywood | draws the guide |
| Teleporter | receives files by satellite. The internet version was installed without it |
| DBAgent | runs in the background: fetches files over the internet, loads them and runs scheduled jobs |
| System Health Monitor | reports on the disk, the database and whether the system is alive |
| Graphic Ad Management | adds the cable company's pictures |
| SQL Server 2005 Express | holds all the data |

Hollywood is itself made of parts with names such as Producer, Director, Stage Manager, Teleprompter, Actors, Green
Room, Screenplay Reader and Housekeeper. DBAgent's are called Key Grip, Lumberjack, Ixpod, FTPDelivery and Scheduler.
The part that draws the grid is still called PrevueGrid, and the settings are stored under "Prevue Networks", the
company's name before it became TV Guide.

The program has texts in English, French, German, Spanish, Portuguese and Chinese.

## Installing it

`SWO64full.exe` starts a short setup program and then installs everything one after another:

1. It checks Windows and the graphics card.
2. It asks for internet or satellite delivery, and for a drive. Everything goes in a folder named `TVGuide`.
3. It asks for the System ID that came with the disc. The ID begins with SWO.
4. It installs SQL Server, creates a Windows account that signs in by itself, so the guide returns after a restart,
   and then installs the parts above and the starting databases.

> Do not run the installer on a computer you use for anything else: it changes the Windows sign-in and installs an
> outdated SQL Server. Do not pass it on as it is either, because it contains private account details.

## Dates

| Date | What |
|---|---|
| September 1998 | the first version of the procedure that loads the playlist, long before SWO |
| January to May 2007 | settings and code for SWO appear: no information bar, its own copyright line and logo |
| September 2007 | the version of Hollywood in the installer, 5.1.16.0, is built |
| June 2012 | the part of setup for 64-bit Windows |
| February 2014 | this installer is put together |
| July 2019 | the recording, with Pop's name in place of TV Guide's |

So the guide that a 2014 installer put on the air was a program from 2007. Later changes could come with the data: one
of DBAgent's parts in the data files is from March 2015.

## What is not known

- **When SWO started and ended.** The dates above are only those found in the files.
- **How many cable systems used it.**
- **What it sounded like.** Nothing found says what sound went with the screens.
- **Prime time.** The hours are not in the installer. In the recording, made around 1 PM, the Prime Time screens name
  programmes that were on at that moment. The reason is unclear.
- **Why the recorded grid cuts** when the installer's settings scroll. The system may have had other settings.
- **What the letters after SWO mean.** The software knows IDs starting with SWOC, SWOD, SWOE and SWOL.
