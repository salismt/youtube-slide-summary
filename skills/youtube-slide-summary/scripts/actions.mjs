// ego-browser actions for youtube-slide-summary.
// Run through scripts/egob.sh, which prepends `const ARGS = {...};` and pipes this file to `ego-browser nodejs`.
// Every action prints one JSON line on success. Paths must be absolute.
const fs = await import("node:fs/promises");
const A = ARGS; // eslint-disable-line no-undef
const out = (o) => console.log(JSON.stringify(o));

async function space() {
  if (A.space == null) return await taskSpace(A.name || "youtube slide summary"); // eslint-disable-line no-undef
  return await taskSpace(Number(A.space)); // eslint-disable-line no-undef
}

// Seek the <video> to t seconds and return a data URL of that frame.
// YouTube plays through MSE blobs, so the canvas is not tainted and full resolution is available.
async function frameAt(page, t, width, mime, quality) {
  return await page.evaluate(async ({ t, width, mime, quality }) => {
    const v = document.querySelector("video");
    v.pause();
    v.muted = true;
    v.currentTime = t;
    await new Promise((r) => v.addEventListener("seeked", r, { once: true }));
    await new Promise((r) => setTimeout(r, 700));
    const w = width || v.videoWidth;
    const h = Math.round((v.videoHeight * w) / v.videoWidth);
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    c.getContext("2d").drawImage(v, 0, 0, w, h);
    return { url: c.toDataURL(mime, quality), ad: !!document.querySelector(".ad-showing") };
  }, { t, width, mime, quality });
}

async function save(dataUrl, path) {
  await fs.writeFile(path, Buffer.from(dataUrl.split(",")[1], "base64"));
}

