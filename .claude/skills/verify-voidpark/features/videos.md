# Videos

A YouTube or Vimeo link plays in a player embedded in the feed. Any other video link shows as a plain link that opens in a new tab.

## Sub-features

- `video-embed`: a YouTube link (youtube.com, youtu.be) or a Vimeo link shows one player, loaded from `www.youtube-nocookie.com` or `player.vimeo.com`.
- `video-link`: any other link shows as a plain link to its URL.
- `video-caption`: it shows the entry's caption, or none.

## How to get to it (user POV)

- Scroll the feed at `/` to a video and press play.
- Click a plain video link.

## Driving it with verify.mjs

Preconditions:

- `$V doctor` prints only `ok` lines.
- `media.js` has at least one `type: "video"` entry. **The site has none today**, so on the real checkout this journey fails at `media.js has a video to drive`. Verify in a seeded copy instead (see SKILL.md, "Seeded copy").
- The machine can reach YouTube and Vimeo.

- **See the player.** Scroll to the video. Run `$V drive videos`. It scrolls each player into view and waits for its frame to load from the player host. Proof is `PASS` on `shows an embedded player` and `player loads from <host>`.
- **See a plain link.** Same run. Proof is `PASS` on `shows as a plain link to the video`.
- **Read the caption.** Same run. Proof is `PASS` on `shows its caption`, or on `shows no caption, as media.js gives none`.
- **Proof.** `video-N.png` for each video. Look at each one: a player must show the video's poster and play button, not an error.

## Gotchas

- The host check still passes when the player shows an error, such as YouTube's "Error 153", which appears when an embed sends no referrer. Only the screenshot shows that.
- The journey expects a player for any YouTube or Vimeo link. A YouTube link that isn't a video, such as a channel page, shows as a plain link by design and fails here. Check the link before calling it a bug.
- Feed readers get videos as links, not players. The `atom-feed` journey checks that.
