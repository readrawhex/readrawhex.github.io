/** Every journey `drive` can run, keyed by the name used on the command line and in features/. */
import { atomFeed } from "./atom-feed.mjs";
import { blurb } from "./blurb.mjs";
import { darkMode } from "./dark-mode.mjs";
import { downloads } from "./downloads.mjs";
import { feedPage } from "./feed-page.mjs";
import { galleries } from "./galleries.mjs";
import { photos } from "./photos.mjs";
import { screenFit } from "./screen-fit.mjs";
import { videos } from "./videos.mjs";

/** @type {Record<string, (context: import("../lib/drive.mjs").JourneyContext) => Promise<void>>} */
export const JOURNEYS = {
	"feed-page": feedPage,
	blurb,
	"screen-fit": screenFit,
	photos,
	videos,
	galleries,
	downloads,
	"atom-feed": atomFeed,
	"dark-mode": darkMode,
};
