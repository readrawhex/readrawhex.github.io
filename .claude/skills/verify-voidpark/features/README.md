# void park verification map

This folder is the maintained source for verifying what visitors see on void park. Read this index before driving the site, then follow the feature file for what you are verifying. `$V` below means `.claude/skills/verify-voidpark/scripts/verify.mjs`.

## Baseline preconditions

- `npm install` has run, and `originals/` exists. In a git worktree, symlink it from the main checkout.
- `$V launch` printed `READY`, and `$V doctor` printed only `ok` lines.
- Drive only the server that this checkout's `launch` started.

## Driving conventions

- Each `$V drive <journey>` run drives one journey. Each feature file names its journey.
- Expected values come from `media.js`, `lib/site.js` and the photos in `originals/`. Never edit `media.js` to make a journey possible or to make it pass. Use a seeded copy (see SKILL.md).
- Find elements by the structure the site already has, not by position:
  - `header h1`: the name column
  - `aside`: the blurb
  - `main > section[id=<date>]`: one day
  - a `figure` or `article`: one entry
  - `link[rel=alternate]`: the feed link

## Proof and skip reporting

- Report the evidence folder and its `PASS`/`FAIL` lines.
- A failed first check, such as `media.js has a video to drive`, means the feature is not verified. Report it with the reason. Never report it as verified through another journey.
- Look at the screenshots for what the checks can't judge: layout, cropping, a player showing an error.

## Feature entry contract

Each feature file starts with an H1 title and one paragraph on the behavior visitors see. Then come exactly four H2 sections, in this order:

1. `Sub-features`: short IDs with one line for each behavior.
2. `How to get to it (user POV)`: every way a visitor reaches it.
3. `Driving it with verify.mjs`: starts with `Preconditions:`, then labeled bullets that pair each visitor action with the command and the result that proves it.
4. `Gotchas`: traps that can waste or invalidate a run.

## Features

- [Feed page](./feed-page.md) (`feed-page`): the name column, days newest first, links to a day.
- [Blurb](./blurb.md) (`blurb`): the text beside or above the feed.
- [Screen fit](./screen-fit.md) (`screen-fit`): every entry fits the window, with the top of the next one showing below.
- [Photos](./photos.md) (`photos`): loading, size, sharpness, caption, opening the large size.
- [Videos](./videos.md) (`videos`): embedded players and plain links. The site has no videos yet.
- [Galleries](./galleries.md) (`galleries`): swiping, arrows, dots, a box that never changes height, pausing videos. The site's galleries hold only photos so far.
- [Downloads](./downloads.md) (`downloads`): file cards and the files they serve. The site has no files yet.
- [Atom feed](./atom-feed.md) (`atom-feed`): discovery, one entry per day, absolute URLs that resolve.
- [Dark mode](./dark-mode.md) (`dark-mode`): follows the system setting and stays readable in both modes.
