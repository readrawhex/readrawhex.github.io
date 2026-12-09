/** Builds the feed's HTML at build time; add a media type by adding a function to `PAGE_RENDERERS`. */
import { existsSync } from "node:fs";
import path from "node:path";
import Image, { generateHTML } from "@11ty/eleventy-img";
import { escapeHtml } from "./escape.js";
import { OUTPUT_DIR } from "./site.js";
import { toEmbedUrl } from "./video-embed.js";

/** Folder of full-size photos; a photo entry's `src` names a file in here. */
const ORIGINALS_DIR = "originals";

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
 * A photo at column width, in the best size for the screen, that opens the large size when clicked.
 * @param {{src: string, alt: string, caption?: string}} entry `src` names a file in originals/
 */
async function photo(entry) {
	const sizes = await shrinkPhoto(entry.src);
	const img = generateHTML(sizes, {
		alt: entry.alt ?? "",
		sizes: PHOTO_SIZES,
		loading: "lazy",
		decoding: "async",
		class: "w-full",
	});
	return figure(newTabLink(sizes.webp.at(-1).url, img), entry.caption);
}

/**
 * An embedded YouTube or Vimeo player; links that can't be embedded show as a plain link.
 * @param {{url: string, caption?: string}} entry
 */
function video(entry) {
	const embedUrl = toEmbedUrl(entry.url);
	if (!embedUrl) return videoLink(entry);
	// The explicit referrer policy is there because YouTube refuses to play embeds that send no referrer
	const player = `<iframe class="w-full aspect-video" src="${escapeHtml(embedUrl)}"
		title="${escapeHtml(entry.caption ?? "video")}" loading="lazy"
		allow="fullscreen; picture-in-picture; encrypted-media"
		referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
	return figure(player, entry.caption);
}

/**
 * A video as a plain link: for hosts that can't be embedded, and in the feed, where readers strip players.
 * @param {{url: string, caption?: string}} entry
 */
function videoLink(entry) {
	return figure(newTabLink(entry.url, escapeHtml(entry.url), "underline"), entry.caption);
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

/** The renderer for each entry `type` on the page: takes an entry from media.js and returns HTML. */
const PAGE_RENDERERS = { photo, video, file };

/** The feed uses the page renderers, except videos become links because feed readers strip players. */
const FEED_RENDERERS = { ...PAGE_RENDERERS, video: videoLink };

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
 * Renders a day's entries one after another.
 * @param {Array<{type: string, date: string}>} items
 * @param {Record<string, Function>} renderers
 */
async function renderItems(items, renderers) {
	const parts = await Promise.all(items.map((entry) => renderEntry(entry, renderers)));
	return parts.join("\n");
}

/**
 * Renders one day on the page: a date heading, which is also the day's link anchor, then its entries.
 * @param {{date: string, items: Array<{type: string, date: string}>}} day
 */
export async function renderPageDay(day) {
	return `<section id="${escapeHtml(day.date)}" class="flex flex-col gap-4">
		<h2 class="${MUTED_TEXT}">${escapeHtml(day.date)}</h2>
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
