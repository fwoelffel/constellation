import { mkdtemp, readdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { createSkyFile, NO_VERSION } from "./sky-file";

let folder: string;
beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), "sky-"));
});
const onDisk = () => readFile(join(folder, "sky.json"), "utf8");

describe("sky file", () => {
  it("is an empty sky until the first write, which creates it", async () => {
    const file = createSkyFile(folder);
    expect(await file.read()).toEqual({ raw: '{"version":1,"goals":[]}', version: NO_VERSION });
    expect(await readdir(folder)).toEqual([]);

    const written = await file.write("first", NO_VERSION);
    expect(written.kind).toBe("written");
    expect(await file.read()).toEqual({ raw: "first", version: written.version });
    expect(await readdir(folder)).toEqual(["sky.json"]);
  });

  it("refuses to write over a version the writer has not seen", async () => {
    const file = createSkyFile(folder);
    const { version } = await file.write("first", NO_VERSION);
    expect(await file.write("other", NO_VERSION)).toEqual({ kind: "outdated", version });
    expect(await onDisk()).toBe("first");
  });

  it("sees a file changed by hand", async () => {
    const file = createSkyFile(folder);
    const { version } = await file.write("first", NO_VERSION);
    await writeFile(join(folder, "sky.json"), "by hand");
    expect((await file.read()).raw).toBe("by hand");
    expect((await file.write("second", version)).kind).toBe("outdated");
    expect(await onDisk()).toBe("by hand");
  });

  it("lets only one of several simultaneous writers win", async () => {
    const file = createSkyFile(folder);
    const results = await Promise.all(["a", "b", "c"].map((raw) => file.write(raw, NO_VERSION)));
    expect(results.map(({ kind }) => kind)).toEqual(["written", "outdated", "outdated"]);
    expect(await onDisk()).toBe("a");
  });

  it("ignores what a write cut short left behind", async () => {
    await writeFile(join(folder, "sky.json"), "whole");
    await writeFile(join(folder, "sky.json.tmp"), "a much longer half-written conte");
    const file = createSkyFile(folder);
    const { raw, version } = await file.read();
    expect(raw).toBe("whole");
    await file.write("next", version);
    expect(await onDisk()).toBe("next");
  });

  it("keeps writing after a failed write", async () => {
    const file = createSkyFile(join(folder, "missing"));
    await expect(file.write("a", NO_VERSION)).rejects.toThrow();
    await expect(file.write("a", NO_VERSION)).rejects.toThrow("ENOENT");
  });
});
