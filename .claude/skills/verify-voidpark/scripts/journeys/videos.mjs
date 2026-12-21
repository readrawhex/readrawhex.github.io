/** Videos journey: YouTube and Vimeo links play in an embedded player; other links show as a plain link. */
import { locateEntries } from "../lib/site-facts.mjs";
import { checkCaption } from "./checks.mjs";

/**
 * Video sites whose links should embed, and the host each player must load from.
 * Written out here rather than taken from lib/video-embed.js, so a bug there shows up as a failure.
 */
const PLAYER_HOSTS = [
	{ pageHost: /^(www\.|m\.)?(youtube\.com|youtu\.be)$/, playerHost: "www.youtube-nocookie.com" },
	{ pageHost: /^(www\.)?vimeo\.com$/, playerHost: "player.vimeo.com" },
];

/**
 * The player host a video link should embed from, or null if it should show as a plain link.
 * @param {string} pageUrl
 */
function playerHostFor(pageUrl) {
	const host = URL.canParse(pageUrl) ? new URL(pageUrl).hostname : "";
	return PLAYER_HOSTS.find(({ pageHost }) => pageHost.test(host))?.playerHost ?? null;
}

/**
 * The figure holds one player, and it loads from the expected host once scrolled into view.
 * @param {import("../lib/evidence.mjs").EvidenceRun} run
 * @param {import("playwright").Locator} figure
 * @param {string} playerHost
 * @param {string} label
 */
async function checkPlayer(run, figure, playerHost, label) {
	const iframe = figure.locator("iframe");
	if (!run.check((await iframe.count()) === 1, `${label}: shows an embedded player`)) return;
	await iframe.scrollIntoViewIfNeeded();
	const frame = await (await iframe.elementHandle()).contentFrame();
	const reached = await frame.waitForURL((url) => url.hostname === playerHost).then(() => true, () => false);
	run.check(reached, `${label}: player loads from ${playerHost}`, frame.url());
}

/**
 * The figure links straight to the video's page.
 * @param {import("../lib/evidence.mjs").EvidenceRun} run
 * @param {import("playwright").Locator} figure
 * @param {{url: string}} entry
 * @param {string} label
 */
async function checkPlainLink(run, figure, entry, label) {
	const link = figure.locator("a");
	const href = (await link.count()) === 1 ? await link.getAttribute("href") : null;
	run.check(href === entry.url, `${label}: shows as a plain link to the video`, href ?? "no link");
}

/** @param {import("../lib/drive.mjs").JourneyContext} context */
export async function videos({ baseUrl, run, openPage }) {
	const page = await openPage();
	await page.goto(baseUrl);
	const shown = locateEntries(page, "video");
	if (!run.check(shown.length > 0, "media.js has a video to drive", `${shown.length} videos`)) return;
	for (const [index, { entry, element }] of shown.entries()) {
		const label = `video ${index + 1} (${entry.url})`;
		const playerHost = playerHostFor(entry.url);
		if (playerHost) await checkPlayer(run, element, playerHost, label);
		else await checkPlainLink(run, element, entry, label);
		await checkCaption(run, element, entry, label);
		await run.screenshotElement(element, `video-${index + 1}`);
	}
}
