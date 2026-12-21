/** Starts, finds and stops the background static server that serves docs/ for verification. */
import { spawn, spawnSync } from "node:child_process";
import { mkdir, open, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { DOCS_DIR, SERVER_DIR } from "./paths.mjs";

const PID_FILE = path.join(SERVER_DIR, "pid");
const URL_FILE = path.join(SERVER_DIR, "url");
export const SERVER_LOG = path.join(SERVER_DIR, "server.log");
const STATIC_SERVER = fileURLToPath(new URL("./static-server.mjs", import.meta.url));

/** How long to wait for the server to print its READY line, or to exit when stopped. */
const WAIT_MS = 5000;
const POLL_MS = 100;

/**
 * True if pid is a live process running our static server, so a reused pid is never mistaken for it.
 * @param {number} pid
 */
function isOurServer(pid) {
	const { stdout } = spawnSync("ps", ["-p", String(pid), "-o", "args="], { encoding: "utf8" });
	return stdout.includes(STATIC_SERVER);
}

/** The server this checkout started, as {pid, url}, or null if none is running. */
export async function runningServer() {
	const pid = Number(await readFile(PID_FILE, "utf8").catch(() => ""));
	const url = (await readFile(URL_FILE, "utf8").catch(() => "")).trim();
	return pid && url && isOurServer(pid) ? { pid, url } : null;
}

/** Waits for the "READY <url>" line in the server log and returns the URL. */
async function waitForReadyLine() {
	for (let waited = 0; waited < WAIT_MS; waited += POLL_MS) {
		const match = (await readFile(SERVER_LOG, "utf8")).match(/^READY (\S+)$/m);
		if (match) return match[1];
		await sleep(POLL_MS);
	}
	throw new Error(`server printed no READY line within ${WAIT_MS} ms; see ${SERVER_LOG}`);
}

/** Starts the server in the background unless one is already running; returns {pid, url}. */
export async function startServer() {
	const existing = await runningServer();
	if (existing) return existing;
	await mkdir(SERVER_DIR, { recursive: true });
	const log = await open(SERVER_LOG, "w");
	// Detached with its output in the log, so it outlives this process and the shell that ran it
	const child = spawn(process.execPath, [STATIC_SERVER, DOCS_DIR], { detached: true, stdio: ["ignore", log.fd, log.fd] });
	child.unref();
	await log.close();
	const url = await waitForReadyLine();
	await writeFile(PID_FILE, String(child.pid));
	await writeFile(URL_FILE, url);
	return { pid: child.pid, url };
}

/** Stops the server this checkout started, if any, and deletes its state; returns what was stopped. */
export async function stopServer() {
	const server = await runningServer();
	if (server) {
		process.kill(server.pid, "SIGTERM");
		for (let waited = 0; isOurServer(server.pid) && waited < WAIT_MS; waited += POLL_MS) await sleep(POLL_MS);
		if (isOurServer(server.pid)) process.kill(server.pid, "SIGKILL");
	}
	await rm(SERVER_DIR, { recursive: true, force: true });
	return server;
}
