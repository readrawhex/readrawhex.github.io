/** Checks more than one journey makes. */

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
