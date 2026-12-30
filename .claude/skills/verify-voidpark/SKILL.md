---
name: verify-voidpark
description: Drive the void park static site (its Eleventy feed page and Atom feed) in headless Chrome the way a visitor does, saving screenshots and a check log as evidence. Use to prove a change to media.js, src/, lib/ or the styles works on the real built page, or when asked to verify, check or screenshot the site.
---

# Verify void park

void park is one static page plus an Atom feed at `/feed.xml`. The page is a fixed vertical name column, a blurb about the site's owner, and a feed of photos, videos, galleries and file downloads, grouped by day. GitHub Pages serves the built `docs/` folder as-is. So verification builds `docs/` with the repo's own build, serves that folder on a local port, and drives it in Chrome through Playwright. The only JavaScript is `gallery.js`, which runs the gallery controls. There is no API, so there is no other surface to drive. Don't drive `npm run dev`. It injects a reload script, so its page differs from what gets published.

Everything goes through one script, which works from any folder:

```sh
V=.claude/skills/verify-voidpark/scripts/verify.mjs   # path from the repo root
```

## Launch

`$V launch` runs `npm run build`, which writes `docs/`. It then starts the static server in the background, unless this checkout already has one running, and ends with `READY http://127.0.0.1:<port> (server pid …, log …)`. Ready means the page answered 200. Re-run `launch` after every source change. It rebuilds and reuses the running server, which serves files straight from `docs/`.

- First time in a checkout, run `npm install`. Playwright drives the installed Google Chrome through its `chrome` channel, so there is no browser download. If doctor says Chrome won't launch, install Google Chrome. On a machine without it, `npx playwright install chrome` installs it (needs sudo).
- If the build fails with `media.js: photo "<file>" not found in originals/`, then `originals/` is missing. It is gitignored, so a new git worktree has none. Symlink it from the main checkout: `ln -s <main checkout>/originals originals`.

## Doctor

`$V doctor` is read-only. It prints one `ok` or `FAIL` line per check and exits 1 if any fail. Run it first whenever anything looks off.

- `chrome launches`: Playwright can start Chrome.
- `build is current`: `docs/` is newer than `media.js`, `src/`, `lib/`, `files/`, `eleventy.config.js` and `CNAME`. If it fails, run `$V launch`.
- `server serves this checkout`: the recorded pid is still our server, it answers, and it serves this checkout's `docs/index.html` byte for byte.

## Drive

`$V drive <journey>` runs one journey. It exits 0 when every check passes and 1 when any fails. Read `features/README.md` and the feature's file before driving; they say what each journey proves. The journeys are `feed-page`, `blurb`, `screen-fit`, `photos`, `videos`, `galleries`, `downloads`, `atom-feed` and `dark-mode`. `$V` with no arguments lists them.

A run prints a `PASS` or `FAIL` line per claim, then `PASSED|FAILED <journey>; evidence in <folder>`. Every journey also fails if any request to the local site errors or returns 4xx/5xx, or if the site's own script throws. An error inside an embedded player is only noted. Journeys take their expected values from `media.js`, `lib/site.js` and the photos in `originals/`, the source of truth. They never take them from `lib/feed.js`, `lib/render.js` or `lib/video-embed.js`, which are the code under test.

To verify a change:
1. Run `$V launch`, then `$V doctor`.
2. Drive every journey whose feature the change touches, plus `feed-page` and `screen-fit` for any change to `media.js`.
3. Run `$V cleanup`.

The site has no videos or files yet, so their journeys fail at their first check. To verify those, use a seeded copy (below).

To add a journey:
1. Write `scripts/journeys/<name>.mjs` exporting `async ({ baseUrl, run, openPage }) => {}`.
2. Register it in `scripts/journeys/index.mjs`.
3. Add `features/<name>.md`.

`openPage(options)` opens a tab in a fresh browser profile and takes Playwright context options such as `colorScheme` or `viewport`. The `run` object records evidence with `run.check(passed, claim, detail)`, `run.note`, `run.screenshotPage`, `run.screenshotView`, `run.screenshotElement` and `run.saveText` (see `scripts/lib/evidence.mjs`).

## Evidence

Each drive run writes to `.verify/evidence/<UTC timestamp>-<journey>/`, which is gitignored. The folder holds:
- `log.json`: every check with what was observed, plus notes, failed site requests and the overall result
- the journey's screenshots (`*.png`)
- any files it fetched (`feed.xml`)

Cleanup never deletes it. When reporting a proof, give the folder and the `PASS`/`FAIL` lines.

Proof standards:

- Drive the built page the way a visitor does: load, scroll, click, follow links. Reading `docs/` files or calling `lib/` functions is not proof.
- Capture the action and the state it leads to. For example, `photos` saves both the photo in the feed and the tab its click opens.
- Look at the screenshots for what checks can't judge: layout, cropping, or a video player showing an error instead of the video.
- A failed first check such as `media.js has a video to drive` is a FAIL, not a skip. Report it as not verified, with the reason. Never weaken a check to make a run pass.

## Cleanup

`$V cleanup` stops only the server whose pid this checkout recorded, after confirming that pid is still running our `static-server.mjs`. It then deletes `.verify/server/`. Evidence stays in `.verify/evidence/`. Each drive closes its own browser. Never kill by process name: other checkouts may be serving.

After a run, `git status --short docs/` should show changes only if the source changed. If `docs/` changed without a source change, the build isn't deterministic: report that, and don't commit it.

## Isolation

- Different checkouts never clash: each server picks a free port, and each checkout keeps its own `.verify/`.
- Runs in the same checkout share `docs/` and its one server. Don't run `launch` while another run is driving, because the build rewrites `docs/` under it.
- Building rewrites `docs/`, which is committed. After a source change, the rebuilt `docs/` is part of the change: it is committed with the source (see README.md), and only when the user asks.

## Seeded copy

`media.js` holds the real content, so never add test entries to it. To drive a feature the site doesn't use yet, copy the checkout and edit the copy's `media.js`:

```sh
COPY=<scratch folder>/voidpark-seeded
mkdir -p "$COPY" && tar --exclude=./node_modules --exclude=./.git --exclude=./.verify -cf - . | tar -xf - -C "$COPY"
ln -s "$PWD/node_modules" "$COPY/node_modules"
# edit "$COPY/media.js" (files/example.txt exists for a file entry to link to), then:
"$COPY/.claude/skills/verify-voidpark/scripts/verify.mjs" launch   # then drive …, then cleanup
```

Run the `tar` from the repo root. The scripts find their repo from their own location, so the copy builds, serves and keeps its evidence on its own.

Most journeys wait for real YouTube and Vimeo players to load. Four at once can time out in `page.goto` on a busy machine, so drive a copy with videos one or two at a time, and rerun a timed-out journey alone.

## Helpers

- `scripts/verify.mjs` is the only entry point: `launch | doctor | drive <journey> | cleanup`.
- `scripts/lib/` holds what the commands share: paths, the static server and its start and stop, the doctor checks, the drive runner, the evidence recorder, and the expected values read from `media.js`.
- `scripts/journeys/` holds one file per journey, registered in `index.mjs`.

Keep the feature map current with `/pstack:maintain-verification-skill` as the site changes.
