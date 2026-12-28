/** How verification launches its browser: the installed Google Chrome, driven by Playwright. */
import { chromium } from "playwright";

/** Playwright's name for the installed Google Chrome, so no browser download is needed. */
const BROWSER_CHANNEL = "chrome";

/** The window size journeys use unless they ask for another: a typical laptop screen. */
export const DESKTOP_VIEWPORT = { width: 1280, height: 800 };

/**
 * An iPhone-sized touch screen, which has no hover. It keeps the default 1x scale, because Chrome loses swipes that
 * start on a player when it only emulates a denser screen.
 */
export const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };

/** Launches headless Chrome; the caller closes it. */
export function launchBrowser() {
	return chromium.launch({ channel: BROWSER_CHANNEL });
}
