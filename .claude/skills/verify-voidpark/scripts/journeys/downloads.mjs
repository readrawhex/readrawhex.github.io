/** Downloads journey: each file card shows its title and description, and its link serves the right file. */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { REPO_ROOT } from "../lib/paths.mjs";
import { locateEntries } from "../lib/site-facts.mjs";

/**
 * The card shows the entry's title, and its description or none.
 * @param {import("../lib/evidence.mjs").EvidenceRun} run
 * @param {import("playwright").Locator} card
 * @param {{title: string, description?: string}} entry
 * @param {string} label
 */
async function checkCard(run, card, entry, label) {
	const title = (await card.locator("h3").textContent())?.trim();
	run.check(title === entry.title, `${label}: shows its title`, title);
	const description = (await card.locator("p").allTextContents()).map((text) => text.trim()).join(" | ");
	const claim = entry.description ? "shows its description" : "shows no description, as media.js gives none";
	run.check(description === (entry.description ?? ""), `${label}: ${claim}`, description || "none");
}

/**
 * The card's link goes where media.js says, opens in a new tab, and serves the file.
 * @param {import("../lib/evidence.mjs").EvidenceRun} run
 * @param {import("playwright").Locator} card
 * @param {{url: string}} entry
 * @param {string} baseUrl
 * @param {string} label
 */
async function checkLinkServesFile(run, card, entry, baseUrl, label) {
	const link = card.locator("a");
	const href = await link.getAttribute("href");
	run.check(href === entry.url, `${label}: links where media.js says`, href);
	run.check((await link.getAttribute("target")) === "_blank", `${label}: link opens in a new tab`);
	const target = new URL(href, baseUrl);
	const response = await card.page().request.get(target.href);
	if (!run.check(response.ok(), `${label}: link answers`, `${response.status()} ${target.href}`)) return;
	// An outside link (a GitHub release page) can only be checked for answering
	if (target.origin !== new URL(baseUrl).origin) return;
	// The build copies files/ to /files/ unchanged, so a local link's path is also its source path
	const sourcePath = path.join(REPO_ROOT, decodeURIComponent(target.pathname));
	const source = await readFile(sourcePath).catch(() => null);
	const same = source !== null && Buffer.compare(source, await response.body()) === 0;
	run.check(same, `${label}: serves the same bytes as ${path.relative(REPO_ROOT, sourcePath)}`, source ? "" : "no such file in the repo");
}

/** @param {import("../lib/drive.mjs").JourneyContext} context */
export async function downloads({ baseUrl, run, openPage }) {
	const page = await openPage();
	await page.goto(baseUrl);
	const shown = locateEntries(page, "file");
	if (!run.check(shown.length > 0, "media.js has a file to drive", `${shown.length} files`)) return;
	for (const [index, { entry, element }] of shown.entries()) {
		const label = `file ${index + 1} (${entry.title})`;
		await checkCard(run, element, entry, label);
		await checkLinkServesFile(run, element, entry, baseUrl, label);
		await run.screenshotElement(element, `file-${index + 1}`);
	}
}
