/** Galleries journey: a visitor clicks, keys and swipes through every gallery item while its box stays put. */
import {
	GALLERY_MAX_RATIO,
	locateEntries,
	photoRatio,
	PLAYER_HOSTS,
	playerFor,
	VIDEO_RATIO,
} from "../lib/site-facts.mjs";
import { checkClickThrough, largestSize } from "./checks.mjs";

/** An iPhone-sized touch screen; it has no hover, so the gallery should show no arrows. */
const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 };

/** Mouse windows from narrow to wide, on both sides of the width where the arrows move outside the box. */
const WINDOW_WIDTHS = [500, 767, 768, 799, 800, 1280];

/** How far apart two sizes or positions may be, in CSS px, and still count as the same; layout keeps subpixels. */
const SAME_PX = 1;

/** Frames the row must hold still before a click, key or swipe counts as finished. */
const STILL_FRAMES = 10;

/** A pause after scrolling to a control: Chrome sends an instant click to a player that was just at that spot. */
const AFTER_SCROLL_MS = 150;

/** A swipe's touch moves and the time between them: a quick flick of the thumb. */
const SWIPE_MOVES = 8;
const SWIPE_MOVE_MS = 16;

/** Stands in for every player page: it records each message the gallery posts it, for the pause check to read. */
const PLAYER_STUB = `<!DOCTYPE html><title>player stub</title>
<script>window.received = []; addEventListener("message", (event) => window.received.push(event.data));</script>`;

/** How to work out each gallery item type's shape (width / height) from media.js and originals/. */
const ITEM_RATIOS = {
	photo: (item) => photoRatio(item.src),
	video: () => VIDEO_RATIO,
};

/**
 * The shape the gallery box should have: its first item's, up to GALLERY_MAX_RATIO.
 * @param {{items: Array<{type: string}>}} entry
 */
async function expectedRatio(entry) {
	const [first] = entry.items;
	const ratio = await ITEM_RATIOS[first.type](first);
	return Math.min(ratio, GALLERY_MAX_RATIO);
}

/**
 * Serves every player host from PLAYER_STUB, so what the gallery posts can be read back without the network.
 * @param {import("playwright").Page} page
 */
function stubPlayers(page) {
	const isPlayer = (url) => PLAYER_HOSTS.some(({ playerHost }) => url.hostname === playerHost);
	return page.context().route(isPlayer, (route) => route.fulfill({ contentType: "text/html", body: PLAYER_STUB }));
}

/**
 * The parts of a gallery a visitor uses, found by their roles and labels.
 * @param {import("playwright").Locator} figure the gallery's entry
 */
function galleryParts(figure) {
	const carousel = figure.locator('[aria-roledescription="carousel"]');
	const slides = carousel.locator('[aria-roledescription="slide"]');
	return {
		figure,
		carousel,
		slides,
		scroller: slides.first().locator("xpath=.."),
		dots: carousel.locator("button[aria-current]"),
		prev: carousel.locator('button[aria-label="Previous"]'),
		next: carousel.locator('button[aria-label="Next"]'),
	};
}

/**
 * What a visitor sees of the gallery now: its box, the item lined up in it and whether that shows whole,
 * the current dot, and where the page below the gallery starts.
 * @param {ReturnType<typeof galleryParts>} gallery
 */
function readGallery(gallery) {
	return gallery.figure.evaluate(async (figure, videoRatio) => {
		const slides = [...figure.querySelectorAll('[aria-roledescription="slide"]')];
		const box = slides[0].parentElement.getBoundingClientRect();
		const shown = slides.findIndex((slide) => Math.abs(slide.getBoundingClientRect().left - box.left) < 1);
		const media = shown < 0 ? null : (slides[shown].querySelector("img, iframe") ?? slides[shown].querySelector("a"));
		// decode() settles once a lazy image has loaded, so its size is final
		if (media?.tagName === "IMG") await media.decode().catch(() => {});
		const ownRatio = { IMG: (el) => el.naturalWidth / el.naturalHeight, IFRAME: () => videoRatio }[media?.tagName];
		const rect = media?.getBoundingClientRect();
		const after = figure.nextElementSibling ?? figure.closest("section").nextElementSibling;
		const dots = [...figure.querySelectorAll("button[aria-current]")];
		return {
			box: { width: box.width, height: box.height },
			columnWidth: figure.getBoundingClientRect().width,
			shown,
			dotCount: dots.length,
			currentDot: dots.findIndex((dot) => dot.getAttribute("aria-current") === "true"),
			media: rect && {
				tag: media.tagName.toLowerCase(),
				edgeGaps: [rect.left - box.left, box.right - rect.right, rect.top - box.top, box.bottom - rect.bottom],
				// How far its height is from what its own shape gives at its width: 0 when shown whole
				shapeGap: ownRatio ? Math.abs(rect.height - rect.width / ownRatio(media)) : null,
			},
			followingY: after ? after.getBoundingClientRect().top + scrollY : document.documentElement.scrollHeight,
			pageY: scrollY,
		};
	}, VIDEO_RATIO);
}

