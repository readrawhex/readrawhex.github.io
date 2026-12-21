/** What the site should show, read from media.js and lib/site.js, for journeys to compare the page against. */
import media from "../../../../../media.js";

export { FEED_DAYS, FEED_PATH, SITE_TITLE, SITE_URL } from "../../../../../lib/site.js";

/** Selects the element lib/render.js wraps each entry in (photos and videos are figures, files articles). */
export const ENTRY_ELEMENTS = ":is(figure, article)";

/**
 * The days the page should list, newest first.
 * Worked out here rather than with lib/feed.js, so a bug in that grouping shows up as a failure.
 */
export const DAYS_NEWEST_FIRST = [...new Set(media.map((entry) => entry.date))].sort().reverse();

/**
 * A day's entries, in media.js order.
 * @param {string} date `YYYY-MM-DD`
 */
export function entriesOn(date) {
	return media.filter((entry) => entry.date === date);
}

/**
 * Every entry of one type, each with the page element that should show it, in page order.
 * @param {import("playwright").Page} page
 * @param {string} type an entry `type` from media.js, such as "photo"
 */
export function locateEntries(page, type) {
	return DAYS_NEWEST_FIRST.flatMap((date) =>
		entriesOn(date).map((entry, index) => ({
			entry,
			element: page.locator(`section[id="${date}"] > ${ENTRY_ELEMENTS}`).nth(index),
		})),
	).filter(({ entry }) => entry.type === type);
}
