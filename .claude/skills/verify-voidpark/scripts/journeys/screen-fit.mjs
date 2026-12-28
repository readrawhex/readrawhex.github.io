/** Screen fit journey: in every window, each entry ends inside the window with the top of the next one showing below. */
import { DESKTOP_VIEWPORT, PHONE } from "../lib/browser.mjs";
import { ENTRY_COUNT, locateAllEntries } from "../lib/site-facts.mjs";
import { mediaIn, readMedia, SAME_PX } from "./checks.mjs";

/** The windows to look at the feed in, named for the checks and screenshots. */
const WINDOWS = {
	"on a laptop": { viewport: DESKTOP_VIEWPORT },
	"on a short laptop": { viewport: { width: 1280, height: 500 } },
	"on a phone": PHONE,
	"on a phone on its side": { ...PHONE, viewport: { width: 844, height: 390 } },
};

/** Fewest CSS px of the next entry that must show for a visitor to notice it. */
const MIN_PEEK_PX = 16;

/** Fewest CSS px a photo or player may shrink to on its shorter side and still be worth looking at. */
const MIN_SIDE_PX = 40;

/** Share of a photo or player that must be visible to count as whole; less than all of it, as layout keeps subpixels. */
const WHOLE_SHARE = 0.99;

/**
 * Scrolls an entry to where the first one sits on load, or as near as the page's end allows.
 * @param {import("playwright").Locator} element
 * @param {number} firstTop
 * @returns {Promise<number>} where the entry ends in the window, counting the date below it when it is its day's last
 */
function scrollToEntry(element, firstTop) {
	return element.evaluate((entry, top) => {
		window.scrollTo({ top: entry.getBoundingClientRect().top + window.scrollY - top, behavior: "instant" });
		const lowest = entry.nextElementSibling ? entry : entry.parentElement.querySelector("h2");
		return lowest.getBoundingClientRect().bottom;
	}, firstTop);
}

/**
 * The share of an element a visitor can see, counting what the window or a gallery's box cuts off.
 * @param {import("playwright").Locator} element
 */
function shareInView(element) {
	return element.evaluate(
		(el) =>
			new Promise((resolve) => {
				const observer = new IntersectionObserver(([seen]) => {
					observer.disconnect();
					resolve(seen.intersectionRatio);
				});
				observer.observe(el);
			}),
	);
}

/**
 * The entry's photo or player is all in view, at its own shape, and big enough to look at.
 * @param {import("../lib/evidence.mjs").EvidenceRun} run
 * @param {import("playwright").Locator} figure
 * @param {string} label
 */
async function checkMediaWhole(run, figure, label) {
	const media = mediaIn(figure);
	const { tag, width, height, shapeGap } = await readMedia(media);
	// A plain link to a video has no shape to keep
	if (shapeGap === null) return;
	const seen = await shareInView(media);
	const detail = `${width.toFixed(1)}×${height.toFixed(1)} px, ${(seen * 100).toFixed(1)}% in view, ${shapeGap.toFixed(2)} px off its shape`;
	run.check(seen >= WHOLE_SHARE && shapeGap <= SAME_PX, `${label}: its ${tag} shows whole, at its own shape`, detail);
	run.check(Math.min(width, height) >= MIN_SIDE_PX, `${label}: its ${tag} is big enough to look at`, detail);
}

/**
 * The top of an entry shows at the bottom of the window. Where its photo starts counts, not blank space above it.
 * @param {import("../lib/evidence.mjs").EvidenceRun} run
 * @param {ReturnType<typeof locateAllEntries>[number]} next
 * @param {string} label names the entry before it
 */
async function checkNextPeeks(run, next, label) {
	const top = await (next.entry.type === "file" ? next.element : mediaIn(next.element)).boundingBox();
	const peek = next.element.page().viewportSize().height - top.y;
	run.check(peek >= MIN_PEEK_PX, `${label}: the top of the next entry (${next.entry.type}) shows below it`, `${peek.toFixed(1)} px`);
}

/**
 * Goes down the feed in one window, stopping with each entry where the first one sits on load.
 * @param {import("../lib/drive.mjs").JourneyContext} context
 * @param {string} where a key of WINDOWS
 */
async function driveWindow({ baseUrl, run, openPage }, where) {
	const page = await openPage(WINDOWS[where]);
	// Nothing here needs what's inside the players, and they can be slow to load
	await page.goto(baseUrl, { waitUntil: "domcontentloaded" });
	const shown = locateAllEntries(page);
	const { y: firstTop } = await shown[0].element.boundingBox();
	const { height } = page.viewportSize();
	for (const [index, { entry, element }] of shown.entries()) {
		const label = `${where}, entry ${index + 1} (${entry.type}, ${entry.date})`;
		const end = await scrollToEntry(element, firstTop);
		run.check(end <= height, `${label}: ends inside the window`, `at ${end.toFixed(1)} of ${height} px`);
		if (entry.type !== "file") await checkMediaWhole(run, element, label);
		if (index + 1 < shown.length) await checkNextPeeks(run, shown[index + 1], label);
		else run.note(`${label}: the last entry, so none to show below it`);
	}
	await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
	await run.screenshotView(page, where.replaceAll(" ", "-"));
}

/** @param {import("../lib/drive.mjs").JourneyContext} context */
export async function screenFit(context) {
	const { run } = context;
	if (!run.check(ENTRY_COUNT > 0, "media.js has entries to show", `${ENTRY_COUNT} entries`)) return;
	if (ENTRY_COUNT < 2) run.note("media.js has one entry, so this run doesn't cover the next entry showing below");
	for (const where of Object.keys(WINDOWS)) await driveWindow(context, where);
}
