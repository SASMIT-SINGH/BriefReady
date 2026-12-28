/**
 * BriefReady lightweight HTTP backend (zero external dependencies).
 *
 * Serves:
 *   - GET  /api/health              → service status & engine metadata
 *   - POST /api/analyze             → canonical BriefResult JSON (`?format=ui` for HTML view-model)
 *   - GET  / , /index.html , /src/* → static frontend & ES module engine files
 *
 * Includes permissive CORS headers so a separately hosted Vercel frontend
 * can call `POST /api/analyze` directly.
 */

import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { performance } from "node:perf_hooks";
import { fileURLToPath } from "node:url";
import { analyzeBrief } from "./src/engine/analyzeBrief.js";
import { toUiBrief } from "./src/engine/adapter.js";
import { CATEGORIES } from "./src/engine/categories.js";
import { VAGUE_TERMS } from "./src/engine/lexicon.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const MAX_BODY_BYTES = 100 * 1024;

const MIME_TYPES = Object.freeze({
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
});

const CORS_HEADERS = Object.freeze({
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
});

/**
 * Send a JSON response with CORS headers.
 *
 * @param {import("node:http").ServerResponse} res
 * @param {number} statusCode
 * @param {unknown} payload
 */
function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    ...CORS_HEADERS,
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
  });
  res.end(body);
}

/**
 * Read and parse a JSON request body with a hard size limit.
 *
 * @param {import("node:http").IncomingMessage} req
 * @returns {Promise<Record<string, unknown>>}
 */
function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let totalBytes = 0;

    req.on("data", (chunk) => {
      totalBytes += chunk.length;
      if (totalBytes > MAX_BODY_BYTES) {
        reject(Object.assign(new Error("Request body exceeds 100 KB limit."), { statusCode: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on("end", () => {
      const raw = Buffer.concat(chunks).toString("utf8");
      if (!raw.trim()) {
        reject(Object.assign(new Error("Request body is required."), { statusCode: 400 }));
        return;
      }
      try {
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
          reject(Object.assign(new Error("JSON body must be an object."), { statusCode: 400 }));
          return;
        }
        resolve(parsed);
      } catch {
        reject(Object.assign(new Error("Invalid JSON body."), { statusCode: 400 }));
      }
    });

    req.on("error", (err) => reject(err));
  });
}

/**
 * Serve `index.html` or files inside `src/engine/` safely (no directory traversal).
 *
 * @param {string} pathname
 * @param {import("node:http").ServerResponse} res
 */
async function serveStatic(pathname, res) {
  const relativePath = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
  const allowed = relativePath === "index.html" || relativePath.startsWith("src/engine/");
  if (!allowed) {
    sendJson(res, 404, { error: "Not found" });
    return;
  }

  const resolved = path.resolve(__dirname, relativePath);
  if (!resolved.startsWith(__dirname + path.sep)) {
    sendJson(res, 403, { error: "Forbidden" });
    return;
  }

  try {
    const data = await readFile(resolved);
    const ext = path.extname(resolved).toLowerCase();
    res.writeHead(200, {
      ...CORS_HEADERS,
      "Content-Type": MIME_TYPES[ext] || "application/octet-stream",
      "Content-Length": data.length,
    });
    res.end(data);
  } catch (err) {
    if (err && err.code === "ENOENT") {
      sendJson(res, 404, { error: "Not found" });
      return;
    }
    sendJson(res, 500, { error: "Failed to read file" });
  }
}

/**
 * Main HTTP request handler (also exported for testing/embedding).
 *
 * @param {import("node:http").IncomingMessage} req
 * @param {import("node:http").ServerResponse} res
 */
export async function handleRequest(req, res) {
  const method = req.method || "GET";
  const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  const { pathname, searchParams } = url;

  if (method === "OPTIONS") {
    res.writeHead(204, CORS_HEADERS);
    res.end();
    return;
  }

  if (method === "GET" && pathname === "/api/health") {
    sendJson(res, 200, {
      status: "ok",
      engine: "briefready-deterministic",
      version: "0.1.0",
      categories: CATEGORIES.length,
      vagueTerms: Object.keys(VAGUE_TERMS).length,
    });
    return;
  }

  if (method === "POST" && pathname === "/api/analyze") {
    try {
      const body = await readJsonBody(req);
      const rawText = typeof body.text === "string"
        ? body.text
        : typeof body.rawText === "string"
          ? body.rawText
          : null;

      if (rawText === null) {
        sendJson(res, 400, { error: 'Provide a string "text" or "rawText" field.' });
        return;
      }

      const t0 = performance.now();
      const result = analyzeBrief(rawText);
      const elapsedMs = performance.now() - t0;

      const format = searchParams.get("format") || body.format;
      if (format === "ui") {
        sendJson(res, 200, toUiBrief(result, elapsedMs));
        return;
      }

      sendJson(res, 200, result);
    } catch (err) {
      const status = err && typeof err.statusCode === "number" ? err.statusCode : 500;
      sendJson(res, status, { error: err?.message || "Internal server error" });
    }
    return;
  }

  if (method === "GET") {
    await serveStatic(pathname, res);
    return;
  }

  sendJson(res, 405, { error: "Method not allowed" });
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  const server = createServer((req, res) => {
    void handleRequest(req, res);
  });
  server.listen(PORT, () => {
    console.log(`BriefReady server listening on http://localhost:${PORT}`);
  });
}
