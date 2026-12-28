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
  10 live themes · 20 audio tracks · 4 tabs · English and Ukrainian
</p>

## Themes

A theme changes everything at once: the background behind the chat, the app's colors, messages, the panel, and the sound. Each theme has two tracks: the sounds of the place and calm music.

<table>
<tr>
<td width="50%" valign="top"><img src="docs/themes/waterfall.webp" alt="Theme “Waterfall”"><br><b>Waterfall</b><br>A treehouse by a forest waterfall. Sound: water and birds. Day and night follow the clock.</td>
<td width="50%" valign="top"><img src="docs/themes/castle.webp" alt="Theme “Winter Castle”"><br><b>Winter Castle</b><br>A tower in snowy mountains, with northern lights at night. Sound: wind and snow. Day and night follow the clock.</td>
</tr>
<tr>
<td width="50%" valign="top"><img src="docs/themes/signal.webp" alt="Theme “Signal”"><br><b>Signal</b><br>A radio station high in the mountains: cold fog, a mast, a radar dome, and a fence. Two boards beside the chat show the time, limits, tasks, and focus. Sound: wind and radio, with a transmission coming in while Claude writes.</td>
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

## Panel

![The Work tab in different themes](docs/panel-en.png)

| Tab | What's there |
|---|---|
| **Work** | sound and volume, a 25- or 50-minute focus timer, today's summary, to-do list, Claude's response style, quick actions, your own prompts, recent activity, usage limits, day streak, and coding time |
| **Notes** | a detective-style board: move cards around and connect them with red string |
| **Look** | theme picker, plus day or night for Waterfall and Winter Castle |
| **Gear icon** | panel language, which blocks to show, daily focus goal, break reminders |

![The notes board in different themes](docs/notes-en.png)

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

You can change the panel language at any time: gear icon → “Мова · Language”.

The plugin looks best in the Claude desktop app. In the terminal, the panel is text only, without pictures. To hear the sounds, turn on the speaker in the top bar of the chat.

## Your data

Notes, to-dos, and statistics are stored on your computer, separately from the plugin. The plugin itself sends nothing to the internet. Claude only receives what you insert into a message yourself, and the response style you choose.

## Make it your own

- `hooks/content.ts`: quick actions and response styles;
- `hooks/skins.ts`: panel colors and shapes;
- `hooks/sounds.ts`: sounds.

Check your changes:

```
claude plugin validate .
claude plugin test .
```

## License

[MIT](LICENSE): you are free to use, change, and share the plugin as long as you keep the license text. The exceptions are `hooks/make-colors.js` and `hooks/make-colors.d.ts`: these are Claude Code helper files that are copied into mods unchanged.

---

Unofficial plugin. Not affiliated with Anthropic.
