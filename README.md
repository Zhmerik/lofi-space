<p align="center">
  <img src="docs/banner-en.webp" alt="Lofi Space — a cozy panel for Claude Code">
</p>

<p align="center">
  <kbd>&nbsp;<b>English</b>&nbsp;</kbd>&nbsp;&nbsp;<a href="README.uk.md"><kbd>&nbsp;Українська&nbsp;</kbd></a>
</p>

<p align="center">
  <b>A Claude Code plugin that changes the whole space around your chat:</b><br>
  a live background, colors, sounds, and a panel with a timer, to-dos, and notes.
</p>

<p align="center">
  10 live themes · 20 audio tracks · 6 radio stations · 4 tabs · English and Ukrainian
</p>

## What's new in 3.0

- **A friendlier `/lofi`.** It now says what the plugin does, where to find things, and what to do if the window is too narrow for the panel.
- **Signal, rebuilt.** Three snowy places to choose from, a radio with six stations of classical music, and a monitor with your limits.
- **Star Cruiser.** A retro-futuristic control room whose gauges show how much of your limits you have used.
- **Night Train.** A warm compartment with the world rolling past the window.
- **Underwater Station.** Jellyfish, corals, and a whale in the distance.
- **Faster start.** A picture of the theme appears first, then the live scene takes over.

