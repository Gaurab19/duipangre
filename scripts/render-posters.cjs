/**
 * Render a still "poster" of each bike from its real 3D model, for the bike cards.
 *
 *   pnpm build && pnpm start          # in another terminal, serves http://localhost:3000
 *   node scripts/render-posters.cjs [baseUrl] [slug ...]
 *
 * Needs Playwright with a Chromium build. It is not a project dependency, so either
 * install it globally or point NODE_PATH at a folder that has it, and set
 * CHROMIUM_PATH if Chromium isn't in Playwright's default location.
 *
 * It opens each bike page below the desktop breakpoint (so no side panel shifts the
 * bike), stops the turntable, hides every UI element except the canvas and
 * screenshots a 16:10 crop to public/posters/<slug>.jpg.
 * Rebuild afterwards: `next start` only serves public files that existed at build time.
 */
const path = require("node:path");

let chromium;
try {
  ({ chromium } = require("playwright"));
} catch {
  console.error("Playwright not found. Install it (npm i -g playwright) or set NODE_PATH to a node_modules that has it.");
  process.exit(1);
}

const base = process.argv[2] ?? "http://localhost:3000";
const slugs = process.argv.slice(3);
const outDir = path.join(__dirname, "..", "public", "posters");

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
    args: ["--use-angle=metal", "--ignore-gpu-blocklist"],
  });
  const page = await browser.newPage({ viewport: { width: 960, height: 664 }, deviceScaleFactor: 3 });
  const list = slugs.length ? slugs : await (await fetch(`${base}/api/v1/vehicles?pageSize=100`)).json().then((r) => r.data.map((b) => b.slug));

  for (const slug of list) {
    await page.goto(`${base}/bikes/${slug}`, { waitUntil: "networkidle" });
    await page.getByText("Loading the 3D model").waitFor({ state: "detached", timeout: 60_000 });
    await page.getByRole("button", { name: "Spin" }).click();
    await page.getByRole("button", { name: "¾ view" }).click();
    await page.addStyleTag({ content: "body *{visibility:hidden!important} canvas{visibility:visible!important}" });
    await page.waitForTimeout(2000); // let the camera tween finish
    const file = path.join(outDir, `${slug}.jpg`);
    // The camera frames the bike loosely for interaction; crop to a 16:10 window around it.
    const box = await page.locator("canvas").first().boundingBox();
    const w = box.width * 0.66;
    const h = w / 1.6;
    const clip = { x: box.x + (box.width - w) / 2, y: box.y + box.height * 0.53 - h / 2, width: w, height: h };
    await page.screenshot({ path: file, type: "jpeg", quality: 86, clip });
    console.log("wrote", path.relative(process.cwd(), file));
  }
  await browser.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
