/** Builds the feed's DOM; add a media type by adding a function to `RENDERERS`. */
import { toEmbedUrl } from "./video-embed.js";

/** Muted text style shared by date headings, captions and descriptions. */
const MUTED_TEXT = "text-sm text-muted";

/**
 * Creates an element with optional classes and text.
 * @param {string} tag
 * @param {string} [className]
 * @param {string} [text] set as textContent, so it is never parsed as HTML
 */
function el(tag, className = "", text = "") {
	const node = document.createElement(tag);
	if (className) node.className = className;
	if (text) node.textContent = text;
	return node;
}

/**
 * Creates a link that opens in a new tab.
 * @param {string} href
 * @param {string} [className]
 * @param {string} [text]
 */
function newTabLink(href, className, text) {
	const link = el("a", className, text);
	link.href = href;
	link.target = "_blank";
	link.rel = "noopener";
	return link;
}

/**
 * Wraps content in a <figure>, adding a <figcaption> when a caption is given.
 * @param {HTMLElement} content
 * @param {string} [caption]
 */
function figure(content, caption) {
	const wrapper = el("figure", "flex flex-col gap-1");
	wrapper.append(content);
	if (caption) wrapper.append(el("figcaption", MUTED_TEXT, caption));
	return wrapper;
}

/**
 * A photo at column width that opens the full-size file when clicked.
 * @param {{src: string, alt: string, caption?: string}} entry
 */
function photo(entry) {
	const img = el("img", "w-full");
	img.src = entry.src;
	img.alt = entry.alt ?? "";
	img.loading = "lazy";
	const link = newTabLink(entry.src);
	link.append(img);
	return figure(link, entry.caption);
}

/**
 * An embedded YouTube or Vimeo player; links that can't be embedded show as a plain link.
 * @param {{url: string, caption?: string}} entry
 */
function video(entry) {
	const embedUrl = toEmbedUrl(entry.url);
	if (!embedUrl) return figure(newTabLink(entry.url, "underline", entry.url), entry.caption);

	const player = el("iframe", "w-full aspect-video");
	player.src = embedUrl;
	player.title = entry.caption ?? "video";
	player.loading = "lazy";
	player.allow = "fullscreen; picture-in-picture; encrypted-media";
	// YouTube refuses to play embeds that send no referrer
	player.referrerPolicy = "strict-origin-when-cross-origin";
	return figure(player, entry.caption);
}

/**
 * A download card: title, optional description, and a link to the file or release page.
 * @param {{title: string, url: string, description?: string}} entry
 */
function file(entry) {
	const card = el("article", "flex flex-col gap-1 border border-line p-4");
	card.append(el("h3", "font-medium", entry.title));
	if (entry.description) card.append(el("p", MUTED_TEXT, entry.description));
	card.append(newTabLink(entry.url, "text-sm underline", "download →"));
	return card;
}

/** The renderer for each entry `type`: takes an entry from media.js and returns its element. */
const RENDERERS = { photo, video, file };

/**
 * Renders one entry with the renderer for its type.
 * @param {{type: string}} entry
 * @returns {HTMLElement | null} the element, or null (with a console warning) for an unknown type
 */
export function renderEntry(entry) {
	if (!Object.hasOwn(RENDERERS, entry.type)) {
		console.warn(`media.js: unknown type "${entry.type}"`, entry);
		return null;
	}
	return RENDERERS[entry.type](entry);
}

/**
 * Renders one day of the feed: its date heading followed by that day's entries.
 * @param {{date: string, items: Array<{type: string}>}} day
 */
export function renderDay(day) {
	const section = el("section", "flex flex-col gap-4");
	section.append(el("h2", MUTED_TEXT, day.date));
	section.append(...day.items.map((entry) => renderEntry(entry)).filter(Boolean));
	return section;
}