/**
 * Waits until the gallery's row has stopped scrolling, so the page has caught up with a click, key or swipe.
 * @param {ReturnType<typeof galleryParts>} gallery
 */
function settle(gallery) {
	return gallery.scroller.evaluate(
		(scroller, stillFrames) =>
			new Promise((resolve) => {
				let last = scroller.scrollLeft;
				let still = 0;
				const tick = () => {
					still = scroller.scrollLeft === last ? still + 1 : 0;
					last = scroller.scrollLeft;
					if (still >= stillFrames) resolve();
					else requestAnimationFrame(tick);
				};
				requestAnimationFrame(tick);
			}),
		STILL_FRAMES,
	);
}

/**
 * Clicks an arrow or dot the way a person does: scroll to it, then click once the page is still.
 * @param {import("playwright").Locator} control
 */
async function clickControl(control) {
	await control.scrollIntoViewIfNeeded();
	await control.page().waitForTimeout(AFTER_SCROLL_MS);
	await control.click();
}

/**
 * The item's photo, player or link lies fully inside the box, and a photo or player shows at its own shape.
 * @param {import("../lib/evidence.mjs").EvidenceRun} run
 * @param {Awaited<ReturnType<typeof readGallery>>["media"]} media
 * @param {string} label
 */
function checkMediaWhole(run, media, label) {
	const inside = media?.edgeGaps.every((gap) => gap >= -SAME_PX);
	const gaps = media?.edgeGaps.map((gap) => gap.toFixed(1)).join(", ");
	if (!run.check(inside, `${label}: its ${media?.tag ?? "media"} lies fully inside the box`, gaps && `gaps left, right, top, bottom ${gaps} px`)) return;
	if (media.shapeGap === null) return;
	run.check(media.shapeGap <= SAME_PX, `${label}: it shows whole, at its own shape`, `${media.shapeGap.toFixed(2)} px off`);
}

/**
 * The gallery shows item `index` whole, with its dot current, and neither the box nor the page below has moved.
 * @param {import("../lib/evidence.mjs").EvidenceRun} run
 * @param {Awaited<ReturnType<typeof readGallery>>} start the reading before the first step
 * @param {Awaited<ReturnType<typeof readGallery>>} now the reading after this step
 * @param {number} index
 * @param {string} label names the gallery and the step
 */
function checkStep(run, start, now, index, label) {
	const at = `item ${now.shown + 1 || "none"} lined up, dot ${now.currentDot + 1 || "none"} current`;
	run.check(now.shown === index && now.currentDot === index, `${label}: shows item ${index + 1} with its dot current`, at);
	const still = Math.abs(now.box.height - start.box.height) <= SAME_PX && Math.abs(now.followingY - start.followingY) <= SAME_PX;
	const moves = `box ${start.box.height} → ${now.box.height} px tall, page below at ${start.followingY} → ${now.followingY} px`;
	run.check(still, `${label}: the box and the page below stay put`, moves);
	checkMediaWhole(run, now.media, label);
}

/**
 * The box has its first item's shape at the full width of the feed column, and that photo or player fills the width.
 * @param {import("../lib/evidence.mjs").EvidenceRun} run
 * @param {{items: Array<{type: string}>}} entry
 * @param {Awaited<ReturnType<typeof readGallery>>} start
 * @param {string} label
 */
async function checkBoxSize(run, entry, start, label) {
	const { box, columnWidth, media } = start;
	run.check(Math.abs(box.width - columnWidth) <= SAME_PX, `${label}: box is as wide as the feed column`, `${box.width} px in ${columnWidth} px`);
	const expected = columnWidth / (await expectedRatio(entry));
	run.check(Math.abs(box.height - expected) <= SAME_PX, `${label}: box has its first item's shape`, `${box.height} px tall for ${expected.toFixed(1)}`);
	if (media.tag === "a") return;
	const [left, right] = media.edgeGaps;
	run.check(Math.max(left, right) <= SAME_PX, `${label}: its first item fills the column's width`, `gaps left, right ${left}, ${right} px`);
}

