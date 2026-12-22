/** Gallery controls for the markup lib/render.js builds: follows the item in view, jumps on clicks, pauses players left behind. */

/** Share of an item that must be inside the box for it to count as the one shown. */
const SHOWN_SHARE = 0.6;

/**
 * Smoothly scrolls a gallery's track to one of its items.
 * @param {HTMLElement} track
 * @param {number} index
 */
function scrollToItem(track, index) {
	const items = track.children;
	track.scrollTo({ left: items[index].offsetLeft - items[0].offsetLeft, behavior: "smooth" });
}

/**
 * Posts each player outside the shown item the message that pauses it, which the build wrote on it.
 * @param {HTMLElement[]} items
 * @param {number} shown
 */
function pauseOthers(items, shown) {
	const hidden = items.filter((_, index) => index !== shown);
	for (const player of hidden.flatMap((item) => [...item.querySelectorAll("iframe[data-pause-message]")])) {
		player.contentWindow?.postMessage(player.dataset.pauseMessage, new URL(player.src).origin);
	}
}

/**
 * Marks the shown item (for src/styles.css) and points the controls at it: its dot is current, and an arrow
 * with nothing beyond it is off.
 * @param {{items: HTMLElement[], dots: HTMLElement[], prev: HTMLButtonElement, next: HTMLButtonElement}} parts
 * @param {number} shown
 */
function markShown({ items, dots, prev, next }, shown) {
	items.forEach((item, index) => item.toggleAttribute("data-shown", index === shown));
	dots.forEach((dot, index) => dot.setAttribute("aria-current", String(index === shown)));
	const hadFocus = document.activeElement;
	prev.disabled = shown === 0;
	next.disabled = shown === items.length - 1;
	// A disabled button drops focus, so hand it to the other arrow to keep keyboard users in the gallery
	if (hadFocus === prev && prev.disabled) next.focus();
	if (hadFocus === next && next.disabled) prev.focus();
}

/**
 * Wires one gallery: its arrows and dots jump between items, and follow the item in view.
 * @param {HTMLElement} gallery
 */
function wireGallery(gallery) {
	const track = gallery.querySelector(".gallery-track");
	const parts = {
		items: [...track.children],
		dots: [...gallery.querySelectorAll(".gallery-dot")],
		prev: gallery.querySelector(".gallery-prev"),
		next: gallery.querySelector(".gallery-next"),
	};
	let shown = 0;
	markShown(parts, shown);
	const observer = new IntersectionObserver(
		(entries) => {
			for (const entry of entries) {
				const index = parts.items.indexOf(entry.target);
				if (entry.intersectionRatio < SHOWN_SHARE || index === shown) continue;
				shown = index;
				markShown(parts, shown);
				pauseOthers(parts.items, shown);
			}
		},
		{ root: track, threshold: SHOWN_SHARE },
	);
	parts.items.forEach((item) => observer.observe(item));
	parts.prev.addEventListener("click", () => scrollToItem(track, shown - 1));
	parts.next.addEventListener("click", () => scrollToItem(track, shown + 1));
	parts.dots.forEach((dot, index) => dot.addEventListener("click", () => scrollToItem(track, index)));
}

document.querySelectorAll(".gallery").forEach(wireGallery);
