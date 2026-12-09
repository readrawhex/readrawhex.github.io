/** Groups media entries into days for the feed. */

/**
 * Groups entries by `date`, newest day first; entries within a day keep their order in media.js.
 * @param {Array<{date: string}>} entries entries with `YYYY-MM-DD` dates
 * @returns {Array<{date: string, items: Array<{date: string}>}>}
 */
export function groupByDay(entries) {
	const itemsByDate = new Map();
	for (const entry of entries) {
		if (!itemsByDate.has(entry.date)) itemsByDate.set(entry.date, []);
		itemsByDate.get(entry.date).push(entry);
	}
	// YYYY-MM-DD dates sort correctly as plain strings, so no Date parsing is needed
	const newestFirst = [...itemsByDate.keys()].sort().reverse();
	return newestFirst.map((date) => ({ date, items: itemsByDate.get(date) }));
}
