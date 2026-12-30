/** Checks more than one journey makes, and the page readings they share. */
import { VIDEO_RATIO } from "../lib/site-facts.mjs";

/** How far apart two sizes or positions may be, in CSS px, and still count as the same; layout keeps subpixels. */
export const SAME_PX = 1;

/** Most CSS px an entry that ran out of height may leave free under its date: the gap to the next day, and a strip of it. */
const MAX_SPARE_PX = 100;

/** Fewest CSS px of the next entry that must show for a visitor to notice it. */
export const MIN_PEEK_PX = 16;

/** What a figure or gallery item can show: a photo, a player, or a plain link to a video. */
const MEDIA_ELEMENTS = "img, iframe, a:not(:has(img))";

/**
 * The photo, player or plain link that a figure or gallery item shows; a gallery's is its first item's.
 * @param {import("playwright").Locator} holder
 */
export function mediaIn(holder) {
	return holder.locator(MEDIA_ELEMENTS).first();
}

/**
 * Where a photo, player or link sits in the window once it has loaded, and how far it is from its own shape.
 * @param {import("playwright").Locator} media
 */
export function readMedia(media) {
	return media.evaluate(async (el, videoRatio) => {
		// decode() settles once a lazy image has loaded, so its size is final
		if (el.tagName === "IMG") await el.decode().catch(() => {});
		const ownRatio = { IMG: () => el.naturalWidth / el.naturalHeight, IFRAME: () => videoRatio }[el.tagName];
		const { left, right, top, bottom, width, height } = el.getBoundingClientRect();
		// How far its height is from what its own shape gives at its width: 0 when whole, null for a link
		const shapeGap = ownRatio ? Math.abs(height - width / ownRatio()) : null;
		return { tag: el.tagName.toLowerCase(), left, right, top, bottom, width, height, shapeGap };
	}, VIDEO_RATIO);
}

/**
 * The room an entry has: the feed column's width, where the entry starts, and `spare`, the height left under it
 * and a date when it sits at the top of the page, where the first entry is on load unless a blurb is above it.
 * @param {import("playwright").Locator} element the entry
 */
export function readRoom(element) {
	return element.evaluate((entry) => {
		const rect = (el) => el.getBoundingClientRect();
		const main = entry.closest("main");
		const { paddingLeft, paddingRight } = getComputedStyle(main);
		// Not measured from the blurb, which moves down the page with the window while it stays in place
		const layout = main.parentElement;
		const pageTop = rect(layout).top + scrollY + parseFloat(getComputedStyle(layout).paddingTop);
		const day = entry.parentElement;
		// The date is all that shows below a day's last entry
		const dateHeight = rect(day).bottom - rect(day.lastElementChild).bottom;
		return {
			columnWidth: main.clientWidth - parseFloat(paddingLeft) - parseFloat(paddingRight),
			entryTop: rect(entry).top,
			spare: innerHeight - pageTop - rect(entry).height - dateHeight,
		};
	});
}

/** Whether an entry takes all the height the window allows, leaving only a strip. @param {{spare: number}} room */
export function usesAllHeight({ spare }) {
	return spare >= 0 && spare <= MAX_SPARE_PX;
}

/**
 * The photo or player is as wide as the feed column or, when the window is too short for that, runs down from the
 * top of an entry that uses all the height.
 * @param {import("../lib/evidence.mjs").EvidenceRun} run
 * @param {Awaited<ReturnType<typeof readMedia>>} media
 * @param {Awaited<ReturnType<typeof readRoom>>} room
 * @param {string} label
 */
export function checkFillsRoom(run, media, room, label) {
	const fillsWidth = Math.abs(media.width - room.columnWidth) <= SAME_PX;
	const fillsHeight = usesAllHeight(room) && Math.abs(media.top - room.entryTop) <= SAME_PX;
	const detail = `${media.width.toFixed(1)} of ${room.columnWidth} px wide, ${room.spare.toFixed(1)} px spare below`;
	run.check(fillsWidth || fillsHeight, `${label}: fills the feed column, or the window's height if that runs out first`, detail);
}

/**
 * The figure shows the entry's caption, or none when media.js gives none.
 * @param {import("../lib/evidence.mjs").EvidenceRun} run
 * @param {import("playwright").Locator} figure
 * @param {{caption?: string}} entry
 * @param {string} label names the entry in the check
 */
export async function checkCaption(run, figure, entry, label) {
	const shown = (await figure.locator("figcaption").allTextContents()).map((text) => text.trim());
	const expected = entry.caption ? [entry.caption] : [];
	const claim = entry.caption ? "shows its caption" : "shows no caption, as media.js gives none";
	run.check(shown.join("\n") === expected.join("\n"), `${label}: ${claim}`, shown.join(" | ") || "none");
}

/**
 * The largest size the browser could load for an image: its widest srcset candidate, or the image itself.
 * @param {import("playwright").Locator} img a loaded image
 * @returns {Promise<{url: string, width: number}>}
 */
export function largestSize(img) {
	return img.evaluate((el) => {
		if (!el.srcset) return { url: el.currentSrc, width: el.naturalWidth };
		const candidates = el.srcset.split(",").map((candidate) => {
			const [url, width] = candidate.trim().split(/\s+/);
			return { url: new URL(url, location.href).href, width: parseInt(width, 10) };
		});
		return candidates.reduce((best, candidate) => (candidate.width > best.width ? candidate : best));
	});
}

/**
 * Clicking the photo opens its largest size in a new tab.
 * @param {import("../lib/evidence.mjs").EvidenceRun} run
 * @param {import("playwright").Locator} img
 * @param {{url: string, width: number}} largest
 * @param {string} label
 * @param {string} shotName
 */
export async function checkClickThrough(run, img, largest, label, shotName) {
	const [tab] = await Promise.all([img.page().context().waitForEvent("page"), img.click()]);
	await tab.waitForLoadState();
	run.check(tab.url() === largest.url, `${label}: click opens the largest size in a new tab`, tab.url());
	const openedWidth = await tab.evaluate(() => document.images[0]?.naturalWidth ?? 0);
	run.check(openedWidth === largest.width, `${label}: new tab shows the full ${largest.width} px image`, `${openedWidth} px`);
	await run.screenshotPage(tab, `${shotName}-large`);
	await tab.close();
}
