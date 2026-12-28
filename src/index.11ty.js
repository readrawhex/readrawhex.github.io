/** The home page: the name column plus the media feed, grouped by day with the newest first. */
import media from "../media.js";
import { escapeHtml } from "../lib/escape.js";
import { groupByDay } from "../lib/feed.js";
import { renderPageDay } from "../lib/render.js";
import { FEED_PATH, SITE_TITLE } from "../lib/site.js";

export const data = { permalink: "/index.html" };

/** Renders the whole page; photos are shrunk along the way. */
export default async function render() {
	const days = await Promise.all(groupByDay(media).map(renderPageDay));
	const title = escapeHtml(SITE_TITLE);
	return `<!DOCTYPE html>
<html lang="en">
<head>
	<meta charset="utf-8">
	<meta name="viewport" content="width=device-width, initial-scale=1">
	<meta name="color-scheme" content="light dark">
	<title>${title}</title>
	<link rel="stylesheet" href="/styles.css">
	<link rel="alternate" type="application/atom+xml" title="${title}" href="${FEED_PATH}">
	<script src="/gallery.js" defer></script>
</head>
<body class="min-h-screen bg-page text-ink">
	<!-- Fixed name column: upright letters stacked top to bottom, as wide as the feed's left margin so they center in it -->
	<header class="fixed inset-y-0 left-0 flex w-8 justify-center py-page md:w-24">
		<h1 class="text-xs md:text-xl [writing-mode:vertical-rl] [text-orientation:upright]">${title}</h1>
	</header>

	<!-- Media feed; PHOTO_SIZES in lib/render.js mirrors this width (ml-8, max-w-160, pr-2) -->
	<main class="ml-8 box-content flex max-w-160 flex-col gap-days py-page pr-2 md:ml-24 md:pr-4">
		${days.join("\n")}
	</main>
</body>
</html>
`;
}
