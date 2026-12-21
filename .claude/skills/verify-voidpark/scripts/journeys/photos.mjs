/** Photos journey: each photo loads sharp enough at column width, has its caption, and opens large when clicked. */
import { locateEntries } from "../lib/site-facts.mjs";
import { checkCaption } from "./checks.mjs";

/**
 * Scrolls a photo into view, waits for it to load, and reads what the browser shows.
 * @param {import("playwright").Locator} img
 */
async function readPhoto(img) {
	await img.scrollIntoViewIfNeeded();
	return img.evaluate(async (el) => {
		// decode() settles once the lazy image has loaded, and rejects if it can't load
		const loaded = await el.decode().then(() => true, () => false);
		const candidates = el.srcset
			? el.srcset.split(",").map((candidate) => {
				const [url, width] = candidate.trim().split(/\s+/);
				return { url: new URL(url, location.href).href, width: parseInt(width, 10) };
			})
			: [{ url: el.currentSrc, width: el.naturalWidth }];
		const main = el.closest("main");
		const mainStyle = getComputedStyle(main);
		return {
			loaded,
			alt: el.alt,
			currentSrc: el.currentSrc,
			naturalWidth: el.naturalWidth,
			shownWidth: el.getBoundingClientRect().width,
			columnWidth: main.clientWidth - parseFloat(mainStyle.paddingLeft) - parseFloat(mainStyle.paddingRight),
			pixelRatio: window.devicePixelRatio,
			largest: candidates.reduce((best, candidate) => (candidate.width > best.width ? candidate : best)),
		};
	});
}

/**
 * The photo loads, has its alt text, fills the column, and is sharp enough for the screen; returns what was read.
 * @param {import("../lib/evidence.mjs").EvidenceRun} run
 * @param {import("playwright").Locator} img
 * @param {{alt?: string}} entry
 * @param {string} label
 */
async function checkPhotoShows(run, img, entry, label) {
	const photo = await readPhoto(img);
	if (!run.check(photo.loaded, `${label}: loads`, photo.currentSrc)) return null;
	run.check(photo.alt === (entry.alt ?? ""), `${label}: alt text matches media.js`, photo.alt);
	run.check(Math.abs(photo.shownWidth - photo.columnWidth) < 1, `${label}: fills the feed column`, `${photo.shownWidth} of ${photo.columnWidth} px`);
	// Sharp means at least one image pixel per screen pixel, unless the largest size made is smaller
	const needed = Math.min(Math.ceil(photo.shownWidth * photo.pixelRatio), photo.largest.width);
	run.check(photo.naturalWidth >= needed, `${label}: browser picked a size sharp enough for the screen`, `${photo.naturalWidth} px wide for ${needed} px`);
	return photo;
}

/**
 * Clicking the photo opens its largest size in a new tab.
 * @param {import("../lib/evidence.mjs").EvidenceRun} run
 * @param {import("playwright").Locator} img
 * @param {{url: string, width: number}} largest
 * @param {string} label
 * @param {string} shotName
 */
async function checkClickThrough(run, img, largest, label, shotName) {
	const [tab] = await Promise.all([img.page().context().waitForEvent("page"), img.click()]);
	await tab.waitForLoadState();
	run.check(tab.url() === largest.url, `${label}: click opens the largest size in a new tab`, tab.url());
	const openedWidth = await tab.evaluate(() => document.images[0]?.naturalWidth ?? 0);
	run.check(openedWidth === largest.width, `${label}: new tab shows the full ${largest.width} px image`, `${openedWidth} px`);
	await run.screenshotPage(tab, `${shotName}-large`);
	await tab.close();
}

/** @param {import("../lib/drive.mjs").JourneyContext} context */
export async function photos({ baseUrl, run, openPage }) {
	const page = await openPage();
	await page.goto(baseUrl);
	const shown = locateEntries(page, "photo");
	if (!run.check(shown.length > 0, "media.js has a photo to drive", `${shown.length} photos`)) return;
	for (const [index, { entry, element }] of shown.entries()) {
		const label = `photo ${index + 1} (${entry.src})`;
		const img = element.locator("img");
		const photo = await checkPhotoShows(run, img, entry, label);
		if (!photo) continue;
		await run.screenshotElement(element, `photo-${index + 1}`);
		await checkCaption(run, element, entry, label);
		await checkClickThrough(run, img, photo.largest, label, `photo-${index + 1}`);
	}
}
