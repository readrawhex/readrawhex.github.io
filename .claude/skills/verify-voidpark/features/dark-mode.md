# Dark mode

The page follows the visitor's system light or dark setting: dark text on a light background in light mode, and the reverse in dark mode. It stays readable in both.

## Sub-features

- `scheme-follow`: the background is light when the system is set to light and dark when it is set to dark.
- `scheme-contrast`: the name column and date headings meet the WCAG AA contrast minimum (`MIN_CONTRAST` in `scripts/journeys/dark-mode.mjs`) against the background in both modes.

## How to get to it (user POV)

- Switch the operating system or browser between light and dark appearance, then reload `/`.

## Driving it with verify.mjs

Preconditions:

- `$V doctor` prints only `ok` lines.
- `media.js` has at least one entry, so the page has date headings to measure.

- **Light mode.** View `/` with the system set to light. Run `$V drive dark-mode`. It saves `light.png`. Proof is `PASS` on `light mode: name column readable against the background` and `light mode: date headings readable against the background`.
- **Dark mode.** Same run, with the system set to dark. It saves `dark.png`. Proof is the same two checks in dark mode.
- **Compare.** Same run. Proof is `PASS` on `background is light in light mode and dark in dark mode`.
- **Proof.** `light.png` and `dark.png`. `log.json` records the measured backgrounds and contrast ratios.

## Gotchas

- Captions, descriptions and card borders use the same muted and line colors, but the journey doesn't measure them. Look at the screenshots.
- Colors are judged by contrast and lightness, not by exact values. Changing a color in `src/styles.css` fails this journey only if it hurts readability.
