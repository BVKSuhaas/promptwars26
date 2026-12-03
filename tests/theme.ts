import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { PALETTE } from "../src/experience";

const palette = {
  bg: "#0B0B0C", surface: "#171719", accent: "#C6A76B", text: "#F5F1E8",
};
const read = (path: string) => readFileSync(resolve(path), "utf8");
const files = (directory: string): string[] => readdirSync(directory, { withFileTypes: true }).flatMap((entry) =>
  entry.isDirectory() ? files(`${directory}/${entry.name}`) : [`${directory}/${entry.name}`],
);
const activeFiles = ["src", "public", "server", "shared"].flatMap(files)
  .filter((path) => /\.(css|tsx?|svg|html)$/.test(path));
const css = activeFiles.filter((path) => path.endsWith(".css")).map(read).join("\n");
for (const [role, color] of Object.entries(palette)) {
  assert.match(css, new RegExp(`--theme-${role}:\\s*${color}\\s*;`, "i"));
}
const used = new Set([...css.matchAll(/var\((--theme-[\w-]+)/g)].map((m) => m[1]));
for (const name of used) assert.ok(css.includes(`${name}:`), `${name} must resolve`);
const luminance = (hex: string) => hex.slice(1).match(/../g)!.reduce((total, pair, i) => {
  const c = parseInt(pair, 16) / 255;
  return total + [0.2126, 0.7152, 0.0722][i] * (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
}, 0);
for (const [front, back] of [[palette.text, palette.bg], [palette.text, palette.surface], [palette.accent, palette.surface], [palette.bg, palette.accent]]) {
  const [low, high] = [front, back].map(luminance).sort((a, b) => a - b);
  assert.ok((high + 0.05) / (low + 0.05) >= 4.5, `${front} over ${back}`);
}
assert.ok(Object.values(PALETTE).every((color) => color.toUpperCase() === palette.accent), "Persisted categories use the shared accent");
assert.match(read("index.html"), /name="theme-color" content="#0B0B0C"/i);
assert.ok(read("public/logo.svg").toUpperCase().includes(palette.accent));
assert.match(read("app.config.ts"), /logoUrl:\s*"https:\/\/[^"\s]+"/, "Platform logo must use a durable HTTPS literal");

// Inline SVG/TSX and print styles must use this palette, not merely inherit a
// correctly themed outer wrapper. Alpha variants retain their base paint.
const derived = ["#BBB8B2", "#DAD7CF", "#414040", "#242425"];
const approved = new Set([...Object.values(palette), ...derived].map((color) => color.toUpperCase()));
const channels = new Set([...approved].map((hex) => hex.slice(1).match(/../g)!.map((pair) => parseInt(pair, 16)).join(",")));
const paintIssues = new Set<string>();
for (const path of [...activeFiles, "index.html"]) {
  // The plain-black preset and its preview deliberately use true black, not the UI canvas.
  const source = path === "src/background/background.css"
    ? read(path).replace(/(\.cos-background(?:-preview)?--still\s*\{\s*background:\s*)#000(?=;\s*\})/g, "$1var(--theme-bg)")
    : read(path);
  for (const match of source.matchAll(/#[\da-f]{3,8}\b/gi)) {
    if (!approved.has(match[0].slice(0, 7).toUpperCase())) paintIssues.add(`${path}: non-palette paint ${match[0]}`);
  }
  for (const match of source.matchAll(/rgba?\(\s*(\d+)\s*[, ]\s*(\d+)\s*[, ]\s*(\d+)/gi)) {
    if (!channels.has(match.slice(1, 4).map(Number).join(","))) paintIssues.add(`${path}: non-palette RGB paint ${match[0]}`);
  }
  assert.doesNotMatch(source, /(?:color|background(?:-color)?|fill|stroke|border-color)\s*[:=]\s*["']?(?:white|black|gray|grey|silver|gold)\b/i, `${path}: named paint must use a theme role`);
}
assert.equal(paintIssues.size, 0, `Active paint audit:\n${[...paintIssues].join("\n")}`);
const glass = read("src/glass.css");
assert.match(glass, /@supports[^]*backdrop-filter/, "Glass has a feature-tested translucency path");
assert.match(glass, /--glass-exit-duration:\s*145ms/, "Exit duration matches parent removal lifecycle");
assert.ok(glass.includes('[data-leaving="true"]') && glass.includes(".workspace-view-leaving"), "Parent lifecycle hooks exist");
assert.match(glass, /prefers-reduced-motion:\s*reduce/, "Glass respects reduced motion");
assert.match(glass, /prefers-reduced-transparency:\s*reduce/, "Glass has opaque preference fallback");
console.log("PASS: four theme roles, derived tokens, text/action contrast, persisted categories, active-code/print palette audit, chrome/logo metadata and glass lifecycle/fallbacks.");
