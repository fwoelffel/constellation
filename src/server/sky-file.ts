import { createHash } from "node:crypto";
import { open, readFile, rename } from "node:fs/promises";
import { join } from "node:path";
import { formatSky } from "@/adapters/parse-sky";

/** The version of a sky that has no file yet. */
export const NO_VERSION = "none";

const versionOf = (raw: string | Buffer) => createHash("sha256").update(raw).digest("hex");

/** `sky.json` in this folder. Its version comes from its content, so that a change made by hand is seen. */
export function createSkyFile(folder: string) {
  const path = join(folder, "sky.json");
  let last: Promise<unknown> = Promise.resolve();

  async function read(): Promise<{ raw: string; version: string }> {
    try {
      const content = await readFile(path);
      return { raw: content.toString(), version: versionOf(content) };
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
      return { raw: formatSky({ sky: [], galaxies: [], view: null, journal: [] }), version: NO_VERSION };
    }
  }

  async function replace(raw: string, from: string): Promise<{ kind: "written" | "outdated"; version: string }> {
    const { version } = await read();
    if (version !== from) return { kind: "outdated", version };
    // A rename is all or nothing: a crash leaves the old sky or the new one, never a mix.
    const file = await open(`${path}.tmp`, "w");
    try {
      await file.writeFile(raw);
      await file.sync();
    } finally {
      await file.close();
    }
    await rename(`${path}.tmp`, path);
    return { kind: "written", version: versionOf(raw) };
  }

  return {
    read,
    /** Replaces the version `from`, and no other. */
    write(raw: string, from: string) {
      const result = last.then(() => replace(raw, from));
      last = result.catch(() => {}); // one at a time, whatever became of the one before
      return result;
    },
  };
}
