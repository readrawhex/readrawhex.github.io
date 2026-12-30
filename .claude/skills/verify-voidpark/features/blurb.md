# Blurb

The text in `blurb` in `media.js` tells visitors who made the site. In a window wide enough for both, it sits left of the feed and stays in place while the feed scrolls. In a narrower one it sits above the feed and scrolls away with it.

## Sub-features

- `blurb-text`: shows the text and line breaks from `media.js`. While `blurb` is empty, the page has no blurb.
- `blurb-beside`: from the `beside` breakpoint in `src/styles.css` up, it is left of the feed and stays in place. The feed keeps its full width.
- `blurb-above`: in narrower windows it is above the feed, in the same column, and scrolls away. The top of the first entry shows below it.
- `blurb-width`: it is never wider than the feed.
- `blurb-long`: text too long for the window scrolls inside the blurb.

## How to get to it (user POV)

- Open `/` and scroll down, in a wide window and on a phone.

## Driving it with verify.mjs

Preconditions:

- `$V doctor` prints only `ok` lines.
- `blurb` in `media.js` has text. If it is empty, use a seeded copy (see SKILL.md, "Seeded copy").
- `media.js` has at least two entries. With one, the page fits a wide window, and the journey notes that scrolling isn't covered there.

- **Read it.** Open `/` in each of the journey's `WINDOWS`. Run `$V drive blurb`. Proof is `PASS` on `shows the text and line breaks from media.js` and `blurb is no wider than the feed`.
- **See where it sits.** Same run. Proof is `PASS` on `blurb sits left of the feed, level with its top` in the wide windows, and on `blurb sits above the feed, in its column` in the narrow ones.
- **Scroll.** Same run. Proof is `PASS` on `blurb stays in place while the feed scrolls` in the wide windows, and on `blurb scrolls away with the feed` in the narrow ones.
- **Proof.** One screenshot per window before scrolling and one after, such as `on-a-laptop.png` and `on-a-laptop-scrolled.png`.

## Gotchas

- Two of the `WINDOWS` sit 1px apart, on either side of the `beside` breakpoint. If the breakpoint changes, change them too.
- To cover `blurb-long`, seed a blurb of several long paragraphs. The checks prove its box fits the window. Look at the screenshots for the cut-off text.
