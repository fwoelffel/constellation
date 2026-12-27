import { expect, test } from "vitest";
import { advance, atHome, isResting, type Body } from "./springs";

const holding = { home: 8, bond: 220, drag: 14 };
const free = { home: 130, bond: 220, drag: 10 };

function chain(length: number) {
  const bodies = Array.from({ length }, atHome);
  return { bodies, bonds: bodies.slice(1).map((body, i): [Body, Body] => [bodies[i]!, body]) };
}

test("a held star stays in hand, the linked ones follow, less and less", () => {
  const { bodies, bonds } = chain(4);
  const alone = atHome();
  Object.assign(bodies[0]!, { x: 100, isHeld: true });
  advance([...bodies, alone], bonds, holding, 3);
  const [held, ...others] = bodies.map(({ x }) => x);
  expect(held).toBe(100);
  expect(others[0]).toBeLessThan(100);
  expect(others[0]).toBeGreaterThan(others[1]!);
  expect(others[1]).toBeGreaterThan(others[2]!);
  expect(others[2]).toBeGreaterThan(50);
  expect(alone.x).toBe(0);
});

test("let go, a star goes a little past its place, then rests there", () => {
  const { bodies, bonds } = chain(2);
  for (const body of bodies) body.x = 100;
  let least = 0;
  for (let i = 0; i < 30; i++) {
    advance(bodies, bonds, free, 1 / 60);
    least = Math.min(least, bodies[0]!.x);
  }
  expect(least).toBeLessThan(-5);
  expect(least).toBeGreaterThan(-40);
  advance(bodies, bonds, free, 1.5);
  expect(bodies.every(isResting)).toBe(true);
});

test("does not blow up around a star with many links", () => {
  const [hub, ...others] = Array.from({ length: 41 }, atHome);
  hub!.x = 500;
  const all = [hub!, ...others];
  for (let i = 0; i < 120; i++) advance(all, others.map((other): [Body, Body] => [hub!, other]), free, 1 / 30);
  expect(all.every(isResting)).toBe(true);
});
