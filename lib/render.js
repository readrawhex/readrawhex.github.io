/**
 * Builds the feed's HTML at build time; add a media type by adding a function to `PAGE_RENDERERS`,
 * and a kind of gallery item by adding one to `GALLERY_SLIDES`.
 */
import { existsSync } from "node:fs";
import path from "node:path";
import Image, { generateHTML } from "@11ty/eleventy-img";
import { escapeHtml } from "./escape.js";
import { GALLERY_MAX_WINDOW_SHARE, GALLERY_RATIO_LIMITS, ORIGINALS_DIR, OUTPUT_DIR, VIDEO_RATIO } from "./site.js";
import { findPlayer } from "./video-embed.js";

/** Photo widths to generate: the feed column on 1x and 2x screens, plus the large click-through size. */
const PHOTO_WIDTHS = [640, 1280, 2560];

/** URL path the shrunk photos are served from (and their folder inside the output). */
const PHOTO_URL_PATH = "/media/";

/**
 * How wide photos display, so the browser picks a size: 40rem of content once the window fits the
 * name column plus the feed (46rem), otherwise about full width. Mirrors <main> in src/index.11ty.js.
 */
const PHOTO_SIZES = "(min-width: 46rem) 40rem, 100vw";

/** Muted text style shared by date headings, captions and descriptions. */
const MUTED_TEXT = "text-sm text-muted";

/**
 * Wraps content in a <figure>, adding a <figcaption> when a caption is given.
 * @param {string} contentHtml
 * @param {string} [caption]
 */
function figure(contentHtml, caption) {
	const captionHtml = caption ? `<figcaption class="${MUTED_TEXT}">${escapeHtml(caption)}</figcaption>` : "";
	return `<figure class="flex flex-col gap-1">${contentHtml}${captionHtml}</figure>`;
}

/**
 * A link that opens in a new tab.
 * @param {string} href
 * @param {string} innerHtml already-escaped link content
 * @param {string} [className]
 */
function newTabLink(href, innerHtml, className = "") {
	const classAttr = className ? ` class="${className}"` : "";
	return `<a href="${escapeHtml(href)}" target="_blank" rel="noopener"${classAttr}>${innerHtml}</a>`;
}

/**
 * Makes the WebP sizes of a photo from originals/ (reusing ones already made) and returns their details.
 * @param {string} src file name inside originals/
 */
async function shrinkPhoto(src) {
	const originalPath = path.join(ORIGINALS_DIR, src);
	if (!existsSync(originalPath)) {
		throw new Error(`media.js: photo "${src}" not found in ${ORIGINALS_DIR}/`);
	}
	return Image(originalPath, {
		widths: PHOTO_WIDTHS,
		formats: ["webp"],
		outputDir: path.join(OUTPUT_DIR, PHOTO_URL_PATH),
		urlPath: PHOTO_URL_PATH,
	});
}

/**
 * A photo in the best size for the screen, linked to its largest size, plus its shape.
 * @param {{src: string, alt?: string}} item `src` names a file in originals/
 * @param {string} imgClass
 * @returns {Promise<{html: string, ratio: number}>} `ratio` is width / height
 */
async function linkedPhoto(item, imgClass) {
	const sizes = await shrinkPhoto(item.src);
	const img = generateHTML(sizes, {
		alt: item.alt ?? "",
		sizes: PHOTO_SIZES,
		loading: "lazy",
		decoding: "async",
		class: imgClass,
	});
	const largest = sizes.webp.at(-1);
	return { html: newTabLink(largest.url, img), ratio: largest.width / largest.height };
}

/**
 * A photo at column width, in the best size for the screen, that opens the large size when clicked.
 * @param {{src: string, alt: string, caption?: string}} entry `src` names a file in originals/
 */
async function photo(entry) {
	return figure((await linkedPhoto(entry, "w-full")).html, entry.caption);
}

/**
 * An embedded player; a `pauseMessage` is kept on it for src/gallery.js to post when it scrolls away.
 * @param {string} src the player URL
 * @param {string} title names the player for screen readers
 * @param {string} className
 * @param {string} [pauseMessage]
 */