/**
 * On a window with room for them, the arrows sit beside the box without covering it, and still inside the window.
 * @param {import("../lib/evidence.mjs").EvidenceRun} run
 * @param {ReturnType<typeof galleryParts>} gallery
 * @param {string} label
 */
async function checkArrowsBesideBox(run, gallery, label) {
	const [box, prev, next] = await Promise.all([gallery.scroller, gallery.prev, gallery.next].map((part) => part.boundingBox()));
	const gaps = [box.x - (prev.x + prev.width), next.x - (box.x + box.width)];
	const inWindow = prev.x >= 0 && next.x + next.width <= gallery.figure.page().viewportSize().width;
	run.check(gaps.every((gap) => gap >= 0) && inWindow, `${label}: arrows sit beside the box, not over it`, `${gaps.join(" and ")} px away`);
}

/**
 * The page never scrolls sideways, whether the arrows sit beside the box or over it.
 * @param {import("../lib/evidence.mjs").EvidenceRun} run
 * @param {import("playwright").Page} page
 */
async function checkNoSidewaysScroll(run, page) {
	for (const width of WINDOW_WIDTHS) {
		await page.setViewportSize({ width, height: page.viewportSize().height });
		const pageWidth = await page.evaluate(() => document.documentElement.scrollWidth);
		run.check(pageWidth <= width, `a ${width} px window doesn't scroll sideways`, `page ${pageWidth} px wide`);
	}
}

/**
 * Before any step: the box has the expected size, screen readers get the carousel's names, and the dots match the items.
 * @param {import("../lib/evidence.mjs").EvidenceRun} run
 * @param {ReturnType<typeof galleryParts>} gallery
 * @param {{caption?: string, items: Array<{type: string}>}} entry
 * @param {Awaited<ReturnType<typeof readGallery>>} start
 * @param {string} label
 */
async function checkStart(run, gallery, entry, start, label) {
	await checkBoxSize(run, entry, start, label);
	const name = entry.caption || "gallery";
	const regions = await gallery.figure.getByRole("region", { name, exact: true }).count();
	run.check(regions === 1, `${label}: screen readers get a carousel named "${name}"`, `${regions} found`);
	const count = entry.items.length;
	const named = await Promise.all(entry.items.map((_, index) => gallery.carousel.getByRole("group", { name: `${index + 1} of ${count}`, exact: true }).count()));
	run.check(named.every((found) => found === 1), `${label}: each item is a group named "N of ${count}"`, named.join(", "));
	run.check(start.dotCount === count, `${label}: one dot per item`, `${start.dotCount} dots for ${count} items`);
	checkStep(run, start, start, 0, `${label} at the start`);
	run.check(await gallery.prev.isHidden(), `${label}: Previous is hidden on the first item`);
}

/**
 * On a mouse screen the arrows stay out of the way until the visitor hovers the box. Beside a player they stay
 * up, as the page can't see the pointer over another site's player.
 * @param {import("../lib/evidence.mjs").EvidenceRun} run
 * @param {ReturnType<typeof galleryParts>} gallery
 * @param {{items: Array<{type: string, url?: string}>}} entry
 * @param {string} label
 */
async function checkArrowsOnHover(run, gallery, entry, label) {
	const opacity = async () => {
		// Wait out the fade so the reading is where it settles
		await gallery.next.evaluate((el) => Promise.all(el.getAnimations().map((animation) => animation.finished)));
		return gallery.next.evaluate((el) => getComputedStyle(el).opacity);
	};
	await gallery.figure.page().mouse.move(0, 0);
	const away = await opacity();
	await gallery.scroller.hover();
	const hovered = await opacity();
	const detail = `opacity ${away} away, ${hovered} hovered`;
	const [first] = entry.items;
	if (first.type === "video" && playerFor(first.url)) {
		run.check(away === "1" && hovered === "1", `${label}: Next stays shown beside the player`, detail);
	} else {
		run.check(away === "0" && hovered === "1", `${label}: Next shows only while the box is hovered`, detail);
	}
}

/**
 * Clicking Next reaches every item, and Next hides on the last one without taking keyboard focus with it.
 * @param {import("../lib/evidence.mjs").EvidenceRun} run
 * @param {ReturnType<typeof galleryParts>} gallery
 * @param {Awaited<ReturnType<typeof readGallery>>} start
 * @param {number} count
 * @param {string} label
 * @param {number} number the gallery's place on the page, for screenshot names
 */
