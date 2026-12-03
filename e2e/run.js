/**
 * Browser regression checks for the published site in docs/.
 *
 *   npm run package   # build docs/js/timelinestoryteller.js first
 *   npm run e2e
 *
 * The script serves docs/ on a local port, drives it with Playwright (Chromium) and
 * exits with a non-zero code when a check fails. Requests to other hosts are blocked,
 * so the checks cover the tool itself and not the shared dataviz.jp header.
 */
/* eslint-disable no-console */
const http = require("http");
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");

const ROOT = path.join(__dirname, "..", "docs");
const FIXTURE = path.join(__dirname, "fixtures", "japan.csv");
const EVENTS = 13;
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".css": "text/css", ".png": "image/png", ".ico": "image/x-icon" };

function serve() {
  const server = http.createServer((req, res) => {
    const name = decodeURIComponent(req.url.split("?")[0]);
    const file = path.join(ROOT, name === "/" ? "index.html" : name);
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404);
      res.end();
      return;
    }
    res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream" });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise(resolve => server.listen(0, "127.0.0.1", () => resolve(server)));
}

const results = [];
async function check(name, fn) {
  try {
    await fn();
    results.push({ name, ok: true });
    console.log("ok    " + name);
  } catch (e) {
    results.push({ name, ok: false });
    console.log("FAIL  " + name + "\n      " + String(e.message).split("\n")[0]);
  }
}

function expect(actual, expected, label) {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(label + ": expected " + JSON.stringify(expected) + ", got " + JSON.stringify(actual));
  }
}

const state = page => page.evaluate(() => {
  const selected = group => Array.from(document.querySelectorAll('input[name="' + group + '_rb"]'))
    .filter(input => input.parentNode.querySelector("img").hasAttribute("data-selected"))
    .map(input => input.value).join("+");
  const svg = document.querySelector("#main_svg");
  const events = Array.from(svg.querySelectorAll(".timeline_event_g"));
  return {
    representation: selected("representation"),
    scale: selected("scale"),
    layout: selected("layout"),
    events: events.length,
    visible: events.filter(e => { const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0; }).length,
    nan: (svg.innerHTML.match(/NaN/g) || []).length
  };
});

const optionSelector = (group, value) => 'label.option_rb:has(input[name="' + group + '_rb"][value="' + value + '"])';

async function pick(page, group, value) {
  const option = optionSelector(group, value);
  if (await page.locator(option + " input").isDisabled()) {
    return false;
  }
  await page.mouse.move(700, 650);
  await page.waitForTimeout(150);
  await page.locator(option + " img").click();
  await page.mouse.move(700, 650);
  return true;
}

// The timeline settles over several animation steps; wait until the marks stop moving.
async function settle(page) {
  let previous = null;
  for (let i = 0; i < 40; i++) {
    await page.waitForTimeout(500);
    const signature = await page.evaluate(() => Array.from(document.querySelectorAll("#main_svg .timeline_event_g"))
      .map(e => { const b = e.getBoundingClientRect(); return [Math.round(b.x), Math.round(b.y), Math.round(b.width)].join(","); }).join(";"));
    if (signature && signature === previous) {
      break;
    }
    previous = signature;
  }
  await page.waitForTimeout(1500);
}

async function open(browser, base, lang) {
  const context = await browser.newContext({ viewport: { width: 1400, height: 900 } });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.route(url => !url.href.startsWith(base), route => route.abort());
  await page.goto(base + "/?auth_debug&lang=" + lang, { waitUntil: "load" });
  await page.waitForSelector("#menu_div input[type=image]");
  await page.waitForTimeout(1500);
  return { page, errors, context };
}

async function loadFixture(page) {
  await page.setInputFiles("#csv_uploader", FIXTURE);
  await page.waitForSelector("#draw_timeline", { state: "visible" });
  await page.waitForTimeout(500);
  await page.click("#draw_timeline");
  await settle(page);
}

