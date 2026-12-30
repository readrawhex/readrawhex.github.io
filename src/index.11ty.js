/** The home page: the name column, the blurb, and the media feed, grouped by day with the newest first. */
import media, { blurb } from "../media.js";
import { escapeHtml } from "../lib/escape.js";
import { groupByDay } from "../lib/feed.js";
import { renderBlurb, renderPageDay } from "../lib/render.js";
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
		<h1 class="text-xs [writing-mode:vertical-rl] [text-orientation:upright]">${title}</h1>
	</header>

	<!-- The blurb above the feed, or to its left once the window fits both; PHOTO_SIZES in lib/render.js mirrors the feed's width -->
	<div class="ml-8 flex flex-col gap-days py-page pr-2 md:ml-24 md:pr-4 beside:flex-row beside:gap-gutter beside:pr-gutter">
		${renderBlurb(blurb)}
		<main class="flex w-full max-w-feed shrink-0 flex-col gap-days">
			${days.join("\n")}
		</main>
	</div>
</body>
</html>
`;
}
