# Feed page

The home page shows the site name running down a fixed column on the left. Beside it is every entry in `media.js`, in one section per day, newest day first. A visitor can link straight to any day.

## Sub-features

- `name-column`: the site name runs top to bottom in a column that stays in place while the feed scrolls. It is centered between the window's left edge and the content beside it (the blurb or the feed), and smaller on phones.
- `days`: one section per day in `media.js`, newest first, each with its date below its entries.
- `day-entries`: each day shows every one of its entries, in `media.js` order.
- `day-link`: `/#YYYY-MM-DD` lands on that day's section.

## How to get to it (user POV)

- Open the site root, `/`.
- Follow a link to a day, `/#YYYY-MM-DD`. Each Atom feed entry links to one.

## Driving it with verify.mjs

Preconditions:

- `$V doctor` prints only `ok` lines.
- `media.js` has at least one entry.

- **Load and scroll.** Open `/` and scroll down. Run `$V drive feed-page`. It opens `/` in a short 1280×400 window so the feed scrolls, saves `feed-page.png`, and scrolls one window height. Proof is `PASS` on `name column shows the site title`, `name runs top to bottom` and `name column stays in place while the feed scrolls`. It then opens laptop and phone windows, and proof is `PASS` on `name is centered between the window's edge and the content` for both.
- **Read the days.** Same run. Proof is `PASS` on `shows every day in media.js, newest first`, and for each day `shows its date`, `shows each of its N entries` and `the date sits below the day's last entry`.
- **Follow a day link.** Same run. It opens `/#<oldest day>`. Proof is `PASS` on `a link to /#<date> lands on that day`.
- **Proof.** `feed-page.png`, `name-on-a-laptop.png` and `name-on-a-phone.png` show the name column beside the feed. `log.json` records the day order the page showed.

## Gotchas

- If the whole feed fits in the 400px window, `feed is long enough to scroll in a short window` fails. That is a precondition the content doesn't meet, so report it. Don't shrink the window to force a pass.
- With one entry in `media.js`, the feed always fits the window. The journey then notes that this run doesn't cover the name column staying in place.
- Order within a day follows `media.js`. Order across days follows the date alone.
- A date that isn't `YYYY-MM-DD` fails `npm run build` during `launch`, before any journey runs.