function playerFrame(src, title, className, pauseMessage) {
	const pauseAttr = pauseMessage ? ` data-pause-message="${escapeHtml(pauseMessage)}"` : "";
	// The explicit referrer policy is there because YouTube refuses to play embeds that send no referrer
	return `<iframe class="${className}" src="${escapeHtml(src)}"
		title="${escapeHtml(title)}" loading="lazy"
		allow="fullscreen; picture-in-picture; encrypted-media"
		referrerpolicy="strict-origin-when-cross-origin"${pauseAttr}></iframe>`;
}

/**
 * An embedded YouTube or Vimeo player; links that can't be embedded show as a plain link.
 * @param {{url: string, caption?: string}} entry
 */
function video(entry) {
	const player = findPlayer(entry.url);
	if (!player) return videoLink(entry);
	return figure(playerFrame(player.url, entry.caption ?? "video", "w-full aspect-video"), entry.caption);
}

/**
 * A link to a video's page that opens in a new tab.
 * @param {string} url
 */
function linkToVideo(url) {
	return newTabLink(url, escapeHtml(url), "underline");
}

/**
 * A video as a plain link: for hosts that can't be embedded, and in the feed, where readers strip players.
 * @param {{url: string, caption?: string}} entry
 */
function videoLink(entry) {
	return figure(linkToVideo(entry.url), entry.caption);
}

/**
 * A download card: title, optional description, and a link to the file or release page.
 * @param {{title: string, url: string, description?: string}} entry `url` may point into files/
 */
function file(entry) {
	const description = entry.description
		? `<p class="${MUTED_TEXT}">${escapeHtml(entry.description)}</p>`
		: "";
	return `<article class="flex flex-col gap-1 border border-line p-4">
		<h3 class="font-medium">${escapeHtml(entry.title)}</h3>
		${description}
		${newTabLink(entry.url, "download →", "text-sm underline")}
	</article>`;
}

/**
 * A gallery video: a player the page can pause, or a plain link if its host can't be embedded.
 * @param {{url: string}} item
 */
function galleryVideo(item) {
	const player = findPlayer(item.url);
	const html = player
		? playerFrame(player.controllableUrl, "video", "gallery-player", player.pauseMessage)
		: linkToVideo(item.url);
	return { html, ratio: VIDEO_RATIO };
}

/**
 * What a gallery can hold, keyed by item `type`: each returns the item fitted inside the box, and its shape
 * (width / height). Items take the fields of a photo or video entry, without a caption.
 */
const GALLERY_SLIDES = {
	photo: (item) => linkedPhoto(item, "gallery-photo"),
	video: galleryVideo,
};

/**
 * A gallery's items, once checked that there are some and that each is a type a gallery can hold.
 * @param {{date: string, items?: Array<{type: string}>}} entry
 * @throws on a gallery mistake in media.js, so it fails the build
 */
function galleryItems(entry) {
	if (!entry.items?.length) throw new Error(`media.js: the gallery dated ${entry.date} has no items`);
	const unknown = entry.items.find((item) => !Object.hasOwn(GALLERY_SLIDES, item.type));
	if (unknown) {
		const allowed = Object.keys(GALLERY_SLIDES).join(" or ");
		throw new Error(`media.js: unknown item type "${unknown.type}" in the gallery dated ${entry.date}; use ${allowed}`);
	}
	return entry.items;
}

/**
 * A gallery box's shape (width / height): its first item's, kept within GALLERY_RATIO_LIMITS.
 * @param {number} firstItemRatio
 */
function boxRatio(firstItemRatio) {
	return Math.min(Math.max(firstItemRatio, GALLERY_RATIO_LIMITS.min), GALLERY_RATIO_LIMITS.max);
}

/**
 * The box's size rules: its shape, and a height cap in svh so a phone's sliding address bar can't resize it.
 * @param {number} firstItemRatio
 */
function boxStyle(firstItemRatio) {
	return `aspect-ratio: ${boxRatio(firstItemRatio)}; max-height: ${GALLERY_MAX_WINDOW_SHARE * 100}svh`;
}

/**
 * One item's slide, labelled with its place in the gallery for screen readers.
 * @param {string} itemHtml the item fitted inside the box
 * @param {number} index
 * @param {number} count
 */
function gallerySlide(itemHtml, index, count) {
	return `<div class="gallery-slide" role="group" aria-roledescription="slide" aria-label="${index + 1} of ${count}">${itemHtml}</div>`;
}

/** SVG path data for the chevron on each arrow button. */
const CHEVRONS = { prev: "m15 6-6 6 6 6", next: "m9 6 6 6-6 6" };

