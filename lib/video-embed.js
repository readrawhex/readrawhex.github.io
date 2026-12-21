/** Turns a pasted video page link (YouTube, Vimeo) into the URL its embedded player needs, and how to pause it. */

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

/**
 * Supported hosts, tried in order. `playerUrl` returns a link's player URL, or null if it isn't this host's;
 * `apiParams` make the player take commands posted by the page, and `pauseMessage` is the one that pauses it.
 */
const VIDEO_HOSTS = [
	{ playerUrl: youtube, apiParams: { enablejsapi: "1" }, pauseMessage: '{"event":"command","func":"pauseVideo","args":[]}' },
	{ playerUrl: vimeo, apiParams: {}, pauseMessage: '{"method":"pause"}' },
];

/**
 * A URL with query parameters added.
 * @param {string} url
 * @param {Record<string, string>} params
 */
function withParams(url, params) {
	const result = new URL(url);
	for (const [name, value] of Object.entries(params)) result.searchParams.set(name, value);
	return result.href;
}

/**
 * Finds the embeddable player for a video page link; null if the link is invalid or its host isn't supported.
 * @param {string} pageUrl the link as copied from the browser
 * @returns {{url: string, controllableUrl: string, pauseMessage: string} | null} `controllableUrl` is the
 *   player with its API on, so the page can post it `pauseMessage`
 */
export function findPlayer(pageUrl) {
	let url;
	try {
		url = new URL(pageUrl);
	} catch {
		return null;
	}
	for (const host of VIDEO_HOSTS) {
		const playerUrl = host.playerUrl(url);
		if (playerUrl) {
			return { url: playerUrl, controllableUrl: withParams(playerUrl, host.apiParams), pauseMessage: host.pauseMessage };
		}
	}
	return null;
}
