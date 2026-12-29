import { chromium } from "@playwright/test";
import { readFileSync } from "node:fs";
export async function render() {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({
      viewport: { width: 1600, height: 960 },
    });
    const svg = readFileSync("docs/architecture.svg", "utf8");
    await page.setContent("<style>*{margin:0}svg{display:block}</style>" + svg);
    const clipped = await page.locator("text").evaluateAll((nodes) =>
      nodes.some((n) => {
        const r = n.getBoundingClientRect();
        const max = n.getAttribute("data-max");
        return (
          r.right > 1600 ||
          r.bottom > 960 ||
          r.left < 0 ||
          (!!max && r.width > Number(max))
        );
      }),
    );
    if (clipped) throw Error("Diagram overflow");
    const name = "docs/ALUMNX_COMPASS_ARCHITECTURE";
    await page.screenshot({ path: name + ".png" });
    await page.pdf({
      path: name + ".pdf",
      width: "1600px",
      height: "960px",
      printBackground: true,
    });
    return { page: "1600x960", checked: true };
  } finally {
    await browser.close();
  }
}
