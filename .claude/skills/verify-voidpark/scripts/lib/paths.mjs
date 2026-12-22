/** Paths the verify-voidpark helpers share: the repo, its built site, and the .verify/ run folder. */
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ORIGINALS_DIR, OUTPUT_DIR } from "../../../../../lib/site.js";

/** The repo checkout these scripts live in. */
export const REPO_ROOT = fileURLToPath(new URL("../../../../../", import.meta.url));

/** The built site that GitHub Pages serves. */
export const DOCS_DIR = path.join(REPO_ROOT, OUTPUT_DIR);

/** The full-size photos the build shrinks; journeys read their true dimensions here. */
export const ORIGINALS_PATH = path.join(REPO_ROOT, ORIGINALS_DIR);

/** Gitignored folder holding everything verification runs leave behind. */
export const VERIFY_DIR = path.join(REPO_ROOT, ".verify");

/** The running server's pid, URL and log; cleanup deletes this folder. */
export const SERVER_DIR = path.join(VERIFY_DIR, "server");

/** One folder per drive run with screenshots and log.json; cleanup keeps it. */
export const EVIDENCE_DIR = path.join(VERIFY_DIR, "evidence");
