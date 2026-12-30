import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Goal } from "@/domain/goal";
import { formatSky } from "./parse-sky";
import { createServerSkyStore } from "./server-sky-store";

const goal = (id: string): Goal => ({ id, title: id, due: null, done: false, parentIds: [], x: 200, y: 200 });
const raw = (...ids: string[]) => formatSky({ sky: ids.map(goal), galaxies: [], view: null, journal: [] });

/** The server, a browser, and what goes wrong between them. */
function fake(initial = raw("a")) {
  const world = {
    raw: initial,
    version: 1,
    broken: null as (() => Response) | null, // answers in place of the server
    refusal: 0, // status given to the next writes
    calls: [] as string[],
    gate: Promise.resolve(), // requests wait for it
    kept: new Map<string, string>(),
    isVisible: true,
    events: new EventTarget(),
    write(next: string) {
      world.raw = next;
      world.version++;
    },
  };
  const request = async (_: string, init: RequestInit = {}) => {
    world.calls.push(init.method ?? "GET");
    await world.gate;
    if (world.broken) return world.broken();
    const answer = (status: number, body: string | null = null) =>
      new Response(body, { status, headers: { "Sky-Version": String(world.version) } });
    if (init.method !== "PUT") return answer(200, world.raw);
    if (world.refusal) return answer(world.refusal);
    if (new Headers(init.headers).get("Sky-Version") !== String(world.version)) return answer(412);
    world.write(init.body as string);
    return answer(204);
  };
  const open = async () => {
    const store = await createServerSkyStore({
      request: request as typeof fetch,
      storage: () =>
        ({
          getItem: (key: string) => world.kept.get(key) ?? null,
          setItem: (key: string, value: string) => void world.kept.set(key, value),
        }) as Storage,
      isVisible: () => world.isVisible,
      events: [world.events],
    });
    const listener = vi.fn();
    store.onExternalChange(listener);
    const save = (...ids: string[]) => store.save(ids.map(goal), [], null, []);
    return { store, listener, save };
  };
  const comeBack = () => world.events.dispatchEvent(new Event("focus"));
  return { world, open, comeBack };
}

