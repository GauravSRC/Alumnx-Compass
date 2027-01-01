import { test, expect, type Page } from "@playwright/test";
import { makePDF, makeWord } from "../../scripts/fixtures";
const live = !!process.env.CHECK_URL;
async function start(page: Page) {
  await page.goto("/");
  await expect(
    page.getByRole("textbox", { name: "Message", exact: true }),
  ).toBeVisible();
  const info = await (await page.request.get("/api/health")).json();
  expect(info.mode).toBe(live ? "live" : "fixture_test");
}
async function nav(page: Page, name: string) {
  if ((page.viewportSize()?.width || 0) <= 900)
    await page.getByLabel("History menu").click();
  await page.getByRole("button", { name, exact: true }).click();
}
for (const ext of ["pdf", "docx"])
  test(
    "private " + ext + " review, search, rerank and delete",
    async ({ page }) => {
      if (ext === "docx")
        await page.setViewportSize({ width: 390, height: 844 });
      await start(page);
      await page.getByLabel("Resume file").setInputFiles({
        name: "Fictional." + ext,
        mimeType:
          ext === "pdf"
            ? "application/pdf"
            : "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        buffer: ext === "pdf" ? await makePDF() : await makeWord(),
      });
      await page.getByText("Analyze resume").click();
      await expect(page.getByText("Review resume evidence")).toBeVisible();
      await expect(
        page.locator(".fact").filter({ hasText: "Python" }).first(),
      ).toBeVisible();
      if (ext === "pdf") {
        await page.getByLabel("Add a missing skill").fill("Kubernetes");
        await page.getByText("Apply corrections").press("Enter");
        await expect(page.getByText(/User confirmation/)).toBeVisible();
      }
      await page.getByText("Find matches").press("Enter");
      await expect(page.locator(".job").first()).toBeVisible();
      const pool = await page.locator(".job h3").allTextContents();
      const snapshot = await page.locator(".matches small").first().innerText();
      if (live)
        await expect(page.getByText("Open listing").first()).toBeVisible();
      await page.getByText("Why this match?").first().click();
      await expect(
        page.getByText(/Relative match score/).first(),
      ).toBeVisible();
      await page.getByLabel("What I remember").click();
      await page.getByLabel("Work mode").selectOption("Remote");
      await page.getByText("Save preferences").click();
      await expect(page.getByText(/Reranked the same/)).toBeVisible();
      const reordered = await page.locator(".job h3").allTextContents();
      expect(await page.locator(".matches small").first().innerText()).toEqual(
        snapshot,
      );
      const titles = (a: string[]) =>
        a.map((t) => t.replace(/^#\d+ /, "")).sort();
      expect(titles(reordered)).toEqual(titles(pool));
      if (!live) expect(reordered).not.toEqual(pool);
      await page.reload();
      await expect(page.getByText(/Reranked the same/)).toBeVisible();
      await page.getByLabel("What I remember").click();
      await expect(page.getByLabel("Work mode")).toHaveValue("Remote");
      await page.keyboard.press("Escape");
      await page.getByLabel("Save job", { exact: true }).first().click();
      await expect(page.getByLabel("Unsave job").first()).toBeVisible();
      await nav(page, "Settings");
      await page.getByText("Delete resume").click();
      await page.getByText("Confirm deletion").click();
      await expect(page.getByText("Resume deleted")).toBeVisible();
      await page.reload();
      await expect(page.getByLabel("Message", { exact: true })).toBeVisible();
      await expect(page.locator(".job,.fact")).toHaveCount(0);
      await nav(page, "Settings");
      await page.getByText("Delete conversation").click();
      await page.getByText("Confirm deletion").click();
      await expect(page.getByText("Conversation deleted")).toBeVisible();
    },
  );
for (const width of live ? [390] : [360, 390, 768, 1366])
  test("cited chat and analytics " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 820 });
    await start(page);
    const box = page.getByRole("textbox", { name: "Message", exact: true });
    await box.fill(
      "Compare the Standard and Placement Support plans and fees.",
    );
    await box.press("Enter");
    await expect(page.locator(".reply")).toContainText("20,060");
    await expect(page.locator(".reply")).toContainText("25,000");
    await page.getByRole("button", { name: /Receipt/ }).click();
    await expect(page.getByText("Usage receipt")).toBeVisible();
    if (live)
      await expect(page.getByText(/attempt 1 · ok/).first()).toBeVisible();
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Happy", exact: true }).click();
    await expect(
      page.getByRole("button", { name: "Happy", exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
    await page.getByRole("button", { name: "Neutral", exact: true }).click();
    await expect(
      page.getByRole("button", { name: "Neutral", exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
    await nav(page, "Insights");
    await expect(page.getByText(/1 ratings \/ 1 eligible/)).toBeVisible();
    await expect(page.getByText(/1 \/ 1 user messages/)).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    await page.reload();
    await expect(page.locator(".reply")).toContainText("25,000");
    await box.fill("When are the FDE Talent Hunt results announced?");
    await box.press("Enter");
    await expect(page.locator(".reply").last()).toContainText("7 January");
    if (!live) await expect(page.locator(".warn")).toBeVisible();
  });
test("separate guests and duplicate requests", async ({
  browser,
  page,
  baseURL,
}) => {
  test.skip(live);
  await start(page);
  const other = await browser.newPage({ baseURL });
  await start(other);
  const action = {
    conversation: crypto.randomUUID(),
    key: crypto.randomUUID(),
    kind: "chat",
    text: "Who founded Alumnx?",
  };
  const options = { data: action, headers: { Origin: baseURL! } };
  for (let i = 0; i < 2; i++) {
    const data = await (
      await page.request.post("/api/compass", options)
    ).json();
    expect(data.chat.turns).toHaveLength(1);
  }
  const inaccessible = await other.request.get(
    "/api/compass?id=" + action.conversation,
  );
  expect(inaccessible.ok()).toBeFalsy();
  expect(
    (await other.request.get("/api/compass?insights=1&operator=1")).ok(),
  ).toBeFalsy();
  expect(
    (
      await other.request.post("/api/compass", {
        ...options,
        headers: { Origin: "https://example.org" },
      })
    ).ok(),
  ).toBeFalsy();
  await other.close();
});
