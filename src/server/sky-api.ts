import type { IncomingMessage, ServerResponse } from "node:http";
import { formatSky, parseSky } from "@/adapters/parse-sky";
import { createSkyFile } from "./sky-file";

const MAX_BYTES = 10_000_000; // decades of journal: past it, every change is refused

/** Null when it is too long. The rest is then read and dropped: closing would look like a network failure. */
async function bodyOf(request: IncomingMessage): Promise<string | null> {
  let chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request as AsyncIterable<Buffer>) {
    size += chunk.length;
    if (size > MAX_BYTES) chunks = [];
    else chunks.push(chunk);
  }
  return size > MAX_BYTES ? null : Buffer.concat(chunks).toString();
}

/**
 * Reads and replaces the sky of this folder.
 * Every answer has a `Sky-Version`, unless the file cannot be read: without it, the app knows that it is
 * not talking to this server. As a custom header, it also keeps other sites from writing.
 */
export function createSkyApi(folder: string) {
  const file = createSkyFile(folder);

  return async function answer(request: IncomingMessage, response: ServerResponse): Promise<void> {
    response.setHeader("Cache-Control", "no-store");
    response.setHeader("X-Content-Type-Options", "nosniff");
    const send = (status: number, version: string, body?: string) =>
      void response.writeHead(status, { "Sky-Version": version }).end(body);

    try {
      const { raw, version } = await file.read();
      if (request.method === "GET") {
        response.setHeader("Content-Type", "application/json; charset=utf-8");
        return send(200, version, raw);
      }
      if (request.method !== "PUT") {
        response.setHeader("Allow", "GET, PUT");
        return send(405, version);
      }
      const from = request.headers["sky-version"];
      if (typeof from !== "string") return send(400, version);
      const body = await bodyOf(request);
      if (body === null) return send(413, version);
      const stored = parseSky(body);
      if (!stored) return send(400, version);
      try {
        const result = await file.write(formatSky(stored), from);
        send(result.kind === "written" ? 204 : 412, result.version);
      } catch (error) {
        console.error("The sky could not be written:", error);
        send(500, version);
      }
    } catch (error) {
      console.error("A request about the sky failed:", error);
      response.writeHead(500).end();
    }
  };
}