(async () => {
  const server = await serve();
  const base = "http://127.0.0.1:" + server.address().port;
  const browser = await chromium.launch();

  const { page, errors } = await open(browser, base, "ja");
  const menu = page.locator("#menu_div input[type=image]");

  await check("Japanese labels are shown", async () => {
    expect(await page.locator(optionSelector("representation", "Linear") + " .option_rb_label").textContent(), "線形", "label");
  });

  await check("CSV loads and draws every event", async () => {
    await loadFixture(page);
    expect(await state(page), { representation: "Linear", scale: "Chronological", layout: "Unified", events: EVENTS, visible: EVENTS, nan: 0 }, "state");
  });

  await check("axis dates use Japanese notation or plain years", async () => {
    const ticks = await page.evaluate(() => Array.from(document.querySelectorAll("#main_svg .timeline_axis .tick text")).map(t => t.textContent));
    if (!ticks.length || !ticks.every(t => /^\d{4}$|年/.test(t))) {
      throw new Error("unexpected ticks: " + ticks.slice(0, 5).join(" | "));
    }
  });

  await check("legend avoids the timeline marks", async () => {
    const covered = await page.evaluate(() => {
      const legend = document.querySelector(".legend .legend_rect").getBoundingClientRect();
      return Array.from(document.querySelectorAll("#main_svg .timeline_event_g")).filter(e => {
        const b = e.getBoundingClientRect();
        return Math.min(b.right, legend.right) > Math.max(b.left, legend.left) && Math.min(b.bottom, legend.bottom) > Math.max(b.top, legend.top);
      }).length;
    });
    expect(covered, 0, "marks under the legend");
  });

  const combinations = [
    ["Radial", "Chronological", "Unified"],
    ["Radial", "Chronological", "Faceted"],
    ["Linear", "Chronological", "Faceted"],
    ["Linear", "Chronological", "Segmented"],
    ["Grid", "Chronological", "Segmented"],
    ["Linear", "Log", "Unified"],
    ["Linear", "Collapsed", "Unified"],
    ["Linear", "Sequential", "Unified"],
    ["Spiral", "Sequential", "Unified"],
    ["Linear", "Chronological", "Unified"]
  ];
  for (const [representation, scale, layout] of combinations) {
    await check("draws " + [representation, scale, layout].join(" / "), async () => {
      // Each choice enables or disables the others, so apply whichever is currently allowed until all three match.
      for (let round = 0; round < 4; round++) {
        const now = await state(page);
        const wanted = [["representation", representation], ["scale", scale], ["layout", layout]].filter(([group, value]) => now[group] !== value);
        if (!wanted.length) {
          break;
        }
        for (const [group, value] of wanted) {
          if (await pick(page, group, value)) {
            await settle(page);
          }
        }
      }
      const now = await state(page);
      expect({ representation: now.representation, scale: now.scale, layout: now.layout }, { representation, scale, layout }, "selection");
      expect({ events: now.events, visible: now.visible, nan: now.nan }, { events: EVENTS, visible: EVENTS, nan: 0 }, "marks");
    });
  }

  await check("recording adds a scene", async () => {
    await page.mouse.move(1300, 520);
    await page.click("#record_scene_btn");
    await page.waitForTimeout(2500);
    expect(await page.evaluate(() => document.querySelectorAll("#stepper_svg .framePoint").length), 1, "scenes");
  });

  await check("hide filter removes the other categories", async () => {
    await menu.nth(4).click();
    await page.waitForTimeout(800);
    await page.selectOption("#category_picker", ["災害"]);
    await page.waitForTimeout(1500);
    await page.locator('#filter_type_picker label:has(input[value="Hide"]) img').click();
    await settle(page);
    const categories = await page.evaluate(() => Array.from(new Set(Array.from(document.querySelectorAll("#main_svg .timeline_event_g")).map(g => g.__data__.category))));
    expect(categories, ["災害"], "visible categories");
  });

  await check("no script errors (ja)", async () => expect(errors, [], "page errors"));

  const english = await open(browser, base, "en");
  await check("English labels are shown", async () => {
    expect(await english.page.locator(optionSelector("representation", "Linear") + " .option_rb_label").textContent(), "Linear", "label");
  });
  await check("no script errors (en)", async () => expect(english.errors, [], "page errors"));

  await browser.close();
  server.close();

  const failed = results.filter(r => !r.ok).length;
  console.log("\n" + (results.length - failed) + " passed, " + failed + " failed");
  process.exit(failed ? 1 : 0);
})().catch(e => {
  console.error(e);
  process.exit(1);
});
