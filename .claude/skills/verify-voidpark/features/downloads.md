# Downloads

A file entry shows a card with its title, an optional description and a "download →" link. The link points to a file in `files/` or to an outside page such as a GitHub release, and opens in a new tab.

## Sub-features

- `file-card`: the card shows the entry's title, and its description or none.
- `file-link`: the link goes to the entry's `url` and opens in a new tab.
- `file-serves`: a local link serves the same bytes as its file in `files/`. An outside link answers.

## How to get to it (user POV)

- Scroll the feed at `/` to a card and click "download →".

## Driving it with verify.mjs

Preconditions:

- `$V doctor` prints only `ok` lines.
- `media.js` has at least one `type: "file"` entry, and each local `url` names a file in `files/`. **The site has none today**, so on the real checkout this journey fails at `media.js has a file to drive`. Verify in a seeded copy instead (see SKILL.md). `files/example.txt` exists for a seeded entry to link to.

- **Read the card.** Run `$V drive downloads`. Proof is `PASS` on `shows its title` and `shows its description`, or on `shows no description, as media.js gives none`.
- **Check the link.** Same run. Proof is `PASS` on `links where media.js says`, `link opens in a new tab` and `link answers`.
- **Get the file.** Same run. Proof is `PASS` on `serves the same bytes as files/<name>`.
- **Proof.** `file-N.png` for each card, and `log.json`.

## Gotchas

- The journey fetches the link's target instead of clicking it. Depending on the file type, Chrome either shows the file in a tab or downloads it. The new-tab behavior is checked through the link's `target`.
- An outside link is only checked for answering with a 2xx status. Its content isn't compared.
- The build copies `files/` to the site unchanged, so a link's path (`/files/<name>`) is also the file's path in the repo.