async function checkNextReachesEveryItem(run, gallery, start, count, label, number) {
	for (let index = 1; index < count; index++) {
		await clickControl(gallery.next);
		await settle(gallery);
		checkStep(run, start, await readGallery(gallery), index, `${label}, Next to item ${index + 1}`);
		await run.screenshotView(gallery.figure.page(), `gallery-${number}-item-${index + 1}`);
	}
	run.check(await gallery.next.isHidden(), `${label}: Next is hidden on the last item`);
	const focusOnPrev = await gallery.prev.evaluate((el) => el === document.activeElement);
	run.check(focusOnPrev, `${label}: keyboard focus moves to Previous when Next hides`);
}

/**
 * A dot jumps straight to its item, and ArrowRight on the focused row moves one item.
 * @param {import("../lib/evidence.mjs").EvidenceRun} run
 * @param {ReturnType<typeof galleryParts>} gallery
 * @param {Awaited<ReturnType<typeof readGallery>>} start
 * @param {string} label
 */
async function checkDotAndArrowKey(run, gallery, start, label) {
	await clickControl(gallery.dots.first());
	await settle(gallery);
	checkStep(run, start, await readGallery(gallery), 0, `${label}, first dot`);
	run.check(await gallery.scroller.evaluate((el) => el.tabIndex >= 0), `${label}: the row can be reached with Tab`);
	await gallery.scroller.focus();
	await gallery.figure.page().keyboard.press("ArrowRight");
	await settle(gallery);
	checkStep(run, start, await readGallery(gallery), 1, `${label}, ArrowRight`);
}

/**
 * Clicking the gallery's first photo opens its largest size in a new tab.
 * @param {import("../lib/evidence.mjs").EvidenceRun} run
 * @param {ReturnType<typeof galleryParts>} gallery
 * @param {{items: Array<{type: string}>}} entry
 * @param {string} label
 * @param {number} number
 */
async function checkPhotoOpens(run, gallery, entry, label, number) {
	const index = entry.items.findIndex((item) => item.type === "photo");
	if (index < 0) return run.note(`${label}: no photo to click`);
	await clickControl(gallery.dots.nth(index));
	await settle(gallery);
	const img = gallery.slides.nth(index).locator("img");
	await img.evaluate((el) => el.decode());
	await checkClickThrough(run, img, await largestSize(img), `${label}, item ${index + 1}`, `gallery-${number}`);
}

/**
 * Moving off the gallery's first embedded video posts that player its host's pause message.
 * @param {import("../lib/evidence.mjs").EvidenceRun} run
 * @param {ReturnType<typeof galleryParts>} gallery
 * @param {{items: Array<{type: string, url?: string}>}} entry
 * @param {string} label
 */
async function checkPauseOnLeave(run, gallery, entry, label) {
	const index = entry.items.findIndex((item) => item.type === "video" && playerFor(item.url));
	if (index < 0) return run.note(`${label}: no embedded video to pause`);
	const host = playerFor(entry.items[index].url);
	await clickControl(gallery.dots.nth(index));
	await settle(gallery);
	const iframe = gallery.slides.nth(index).locator("iframe");
	const src = new URL(await iframe.getAttribute("src"));
	const apiOn = Object.entries(host.apiParams).every(([name, value]) => src.searchParams.get(name) === value);
	run.check(src.hostname === host.playerHost && apiOn, `${label}: video ${index + 1} embeds from ${host.playerHost} with its API on`, src.href);
	const frame = await (await iframe.elementHandle()).contentFrame();
	const loaded = await frame.waitForFunction(() => Array.isArray(window.received)).then(() => true, () => false);
	if (!run.check(loaded, `${label}: video ${index + 1}'s player loads once it is shown`)) return;
	await frame.evaluate(() => window.received.splice(0));
	const away = index + 1 < entry.items.length ? index + 1 : index - 1;
	await clickControl(gallery.dots.nth(away));
	await settle(gallery);
	const received = await frame.evaluate(() => window.received);
	run.check(received.includes(host.pauseMessage), `${label}: moving to item ${away + 1} tells video ${index + 1} to pause`, received.join(" | ") || "no messages");
}

