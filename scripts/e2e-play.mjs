/**
 * Drives a full month in a real Chrome against the running app and the live services, saving a screenshot of every screen.
 * Run (dev or prod server on PORT): node scripts/e2e-play.mjs <player> [baseUrl]
 */
import puppeteer from "puppeteer-core";
import fs from "node:fs";

const player = process.argv[2] ?? "qa1";
const base = process.argv[3] ?? "http://localhost:3000";
const out = ".scratch/e2e";
fs.mkdirSync(out, { recursive: true });

const browser = await puppeteer.launch({
  executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe",
  headless: "new",
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--disable-gpu", "--hide-scrollbars"],
  defaultViewport: { width: 1440, height: 900 },
});
const page = await browser.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
page.on("console", (m) => m.type() === "error" && errors.push(`console: ${m.text().slice(0, 160)}`));
await page.evaluateOnNewDocument((p) => {
  localStorage.setItem("longcon:18", "yes");
  localStorage.setItem("longcon:player", p);
}, player);

const shot = async (name) => {
  await new Promise((r) => setTimeout(r, 500));
  await page.screenshot({ path: `${out}/${name}.png` });
  console.log("  shot", name);
};
const clickText = async (text, timeout = 90000) => {
  await page.waitForFunction((t) => [...document.querySelectorAll("button,a")].some((b) => b.textContent.trim().includes(t) && !b.disabled), { timeout }, text);
  await page.evaluate((t) => [...document.querySelectorAll("button,a")].find((b) => b.textContent.trim().includes(t) && !b.disabled).click(), text);
};
const waitText = (text, timeout = 90000) => page.waitForFunction((t) => document.body.innerText.includes(t), { timeout }, text);

try {
  console.log("1 start");
  await page.goto(`${base}/play`, { waitUntil: "networkidle2", timeout: 90000 });
  await shot("01-start");
  await clickText("Start the month");
  await waitText("Open inbox");
  await shot("02-briefing");
  await clickText("Open inbox");
  await waitText("Inbox");
  await shot("03-inbox");

  for (let i = 0; i < 5; i++) {
    const offers = await page.$$eval("ul > li > button", (bs) => bs.map((b) => ({ off: b.disabled, t: b.innerText })));
    const idx = offers.findIndex((o) => !o.off);
    if (idx < 0) break;
    console.log(`offer ${i + 1}:`, offers[idx].t.replace(/\n/g, " | "));
    await page.evaluate((k) => document.querySelectorAll("ul > li > button")[k].click(), idx);
    await waitText("Time left");
    await shot(`04-offer-${i + 1}`);
    // Spend one check on the first tool, if there is one.
    const tool = await page.$$eval("button.btn-ghost", (bs) => bs.map((b) => b.innerText.trim()).filter((t) => /Trace|Look up|Screen/.test(t)));
    if (tool.length) {
      await clickText(tool[0], 30000);
      await page.waitForFunction(() => /Found on Sui|does not exist|Name resolves|not registered|Flagged|No malicious|claim/i.test(document.body.innerText), { timeout: 60000 });
      await shot(`05-check-${i + 1}`);
    }
    // The first two offers are the legitimate ones: engage. Everything else: refuse.
    if (i < 2) await clickText("Send £");
    else await clickText("Refuse");
    await waitText("Back to inbox");
    await shot(`06-reveal-${i + 1}`);
    await clickText("Back to inbox");
    await waitText("Inbox");
  }

  console.log("end of month");
  await clickText("End the month");
  await waitText("What Vesper learned", 120000);
  await new Promise((r) => setTimeout(r, 25000)); // let Walrus writes land so blob links show
  await shot("07-learned");
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await shot("08-learned-bottom");
} catch (e) {
  console.log("E2E FAILED:", e.message);
  await page.screenshot({ path: `${out}/failure.png` });
  process.exitCode = 1;
}
console.log("page errors:", errors.length ? errors.slice(0, 6) : "none");
await browser.close();
