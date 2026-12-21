/** Runs one journey in Chrome against the served site and saves its evidence. */
import { JOURNEYS } from "../journeys/index.mjs";
import { DESKTOP_VIEWPORT, launchBrowser } from "./browser.mjs";
import { EvidenceRun } from "./evidence.mjs";

/** How long any click, wait or page load may take before it fails, so a missing element fails fast. */
const ACTION_TIMEOUT_MS = 10_000;

/**
 * What every journey function receives.
 * @typedef {object} JourneyContext
 * @property {string} baseUrl the served site, such as http://127.0.0.1:PORT
 * @property {EvidenceRun} run records the journey's checks, notes and screenshots
 * @property {(options?: import("playwright").BrowserContextOptions) => Promise<import("playwright").Page>} openPage
 *   opens a tab in a fresh browser profile (desktop viewport unless options say otherwise)
 */

/**
 * Opens a tab in its own profile, watching it and any tab it opens for failed site requests.
 * @param {import("playwright").Browser} browser
 * @param {EvidenceRun} run
 * @param {import("playwright").BrowserContextOptions} [options]
 */
async function openPage(browser, run, options = {}) {
	const context = await browser.newContext({ viewport: DESKTOP_VIEWPORT, ...options });
	context.setDefaultTimeout(ACTION_TIMEOUT_MS);
	const page = await context.newPage();
	run.watchSiteRequests(page);
	context.on("page", (popup) => run.watchSiteRequests(popup));
	return page;
}

/**
 * Drives the named journey and returns whether every check passed.
 * @param {string} name a key of JOURNEYS
 * @param {string} baseUrl
 */
export async function driveJourney(name, baseUrl) {
	if (!Object.hasOwn(JOURNEYS, name)) {
		throw new Error(`unknown journey "${name}"; choose one of: ${Object.keys(JOURNEYS).join(", ")}`);
	}
	const run = new EvidenceRun(name, baseUrl);
	await run.start();
	const browser = await launchBrowser();
	try {
		await JOURNEYS[name]({ baseUrl, run, openPage: (options) => openPage(browser, run, options) });
	} catch (error) {
		// Playwright errors carry a long call log after the first line; the log keeps only the reason
		run.check(false, "journey ran to the end", error.message.split("\n")[0]);
	} finally {
		await browser.close();
	}
	return run.finish();
}
