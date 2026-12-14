# Clean Light for Gmail

Version 0.7.4. A minimal, modern look for Gmail with six quiet light themes (Slate,
Graphite, Stone, Navy, Teal, Paper), a + button for new emails and new emails written in the
centre card: black, white and soft greys, three lines
per mail (sender and time, subject, preview), date groups (Today, Yesterday, then
one header per day), quick folders with counts next to the search bar (Inbox, Drafts,
Spam) and a calmer Calendar side panel that opens with today at the top.

## What it does, and what it does not

- Changes how Gmail looks: colours, font, spacing, row layout, an unread dot, date
  headers and quick folder links. The quick folders show the counts Gmail already
  shows in its left menu and only switch Gmail's own view when clicked.
- Runs on mail.google.com, and on calendar.google.com only where Calendar is shown
  inside Gmail's side panel. The full Calendar site keeps its normal look.
- The scripts read only what the layout needs: the date on each row and the folder
  counts in Gmail's menu. They do not read mail content, and they make no network
  requests. The on/off setting is stored on your computer.
- "Copy layout info" in the popup copies class names and sizes only, never text
  from your emails.
- The Inter font ships inside the extension (SIL Open Font License, see fonts/).

## Install (about one minute)

1. Unzip this folder somewhere it can stay, for example in Documents.
2. In Chrome, open the menu, then Extensions, then Manage Extensions.
3. Switch on Developer mode (top right).
4. Click "Load unpacked" and choose the folder `clean-light-for-gmail`.
5. Reload Gmail.

Pin it: click the puzzle icon in Chrome's toolbar and pin Clean Light. Click its
icon to open the popup. The switch turns the look on and off instantly, in every
Gmail tab. The popup also lists which parts of Gmail it found on the open page.

After updating the files, click the reload arrow on the extension's card in
Manage Extensions and reload Gmail.

## Themes

Pick a theme in the popup. Keep Gmail's own theme on the default light theme.

## Gmail settings for the full layout

These are Gmail's own settings. The extension styles what they show.

- Open mail on the right: Settings (gear), See all settings, Inbox, Reading pane,
  "Right of inbox". Save.
- Calendar agenda: open Gmail's side panel with the arrow at the bottom right and
  click the Calendar icon.
- Fewer distractions: Settings, See all settings, Chat and Meet, turn Chat off and
  hide the Meet section.

## If something looks off

Gmail uses short generated class names. If Google renames one, only the matching
rule stops applying and Gmail keeps working normally. A screenshot of the spot is
enough to fix it.
