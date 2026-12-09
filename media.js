/**
 * Everything shown in the feed, one entry per piece, in any order: the page sorts newest day first.
 * The fields each `type` takes are listed on its renderer in js/renderers.js.
 */
export default [
	// Example entries: replace these with your own.
	{
		date: "2026-12-08",
		type: "photo",
		src: "media/example.svg",
		alt: "grey placeholder image",
		caption: "an example photo",
	},
	{
		date: "2026-12-08",
		type: "video",
		url: "https://vimeo.com/76979871",
		caption: "an example video",
	},
	{
		date: "2026-12-01",
		type: "file",
		title: "example file",
		url: "README.md",
		description: "the site's readme, standing in for a release or a pdf",
	},
];
