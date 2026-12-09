/** Turns a pasted video page link (YouTube, Vimeo) into the URL its embedded player needs. */

/**
 * Returns the hostname without a leading "www." or "m." so host checks stay simple.
 * @param {URL} url
 */
function bareHost(url) {
	return url.hostname.replace(/^(www|m)\./, "");
}

/**
 * YouTube: youtube.com/watch?v=ID, youtu.be/ID, or youtube.com/shorts|live|embed/ID.
 * @param {URL} url
 * @returns {string | null} a privacy-friendly youtube-nocookie player URL, or null if not YouTube
 */
function youtube(url) {
	const host = bareHost(url);
	let id = null;
	if (host === "youtu.be") {
		id = url.pathname.split("/")[1];
	} else if (host === "youtube.com") {
		id = url.searchParams.get("v") ?? url.pathname.match(/^\/(?:shorts|live|embed)\/([^/]+)/)?.[1];
	}
	return id ? `https://www.youtube-nocookie.com/embed/${id}` : null;
}

/**
 * Vimeo: vimeo.com/ID, or vimeo.com/ID/HASH for unlisted videos.
 * @param {URL} url
 * @returns {string | null} a player.vimeo.com URL, or null if not Vimeo
 */
function vimeo(url) {
	if (bareHost(url) !== "vimeo.com") return null;
	const [, id, hash] = url.pathname.match(/^\/(\d+)(?:\/([0-9a-f]+))?/) ?? [];
	if (!id) return null;
	const playerUrl = `https://player.vimeo.com/video/${id}`;
	return hash ? `${playerUrl}?h=${hash}` : playerUrl;
}

/** Supported hosts, tried in order; add one by adding a function that returns a player URL or null. */
const VIDEO_HOSTS = [youtube, vimeo];

/**
 * Finds the embeddable player URL for a video page link.
 * @param {string} pageUrl the link as copied from the browser
 * @returns {string | null} the player URL, or null if the link is invalid or its host isn't supported
 */
export function toEmbedUrl(pageUrl) {
	let url;
	try {
		url = new URL(pageUrl);
	} catch {
		return null;
	}
	for (const host of VIDEO_HOSTS) {
		const playerUrl = host(url);
		if (playerUrl) return playerUrl;
	}
	return null;
}
