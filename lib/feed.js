/** Groups media entries into days for the feed. */

/** The date format entries must use; it sorts correctly as plain text. */
const DATE_FORMAT = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Groups entries by `date`, newest day first; entries within a day keep their order in media.js.
 * @param {Array<{date: string}>} entries entries with `YYYY-MM-DD` dates
 * @returns {Array<{date: string, items: Array<{date: string}>}>}
 * @throws if an entry's date isn't `YYYY-MM-DD`, so a typo fails the build instead of missorting
 */
export function groupByDay(entries) {
	const itemsByDate = new Map();
	for (const entry of entries) {
		if (!DATE_FORMAT.test(entry.date)) {
			throw new Error(`media.js: date "${entry.date}" should look like YYYY-MM-DD`);
		}
		if (!itemsByDate.has(entry.date)) itemsByDate.set(entry.date, []);
		itemsByDate.get(entry.date).push(entry);
	}
	// YYYY-MM-DD dates sort correctly as plain strings, so no Date parsing is needed
	const newestFirst = [...itemsByDate.keys()].sort().reverse();
	return newestFirst.map((date) => ({ date, items: itemsByDate.get(date) }));
}
