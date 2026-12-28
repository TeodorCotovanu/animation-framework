// Stills of any composition: node tools/stills.mjs <CompId> <outPrefix> <frame,frame,...> [scale=0.5]
// ENTRY=src/sandboxes/<box>/index.tsx renders a sandbox copy instead of the main entry. Bundles once, GPU via ANGLE, jpeg.
// One browser for all stills (STILLS_FRESH=1 = old behaviour). PROPS='{"qa":true}' QA_OUT=file.jsonl collects scene-lint lines.
// Bundles go to out/tmp (each one copies public/), never the system temp folder. CHROME=path uses an installed Chrome.
import fs from "node:fs";
const TMP = process.env.REMOTION_TMP || process.cwd() + "/out/tmp";
fs.mkdirSync(TMP, { recursive: true }); process.env.TEMP = process.env.TMP = TMP;
// one render at a time on this PC (16 GB RAM): a lock folder, stale after 8 min
const LOCK = TMP + "/render.lock";
for (;;) {
  try { fs.mkdirSync(LOCK); break; } catch { try { if (Date.now() - fs.statSync(LOCK).mtimeMs > 480000) fs.rmdirSync(LOCK); } catch {} await new Promise((r) => setTimeout(r, 3000)); }
}
const unlock = () => { try { fs.rmdirSync(LOCK); } catch {} };
process.on("exit", unlock); process.on("SIGINT", () => process.exit(1)); process.on("uncaughtException", (e) => { console.error(e); process.exit(1); });
const { bundle } = await import("@remotion/bundler");
const { renderStill, selectComposition, openBrowser } = await import("@remotion/renderer");
const path = await import("node:path");
const [id, prefix, frames, scale = "0.5"] = process.argv.slice(2);
if (!id || !prefix || !frames) { console.error("usage: node tools/stills.mjs <CompId> <outPrefix> <frames> [scale]"); process.exit(2); }
fs.mkdirSync(path.dirname(path.resolve(prefix + "x")), { recursive: true });
const browserExecutable = process.env.CHROME || null;
const chromiumOptions = { gl: "angle" };
const inputProps = process.env.PROPS ? JSON.parse(process.env.PROPS) : {};
const serveUrl = await bundle({ entryPoint: path.resolve(process.env.ENTRY || "src/index.ts"), publicDir: null });
const composition = await selectComposition({ serveUrl, id, browserExecutable, chromiumOptions, inputProps, timeoutInMilliseconds: 180000 });
// QA lines from the page (inputProps {qa:true}: the composition console.logs "QA {...}" per frame) -> QA_OUT (jsonl)
const QA_OUT = process.env.QA_OUT;
if (QA_OUT) fs.writeFileSync(QA_OUT, "");
const onBrowserLog = (l) => {
  if (QA_OUT && l.text.startsWith("QA ")) { fs.appendFileSync(QA_OUT, l.text.slice(3) + "\n"); return; }
  if (l.type === "error" || l.type === "warning") console.log(`[${l.type}]`, l.text.slice(0, 300));
};
// One browser for the whole batch (D-109: a fresh browser per still cost ~10 s each). A still sometimes hangs on its
// first frame (delayRender kit never cleared): 60 s per try, 3 tries; after a failure the browser is replaced.
// The bundle is always removed, even after a crash.
let browser = null;
const fresh = async () => { try { await browser?.close({ silent: true }); } catch {} browser = await openBrowser("chrome", { browserExecutable, chromiumOptions }); };
const SHARE = process.env.STILLS_FRESH !== "1";
try {
  if (SHARE) await fresh();
  for (const f of frames.split(",").map(Number)) {
    for (let i = 0; ; i++) {
      const t0 = Date.now();
      try {
        await renderStill({ composition, serveUrl, frame: f, output: `${prefix}${String(f).padStart(4, "0")}.jpg`, imageFormat: "jpeg", jpegQuality: 88, scale: Number(scale),
          browserExecutable, chromiumOptions, inputProps, timeoutInMilliseconds: 25000, onBrowserLog, ...(SHARE ? { puppeteerInstance: browser } : {}) });
        console.log("still", f, ((Date.now() - t0) / 1000).toFixed(1) + "s" + (i ? ` (try ${i + 1})` : ""));
        break;
      } catch (e) {
        console.log("still", f, "FAILED try", i + 1, String(e).split(String.fromCharCode(10))[0].slice(0, 160));
        if (i === 2) throw e;
        if (SHARE) await fresh();
      }
    }
  }
} finally {
  try { await browser?.close({ silent: true }); } catch {}
  // the bundle folder is ~100 MB+ per run: remove it so out/tmp does not fill up
  try { fs.rmSync(serveUrl, { recursive: true, force: true }); } catch {}
}
