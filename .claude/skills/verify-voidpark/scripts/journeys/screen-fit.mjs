/** Screen fit journey: in every window, each entry fits with the next one showing below, and its text lines up with it. */
import { DESKTOP_VIEWPORT, PHONE } from "../lib/browser.mjs";
import { ENTRY_COUNT, FIRST_ON_PAGE, locateAllEntries } from "../lib/site-facts.mjs";
import { mediaIn, MIN_PEEK_PX, readMedia, SAME_PX } from "./checks.mjs";

/** The windows to look at the feed in, named for the checks and screenshots. */
const WINDOWS = {
	"on a laptop": { viewport: DESKTOP_VIEWPORT },
	"on a short laptop": { viewport: { width: 1280, height: 500 } },
	"on a phone": PHONE,
	"on a phone on its side": { ...PHONE, viewport: { width: 844, height: 390 } },
};

/** Fewest CSS px a photo or player may shrink to on its shorter side and still be worth looking at. */
const MIN_SIDE_PX = 40;

/** Share of a photo or player that must be visible to count as whole; less than all of it, as layout keeps subpixels. */
const WHOLE_SHARE = 0.99;

/**
 * Scrolls an entry to where the page's content starts on load, or as near as the page's end allows.
 * @param {import("playwright").Locator} element
 * @param {number} pageTop
 * @returns {Promise<number>} where the entry ends in the window, counting the date below it when it is its day's last
 */
function scrollToEntry(element, pageTop) {
	return element.evaluate((entry, top) => {
		window.scrollTo({ top: entry.getBoundingClientRect().top + window.scrollY - top, behavior: "instant" });
		const lowest = entry.nextElementSibling ? entry : entry.parentElement.querySelector("h2");
		return lowest.getBoundingClientRect().bottom;
	}, pageTop);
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
 * Where an entry's content starts on the left, and where each line of text labelling it does: its caption, and the
 * date when it is its day's last. The text itself is measured, not the box around it.
 * @param {import("playwright").Locator} element
 * @param {import("playwright").Locator} content the photo, player, link or card
 */
async function readLeftEdges(element, content) {
	const { x } = await content.boundingBox();
	const labels = await element.evaluate((entry) => {
		const textLeft = (el) => {
			const range = document.createRange();
			range.selectNodeContents(el);
			return range.getBoundingClientRect().left;
		};
		const date = entry.nextElementSibling ? null : entry.parentElement.querySelector("h2");
		const found = Object.entries({ caption: entry.querySelector("figcaption"), date }).filter(([, el]) => el);
		return Object.fromEntries(found.map(([name, el]) => [name, textLeft(el)]));
	});
	return { contentLeft: x, labels };
}

/**
 * The caption and date under an entry start at the left edge of what they label.
 * @param {import("../lib/evidence.mjs").EvidenceRun} run
 * @param {import("playwright").Locator} element
 * @param {import("playwright").Locator} content
 * @param {string} label
 */
async function checkTextLinesUp(run, element, content, label) {
	const { contentLeft, labels } = await readLeftEdges(element, content);
	for (const [name, left] of Object.entries(labels)) {
		run.check(Math.abs(left - contentLeft) <= SAME_PX, `${label}: its ${name} lines up with its left edge`, `${left.toFixed(1)} px, content at ${contentLeft.toFixed(1)} px`);
	}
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
 * Goes down the feed in one window, stopping with each entry where the page's content starts on load.
 * @param {import("../lib/drive.mjs").JourneyContext} context
 * @param {string} where a key of WINDOWS
 */
async function driveWindow({ baseUrl, run, openPage }, where) {
	const page = await openPage(WINDOWS[where]);
	// Nothing here needs what's inside the players, and they can be slow to load
	await page.goto(baseUrl, { waitUntil: "domcontentloaded" });
	const shown = locateAllEntries(page);
	const { y: pageTop } = await page.locator(FIRST_ON_PAGE).boundingBox();
	const { height } = page.viewportSize();
	for (const [index, { entry, element }] of shown.entries()) {
		const label = `${where}, entry ${index + 1} (${entry.type}, ${entry.date})`;
		const end = await scrollToEntry(element, pageTop);
		run.check(end <= height, `${label}: ends inside the window`, `at ${end.toFixed(1)} of ${height} px`);
		if (entry.type !== "file") await checkMediaWhole(run, element, label);
		await checkTextLinesUp(run, element, entry.type === "file" ? element : mediaIn(element), label);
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
