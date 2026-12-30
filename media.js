/**
 * Everything shown in the feed, one entry per piece, in any order: the page sorts newest day first.
 * The fields each `type` takes are listed on its renderer in lib/render.js.
 */
export default [
	{
		date: "2026-12-29",
		type: "gallery",
		items: [
			{ type: "photo", src: "eyes1.jpg", alt: "eyes" },
			{ type: "photo", src: "eyes2.jpg", alt: "eyes" },
			{ type: "photo", src: "eyes3.jpg", alt: "eyes" },
			{ type: "photo", src: "eyes4.jpg", alt: "eyes" },
		],
		caption: "eyes see thru trash and captions"
	},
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
