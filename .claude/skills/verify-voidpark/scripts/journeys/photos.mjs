/** Photos journey: each photo loads sharp enough for its size, has its caption, and opens large when clicked. */
import { locateEntries } from "../lib/site-facts.mjs";
import { checkCaption, checkClickThrough, checkFillsRoom, largestSize, readMedia, readRoom } from "./checks.mjs";

/**
 * Scrolls a photo into view, waits for it to load, and reads what the browser shows.
 * @param {import("playwright").Locator} img
 */
async function readPhoto(img) {
	await img.scrollIntoViewIfNeeded();
	const shown = await img.evaluate(async (el) => {
		// decode() settles once the lazy image has loaded, and rejects if it can't load
		const loaded = await el.decode().then(() => true, () => false);
		return {
			loaded,
			alt: el.alt,
			currentSrc: el.currentSrc,
			naturalWidth: el.naturalWidth,
			pixelRatio: window.devicePixelRatio,
		};
	});
	return { ...shown, box: await readMedia(img), largest: await largestSize(img) };
}

/**
 * The photo loads, has its alt text, fills the room it has, and is sharp enough for the screen; returns what was read.
 * @param {import("../lib/evidence.mjs").EvidenceRun} run
 * @param {import("playwright").Locator} figure
 * @param {{alt?: string}} entry
 * @param {string} label
 */
async function checkPhotoShows(run, figure, entry, label) {
	const photo = await readPhoto(figure.locator("img"));
	if (!run.check(photo.loaded, `${label}: loads`, photo.currentSrc)) return null;
	run.check(photo.alt === (entry.alt ?? ""), `${label}: alt text matches media.js`, photo.alt);
	checkFillsRoom(run, photo.box, await readRoom(figure), label);
	// Sharp means at least one image pixel per screen pixel, unless the largest size made is smaller
	const needed = Math.min(Math.ceil(photo.box.width * photo.pixelRatio), photo.largest.width);
	run.check(photo.naturalWidth >= needed, `${label}: browser picked a size sharp enough for the screen`, `${photo.naturalWidth} px wide for ${needed} px`);
	return photo;
}

/** @param {import("../lib/drive.mjs").JourneyContext} context */
export async function photos({ baseUrl, run, openPage }) {
	const page = await openPage();
	await page.goto(baseUrl);
	const shown = locateEntries(page, "photo");
	if (!run.check(shown.length > 0, "media.js has a photo to drive", `${shown.length} photos`)) return;
	for (const [index, { entry, element }] of shown.entries()) {
		const label = `photo ${index + 1} (${entry.src})`;
		const photo = await checkPhotoShows(run, element, entry, label);
		if (!photo) continue;
		await run.screenshotElement(element, `photo-${index + 1}`);
		await checkCaption(run, element, entry, label);
		await checkClickThrough(run, element.locator("img"), photo.largest, label, `photo-${index + 1}`);
	}
}
