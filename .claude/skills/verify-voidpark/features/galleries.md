# Galleries

Several photos and videos share one box in the feed. Visitors swipe through them on a phone, or use arrows, dots or the keyboard on a desktop. The box keeps one height throughout, so the page never jumps.

## Sub-features

- `gallery-box`: the box is as wide as the feed column and takes its first item's shape, kept within `GALLERY_RATIO_LIMITS`. It is never taller than `GALLERY_MAX_WINDOW_SHARE` of the window.
- `gallery-fit`: every photo and player shows whole inside the box, at its own shape.
- `gallery-arrows`: Previous and Next show on hover or keyboard focus, stay up beside a player, and hide at the ends. Phones show none.
- `gallery-dots`: one dot per item. The current one is marked, and clicking a dot jumps to its item.
- `gallery-swipe`: one swipe on a phone moves one item and doesn't scroll the page.
- `gallery-photo-open`: clicking a photo opens its largest size in a new tab.
- `gallery-pause`: moving off a YouTube or Vimeo video tells its player to pause.

## How to get to it (user POV)

- Scroll the feed at `/` to a gallery, then swipe it, hover it and click an arrow, or click a dot.
- Tab to the gallery and press the left or right arrow key.

## Driving it with verify.mjs

Preconditions:

- `$V doctor` prints only `ok` lines.
- `media.js` has at least one `type: "gallery"` entry. **The site has none today**, so on the real checkout this journey fails at `media.js has a gallery to drive`. Verify in a seeded copy instead (see SKILL.md, "Seeded copy"). Seed galleries whose first item is tall, wide and a video, plus one with a single item.

- **See the box.** Scroll to the gallery. Run `$V drive galleries`. Proof is `PASS` on `box is as wide as the feed column`, `the box, dots and caption fit in the window together`, and either `box has its first item's shape, within the limits` or `box stops at the height cap`.
- **Click through it.** Same run. Proof is `PASS` on `shows item N with its dot current`, `the box and the page below stay put` and `it shows whole, at its own shape` for every step.
- **Use the keyboard.** Same run. Proof is `PASS` on the `ArrowRight` steps and on `keyboard focus moves to Previous when Next hides`.
- **Swipe it on a phone.** Same run, in a phone-sized touch window. Proof is `PASS` on `on a phone, swipe left: shows item 2 with its dot current` and `the swipe doesn't scroll the page`.
- **Open a photo.** Same run. Proof is `PASS` on `click opens the largest size in a new tab`.
- **Leave a video.** Same run. Proof is `PASS` on `tells video N to pause`.
- **Proof.** `gallery-N-item-M.png`, `gallery-N-large.png` and `gallery-N-phone.png`. Look for boxes that sit off the column or dots that aren't centered under them.

## Gotchas

- Players are blank in the screenshots. The journey swaps them for a stub page that records messages, so it proves the pause message is sent, not that YouTube or Vimeo obeys it. Drive `videos` to see real players.
- Full-page screenshots make the browser report every item as visible, so the dots can end up wrong afterwards. Use `run.screenshotView` for galleries.
- The phone is Chrome with touch turned on. It says nothing about Safari on an iPhone.
