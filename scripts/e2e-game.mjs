/**
 * Plays one full month of the street game in a real Chrome against the live services.
 * Saves a screenshot of each stage, and with --record also saves frames for a review clip.
 * Run: node scripts/e2e-game.mjs <player> [--record] [--base http://localhost:3000] [--out .scratch/game]
 */
import puppeteer from "puppeteer-core";
import fs from "node:fs";

const args = process.argv.slice(2);
const player = args.find((a) => !a.startsWith("--")) ?? "qa-game";
const flag = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d);
const base = flag("--base", "http://localhost:3000");
const out = flag("--out", ".scratch/game");
const record = args.includes("--record");
const mobile = args.includes("--mobile");
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(`${out}/frames`, { recursive: true });

const browser = await puppeteer.launch({
  executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe",
  headless: "new",
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--disable-gpu", "--hide-scrollbars"],
  defaultViewport: mobile ? { width: 390, height: 844, isMobile: true, hasTouch: true } : { width: 1440, height: 900 },
});
const page = await browser.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
page.on("console", (m) => {
  const t = m.text();
  // The wallet kit asks Slush for metadata from localhost; that CORS refusal is not ours.
  if (m.type() === "error" && !/slush|CORS|ERR_FAILED|Failed to fetch/i.test(t)) errors.push(`console: ${t.slice(0, 200)}`);
});
await page.evaluateOnNewDocument((p) => {
  localStorage.setItem("longcon:18", "yes");
  localStorage.setItem("longcon:player", p);
  if (new URLSearchParams(location.search).has("skiptour")) localStorage.setItem("longcon:tutorial", "yes");
}, player);

let n = 0;
const shot = async (name) => {
  await new Promise((r) => setTimeout(r, 400));
  await page.screenshot({ path: `${out}/${String(++n).padStart(2, "0")}-${name}.png` });
  console.log("  shot", name);
};
const waitText = (text, timeout = 90000) => page.waitForFunction((t) => document.body.innerText.includes(t), { timeout }, text);
const clickByText = async (root, text, timeout = 60000) => {
  await page.waitForFunction((r, t) => [...document.querySelectorAll(`${r} button, ${r} a`)].some((b) => b.textContent.includes(t) && !b.disabled), { timeout }, root, text);
  await page.evaluate((r, t) => [...document.querySelectorAll(`${r} button, ${r} a`)].find((b) => b.textContent.includes(t) && !b.disabled).click(), root, text);
};

let recording = false;
const startRecording = () => {
  if (!record || recording) return;
  recording = true;
  (async () => {
    let f = 0;
    const stopAt = Date.now() + Number(flag("--record-seconds", "600")) * 1000;
    while (recording && Date.now() < stopAt) {
      await page.screenshot({ path: `${out}/frames/${String(f++).padStart(5, "0")}.jpg`, type: "jpeg", quality: 60 }).catch(() => {});
      await new Promise((r) => setTimeout(r, 90));
    }
  })();
};

try {
  console.log("start");
  await page.goto(`${base}/play${args.includes('--notour') ? '?skiptour=1' : ''}`, { waitUntil: "networkidle2", timeout: 90000 });
  await shot("start");
  await clickByText("main", "Start the month");
  await page.waitForSelector('svg[role="img"]', { timeout: 180000 });
  startRecording();
  if (await page.$('[aria-label="How to play"]')) {
    await shot("tutorial");
    await clickByText('[aria-label="How to play"]', "Got it");
  }
  // Vesper's walk: capture it as it happens
  for (let i = 0; i < 7; i++) {
    await new Promise((r) => setTimeout(r, 1500));
    if (i === 1 || i === 3 || i === 5) await shot(`vesper-intro-${i}`);
  }

  let offers = 0;
  for (;;) {
    const state = await Promise.race([
      page.waitForSelector('[aria-label^="Duel with"]', { timeout: 120000 }).then(() => "duel"),
      page.waitForSelector('[aria-label="What Vesper learned"]', { timeout: 120000 }).then(() => "board"),
    ]);
    if (state === "board") break;
    offers++;
    await page.waitForFunction(() => document.querySelector('[aria-label^="Duel with"]')?.innerText.includes("Lure"), { timeout: 30000 });
    await new Promise((r) => setTimeout(r, 900));
    await shot(`duel-${offers}-opening`);
    const hasTool = await page.evaluate(() => [...document.querySelectorAll('[aria-label^="Duel with"] button')].some((b) => b.textContent.includes("Walk to the") && !b.disabled));
    if (hasTool) {
      await clickByText('[aria-label^="Duel with"]', "Walk to the");
      await waitText("live from Tatum", 90000);
      await new Promise((r) => setTimeout(r, 900));
      await shot(`duel-${offers}-reveal`);
    }
    // let Vesper play her next card, then decide: the first two offers are the real ones
    await new Promise((r) => setTimeout(r, 1200));
    await clickByText('[aria-label^="Duel with"]', offers <= 2 ? "Send £" : "Refuse");
    await new Promise((r) => setTimeout(r, 1200));
    await shot(`outcome-${offers}`);
    await page.waitForFunction(() => !document.querySelector('[aria-label^="Duel with"]'), { timeout: 30000 }).catch(() => {});
  }
  console.log("board, after", offers, "offers");
  await new Promise((r) => setTimeout(r, 30000));
  await shot("board");
  await page.evaluate(() => document.querySelector('[aria-label="What Vesper learned"]')?.scrollTo(0, 99999));
  await shot("board-bottom");
} catch (e) {
  console.log("E2E FAILED:", e.message);
  await page.screenshot({ path: `${out}/failure.png` }).catch(() => {});
  process.exitCode = 1;
}
recording = false;
await new Promise((r) => setTimeout(r, 400));
console.log("errors:", errors.length ? errors.slice(0, 8) : "none");
await browser.close();
