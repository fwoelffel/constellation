import type { LoadResult } from "@/application/ports";
import { parseSky } from "./parse-sky";

/** Reads a sky from a path or a URL. Another site must allow it (CORS). */
export async function fetchSky(address: string): Promise<LoadResult> {
  try {
    // "no-cache" asks the server again, so that a sky just published shows up.
    const response = await fetch(address, { cache: "no-cache", signal: AbortSignal.timeout(10_000) });
    const stored = response.ok ? parseSky(await response.text()) : null;
    return stored ? { kind: "loaded", ...stored } : { kind: "unreadable" };
  } catch {
    return { kind: "unreadable" };
  }
}
