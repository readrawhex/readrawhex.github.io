/**
 * Serves a folder like GitHub Pages does (index.html for folder URLs) on a free local port.
 * Usage: node static-server.mjs <folder>. Prints "READY <url>" once listening, then one line per request.
 */
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { createServer } from "node:http";
import path from "node:path";

/** Content types for the file kinds the site ships; anything else is sent as plain bytes. */
const CONTENT_TYPES = {
	".html": "text/html; charset=utf-8",
	".css": "text/css; charset=utf-8",
	".js": "text/javascript; charset=utf-8",
	".xml": "application/xml; charset=utf-8",
	".txt": "text/plain; charset=utf-8",
	".webp": "image/webp",
};

const root = path.resolve(process.argv[2]);

/**
 * The file a request URL names inside root, or null when there is none or the URL escapes root.
 * @param {string} requestUrl
 */
async function findFile(requestUrl) {
	let filePath;
	try {
		filePath = path.join(root, decodeURIComponent(new URL(requestUrl, "http://localhost").pathname));
	} catch {
		return null;
	}
	// path.join has already resolved "..", so a path outside root was a traversal attempt
	if (filePath !== root && !filePath.startsWith(root + path.sep)) return null;
	if ((await stat(filePath).catch(() => null))?.isDirectory()) filePath = path.join(filePath, "index.html");
	return (await stat(filePath).catch(() => null))?.isFile() ? filePath : null;
}

const server = createServer(async (request, response) => {
	const filePath = await findFile(request.url);
	const status = filePath ? 200 : 404;
	console.log(`${request.method} ${request.url} ${status}`);
	if (!filePath) {
		response.writeHead(status, { "content-type": "text/plain" }).end("not found");
		return;
	}
	response.writeHead(status, { "content-type": CONTENT_TYPES[path.extname(filePath)] ?? "application/octet-stream" });
	createReadStream(filePath).pipe(response);
});

// Port 0 lets the OS pick a free port, so several checkouts can serve at once
server.listen(0, "127.0.0.1", () => console.log(`READY http://127.0.0.1:${server.address().port}`));