const settle = () => vi.advanceTimersByTimeAsync(0);
const down = () => {
  throw new TypeError("Failed to fetch");
};

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe("server sky store", () => {
  it("loads the sky, and sends each change on top of the one before", async () => {
    const { world, open } = fake();
    const { store, listener, save } = await open();
    expect(store.load()).toMatchObject({ kind: "loaded", sky: [goal("a")] });
    expect(save("a", "b")).toBe(true);
    await settle();
    save("a", "b", "c");
    await settle();
    expect(world.raw).toBe(raw("a", "b", "c"));
    expect(store.load()).toMatchObject({ sky: [goal("a"), goal("b"), goal("c")] });
    expect(listener).not.toHaveBeenCalled();
  });

  it("sends the language with the sky", async () => {
    const { world, open } = fake();
    const { store } = await open();
    store.save([goal("a")], [], null, [], "fr");
    await settle();
    expect(JSON.parse(world.raw)).toMatchObject({ language: "fr" });
    expect(store.load()).toMatchObject({ language: "fr" });
  });

  it("sends only the last of the changes made during a request", async () => {
    const { world, open } = fake();
    const { store, save } = await open();
    let release = () => {};
    world.gate = new Promise((resolve) => (release = resolve));
    save("b");
    save("c");
    save("d");
    expect(store.load()).toMatchObject({ sky: [goal("a")] }); // nothing is confirmed yet
    release();
    await settle();
    expect(world.calls).toEqual(["GET", "PUT", "PUT"]);
    expect(world.raw).toBe(raw("d"));
  });

  it("drops what was changed on an old sky, and shows the one of the server", async () => {
    const { world, open } = fake();
    const { store, listener, save } = await open();
    world.write(raw("elsewhere"));
    save("b");
    save("c");
    await settle();
    expect(listener.mock.calls).toEqual([["outdated"]]);
    expect(store.load()).toMatchObject({ kind: "loaded", sky: [goal("elsewhere")] });
    expect(world.raw).toBe(raw("elsewhere"));
    save("d");
    await settle();
    expect(world.raw).toBe(raw("d"));
  });

  it("drops a change made while a newer sky was being read", async () => {
    const { world, open, comeBack } = fake();
    const { listener, save } = await open();
    world.write(raw("elsewhere"));
    comeBack();
    save("b");
    await settle();
    expect(listener.mock.calls).toEqual([["outdated"]]);
    expect(world.raw).toBe(raw("elsewhere"));
  });

  it.each([400, 413, 500])("drops a change the server refuses with %i", async (status) => {
    const { world, open } = fake();
    const { store, listener, save } = await open();
    world.refusal = status;
    save("b");
    await settle();
    expect(listener.mock.calls).toEqual([["failed"]]);
    expect(store.load()).toMatchObject({ kind: "loaded", sky: [goal("a")] });
  });

  it.each([
    ["a network failure", down],
    ["the 404 of a proxy", () => new Response("404 page not found", { status: 404 })],
    ["the 502 of a proxy", () => new Response("Bad Gateway", { status: 502 })],
    ["the page of something else", () => new Response("<h1>Sign in</h1>")],
  ])("goes offline on %s, then comes back alone", async (_, broken) => {
    const { world, open } = fake();
    const { store, listener, save } = await open();
    world.broken = broken;
    save("b");
    await settle();
    expect(listener.mock.calls).toEqual([["failed"]]);
    expect(store.load()).toMatchObject({ kind: "offline", stored: { sky: [goal("a")] } });

    await vi.advanceTimersByTimeAsync(20_000);
    expect(listener).toHaveBeenCalledTimes(1); // told once
    world.broken = null;
    await vi.advanceTimersByTimeAsync(5_000);
    expect(listener.mock.calls).toEqual([["failed"], [undefined]]);
    expect(store.load()).toMatchObject({ kind: "loaded", sky: [goal("a")] });
    const { length } = world.calls;
    await vi.advanceTimersByTimeAsync(60_000);
    expect(world.calls).toHaveLength(length);
  });

  it("starts offline without a sky, never with an empty one", async () => {
    const { world, open } = fake();
    world.broken = down;
    const { store, listener } = await open();
    expect(store.load()).toEqual({ kind: "offline", stored: undefined });
    world.broken = null;
    await vi.advanceTimersByTimeAsync(5_000);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(store.load()).toMatchObject({ kind: "loaded", sky: [goal("a")] });
  });

  it("does not try again while nobody is looking", async () => {
    const { world, open, comeBack } = fake();
    world.broken = down;
    world.isVisible = false;
    await open();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(world.calls).toHaveLength(1);
    world.isVisible = true;
    comeBack();
    expect(world.calls).toHaveLength(2);
  });

  it("reads the sky again when the user comes back, and tells only about a new one", async () => {
    const { world, open, comeBack } = fake();
    const { store, listener } = await open();
    comeBack();
    await settle();
    expect(listener).not.toHaveBeenCalled();
    world.write(raw("elsewhere"));
    comeBack();
    await settle();
    expect(listener.mock.calls).toEqual([[undefined]]);
    expect(store.load()).toMatchObject({ sky: [goal("elsewhere")] });
  });

  it("does not hide a file that is not a sky, and lets it be replaced", async () => {
    const { world, open } = fake("nope");
    const { store, save } = await open();
    expect(store.load()).toEqual({ kind: "unreadable" });
    save();
    await settle();
    expect(world.raw).toBe(raw());
  });

  it("keeps the open galaxy on this device, without writing the sky", async () => {
    const galaxies = [{ id: "g", name: "Home" }];
    const { world, open } = fake(formatSky({ sky: [goal("a")], galaxies, view: null, journal: [] }));
    const { store } = await open();
    expect(store.load()).toMatchObject({ view: null, opened: undefined });
    store.saveDerived([goal("a")], galaxies, "g", []);
    await settle();
    expect(world.calls).toEqual(["GET"]);
    expect((await open()).store.load()).toMatchObject({ view: null, opened: "g" });
    store.saveDerived([goal("a")], galaxies, null, []);
    expect((await open()).store.load()).toMatchObject({ opened: null });
  });

  it("does without a blocked storage", async () => {
    const { open, world } = fake();
    vi.spyOn(world.kept, "get").mockImplementation(down);
    vi.spyOn(world.kept, "set").mockImplementation(down);
    const { store } = await open();
    store.saveDerived([], [], "g", []);
    expect(store.load()).toMatchObject({ kind: "loaded", opened: "g" });
  });
});