const actions = {
  // {url, name?} -> {space, page, duration, w, h, title}
  async open() {
    const task = await space();
    const page = (await task.pages())[0] ?? (await task.newPage());
    await page.goto(A.url, { timeout: 45000 });
    await page.waitForSelector("video", { timeout: 30000 });
    await page.waitForFunction(() => document.querySelector("video")?.videoWidth > 0, undefined, { timeout: 30000 });
    const info = await page.evaluate(() => {
      const v = document.querySelector("video");
      v.pause();
      return { duration: v.duration, w: v.videoWidth, h: v.videoHeight, title: document.title };
    });
    out({ space: task.spaceId, page: page.label, ...info });
  },

  // {space, page, out, step=2, from=0, to=duration, width=480} -> writes out/t0000.jpg every `step` seconds
  async scan() {
    const task = await space();
    const page = task.page(A.page);
    await fs.mkdir(A.out, { recursive: true });
    const dur = await page.evaluate(() => document.querySelector("video").duration);
    const to = Math.min(A.to ?? dur, dur - 0.5);
    let ads = 0, n = 0;
    for (let t = A.from ?? 0; t <= to; t += A.step ?? 2) {
      const f = await frameAt(page, t, A.width ?? 480, "image/jpeg", 0.8);
      if (f.ad) ads++;
      await save(f.url, `${A.out}/t${String(Math.round(t)).padStart(5, "0")}.jpg`);
      n++;
    }
    out({ frames: n, ads, out: A.out });
  },

  // {space, page, out, times:[sec,...]} -> writes out/f_<sec>.png at full resolution
  async grab() {
    const task = await space();
    const page = task.page(A.page);
    await fs.mkdir(A.out, { recursive: true });
    const files = [];
    for (const t of A.times) {
      const f = await frameAt(page, t, 0, "image/png");
      const p = `${A.out}/f_${String(t).padStart(5, "0")}.png`;
      await save(f.url, p);
      files.push({ t, file: p, ad: f.ad });
    }
    out({ files });
  },

  // {space, page, out} -> writes the YouTube transcript as "m:ss text" lines
  async transcript() {
    const task = await space();
    const page = task.page(A.page);
    const segs = await page.evaluate(async () => {
      // The button only renders once the description is expanded; click the real <button>, not its wrappers.
      document.querySelector("#expand")?.click();
      await new Promise((r) => setTimeout(r, 1500));
      const btns = [...document.querySelectorAll("button, ytd-button-renderer, yt-button-shape")]
        .filter((b) => /show transcript/i.test(b.innerText || b.getAttribute("aria-label") || ""));
      (btns.find((b) => b.tagName === "BUTTON") || btns[0])?.click();
      for (let i = 0; i < 20; i++) {
        const s = document.querySelectorAll("transcript-segment-view-model, ytd-transcript-segment-renderer");
        if (s.length) break;
        await new Promise((r) => setTimeout(r, 500));
      }
      return [...document.querySelectorAll("transcript-segment-view-model, ytd-transcript-segment-renderer")]
        .map((s) => s.innerText.replace(/\s+/g, " ").trim());
    });
    // "0:42 42 seconds Uh, and so..." -> "0:42 Uh, and so..."
    let lines = segs.map((s) => s.replace(/^(\d+:\d+(?::\d+)?)\s+(?:\d+\s+hours?,?\s*)?(?:\d+\s+minutes?,?\s*)?(?:\d+\s+seconds?)?\s*/, "$1 "));
    // optional {from, to} in seconds: keep only that part (one talk out of a multi-talk video)
    const secs = (l) => l.split(" ")[0].split(":").reduce((a, b) => a * 60 + Number(b), 0);
    if (A.from != null || A.to != null) lines = lines.filter((l) => secs(l) >= (A.from ?? 0) && secs(l) <= (A.to ?? Infinity));
    await fs.writeFile(A.out, lines.join("\n"));
    out({ segments: lines.length, out: A.out });
  },

  // {space, url? | title?} -> opens a doc (url) or creates a new Google Doc titled `title`; -> {page, url, title, isMarkdownFile}
  async doc() {
    const task = await space();
    const page = await task.newPage();
    if (A.url) {
      await page.goto(A.url, { timeout: 45000 });
    } else {
      await page.goto("https://docs.new", { timeout: 45000 });
      await page.waitForURL(/\/document\/d\//, { timeout: 30000 });
      await page.waitForTimeout(3000);
      await page.click("loc=css:input.docs-title-input", { label: "edit document title" });
      await page.keyboard.press("ControlOrMeta+a");
      await page.keyboard.type(A.title || "YouTube talk summary");
      await page.keyboard.press("Enter");
    }
    await page.waitForTimeout(4000);
    // Only the title: every native doc has "Copy as / Paste from Markdown" menu items, so aria-labels can't tell them apart.
    const isMd = await page.evaluate(() => /\.md\b/i.test(document.title));
    out({ page: page.label, url: (await page.url()).split("#")[0], title: await page.title(), isMarkdownFile: isMd });
  },

  // {space, page, html, md} -> replaces the whole doc body with the HTML (md is the plain-text fallback)
  async paste() {
    const task = await space();
    const page = task.page(A.page);
    const html = await fs.readFile(A.html, "utf8");
    const md = A.md ? await fs.readFile(A.md, "utf8") : "";
    await page.mouse.click(700, 500, { label: "focus document body" });
    await page.keyboard.press("ControlOrMeta+a");
    await page.waitForTimeout(400);
    await page.keyboard.paste({ text: md, html });
    await page.waitForTimeout(10000);
    out({ pasted: true });
  },

  // {space, page, manifest} -> for each {anchor, file, w, h}: find anchor text, open a new line after it, paste the image
  async images() {
    const task = await space();
    const page = task.page(A.page);
    const items = JSON.parse(await fs.readFile(A.manifest, "utf8"));
    const done = [];
    await page.mouse.click(700, 500, { label: "focus document body" });
    for (const it of items) {
      await page.keyboard.press("Escape");
      await page.keyboard.press("ControlOrMeta+f");
      // If a side panel (e.g. Gemini) holds focus, Cmd+F does nothing and typing would land in the doc.
      const findOpen = await page
        .waitForFunction(() => /^Find in doc/i.test(document.activeElement?.getAttribute("aria-label") || ""), undefined, { timeout: 4000 })
        .then(() => true, () => false);
      if (!findOpen) throw new Error(`find box did not open before "${it.anchor}"; ${done.length} images inserted so far`);
      await page.keyboard.press("ControlOrMeta+a");
      await page.keyboard.type(it.anchor);
      await page.keyboard.press("Enter");
      await page.waitForTimeout(700);
      await page.keyboard.press("Escape");
      await page.waitForTimeout(400);
      if (/^Find in doc/i.test(await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "")))
        throw new Error(`focus stuck in find box at "${it.anchor}"`);
      await page.keyboard.press("End");
      await page.keyboard.press("Enter");
      await page.waitForTimeout(250);
      const b64 = (await fs.readFile(it.file)).toString("base64");
      // Explicit width/height or Docs inserts the image at natural size and it overflows the page.
      await page.keyboard.paste({
        text: "",
        html: `<img src="data:image/jpeg;base64,${b64}" width="${it.w}" height="${it.h}" style="width:${it.w}px;height:${it.h}px">`,
      });
      await page.waitForTimeout(2500);
      done.push(it.anchor);
    }
    out({ inserted: done.length });
  },

  // {space, page, docId, format: md|html|txt, out} -> saves the doc's current export (uses the page's login)
  async export() {
    const task = await space();
    const page = task.page(A.page);
    await page.waitForTimeout(3000);
    const r = await page.fetch(`https://docs.google.com/document/d/${A.docId}/export?format=${A.format}`, { saveAs: A.out, timeout: 60000 });
    out({ status: r.status, out: A.out });
  },

  // {space} -> closes the task space
  async finish() {
    const task = await space();
    await task.finish({ keep: A.keep ?? [] });
    out({ finished: true });
  },
};

if (!actions[A.action]) throw new Error(`unknown action ${A.action}; known: ${Object.keys(actions).join(", ")}`);
await actions[A.action]();
