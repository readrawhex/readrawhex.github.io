/** What the site should show, read from media.js, lib/site.js and originals/, for journeys to compare the page against. */
import path from "node:path";
import sharp from "sharp";
import media, { blurb } from "../../../../../media.js";
import { ORIGINALS_PATH } from "./paths.mjs";

export {
	FEED_DAYS,
	FEED_PATH,
	GALLERY_MAX_RATIO,
	SITE_TITLE,
	SITE_URL,
	VIDEO_RATIO,
} from "../../../../../lib/site.js";

/** Selects the element lib/render.js wraps each entry in (photos, videos and galleries are figures, files articles). */
export const ENTRY_ELEMENTS = ":is(figure, article)";

/** Selects what sits at the top left of the page, after the name column: the blurb, or the feed when there is none. */
export const FIRST_ON_PAGE = ":has(> main) > :first-child";

/** The blurb's lines as the page should show them: as typed in media.js, less any space around each line. */
export const BLURB_TEXT = blurb.trim().split("\n").map((line) => line.trim()).join("\n");

/**
 * Sites whose links should embed, with each player's host and, from its API docs, how a page pauses it.
 * Written out here rather than taken from lib/video-embed.js, so a bug there shows up as a failure.
 */
export const PLAYER_HOSTS = [
	{
		pageHost: /^(www\.|m\.)?(youtube\.com|youtu\.be)$/,
		playerHost: "www.youtube-nocookie.com",
		apiParams: { enablejsapi: "1" },
		pauseMessage: '{"event":"command","func":"pauseVideo","args":[]}',
	},
	{ pageHost: /^(www\.)?vimeo\.com$/, playerHost: "player.vimeo.com", apiParams: {}, pauseMessage: '{"method":"pause"}' },
];

/**
 * The player host a video link should embed from, or null if it should show as a plain link.
 * @param {string} pageUrl
 * @returns {(typeof PLAYER_HOSTS)[number] | null}
 */
export function playerFor(pageUrl) {
	const host = URL.canParse(pageUrl) ? new URL(pageUrl).hostname : "";
	return PLAYER_HOSTS.find(({ pageHost }) => pageHost.test(host)) ?? null;
}

/**
 * The days the page should list, newest first.
 * Worked out here rather than with lib/feed.js, so a bug in that grouping shows up as a failure.
 */
export const DAYS_NEWEST_FIRST = [...new Set(media.map((entry) => entry.date))].sort().reverse();

/** How many entries the feed has. */
export const ENTRY_COUNT = media.length;

/**
 * A day's entries, in media.js order.
 * @param {string} date `YYYY-MM-DD`
 */
export function entriesOn(date) {
	return media.filter((entry) => entry.date === date);
}

/**
 * Every entry, each with the page element that should show it, in page order.
 * @param {import("playwright").Page} page
 */
export function locateAllEntries(page) {
	return DAYS_NEWEST_FIRST.flatMap((date) =>
		entriesOn(date).map((entry, index) => ({
			entry,
			element: page.locator(`section[id="${date}"] > ${ENTRY_ELEMENTS}`).nth(index),
		})),
	);
}

/**
 * The entries of one type, as `locateAllEntries` gives them.
 * @param {import("playwright").Page} page
 * @param {string} type an entry `type` from media.js, such as "photo"
 */
export function locateEntries(page, type) {
	return locateAllEntries(page).filter(({ entry }) => entry.type === type);
}

/**
 * A photo's shape (width / height) as it shows upright, read from its original in originals/.
 * @param {string} src
 */
export async function photoRatio(src) {
	const { width, height, orientation = 1 } = await sharp(path.join(ORIGINALS_PATH, src)).metadata();
	// EXIF orientations 5 to 8 turn the photo a quarter turn, so it shows with width and height swapped
	return orientation >= 5 ? height / width : width / height;
}
