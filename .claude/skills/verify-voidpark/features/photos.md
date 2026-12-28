# Photos

Each photo shows at the full width of the feed column, or smaller at its own shape when the window is too short for that. It is sharp enough for the screen and has its caption. Clicking it opens the largest size in a new tab.

## Sub-features

- `photo-load`: each photo loads, as WebP, once it scrolls into view.
- `photo-alt`: its alt text is the entry's `alt`.
- `photo-size`: it fills the column, or the height the window leaves it. The browser picks a size with at least one image pixel per screen pixel, or the largest size the build made.
- `photo-caption`: it shows the entry's caption, or none when that is empty.
- `photo-open`: clicking it opens the largest size in a new tab.

## How to get to it (user POV)

- Scroll the feed at `/` to a photo and look at it.
- Click the photo.

## Driving it with verify.mjs

Preconditions:

- `$V doctor` prints only `ok` lines.
- `media.js` has at least one `type: "photo"` entry, and its file is in `originals/`.

- **See each photo.** Scroll to it. Run `$V drive photos`. It scrolls to each photo in page order and waits for it to load. Proof is `PASS` on `loads`, `alt text matches media.js`, `fills the feed column, or the window's height if that runs out first` and `browser picked a size sharp enough for the screen`, and the screenshot `photo-N.png`.
- **Read the caption.** Same run. Proof is `PASS` on `shows its caption`, or on `shows no caption, as media.js gives none`.
- **Open the large size.** Click the photo. Same run. Proof is `PASS` on `click opens the largest size in a new tab` and `new tab shows the full N px image`, and the screenshot `photo-N-large.png`.
- **Proof.** `photo-N.png` and `photo-N-large.png`. `log.json` records the image URL the browser chose.

## Gotchas

- The journey runs in a 1280×800 window at 1× pixel ratio, so it proves the browser picks a size sharp enough for the column's width. The 2× size for sharper screens is not exercised.
- The build never makes a size wider than the original. For a narrow original, the sharpness check accepts the largest size made.
- Photos load lazily. Full-page screenshots from other journeys may show photos below the fold as blank.
- Removing a photo leaves its old WebP files in `docs/media/` (see README.md). They don't affect this journey.
