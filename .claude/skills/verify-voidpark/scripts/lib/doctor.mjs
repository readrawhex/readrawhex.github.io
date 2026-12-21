/** Read-only checks that answer "is this checkout's server worth driving?", printing ok or FAIL for each. */
import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { launchBrowser } from "./browser.mjs";
import { DOCS_DIR, REPO_ROOT } from "./paths.mjs";
import { runningServer } from "./server.mjs";

/** What the build reads (see eleventy.config.js); a change to any after the last build leaves docs/ stale. */
const BUILD_INPUTS = ["media.js", "src", "lib", "files", "eleventy.config.js", "CNAME"];

/** The built page whose age stands for the whole build. */
const BUILT_PAGE = path.join(DOCS_DIR, "index.html");

/**
 * Latest change time of a file, or of a folder and everything in it.
 * @param {string} entryPath
 */
async function newestChange(entryPath) {
	const info = await stat(entryPath);
	if (!info.isDirectory()) return info.mtimeMs;
	const children = await readdir(entryPath);
	const childTimes = await Promise.all(children.map((child) => newestChange(path.join(entryPath, child))));
	return Math.max(info.mtimeMs, ...childTimes);
}

/** Chrome starts under Playwright. */
async function checkChrome() {
	const browser = await launchBrowser();
	try {
		return `Chrome ${browser.version()}`;
	} finally {
		await browser.close();
	}
}

/** The built site is newer than every build input. */
async function checkBuildFresh() {
	const builtAt = (await stat(BUILT_PAGE).catch(() => null))?.mtimeMs;
	if (!builtAt) throw new Error(`${BUILT_PAGE} is missing; run launch`);
	for (const input of BUILD_INPUTS) {
		if ((await newestChange(path.join(REPO_ROOT, input))) > builtAt) throw new Error(`${input} changed after the last build; run launch`);
	}
	return `built ${new Date(builtAt).toLocaleString()}`;
}

/** The server this checkout started answers and serves this checkout's built page, byte for byte. */
async function checkServer() {
	const server = await runningServer();
	if (!server) throw new Error("no server started by this checkout; run launch");
	const response = await fetch(server.url);
	if (!response.ok) throw new Error(`${server.url} answered ${response.status}`);
	if ((await response.text()) !== (await readFile(BUILT_PAGE, "utf8"))) {
		throw new Error(`${server.url} serves a different page than ${BUILT_PAGE}`);
	}
	return `${server.url} (pid ${server.pid})`;
}

/** Each check returns a short detail when it holds and throws with the reason when it doesn't. */
const CHECKS = {
	"chrome launches": checkChrome,
	"build is current": checkBuildFresh,
	"server serves this checkout": checkServer,
};

/** Runs every check, printing one line each; returns whether all passed. */
export async function runDoctor() {
	let allPassed = true;
	for (const [name, check] of Object.entries(CHECKS)) {
		try {
			console.log(`ok   ${name}: ${await check()}`);
		} catch (error) {
			allPassed = false;
			console.log(`FAIL ${name}: ${error.message}`);
		}
	}
	return allPassed;
}
