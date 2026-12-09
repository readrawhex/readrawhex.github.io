/** Atom feed of the media, one feed entry per day, so feed readers can follow new work. */
import media from "../media.js";
import { escapeHtml } from "../lib/escape.js";
import { groupByDay } from "../lib/feed.js";
import { renderFeedDay } from "../lib/render.js";
import { FEED_PATH, SITE_TITLE, SITE_URL } from "../lib/site.js";

/** How many of the newest days the feed includes. */
const FEED_DAYS = 20;

export const data = { permalink: FEED_PATH };

/**
 * A day's date as an Atom timestamp (midnight UTC).
 * @param {string} date `YYYY-MM-DD`
 */
function dayTimestamp(date) {
	return `${date}T00:00:00Z`;
}

/**
 * One Atom <entry> for a day: titled by its date and linking to that day on the page.
 * @param {{date: string}} day
 * @param {string} contentHtml the day's entries, with absolute URLs
 */
function feedEntry(day, contentHtml) {
	const dayUrl = escapeHtml(`${SITE_URL}/#${day.date}`);
	return `	<entry>
		<title>${escapeHtml(day.date)}</title>
		<link href="${dayUrl}"/>
		<id>${dayUrl}</id>
		<updated>${dayTimestamp(day.date)}</updated>
		<content type="html">${escapeHtml(contentHtml)}</content>
	</entry>`;
}

/** Renders the feed; `this` is Eleventy's template context, which carries its filters. */
export default async function render() {
	const days = groupByDay(media).slice(0, FEED_DAYS);
	// Feed readers need full URLs, so resolve the page's relative links against the site address
	const toAbsoluteUrls = (html) => this.transformWithHtmlBase(html, `${SITE_URL}/`, "/");
	const entries = await Promise.all(
		days.map(async (day) => feedEntry(day, await toAbsoluteUrls(await renderFeedDay(day)))),
	);
	const updated = days.length ? dayTimestamp(days[0].date) : new Date().toISOString();
	const title = escapeHtml(SITE_TITLE);
	return `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
	<title>${title}</title>
	<link href="${SITE_URL}/"/>
	<link rel="self" type="application/atom+xml" href="${SITE_URL}${FEED_PATH}"/>
	<id>${SITE_URL}/</id>
	<updated>${updated}</updated>
	<author><name>${title}</name></author>
${entries.join("\n")}
</feed>
`;
}
