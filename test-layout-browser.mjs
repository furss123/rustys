import { chromium } from "playwright";

const PORT = process.env.LAYOUT_PORT || "8777";
const BASE = `http://127.0.0.1:${PORT}/current-layout.html`;
const errors = [];
const results = [];

function pass(msg) {
  results.push(["OK", msg]);
  console.log("OK", msg);
}
function fail(msg, detail = "") {
  results.push(["FAIL", msg, detail]);
  console.error("FAIL", msg, detail || "");
}

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (msg) => {
  if (msg.type() === "error") errors.push(msg.text());
});

try {
  await page.goto(BASE, { waitUntil: "networkidle", timeout: 15000 });
  pass("page loads");

  await page.waitForSelector("#map-root .cell", { timeout: 10000 });
  const cellCount = await page.locator("#map-root .cell").count();
  if (cellCount > 50) pass(`map renders (${cellCount} cells)`);
  else fail("map cell count", String(cellCount));

  const gw = await page.evaluate(() => {
    const D = window.CURRENT_LAYOUT_DATA;
    return D.xMax - D.xMin + 1 + 60;
  });
  const mapW = await page.evaluate(() => document.querySelector(".map")?.offsetWidth || 0);
  const boxW = await page.evaluate(() => document.getElementById("map-box")?.clientWidth || 0);
  if (mapW > boxW) pass("map wider than viewport (horizontal scroll)");
  else fail("horizontal scroll", `map=${mapW} box=${boxW} expectedGw~${gw}`);

  // Select farm4 in catalog
  await page.getByRole("button", { name: "4×4 밭 4×4" }).click();
  const hasPlaceActive = await page.evaluate(() =>
    document.getElementById("map-box")?.classList.contains("place-active")
  );
  if (hasPlaceActive) pass("place-active on building select");
  else fail("place-active class missing");

  await page.locator('[data-wx="30"][data-wy="0"]').first().scrollIntoViewIfNeeded();
  const hoverCell = page.locator('[data-wx="30"][data-wy="0"]').first();
  const hbox = await hoverCell.boundingBox();
  if (hbox) {
    await page.mouse.move(hbox.x + hbox.width / 2, hbox.y + hbox.height / 2);
    await page.waitForTimeout(150);
    const pc = await page.locator(".preview-ok, .preview-bad").count();
    if (pc > 0) pass(`hover preview appears (${pc} cells)`);
    else fail("hover preview", "no preview classes");
  } else {
    fail("hover preview", "cell 30,0 not found");
  }

  // Place on pad zone if green
  const placed = await page.evaluate(() => {
    const cell = document.querySelector('[data-wx="30"][data-wy="0"]');
    if (!cell) return false;
    const before = JSON.parse(localStorage.getItem("rustys-h1-user-placements") || "[]").length;
    cell.click();
    const after = JSON.parse(localStorage.getItem("rustys-h1-user-placements") || "[]").length;
    return after > before;
  });
  if (placed) pass("click places on pad zone");
  else fail("pad zone placement");

  // Erase tool
  await page.locator(".catalog button.erase").click();
  const erased = await page.evaluate(() => {
    const cell = document.querySelector('[data-wx="30"][data-wy="0"]');
    const before = JSON.parse(localStorage.getItem("rustys-h1-user-placements") || "[]").length;
    cell?.click();
    const after = JSON.parse(localStorage.getItem("rustys-h1-user-placements") || "[]").length;
    return after < before;
  });
  if (erased) pass("erase removes placement");
  else fail("erase");

  // River place
  await page.locator(".catalog button.terrain").click();
  const riverOk = await page.evaluate(() => {
    const cell = document.querySelector('[data-wx="28"][data-wy="1"]');
    cell?.dispatchEvent(new MouseEvent("mouseenter", { bubbles: true }));
    const bad = document.querySelector(".preview-bad");
    cell?.click();
    const list = JSON.parse(localStorage.getItem("rustys-h1-user-placements") || "[]");
    return list.some((p) => p.key === "river" && p.x === 28 && p.y === 1);
  });
  if (riverOk) pass("river placement");
  else fail("river placement");

  // Overlap shows red preview
  await page.getByRole("button", { name: "4×4 밭 4×4" }).click();
  await page.evaluate(() => {
    localStorage.setItem(
      "rustys-h1-user-placements",
      JSON.stringify([{ key: "farm4", label: "4×4 밭", w: 4, h: 4, x: 40, y: 0, source: "user" }])
    );
  });
  await page.reload({ waitUntil: "networkidle" });
  await page.getByRole("button", { name: "4×4 밭 4×4" }).click();
  await page.locator('[data-wx="42"][data-wy="0"]').first().scrollIntoViewIfNeeded();
  const obox = await page.locator('[data-wx="42"][data-wy="0"]').first().boundingBox();
  await page.mouse.move(obox.x + obox.width / 2, obox.y + obox.height / 2);
  await page.waitForTimeout(150);
  const bad = await page.locator(".preview-bad").count();
  if (bad > 0) pass("overlap preview red");
  else fail("overlap preview red", `count=${bad}`);

  // Recommend mode switch
  await page.click("#btn-recommend-mode");
  await page.locator(".catalog button").filter({ hasText: "수확봇" }).click();
  const recCount = await page.locator(".rec-list li").count();
  if (recCount > 0) pass(`recommend mode (${recCount} list items)`);
  else fail("recommend list empty");

  await page.click("#btn-full-rec");
  await page.waitForTimeout(300);
  const fullN = await page.locator(".layout-preview").count();
  if (fullN > 0) pass(`full layout preview (${fullN} cells)`);
  else fail("full layout preview", "no .layout-preview");

  await page.fill("#save-name", "테스트저장");
  await page.click("#btn-save-layout");
  page.once("dialog", (d) => d.accept());
  await page.waitForTimeout(200);
  const saves = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("rustys-h1-layout-saves") || "[]").length
  );
  if (saves > 0) pass("layout save to localStorage");
  else fail("layout save");

  if (errors.length) {
    fail("page errors", errors.join(" | "));
  } else {
    pass("no page errors");
  }
} catch (e) {
  fail("test run", e.message);
} finally {
  await browser.close();
}

const failed = results.filter((r) => r[0] === "FAIL").length;
console.log(`\n=== ${results.length - failed}/${results.length} passed ===`);
process.exit(failed ? 1 : 0);
