/** Atom feed journey: the page advertises the feed, and the feed lists the newest days with working absolute links. */
import { DAYS_NEWEST_FIRST, ENTRY_ELEMENTS, entriesOn, FEED_DAYS, FEED_PATH, SITE_TITLE, SITE_URL } from "../lib/site-facts.mjs";

/**
 * The page's feed link, the one feed readers discover; returns its absolute URL, or null.
 * @param {import("playwright").Page} page
 * @param {import("../lib/evidence.mjs").EvidenceRun} run
 * @param {string} baseUrl
 */
async function findFeedLink(page, run, baseUrl) {
	const link = page.locator('head link[rel="alternate"][type="application/atom+xml"]');
	const href = (await link.count()) === 1 ? await link.getAttribute("href") : null;
	run.check(href === FEED_PATH, "page advertises the feed to feed readers", href ?? "no feed link");
	return href && new URL(href, baseUrl).href;
}

/**
 * Fetches the feed and saves it as evidence; returns its text, or null if it didn't answer.
 * @param {import("playwright").Page} page
 * @param {import("../lib/evidence.mjs").EvidenceRun} run
 * @param {string} feedUrl
 */
async function fetchFeed(page, run, feedUrl) {
	const response = await page.request.get(feedUrl);
	if (!run.check(response.ok(), "feed answers", `${response.status()} ${feedUrl}`)) return null;
	const xml = await response.text();
	await run.saveText("feed.xml", xml);
	return xml;
}

/**
 * Parses the feed with the browser's XML parser into its title and entries.
 * @param {import("playwright").Page} page
 * @param {string} xml
 */
function parseFeed(page, xml) {
	return page.evaluate((text) => {
		const doc = new DOMParser().parseFromString(text, "application/xml");
		const error = doc.querySelector("parsererror");
		if (error) return { error: error.textContent };
		const textOf = (parent, selector) => parent.querySelector(selector)?.textContent ?? null;
		return {
			title: textOf(doc, "feed > title"),
			entries: [...doc.querySelectorAll("entry")].map((entry) => ({
				title: textOf(entry, "title"),
				link: entry.querySelector("link")?.getAttribute("href") ?? null,
				contentHtml: textOf(entry, "content") ?? "",
			})),
		};
	}, xml);
}

/**
 * Reads one feed entry's HTML content: its URLs, how many entries it holds, and whether it embeds a player.
 * @param {import("playwright").Page} page
 * @param {string} html
 */
function readContent(page, html) {
	return page.evaluate(([text, entrySelector]) => {
		const doc = new DOMParser().parseFromString(text, "text/html");
		const urls = [...doc.querySelectorAll("[src], [href], [srcset]")].flatMap((el) => [
			el.getAttribute("src"),
			el.getAttribute("href"),
			...(el.getAttribute("srcset") ?? "").split(",").map((candidate) => candidate.trim().split(/\s+/)[0]),
		]);
		return {
			urls: [...new Set(urls.filter(Boolean))],
			items: doc.body.querySelectorAll(`:scope > ${entrySelector}`).length,
			hasPlayer: doc.querySelector("iframe") !== null,
		};
	}, [html, ENTRY_ELEMENTS]);
}

/**
 * The feed has the site title and one entry per day for the newest days, newest first.
 * @param {import("../lib/evidence.mjs").EvidenceRun} run
 * @param {{title: string, entries: Array<{title: string}>}} feed
 */
function checkFeedHeader(run, feed) {
	run.check(feed.title === SITE_TITLE, "feed is titled with the site title", feed.title);
	const titles = feed.entries.map((entry) => entry.title);
	const expected = DAYS_NEWEST_FIRST.slice(0, FEED_DAYS);
	run.check(titles.join() === expected.join(), `feed has one entry per day for the newest ${FEED_DAYS} days`, titles.join(", ") || "none");
}

/**
 * A feed entry links to its day, holds that day's entries as links, and every site URL in it resolves.
 * @param {import("playwright").Page} page
 * @param {import("../lib/evidence.mjs").EvidenceRun} run
 * @param {{title: string, link: string, contentHtml: string}} entry
 * @param {string} baseUrl
 */
async function checkFeedEntry(page, run, entry, baseUrl) {
	const date = entry.title;
	run.check(entry.link === `${SITE_URL}/#${date}`, `${date}: links to its day on the site`, entry.link);
	const content = await readContent(page, entry.contentHtml);
	run.check(content.items === entriesOn(date).length, `${date}: holds each of the day's entries`, `found ${content.items}`);
	run.check(!content.hasPlayer, `${date}: videos are plain links, since feed readers strip players`);
	const relative = content.urls.filter((url) => !/^https?:\/\//.test(url));
	run.check(relative.length === 0, `${date}: every link and image URL is absolute`, relative.join(", "));
	// URLs on the live site are fetched from the local server instead, which holds the same build
	for (const url of content.urls.filter((url) => url.startsWith(`${SITE_URL}/`))) {
		const response = await page.request.get(url.replace(SITE_URL, baseUrl));
		run.check(response.ok(), `${date}: ${new URL(url).pathname} exists on the site`, String(response.status()));
	}
}

/** @param {import("../lib/drive.mjs").JourneyContext} context */
export async function atomFeed({ baseUrl, run, openPage }) {
	const page = await openPage();
	await page.goto(baseUrl);
	const feedUrl = await findFeedLink(page, run, baseUrl);
	const xml = feedUrl && (await fetchFeed(page, run, feedUrl));
	if (!xml) return;
	const feed = await parseFeed(page, xml);
	if (!run.check(!feed.error, "feed is well-formed XML", feed.error)) return;
	checkFeedHeader(run, feed);
	for (const entry of feed.entries) await checkFeedEntry(page, run, entry, baseUrl);
}
