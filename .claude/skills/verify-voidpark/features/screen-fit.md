# Screen fit

Every entry fits in the window with its caption and, when it is its day's last, its date. The top of the next entry shows below it, so visitors know there is more to scroll to. When the window is too short, the photo or player gets smaller and keeps its shape. Captions keep their size.

## Sub-features

- `entry-fits`: with an entry where the first one sits on load, it ends inside the window, date included.
- `next-peeks`: at least `MIN_PEEK_PX` (in `scripts/journeys/screen-fit.mjs`) of the next entry shows at the bottom of the window.
- `media-whole`: the entry's photo or player is all in view, at its own shape, and never smaller than `MIN_SIDE_PX` on its shorter side.
- `long-text`: a very long caption scrolls inside itself, and a file card with a very long description scrolls inside its border.

## How to get to it (user POV)

- Open `/` and look at the bottom of the window.
- Scroll down one entry at a time.
- Do the same in a short window, on a phone, and on a phone held sideways.

## Driving it with verify.mjs

Preconditions:

- `$V doctor` prints only `ok` lines.
- `media.js` has at least two entries. With one, the journey still checks that it fits, and notes that the next entry isn't covered.
- To cover long captions, long file cards and every entry type, use a seeded copy (see SKILL.md, "Seeded copy").

- **Stop at each entry.** Scroll it to where the first entry sits on load. Run `$V drive screen-fit`. It does this for every entry in each of its `WINDOWS`. Proof is `PASS` on `ends inside the window`.
- **See that there is more.** Same run. Proof is `PASS` on `the top of the next entry (<type>) shows below it`. The last entry gets a note instead.
- **Look at the photo or player.** Same run. Proof is `PASS` on `shows whole, at its own shape` and `is big enough to look at`.
- **Read long text.** Same run in a seeded copy. Proof is `PASS` on `ends inside the window` for the entries with long text. Look at the screenshots of `photos` and `downloads` for the scrolled text.
- **Proof.** One screenshot of the top of the page per window: `on-a-laptop.png`, `on-a-short-laptop.png`, `on-a-phone.png` and `on-a-phone-on-its-side.png`. `log.json` records how many pixels of each next entry show.

## Gotchas

- What counts as the next entry's top is where its photo, player or link starts. A gallery's first item starts at the top of its box, so one wider than `GALLERY_MAX_RATIO` still shows here, with its blank space below it. To cover that, seed such a gallery right below an entry that takes the full height.
- Only a gallery's first item is checked here. The `galleries` journey checks the rest.
- The phones are Chrome with touch turned on. They have no address bar, so the run doesn't show what happens when a real one hides.
