# Paperpane for Gmail

[![Human test](https://gategoat.com/badges/-MBg8_1dvUvBqaVhR9H1rrzSqRUAT1kZ2Ooqr6f3wWs/badge.svg)](https://gategoat.com/badges/-MBg8_1dvUvBqaVhR9H1rrzSqRUAT1kZ2Ooqr6f3wWs)

![Paperpane in the Slate theme: mail list, open mail and calendar agenda on three white cards](docs/screenshot.png)

A calm, minimal look for Gmail.

Paperpane is an open-source Chrome extension that gives Gmail a quieter, more
structured layout. It puts the inbox, the open email and the calendar agenda on
three white cards over a soft tinted background. Mails are grouped by day. Your
inbox, drafts and spam are one click away next to the search bar. There are six
minimal light themes to choose from.

The extension changes only how Gmail looks. It doesn't read, store or send any
email content, makes no network requests and needs just one permission
(`storage`) to remember your settings.

## Features

- Three cards: mail list, open mail and the side panel, all the same height.
- Three lines per mail: sender and time, subject, preview. The sender line can
  be switched off.
- Date groups: Today, Yesterday, then one header per day with the number of mails.
- Quick folders next to the search bar: Inbox, Drafts and Spam with their counts,
  plus a + button for a new email.
- Unread mails marked with a dot, the open mail highlighted, row actions shown
  only on hover.
- Gmail's toolbar appears only while mails are selected (can be switched off).
- Quiet section headers, a small checkmark when everything is read and an
  envelope in empty folders.
- A calmer Calendar agenda in the side panel: colour bars instead of filled
  blocks, past events faded, today's first event at the top and a tidy header.
- A cleaner Spam and search view: filter chips as white pills, the notice
  in line with them.
- Six light themes: Slate, Graphite, Stone, Navy, Teal and Paper.
- An on/off switch in the popup that applies instantly in every Gmail tab.
- Experimental: write new emails in the centre card instead of the pop-up window.

![All six themes: Slate, Graphite, Stone, Navy, Teal and Paper](docs/themes.png)

The screenshots use invented demo content.

## Privacy

- Runs on `mail.google.com`, and on `calendar.google.com` only where Calendar is
  shown inside Gmail's side panel. The full Calendar site keeps its normal look.
- The scripts read only what the layout needs: the date on each row and the
  folder counts in Gmail's menu. They never read the content of your emails.
- No network requests, no analytics, no remote code. Settings are stored locally
  in Chrome.
- "Copy layout info" in the popup copies class names and element sizes only,
  never text from your emails. It is meant for bug reports.

## Install

Paperpane is not in the Chrome Web Store yet. To install it:

1. Download the zip from the latest [release](https://github.com/CapmeDigital/paperpane/releases/latest)
   and unzip it somewhere it can stay.
2. In Chrome, open `chrome://extensions`.
3. Switch on Developer mode (top right).
4. Click "Load unpacked" and choose the unzipped folder.
5. Reload Gmail.

Pin the extension from the puzzle icon in Chrome's toolbar to reach the popup.
After pulling updates, click the reload arrow on the extension's card and
reload Gmail.

## Recommended Gmail settings

These are Gmail's own settings. Paperpane styles what they show.

- Open mail on the right: Settings, See all settings, Inbox, Reading pane,
  "Right of inbox".
- Calendar agenda: open Gmail's side panel with the arrow at the bottom right and
  click the Calendar icon.
- Keep Gmail's own theme on the default light theme.

## Reporting a layout problem

Gmail uses short generated class names. If Google renames one, only the matching
rule stops applying and Gmail keeps working normally.

To report it, open the popup, click "Copy layout info" and paste the result into
a new issue together with a short description of what looks wrong. Please don't
attach screenshots that show email content.

## Project structure

```
manifest.json        Manifest V3, storage permission only
styles/themes.css    The six themes as CSS variables
styles/gmail.css     Gmail layout and styling
styles/calendar.css  Calendar side panel styling
scripts/             Small content scripts (cards, date groups, quick folders,
                     compose, calendar, status)
popup/               Settings popup
fonts/               Inter variable font (SIL OFL 1.1)
docs/                README screenshots (not part of the extension)
```

All styling is scoped under `html[data-cl-on]`, so turning the extension off
restores Gmail immediately.

## Contributing

Issues and pull requests are welcome. Paperpane must stay visual-only: changes
that read mail content, send data anywhere or need extra permissions won't be
merged.

## License

MIT, see [LICENSE](LICENSE). The bundled Inter font is licensed under the SIL
Open Font License 1.1.

Paperpane is not affiliated with or endorsed by Google. Gmail is a trademark of
Google LLC.
