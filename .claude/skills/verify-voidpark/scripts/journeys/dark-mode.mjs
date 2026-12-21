/** Dark mode journey: the page follows the system light/dark setting and stays readable in both. */
import { DAYS_NEWEST_FIRST } from "../lib/site-facts.mjs";

/** The WCAG AA minimum contrast for normal-size text. */
const MIN_CONTRAST = 4.5;

/** Relative luminance above which a background counts as light. */
const LIGHT_LUMINANCE = 0.5;

/** Text on the page to read against the background, keyed by how checks name it. */
const TEXT_SELECTORS = { "name column": "header h1", "date headings": "main h2" };

/**
 * WCAG relative luminance of a color.
 * @param {number[]} rgb red, green, blue, each 0–255
 */
function luminance(rgb) {
	const [r, g, b] = rgb.map((channel) => {
		const share = channel / 255;
		return share <= 0.03928 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
	});
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio between two colors, from 1 (none) to 21. @param {number[]} a @param {number[]} b */
function contrast(a, b) {
	const [lighter, darker] = [luminance(a), luminance(b)].sort((x, y) => y - x);
	return (lighter + 0.05) / (darker + 0.05);
}

/**
 * The computed background color and the color of each text in TEXT_SELECTORS, as [r, g, b].
 * @param {import("playwright").Page} page
 */
function readColors(page) {
	return page.evaluate((textSelectors) => {
		// A canvas turns any CSS color (rgb, oklch, …) into plain red, green and blue numbers
		const canvas = document.createElement("canvas").getContext("2d");
		const toRgb = (cssColor) => {
			canvas.clearRect(0, 0, 1, 1);
			canvas.fillStyle = cssColor;
			canvas.fillRect(0, 0, 1, 1);
			return [...canvas.getImageData(0, 0, 1, 1).data.slice(0, 3)];
		};
		const text = Object.fromEntries(
			Object.entries(textSelectors).map(([name, selector]) => [name, toRgb(getComputedStyle(document.querySelector(selector)).color)]),
		);
		return { background: toRgb(getComputedStyle(document.body).backgroundColor), text };
	}, TEXT_SELECTORS);
}

/**
 * Each text has enough contrast against the background.
 * @param {import("../lib/evidence.mjs").EvidenceRun} run
 * @param {string} scheme
 * @param {{background: number[], text: Record<string, number[]>}} colors
 */
function checkReadable(run, scheme, colors) {
	for (const [name, color] of Object.entries(colors.text)) {
		const ratio = contrast(color, colors.background);
		run.check(ratio >= MIN_CONTRAST, `${scheme} mode: ${name} readable against the background`, `contrast ${ratio.toFixed(2)}:1`);
	}
}

/** @param {import("../lib/drive.mjs").JourneyContext} context */
export async function darkMode({ baseUrl, run, openPage }) {
	if (!run.check(DAYS_NEWEST_FIRST.length > 0, "media.js has a day, so the page has date headings")) return;
	const colors = {};
	for (const scheme of ["light", "dark"]) {
		const page = await openPage({ colorScheme: scheme });
		await page.goto(baseUrl);
		await run.screenshotPage(page, scheme);
		colors[scheme] = await readColors(page);
		run.note(`${scheme} mode background rgb(${colors[scheme].background.join(", ")})`);
		checkReadable(run, scheme, colors[scheme]);
	}
	const [light, dark] = [colors.light.background, colors.dark.background].map(luminance);
	const detail = `luminance ${light.toFixed(2)} light, ${dark.toFixed(2)} dark`;
	run.check(light > LIGHT_LUMINANCE && dark <= LIGHT_LUMINANCE, "background is light in light mode and dark in dark mode", detail);
}