/**
 * Drives one gallery with a mouse and keyboard, from its first item to its last and back.
 * @param {import("../lib/evidence.mjs").EvidenceRun} run
 * @param {ReturnType<typeof galleryParts>} gallery
 * @param {{caption?: string, items: Array<{type: string}>}} entry
 * @param {string} label
 * @param {number} number
 */
async function driveWithMouse(run, gallery, entry, label, number) {
	await gallery.figure.scrollIntoViewIfNeeded();
	const start = await readGallery(gallery);
	await checkStart(run, gallery, entry, start, label);
	await run.screenshotView(gallery.figure.page(), `gallery-${number}-item-1`);
	if (entry.items.length < 2) {
		run.check(await gallery.next.isHidden(), `${label}: Next is hidden, as there is only one item`);
		return;
	}
	await checkArrowsBesideBox(run, gallery, label);
	await checkArrowsOnHover(run, gallery, entry, label);
	await checkNextReachesEveryItem(run, gallery, start, entry.items.length, label, number);
	await checkDotAndArrowKey(run, gallery, start, label);
	await checkPhotoOpens(run, gallery, entry, label, number);
	await checkPauseOnLeave(run, gallery, entry, label);
}

/**
 * Swipes left across the box with a real touch gesture, sent through Chrome's DevTools protocol.
 * @param {ReturnType<typeof galleryParts>} gallery
 */
async function swipeLeft(gallery) {
	const page = gallery.figure.page();
	const box = await gallery.scroller.boundingBox();
	const y = box.y + box.height / 2;
	const [from, to] = [box.x + box.width * 0.8, box.x + box.width * 0.2];
	const cdp = await page.context().newCDPSession(page);
	const touch = (type, x) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: x === undefined ? [] : [{ x, y }] });
	await touch("touchStart", from);
	for (let move = 1; move <= SWIPE_MOVES; move++) {
		await page.waitForTimeout(SWIPE_MOVE_MS);
		await touch("touchMove", from + ((to - from) * move) / SWIPE_MOVES);
	}
	await touch("touchEnd");
	await cdp.detach();
}

/**
 * On a phone: no arrows, and one swipe moves one item without moving the box or scrolling the page.
 * @param {import("../lib/evidence.mjs").EvidenceRun} run
 * @param {ReturnType<typeof galleryParts>} gallery
 * @param {{items: Array<{type: string}>}} entry
 * @param {string} label
 * @param {number} number
 */
async function driveWithTouch(run, gallery, entry, label, number) {
	await gallery.figure.scrollIntoViewIfNeeded();
	const arrowsShown = (await gallery.prev.isVisible()) || (await gallery.next.isVisible());
	run.check(!arrowsShown, `${label} on a phone: shows no arrows`);
	const start = await readGallery(gallery);
	await checkBoxSize(run, entry, start, `${label} on a phone`);
	if (entry.items.length < 2) return run.note(`${label} on a phone: one item, nothing to swipe to`);
	await swipeLeft(gallery);
	await settle(gallery);
	const now = await readGallery(gallery);
	checkStep(run, start, now, 1, `${label} on a phone, swipe left`);
	run.check(now.pageY === start.pageY, `${label} on a phone: the swipe doesn't scroll the page`, `${start.pageY} → ${now.pageY} px`);
	await run.screenshotView(gallery.figure.page(), `gallery-${number}-phone`);
}

/**
 * How checks name a gallery: its place on the page and its caption, or its date when it has none.
 * @param {{caption?: string, date: string}} entry
 * @param {number} index
 */
function galleryLabel(entry, index) {
	return `gallery ${index + 1} (${entry.caption || entry.date})`;
}

/** @param {import("../lib/drive.mjs").JourneyContext} context */
export async function galleries({ baseUrl, run, openPage }) {
	const desktop = await openPage();
	await stubPlayers(desktop);
	await desktop.goto(baseUrl);
	const shown = locateEntries(desktop, "gallery");
	if (!run.check(shown.length > 0, "media.js has a gallery to drive", `${shown.length} galleries`)) return;
	for (const [index, { entry, element }] of shown.entries()) {
		await driveWithMouse(run, galleryParts(element), entry, galleryLabel(entry, index), index + 1);
	}
	await checkNoSidewaysScroll(run, desktop);
	const phone = await openPage(PHONE);
	await stubPlayers(phone);
	await phone.goto(baseUrl);
	for (const [index, { entry, element }] of locateEntries(phone, "gallery").entries()) {
		await driveWithTouch(run, galleryParts(element), entry, galleryLabel(entry, index), index + 1);
	}
}
