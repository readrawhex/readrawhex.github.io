# Atom feed

The page advertises an Atom feed so feed readers can follow new work. The feed has one entry per day for the newest `FEED_DAYS` days (from `lib/site.js`). Each entry links to that day on the site and carries the day's entries with absolute URLs.

## Sub-features

- `feed-discovery`: the page's `<head>` links to the feed at `FEED_PATH`.
- `feed-entries`: one entry per day, newest first, up to `FEED_DAYS`, each titled with its date.
- `feed-links`: each entry links to `<SITE_URL>/#<date>`.
- `feed-content`: each entry holds the day's entries, with videos as links instead of players. Every URL is absolute, and every URL on the site points to a file that exists.

## How to get to it (user POV)

- Add the site's address to a feed reader, which finds the feed through the page's `<head>`.
- Open `/feed.xml` directly.

## Driving it with verify.mjs

Preconditions:

- `$V doctor` prints only `ok` lines.
- `media.js` has at least one entry.

- **Discover the feed.** Run `$V drive atom-feed`. It reads the page's feed link the way a reader does. Proof is `PASS` on `page advertises the feed to feed readers`.
- **Fetch and parse it.** Same run. Proof is `PASS` on `feed answers`, `feed is well-formed XML` and `feed is titled with the site title`. It saves `feed.xml`.
- **Read the entries.** Same run. Proof is `PASS` on `feed has one entry per day for the newest N days`. For each day it needs `PASS` on `links to its day on the site`, `holds each of the day's entries`, `videos are plain links` and `every link and image URL is absolute`.
- **Follow its URLs.** Same run. Each URL on `SITE_URL` is fetched from the local server instead. Proof is `PASS` on `<path> exists on the site`.
- **Proof.** `feed.xml` and `log.json`.

## Gotchas

- Feed URLs point at the live site (`SITE_URL`, read from `CNAME`). The journey checks them against the local build, so it proves the files will exist once `docs/` is published, not that they are live now.
- The `FEED_DAYS` cap is only exercised when `media.js` has more days than that.
- The local server, not GitHub Pages, sets the content type here, so the content type isn't checked.
