/** Records one drive run (checks, notes, screenshots, failed site requests) into its own evidence folder. */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { EVIDENCE_DIR } from "./paths.mjs";

/**
 * Whether an error came only from another site's script, such as a video player's; one with no stack counts as ours.
 * @param {Error} error
 * @param {string} siteOrigin
 */
function isForeignError(error, siteOrigin) {
	const stack = error.stack ?? "";
	return /https?:\/\//.test(stack) && !stack.includes(siteOrigin);
}

export class EvidenceRun {
	/**
	 * @param {string} journey the journey's name, used in the folder name
	 * @param {string} baseUrl the site under test; requests to it are watched for failures
	 */
	constructor(journey, baseUrl) {
		this.journey = journey;
		this.baseUrl = baseUrl;
		this.startedAt = new Date().toISOString();
		// Timestamp first so folders sort in run order; ":" and "." are swapped for portable names
		this.dir = path.join(EVIDENCE_DIR, `${this.startedAt.replace(/[:.]/g, "-")}-${journey}`);
		this.checks = [];
		this.notes = [];
		this.siteFailures = [];
	}

	/** Creates the evidence folder; call before anything is saved. */
	async start() {
		await mkdir(this.dir, { recursive: true });
	}

	/** Logs something observed that isn't a pass/fail claim. @param {string} text */
	note(text) {
		this.notes.push(text);
		console.log(`     ${text}`);
	}

	/**
	 * Records a claim about what the user would see, and whether it held; returns `passed`.
	 * @param {boolean} passed
	 * @param {string} claim
	 * @param {string} [detail] what was actually observed
	 */
	check(passed, claim, detail = "") {
		this.checks.push({ passed, claim, detail });
		console.log(`${passed ? "PASS" : "FAIL"} ${claim}${detail ? ` (${detail})` : ""}`);
		return passed;
	}

	/** Saves a full-page screenshot as <name>.png. @param {import("playwright").Page} page @param {string} name */
	async screenshotPage(page, name) {
		await page.screenshot({ path: path.join(this.dir, `${name}.png`), fullPage: true });
		this.note(`saved ${name}.png`);
	}

	/**
	 * Saves the window as it is as <name>.png; full-page and tall-element shots can reset a scrolled gallery.
	 * @param {import("playwright").Page} page
	 * @param {string} name
	 */
	async screenshotView(page, name) {
		await page.screenshot({ path: path.join(this.dir, `${name}.png`) });
		this.note(`saved ${name}.png`);
	}

	/** Saves a screenshot of one element as <name>.png. @param {import("playwright").Locator} element @param {string} name */
	async screenshotElement(element, name) {
		await element.screenshot({ path: path.join(this.dir, `${name}.png`) });
		this.note(`saved ${name}.png`);
	}

	/** Saves text (a fetched file, say) into the evidence folder. @param {string} fileName @param {string} text */
	async saveText(fileName, text) {
		await writeFile(path.join(this.dir, fileName), text);
		this.note(`saved ${fileName}`);
	}

	/** Records every failed or 4xx/5xx request to the site, and uncaught page errors. @param {import("playwright").Page} page */
	watchSiteRequests(page) {
		const isSite = (url) => url.startsWith(new URL(this.baseUrl).origin);
		page.on("response", (response) => {
			if (isSite(response.url()) && response.status() >= 400) this.siteFailures.push(`${response.status()} ${response.url()}`);
		});
		page.on("requestfailed", (request) => {
			// ERR_ABORTED is a lazy load cut off by the page closing, not a site error
			const error = request.failure()?.errorText ?? "failed";
			if (isSite(request.url()) && !error.includes("ERR_ABORTED")) this.siteFailures.push(`${error} ${request.url()}`);
		});
		page.on("pageerror", (error) => {
			if (isForeignError(error, new URL(this.baseUrl).origin)) this.note(`ignored an embedded page's own error: ${error.message}`);
			else this.siteFailures.push(`page error: ${error.message}`);
		});
	}

	/** Adds the request-failure check, writes log.json, and returns whether every check passed. */
	async finish() {
		this.check(this.siteFailures.length === 0, "every request to the site succeeded", this.siteFailures.join("; "));
		const passed = this.checks.every((check) => check.passed);
		const { journey, baseUrl, startedAt, checks, notes, siteFailures } = this;
		const log = { journey, baseUrl, startedAt, passed, checks, notes, siteFailures };
		await writeFile(path.join(this.dir, "log.json"), `${JSON.stringify(log, null, "\t")}\n`);
		console.log(`${passed ? "PASSED" : "FAILED"} ${journey}; evidence in ${this.dir}`);
		return passed;
	}
}
