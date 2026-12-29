import { expect, test, type Page } from "@playwright/test";
import { alert, button, expectNoOverlap, goal, open, select, star, pickInMenu } from "./helpers";

const banner = (page: Page, title: string) =>
  page.getByText(new RegExp(`Choose the sub-goal of “${title}”`));

async function startLinking(page: Page, from: string) {
  await select(page, from);
  await button(page, "Link an existing goal").click();
  await expect(banner(page, from)).toBeVisible();
}

const base = () => [
  goal("s", "Health", 300, 150),
  goal("m", "Half marathon", 300, 330, { parentIds: ["s"] }),
  goal("f", "Intervals", 300, 510, { parentIds: ["m"] }),
  goal("a", "Friends", 900, 150),
];

test("links an existing star as a sub-goal, giving it a second parent", async ({ page }) => {
  await open(page, base());
  await startLinking(page, "Friends");
  await star(page, "Half marathon").click();
  await expect(banner(page, "Friends")).toBeHidden();
  await expect(star(page, "Friends")).toHaveAccessibleName("Friends, to do, 0 of 1");
  await expect(star(page, "Health")).toHaveAccessibleName("Health, to do, 0 of 1");
  await select(page, "Half marathon");
  await expect(page.getByRole("button", { name: /Remove the link/ })).toHaveCount(3);
});

for (const [from, target, message] of [
  ["Half marathon", "Health", /^\s*Impossible: “Health” already depends on “Half marathon”\. The link would go round in circles\./],
  ["Intervals", "Health", /Impossible: “Health” already depends on “Intervals”/],
  ["Half marathon", "Half marathon", /A goal cannot be its own sub-goal\./],
  ["Health", "Half marathon", /These two goals are already linked\./],
] as const) {
  test(`refuses to link ${target} under ${from} and stays in link mode`, async ({ page }) => {
    await open(page, base());
    await startLinking(page, from);
    await star(page, target).click();
    await expect(alert(page, message)).toBeVisible();
    await expect(banner(page, from)).toBeVisible();
    await star(page, "Friends").click();
    await expect(banner(page, from)).toBeHidden();
  });
}

for (const [way, leave] of [
  ["Escape", (page: Page) => page.keyboard.press("Escape")],
  ["Cancel", (page: Page) => button(page, "Cancel").click()],
] as const) {
  test(`leaves link mode with ${way}`, async ({ page }) => {
    await open(page, base());
    await startLinking(page, "Friends");
    await leave(page);
    await expect(banner(page, "Friends")).toBeHidden();
    await select(page, "Half marathon");
    await expect(star(page, "Friends")).toHaveAccessibleName("Friends, to do");
  });
}

test("removes a link and keeps both stars", async ({ page }) => {
  await open(page, [goal("p", "House", 500, 200), goal("c", "Painting", 500, 400, { parentIds: ["p"] })]);
  await select(page, "Painting");
  await page.getByRole("button", { name: /Remove the link/ }).click();
  await expect(star(page, "House")).toHaveAccessibleName("House, to do");
  await expect(star(page, "Painting")).toHaveAccessibleName("Painting, to do");
});

test("deletes a star after confirmation, keeping its sub-goals", async ({ page }) => {
  await open(page, base());
  await select(page, "Half marathon");
  await button(page, "Delete").click();
  const dialog = page.getByRole("dialog").filter({ hasText: "will be kept" }).last();
  await expect(dialog).toContainText(/Delete “Half marathon”\? Its sub-goals will be kept\./);
  expect(await dialog.evaluate((e) => !!e.closest("dialog")?.matches(":modal"))).toBe(true);
  await dialog.getByRole("button", { name: /^Delete$/ }).click();
  await expect(star(page, "Half marathon")).toHaveCount(0);
  await expect(star(page, "Health")).toHaveAccessibleName("Health, to do");
  await expect(star(page, "Intervals")).toHaveAccessibleName("Intervals, to do");
  await expect(button(page, "New goal")).toBeFocused();
});

test("keeps the star when the deletion is cancelled", async ({ page }) => {
  await open(page, base());
  await select(page, "Friends");
  await button(page, "Delete").click();
  const dialog = page.getByRole("dialog").filter({ hasText: "will be kept" }).last();
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByText("will be kept")).toBeHidden();
  await expect(star(page, "Friends")).toBeVisible();
});

test("tidies a tangled sky of 30 goals, 5 of them with several parents", async ({ page }) => {
  const goals = Array.from({ length: 30 }, (_, i) => {
    const parents = i < 5 ? [] : [`g${i % 5}`];
    if (i >= 25) parents.push(`g${(i + 2) % 5}`);
    // Deliberately piled up, so only a real re-layout separates them.
    return goal(`g${i}`, `Goal number ${i + 1} of the sky`, 560 + (i % 6) * 30, 300 + (i % 5) * 25, { parentIds: parents });
  });
  await open(page, goals);
  await pickInMenu(page, "Tidy the sky");
  await expectNoOverlap(page, goals.map((g) => g.title));
});
