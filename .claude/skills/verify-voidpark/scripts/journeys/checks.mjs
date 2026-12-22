/** Checks more than one journey makes, and the page readings they share. */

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