Every version is on the [releases page](https://github.com/Zhmerik/lofi-space/releases).

## Themes

A theme changes everything at once: the background behind the chat, the app's colors, messages, the panel, and the sound. Each theme has two tracks: the sounds of the place and calm music.

<table>
<tr>
<td width="50%" valign="top"><img src="docs/themes/waterfall.webp" alt="Theme “Waterfall”"><br><b>Waterfall</b><br>A treehouse by a forest waterfall. Sound: water and birds. Day and night follow the clock.</td>
<td width="50%" valign="top"><img src="docs/themes/castle.webp" alt="Theme “Winter Castle”"><br><b>Winter Castle</b><br>A tower in snowy mountains, with northern lights at night. Sound: wind and snow. Day and night follow the clock.</td>
</tr>
<tr>
<td width="50%" valign="top"><img src="docs/themes/signal-bridge-en.webp" alt="Theme “Signal”"><br><b>Signal</b><br>A cold night at a remote radio station, with falling snow. A working receiver on the left, a monitor with your limits and tasks on the right. Sound: wind, or six stations of classical music. <a href="#signal">More below</a>.</td>
<td width="50%" valign="top"><img src="docs/themes/noir.webp" alt="Theme “Rainy Noir”"><br><b>Rainy Noir</b><br>A neon street, wet asphalt, and an elevated train. Sound: rain and a train.</td>
</tr>
<tr>
<td width="50%" valign="top"><img src="docs/themes/eternal.webp" alt="Theme “Immortal City”"><br><b>Immortal City</b><br>Golden towers, an airship, and searchlights in the sky. Sound: city hum.</td>
<td width="50%" valign="top"><img src="docs/themes/pixel-night.webp" alt="Theme “Pixel Night”"><br><b>Pixel Night</b><br>A windmill, a campfire, and a blossoming tree under the stars. Sound: a campfire and night sounds.</td>
</tr>
<tr>
<td width="50%" valign="top"><img src="docs/themes/midnight.webp" alt="Theme “Midnight”"><br><b>Midnight</b><br>A lighthouse, a sailing ship, and northern lights over the sea. Sound: waves and a foghorn.</td>
<td width="50%" valign="top"><img src="docs/themes/train.webp" alt="Theme “Night Train”"><br><b>Night Train</b><br>A compartment with a lamp and tea while mountains, villages, and forest roll by. Sound: rolling wheels.</td>
</tr>
<tr>
<td width="50%" valign="top"><img src="docs/themes/deep.webp" alt="Theme “Underwater Station”"><br><b>Underwater Station</b><br>A big window onto jellyfish, corals, and a distant whale. Sound: sea and bubbles.</td>
<td width="50%" valign="top"><img src="docs/themes/cruiser.webp" alt="Theme “Star Cruiser”"><br><b>Star Cruiser</b><br>A retro-futuristic control room with tape reels, an oscilloscope, and gauges for your limits. Sound: computer hum, and a printer while Claude writes.</td>
</tr>
</table>

**Signal** and **Star Cruiser** are more than pictures: they show the time, coding time, prompts, tokens, usage limits with the time until they reset, tasks, focus, and whether Claude is working. You can keep the panel closed and still see it all. The other themes will get this too.

## Signal

One theme, three places. Choose one in the panel, on the **Look** tab under the theme; the music keeps playing.

<table>
<tr>
<td width="33%" valign="top"><img src="docs/themes/signal-bridge-en.webp" alt="Signal, Bridge"><br><b>Bridge</b><br>A lit footbridge to a concrete gate, under a red ringed planet.</td>
<td width="33%" valign="top"><img src="docs/themes/signal-post-en.webp" alt="Signal, Outpost"><br><b>Outpost</b><br>A desk under a lamp, with a tower and a radar dome in the snow outside.</td>
<td width="33%" valign="top"><img src="docs/themes/signal-room-en.webp" alt="Signal, Radio room"><br><b>Radio room</b><br>Red light, shelves of folders, tape and headphones on the desk, and a big window.</td>
</tr>
</table>

**The receiver really works** in the desktop app, when there is enough room beside the chat:

| What you do | What happens |
|---|---|
| Press a key from 1 to 6 | that station starts playing |
| Drag the big knob | the frequency changes, and the needle stops at the nearest station |
| Click the knob, or press the lit key again | the radio turns off; click the knob to turn it on again |

While the radio is off, the station keys do nothing, so it never starts by accident. With the panel open there is no room for the receiver, so the panel has the same six buttons and a **Radio** switch.

| Station | Frequency | Music |
|---|---|---|
| 1 | 68 kHz | Chopin, Nocturne, Op. 9 No. 2 |
| 2 | 99 kHz | Satie, Gymnopédie No. 1 |
| 3 | 130 kHz | Chopin, “Raindrop” Prelude |
| 4 | 161 kHz | Beethoven, “Moonlight” Sonata |
| 5 | 192 kHz | Rachmaninoff, Prelude, Op. 32 No. 10 |
| 6 | 223 kHz | Vivaldi, the storm from “Summer” |

## Panel

![The Work tab in different themes](docs/panel-en.png)

| Tab | What's there |
|---|---|
| **Work** | sound and volume, a 25- or 50-minute focus timer, today's summary, to-do list, Claude's response style, quick actions, your own prompts, recent activity, usage limits, day streak, and coding time |
| **Notes** | a detective-style board: move cards around and connect them with red string |
| **Look** | theme picker, plus day or night for Waterfall and Winter Castle |
| **Gear icon** | panel language, which blocks to show, daily focus goal, break reminders |

![The notes board in different themes](docs/notes-en.png)

## Requirements

- **Claude Code** in the Claude desktop app. Built and tested with version 2.1.358 on Windows 10.
- **Terminal:** the panel works as text, without live backgrounds.
- **Mac:** not tested yet. In Signal, the radio plays simple generated music there instead of the recordings.
- **Graphics card:** only the live backgrounds depend on it.

| Graphics card | What to expect |
|---|---|
| GeForce GTX 1050, Radeon RX 560, Apple M1, or newer | all themes should move smoothly |
| GeForce GT 1030, Radeon Vega 8, Intel Iris Xe | themes should move, perhaps a little less sharp |
| Older integrated graphics, such as Intel UHD 620 | most themes show a still picture; Rainy Noir and Night Train still move |

These levels are estimates; so far the plugin has been tested on a Radeon RX 6750 XT. A laptop with two graphics cards may use the slower, power-saving one. If something looks wrong on your computer, please [open an issue](https://github.com/Zhmerik/lofi-space/issues) and name your graphics card.

## Installation

**In the Claude app, Code tab**

1. Click **+** next to the message box and choose **Plugins**.
2. Click **Add marketplace** and enter `Zhmerik/lofi-space`.
3. Click **Add plugin**.

**In the terminal, with Claude Code open**

```
/plugin install lofi-space --marketplace Zhmerik/lofi-space
```

**Or from the command line**

```
claude plugin install lofi-space --marketplace Zhmerik/lofi-space
```

After installing, open a new chat and type:

```
/lofi
```

The panel opens next to the chat. If the window is too narrow for it, widen the window and type `/lofi` again.

You can change the panel language at any time: gear icon → “Мова · Language”.

The plugin looks best in the Claude desktop app. In the terminal, the panel is text only, without pictures. To hear the sounds, turn on the speaker in the top bar of the chat.

## Your data

Notes, to-dos, and statistics are stored on your computer, separately from the plugin. The plugin itself sends nothing to the internet. Claude only receives what you insert into a message yourself, and the response style you choose.

## Make it your own

- `hooks/content.ts`: quick actions and response styles;
- `hooks/skins.ts`: panel colors and shapes;
- `hooks/sounds.ts`: sounds.
- `hooks/player.ts`, `sounds/`: the recordings in Signal.

Check your changes:

```
claude plugin validate .
claude plugin test .
```

## Music

Signal plays real recordings: Chopin's Nocturne Op. 9 No. 2 and “Raindrop” Prelude, Satie's Gymnopédie No. 1, the first movement of Beethoven's “Moonlight” Sonata, Rachmaninoff's Prelude Op. 32 No. 10, and the storm from Vivaldi's “Summer”. Five are CC0 or public domain, courtesy of [Musopen](https://musopen.org). The Rachmaninoff is played by La Pianista and is under [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Performers and sources are in [sounds/CREDITS.md](sounds/CREDITS.md).

## License

[MIT](LICENSE): you are free to use, change, and share the plugin as long as you keep the license text.

---

Unofficial plugin. Not affiliated with Anthropic. Made by [Zhmerik](https://github.com/Zhmerik) together with Claude.
