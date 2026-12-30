/** Blurb journey: the text from media.js sits left of the feed and stays put, or above it and scrolls away. */
import { DESKTOP_VIEWPORT, PHONE } from "../lib/browser.mjs";
import { BLURB_TEXT, ENTRY_ELEMENTS } from "../lib/site-facts.mjs";
import { MIN_PEEK_PX, SAME_PX } from "./checks.mjs";

/** The windows to look at the blurb in, each with where it should sit; two are just either side of the switch. */
const WINDOWS = {
	"on a phone": { options: PHONE, place: "above" },
	"on a tablet": { options: { viewport: { width: 768, height: 1024 } }, place: "above" },
	"just too narrow for both": { options: { viewport: { width: 1087, height: 800 } }, place: "above" },
	"just wide enough for both": { options: { viewport: { width: 1088, height: 800 } }, place: "beside" },
	"on a laptop": { options: { viewport: DESKTOP_VIEWPORT }, place: "beside" },
	"on a big screen": { options: { viewport: { width: 1920, height: 1080 } }, place: "beside" },
};

/** How far down to scroll, in CSS px, to see whether the blurb moves. */
const SCROLL_PX = 200;

/**
 * Where the blurb, the feed and its first entry are in the window, and the widest the feed may get.
 * @param {import("playwright").Page} page
 */
function readLayout(page) {
	return page.evaluate((entrySelector) => {
		const box = (el) => el.getBoundingClientRect().toJSON();
		const feed = document.querySelector("main");
		return {
			blurb: box(document.querySelector("aside")),
			feed: box(feed),
			firstEntry: box(feed.querySelector(entrySelector)),
			feedMaxWidth: parseFloat(getComputedStyle(feed).maxWidth),
			pageWidth: document.documentElement.scrollWidth,
			windowWidth: innerWidth,
			windowHeight: innerHeight,
		};
	}, ENTRY_ELEMENTS);
}

/**
 * How to check each place the blurb can be: where it sits by the feed, and how far it moves when the page scrolls.
 * @type {Record<string, {checkPlace: Function, movesBy: (scrolled: number) => number, scrollClaim: string}>}
 */
const PLACES = {
	above: {
		checkPlace(run, { blurb, feed, firstEntry, windowHeight }, where) {
			const lined = Math.abs(blurb.left - feed.left) <= SAME_PX && blurb.bottom <= feed.top;
			run.check(lined, `${where}: blurb sits above the feed, in its column`, `ends at ${blurb.bottom} px, feed starts at ${feed.top} px`);
			const peek = windowHeight - firstEntry.top;
			run.check(peek >= MIN_PEEK_PX, `${where}: the top of the first entry shows below the blurb`, `${peek.toFixed(1)} px`);
		},
		movesBy: (scrolled) => scrolled,
		scrollClaim: "blurb scrolls away with the feed",
	},
	beside: {
		checkPlace(run, { blurb, feed, feedMaxWidth, windowHeight }, where) {
			const lined = Math.abs(blurb.top - feed.top) <= SAME_PX && blurb.right < feed.left;
			run.check(lined, `${where}: blurb sits left of the feed, level with its top`, `ends at ${blurb.right} px, feed starts at ${feed.left} px`);
			run.check(Math.abs(feed.width - feedMaxWidth) <= SAME_PX, `${where}: the feed keeps its full width`, `${feed.width} of ${feedMaxWidth} px`);
			run.check(blurb.bottom <= windowHeight, `${where}: the whole blurb box is in the window`, `ends at ${blurb.bottom} of ${windowHeight} px`);
		},
		movesBy: () => 0,
		scrollClaim: "blurb stays in place while the feed scrolls",
	},
};

/**
 * Scrolls down and compares how far the blurb moved with what its place calls for.
 * @param {import("playwright").Page} page
 * @param {import("../lib/evidence.mjs").EvidenceRun} run
 * @param {{movesBy: (scrolled: number) => number, scrollClaim: string}} place
 * @param {number} topBefore
 * @param {string} where
 */
async function checkScroll(page, run, { movesBy, scrollClaim }, topBefore, where) {
	const scrolled = await page.evaluate((distance) => {
		window.scrollTo({ top: distance, behavior: "instant" });
		return window.scrollY;
	}, SCROLL_PX);
	if (scrolled === 0) return run.note(`${where}: the page fits the window, so this run doesn't cover scrolling`);
	const moved = topBefore - (await readLayout(page)).blurb.top;
	run.check(Math.abs(moved - movesBy(scrolled)) <= SAME_PX, `${where}: ${scrollClaim}`, `moved ${moved} px as the page scrolled ${scrolled} px`);
}

/**
 * Checks the blurb's place, width and scrolling in one window.
 * @param {import("../lib/drive.mjs").JourneyContext} context
 * @param {string} where a key of WINDOWS
 */
async function driveWindow({ baseUrl, run, openPage }, where) {
	const { options, place } = WINDOWS[where];
	const page = await openPage(options);
	// Nothing here needs what's inside the players, and they can be slow to load
	await page.goto(baseUrl, { waitUntil: "domcontentloaded" });
	const shown = await page.locator("aside").innerText();
	run.check(shown === BLURB_TEXT, `${where}: shows the text and line breaks from media.js`, JSON.stringify(shown.slice(0, 80)));
	const layout = await readLayout(page);
	const { blurb, feed, pageWidth, windowWidth } = layout;
	run.check(blurb.width <= feed.width + SAME_PX, `${where}: blurb is no wider than the feed`, `${blurb.width} px, feed ${feed.width} px`);
	run.check(pageWidth <= windowWidth, `${where}: the page doesn't scroll sideways`, `page ${pageWidth} px in ${windowWidth} px`);
	PLACES[place].checkPlace(run, layout, where);
	await run.screenshotView(page, where.replaceAll(" ", "-"));
	await checkScroll(page, run, PLACES[place], blurb.top, where);
	await run.screenshotView(page, `${where.replaceAll(" ", "-")}-scrolled`);
}

/** @param {import("../lib/drive.mjs").JourneyContext} context */
export async function blurb(context) {
	if (!context.run.check(BLURB_TEXT !== "", "media.js has a blurb to show")) return;
	for (const where of Object.keys(WINDOWS)) await driveWindow(context, where);
}
