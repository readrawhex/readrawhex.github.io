/** Eleventy build: renders src/ into docs/ (served by GitHub Pages), compiling Tailwind on the way. */
import { HtmlBasePlugin } from "@11ty/eleventy";
import tailwindcss from "@tailwindcss/postcss";
import postcss from "postcss";
import { OUTPUT_DIR } from "./lib/site.js";

/**
 * Makes src/*.css files templates whose output is the Tailwind-compiled CSS.
 * @param {import("@11ty/eleventy").UserConfig} eleventyConfig
 */
function addTailwind(eleventyConfig) {
	eleventyConfig.addTemplateFormats("css");
	eleventyConfig.addExtension("css", {
		outputFileExtension: "css",
		compile: async (inputContent, inputPath) => async () => {
			const result = await postcss([tailwindcss()]).process(inputContent, { from: inputPath });
			return result.css;
		},
	});
}

/** @param {import("@11ty/eleventy").UserConfig} eleventyConfig */
export default function (eleventyConfig) {
	addTailwind(eleventyConfig);
	// Provides the transformWithHtmlBase filter the feed uses to make its URLs absolute
	eleventyConfig.addPlugin(HtmlBasePlugin);
	// Copied as-is: the custom domain, the marker that turns off GitHub's Jekyll step, downloads, and the gallery script
	eleventyConfig.addPassthroughCopy({ CNAME: "CNAME", ".nojekyll": ".nojekyll", files: "files", "src/gallery.js": "gallery.js" });
	// These live outside src/, so tell the dev server to rebuild when they change
	eleventyConfig.addWatchTarget("media.js");
	eleventyConfig.addWatchTarget("lib/");
}

export const config = {
	dir: { input: "src", output: OUTPUT_DIR },
};
