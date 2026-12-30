import { describe, expect, it } from "vitest";
import { createLocalStorageLanguageStore } from "./local-storage-language-store";

function fakeStorage(stored: string | null = null) {
  let kept = stored;
  return { getItem: () => kept, setItem: (_: string, value: string) => void (kept = value) } as unknown as Storage;
}

describe("local storage language store", () => {
  it.each([
    [["fr-CA", "en"], "fr"],
    [["de-DE", "fr", "en"], "fr"],
    [["en-US", "fr"], "en"],
    [["fil", "de"], "en"],
    [[], "en"],
  ])("follows the browser: %j", (preferred, language) => {
    expect(createLocalStorageLanguageStore(() => fakeStorage(), preferred).load()).toBe(language);
  });

  it("remembers a choice, whatever the browser prefers", () => {
    const storage = fakeStorage();
    createLocalStorageLanguageStore(() => storage, ["fr"]).save("en");
    expect(createLocalStorageLanguageStore(() => storage, ["fr"]).load()).toBe("en");
  });

  it("ignores a language it does not know, and survives a blocked storage", () => {
    expect(createLocalStorageLanguageStore(() => fakeStorage("xx"), ["fr"]).load()).toBe("fr");
    const blocked = createLocalStorageLanguageStore(() => {
      throw new DOMException("blocked", "SecurityError");
    }, ["fr"]);
    expect(() => blocked.save("en")).not.toThrow();
    expect(blocked.load()).toBe("fr");
  });
});
