/** Site-wide settings shared by the page, the feed and the build config. */
import { readFileSync } from "node:fs";

/** The site's name: the name column, the page title and the feed title. */
export const SITE_TITLE = "void park";

/** The site's public address, read from the CNAME file GitHub Pages uses for the custom domain. */
export const SITE_URL = `https://${readFileSync(new URL("../CNAME", import.meta.url), "utf8").trim()}`;

/** Where the build writes the finished site; GitHub Pages serves this folder. */
export const OUTPUT_DIR = "docs";

/** Folder of full-size photos; a photo's `src` names a file in here. */
export const ORIGINALS_DIR = "originals";

/** URL path of the Atom feed. */
export const FEED_PATH = "/feed.xml";

/** How many of the newest days the feed includes. */
export const FEED_DAYS = 20;

/** Narrowest and widest a gallery box gets (width / height); its first item's shape is clamped to these. */
export const GALLERY_RATIO_LIMITS = { min: 4 / 5, max: 16 / 9 };

/** Most of the window's height a gallery box may fill, which leaves room for its dots and caption. */
export const GALLERY_MAX_WINDOW_SHARE = 0.85;

/** Shape (width / height) of an embedded video player; a gallery counts each video as this shape. */
export const VIDEO_RATIO = 16 / 9;
