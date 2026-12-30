/** Feed page journey: the vertical name column, and every day in media.js, newest first, with all its entries. */
import { DESKTOP_VIEWPORT, PHONE } from "../lib/browser.mjs";
import { DAYS_NEWEST_FIRST, ENTRY_COUNT, ENTRY_ELEMENTS, entriesOn, FIRST_ON_PAGE, SITE_TITLE } from "../lib/site-facts.mjs";

/** A window short enough that a feed of two or more photos scrolls, to see the name column stay put. */
const SHORT_VIEWPORT = { width: 1280, height: 400 };

/** Windows to check the name's place in: a laptop and a phone, which get different column widths. */
const NAME_VIEWPORTS = { "on a laptop": DESKTOP_VIEWPORT, "on a phone": PHONE.viewport };

/** How far off center the name may be, in CSS px, to allow for subpixel layout. */
const CENTERED_PX = 1;

/**
 * The tab title and name column show the site title, top to bottom, and the column stays put on scroll.
 * @param {import("playwright").Page} page
 * @param {import("../lib/evidence.mjs").EvidenceRun} run
 */
async function checkNameColumn(page, run) {
	const tabTitle = await page.title();
	run.check(tabTitle === SITE_TITLE, "tab title is the site title", tabTitle);
	const name = page.locator("header h1");
	const nameText = (await name.textContent())?.trim();
	run.check(nameText === SITE_TITLE, "name column shows the site title", nameText);
	const before = await name.boundingBox();
	run.check(before.height > before.width, "name runs top to bottom", `${Math.round(before.width)}×${Math.round(before.height)} px`);
	const scrolledBy = await page.evaluate(() => {
		window.scrollBy(0, window.innerHeight);
		return window.scrollY;
	});
	// An entry is never taller than the window, so a feed of one has nothing to scroll
	if (ENTRY_COUNT === 1 && scrolledBy === 0) return run.note("media.js has one entry, which fits the window, so this run doesn't cover the name column staying in place");
	if (!run.check(scrolledBy > 0, "feed is long enough to scroll in a short window", `scrolled ${scrolledBy} px`)) return;
	const after = await name.boundingBox();
	run.check(after.y === before.y, "name column stays in place while the feed scrolls", `top ${before.y} → ${after.y} px`);
}

/**
 * The name sits midway between the window's left edge and what is beside it, the blurb or the feed, at each window size.
 * @param {import("../lib/drive.mjs").JourneyContext} context
 */
async function checkNameCentered({ baseUrl, run, openPage }) {
	for (const [where, viewport] of Object.entries(NAME_VIEWPORTS)) {
		const page = await openPage({ viewport });
		await page.goto(baseUrl);
		const name = await page.locator("header h1").boundingBox();
		const content = await page.locator(FIRST_ON_PAGE).boundingBox();
		const entry = await page.locator(`main > section > ${ENTRY_ELEMENTS}`).first().boundingBox();
		const [left, right] = [name.x, content.x - (name.x + name.width)];
		run.check(Math.abs(left - right) <= CENTERED_PX, `${where}: name is centered between the window's edge and the content`, `${left} px left, ${right} px right`);
		run.note(`${where}: entries are ${entry.width} px wide in a ${viewport.width} px window`);
		await run.screenshotView(page, `name ${where}`.replaceAll(" ", "-"));
	}
}

/**
 * One section per day, newest first, each holding that day's entries with its date below them.
 * @param {import("playwright").Page} page
 * @param {import("../lib/evidence.mjs").EvidenceRun} run
 */
async function checkDays(page, run) {
	const shownDays = await page.locator("main > section").evaluateAll((sections) => sections.map((section) => section.id));
	run.check(shownDays.join() === DAYS_NEWEST_FIRST.join(), "shows every day in media.js, newest first", shownDays.join(", ") || "none");
	for (const date of DAYS_NEWEST_FIRST) {
		const section = page.locator(`main > section[id="${date}"]`);
		if (!run.check((await section.count()) === 1, `${date}: has a section`)) continue;
		const heading = (await section.locator("h2").textContent())?.trim();
		run.check(heading === date, `${date}: shows its date`, heading);
		const expected = entriesOn(date).length;
		const shown = await section.locator(`:scope > ${ENTRY_ELEMENTS}`).count();
		run.check(shown === expected, `${date}: shows each of its ${expected} entries`, `found ${shown}`);
		if (shown === 0) continue;
		const lastEntry = await section.locator(`:scope > ${ENTRY_ELEMENTS}`).last().boundingBox();
		const dateBox = await section.locator("h2").boundingBox();
		const gap = dateBox.y - (lastEntry.y + lastEntry.height);
		run.check(gap >= 0, `${date}: the date sits below the day's last entry`, `${gap.toFixed(1)} px below`);
	}
}

/**
 * A link to a day, the kind the Atom feed uses, lands on that day's section.
 * @param {import("playwright").Page} page
 * @param {import("../lib/evidence.mjs").EvidenceRun} run
 * @param {string} baseUrl
 */
async function checkDayLink(page, run, baseUrl) {
	const oldest = DAYS_NEWEST_FIRST.at(-1);
	await page.goto(`${baseUrl}/#${oldest}`);
	const target = await page.evaluate(() => document.querySelector(":target")?.id ?? null);
	run.check(target === oldest, `a link to /#${oldest} lands on that day`, `landed on ${target ?? "nothing"}`);
}

/** @param {import("../lib/drive.mjs").JourneyContext} context */
export async function feedPage(context) {
	const { baseUrl, run, openPage } = context;
	if (!run.check(DAYS_NEWEST_FIRST.length > 0, "media.js has entries to show", `${DAYS_NEWEST_FIRST.length} days`)) return;
	const page = await openPage({ viewport: SHORT_VIEWPORT });
	await page.goto(baseUrl);
	await run.screenshotPage(page, "feed-page");
	await checkNameColumn(page, run);
	await checkNameCentered(context);
	await checkDays(page, run);
	await checkDayLink(page, run, baseUrl);
}