/**
 * An arrow button over one edge of the box; it is disabled while there is no item that way.
 * @param {"prev" | "next"} direction
 * @param {string} label
 * @param {boolean} disabled
 */
function arrowButton(direction, label, disabled) {
	const disabledAttr = disabled ? " disabled" : "";
	const chevron = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${CHEVRONS[direction]}"/></svg>`;
	return `<button type="button" class="gallery-arrow gallery-${direction}" aria-label="${label}"${disabledAttr}>${chevron}</button>`;
}

/**
 * A row with a dot per item that jumps to it; the first is current, as a gallery starts there.
 * @param {number} count
 */
function galleryDots(count) {
	const dots = Array.from(
		{ length: count },
		(_, index) => `<button type="button" class="gallery-dot" aria-label="Item ${index + 1}" aria-current="${index === 0}"></button>`,
	);
	return `<div class="gallery-dots">${dots.join("")}</div>`;
}

/**
 * Several photos and videos in one box, swiped or clicked through, with a dot per item (see src/gallery.js).
 * @param {{date: string, items: Array<{type: "photo", src: string, alt: string} | {type: "video", url: string}>, caption?: string}} entry
 *   items show in order, and the box takes the first one's shape
 */
async function gallery(entry) {
	const items = galleryItems(entry);
	const slides = await Promise.all(items.map((item) => GALLERY_SLIDES[item.type](item)));
	const slidesHtml = slides.map((slide, index) => gallerySlide(slide.html, index, slides.length)).join("");
	const carousel = `<div class="gallery" role="region" aria-roledescription="carousel" aria-label="${escapeHtml(entry.caption || "gallery")}">
		<div class="gallery-box" style="${boxStyle(slides[0].ratio)}">
			<div class="gallery-track" tabindex="0">${slidesHtml}</div>
			${arrowButton("prev", "Previous", true)}${arrowButton("next", "Next", slides.length === 1)}
		</div>
		${galleryDots(slides.length)}
	</div>`;
	return figure(carousel, entry.caption);
}

/**
 * A gallery for feed readers: one figure holding each item's feed form in turn.
 * @param {{date: string, items: Array<{type: string}>, caption?: string}} entry fields as on `gallery`
 */
async function galleryFeed(entry) {
	return figure(await renderItems(galleryItems(entry), FEED_RENDERERS), entry.caption);
}

/** The renderer for each entry `type` on the page: takes an entry from media.js and returns HTML. */
const PAGE_RENDERERS = { photo, video, file, gallery };

/** The feed uses the page renderers, except videos become links because feed readers strip players. */
const FEED_RENDERERS = { ...PAGE_RENDERERS, video: videoLink, gallery: galleryFeed };

/**
 * Renders one entry with the renderer for its type.
 * @param {{type: string, date: string}} entry
 * @param {Record<string, Function>} renderers `PAGE_RENDERERS` or `FEED_RENDERERS`
 * @throws if the type has no renderer, so a typo fails the build
 */
async function renderEntry(entry, renderers) {
	if (!Object.hasOwn(renderers, entry.type)) {
		throw new Error(`media.js: unknown type "${entry.type}" on an entry dated ${entry.date}`);
	}
	return renderers[entry.type](entry);
}

/**
 * Renders a day's entries, or a gallery's items, one after another.
 * @param {Array<{type: string}>} items
 * @param {Record<string, Function>} renderers
 */
async function renderItems(items, renderers) {
	const parts = await Promise.all(items.map((entry) => renderEntry(entry, renderers)));
	return parts.join("\n");
}

/**
 * Renders one day on the page, a section links can point at: its entries with the date shown below them.
 * The date comes first in the HTML, so screen readers still hear it as the day's heading.
 * @param {{date: string, items: Array<{type: string, date: string}>}} day
 */
export async function renderPageDay(day) {
	return `<section id="${escapeHtml(day.date)}" class="flex flex-col gap-4">
		<h2 class="order-last ${MUTED_TEXT}">${escapeHtml(day.date)}</h2>
		${await renderItems(day.items, PAGE_RENDERERS)}
	</section>`;
}

/**
 * Renders one day's entries for the feed, without a heading: the feed entry's title is the date.
 * @param {{date: string, items: Array<{type: string, date: string}>}} day
 */
export function renderFeedDay(day) {
	return renderItems(day.items, FEED_RENDERERS);
}
