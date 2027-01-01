// The mark of what the pictures are drawn from: the scene, and the version of Three.js.
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const here = import.meta.dirname;
export const markOfSources = () => {
  const hash = createHash("sha256");
  for (const name of fs.readdirSync(here).filter((one) => one.endsWith(".js") || one === "package.json").toSorted()) hash.update(name).update(fs.readFileSync(path.join(here, name)));
  return hash.digest("hex").slice(0, 12);
};
