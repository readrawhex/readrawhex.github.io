/** What the site shows: the blurb about you, then every piece in the feed. */

/**
 * Use backticks for blurb
 */
export const blurb = `miles dustin. applications engineer.
this is a dump of consumptive content I've made.
(software, photos, other things tbd)
`;

/**
 * Everything shown in the feed, one entry per piece, in any order: the page sorts newest day first.
 * Copy an example below to add one; each `type` is rendered by the function of that name in lib/render.js.
 */

/*
Examples (fields marked optional can be left out; `date` is always YYYY-MM-DD):

	// Photo: `src` is a file in originals/
	{
		date: "2026-01-31",
		type: "photo",
		src: "example.jpg",
		alt: "what the photo shows",
		caption: "shown under the photo", // optional
	},

	// Video: the YouTube or Vimeo page link; links to other sites show as a plain link
	{
		date: "2026-01-31",
		type: "video",
		url: "https://www.youtube.com/watch?v=VIDEO_ID", // or "https://vimeo.com/123456789"
		caption: "shown under the video", // optional
	},

	// File: `url` is a file in files/, or a full link such as a GitHub release
	{
		date: "2026-01-31",
		type: "file",
		title: "example file",
		url: "/files/example.txt",
		description: "shown under the title", // optional
	},

	// Gallery: photos and videos in one box, in this order; the first sets the box's shape
	{
		date: "2026-01-31",
		type: "gallery",
		items: [
			{ type: "photo", src: "example1.jpg", alt: "what the photo shows" },
			{ type: "video", url: "https://vimeo.com/123456789" },
		],
		caption: "shown under the gallery; items can't have their own", // optional
	},
*/
export default [
	{
		date: "2026-12-21",
		type: "gallery",
		items: [
			{ type: "photo", src: "curtain1.jpg", alt: "curtain" },
			{ type: "photo", src: "curtain2.jpg", alt: "curtain" },
			{ type: "photo", src: "curtain3.jpg", alt: "curtain" },
			{ type: "photo", src: "curtain4.jpg", alt: "curtain" },
			{ type: "photo", src: "curtain5.jpg", alt: "curtain" },
		]
	}
];
