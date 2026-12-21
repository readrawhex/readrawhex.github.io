#!/usr/bin/env node
/** Verifies the void park site the way a visitor sees it: launch, doctor, drive <journey>, cleanup. See ../SKILL.md. */
import { spawnSync } from "node:child_process";
import { JOURNEYS } from "./journeys/index.mjs";
import { runDoctor } from "./lib/doctor.mjs";
import { driveJourney } from "./lib/drive.mjs";
import { EVIDENCE_DIR, REPO_ROOT } from "./lib/paths.mjs";
import { runningServer, SERVER_LOG, startServer, stopServer } from "./lib/server.mjs";

/** Builds the site into docs/ with the repo's own build command; throws if the build fails. */
function buildSite() {
	const { status } = spawnSync("npm", ["run", "build"], { cwd: REPO_ROOT, stdio: "inherit" });
	if (status !== 0) throw new Error(`npm run build failed (exit ${status})`);
}

/** Builds the site and starts the server if it isn't running, ending with a READY line. */
async function launch() {
	buildSite();
	const { url, pid } = await startServer();
	const response = await fetch(url);
	if (!response.ok) throw new Error(`${url} answered ${response.status} instead of the page`);
	console.log(`READY ${url} (server pid ${pid}, log ${SERVER_LOG})`);
}

/** Prints the health checks; exits 1 if any fail. */
async function doctor() {
	if (!(await runDoctor())) process.exitCode = 1;
}

/** Drives one journey against this checkout's server; exits 1 if any check fails. @param {string} journey */
async function drive(journey) {
	const server = await runningServer();
	if (!server) throw new Error("no server running for this checkout; run launch first");
	if (!(await driveJourney(journey, server.url))) process.exitCode = 1;
}

/** Stops the server this checkout started; evidence stays. */
async function cleanup() {
	const stopped = await stopServer();
	console.log(stopped ? `stopped server pid ${stopped.pid}` : "no server was running");
	console.log(`evidence kept in ${EVIDENCE_DIR}`);
}

const COMMANDS = { launch, doctor, drive, cleanup };
const USAGE = `usage: verify.mjs ${Object.keys(COMMANDS).join(" | ")}\ndrive journeys: ${Object.keys(JOURNEYS).join(", ")}`;

const [command, ...args] = process.argv.slice(2);
if (!Object.hasOwn(COMMANDS, command)) {
	console.error(USAGE);
	process.exit(2);
}
try {
	await COMMANDS[command](...args);
} catch (error) {
	console.error(`error: ${error.message}`);
	process.exitCode = 1;
}
