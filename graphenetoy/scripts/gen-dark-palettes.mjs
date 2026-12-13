// Generates src/app/dark.css palette blocks: each Tailwind scale mirrored (50<->950 ...), with the
// palest shades mixed into the dark surface so tinted backgrounds stay calm.
import fs from "node:fs";
const [themeCss, christmasCss, out] = process.argv.slice(2);
const read = (css, re) => { const m = {}; for (const [, name, shade, value] of css.matchAll(re)) (m[name] ??= {})[shade] = value.trim(); return m; };
const base = read(fs.readFileSync(themeCss, "utf8"), /--color-([a-z]+)-(\d+):\s*([^;]+);/g);
const xmasText = fs.readFileSync(christmasCss, "utf8").replace(/\r\n/g, "\n");
const block = (sel) => { const i = xmasText.indexOf(sel.includes("{") ? sel : sel + " {"); return xmasText.slice(i, xmasText.indexOf("}", i)); };
const xmasSite = read(block(".theme-christmas,\n.theme-christmas-colors"), /--color-([a-z]+)-(\d+):\s*([^;]+);/g);
const xmasLanding = read(block(".theme-christmas {\n  --ds-primary-container: #1e6b38"), /--color-([a-z]+)-(\d+):\s*([^;]+);/g);
const SHADES = ["50","100","200","300","400","500","600","700","800","900","950"];
const MAP = { "50": "950", "100": "900", "200": "800", "300": "700", "400": "400", "500": "500", "600": "600", "700": "300", "800": "200", "900": "100", "950": "50" };
const mirror = (s) => MAP[s];
const MIX = { "50": 32, "100": 45, "200": 62, "300": 85 };
function darkScale(name, pal, surface) {
  if (pal !== base[name] && !(pal.__own950)) pal = { ...pal, '950': `color-mix(in oklab, ${pal['900']} 55%, #000)` };
  return SHADES.map((s) => {
    const src = pal[mirror(s)] ?? base[name][mirror(s)];
    const v = MIX[s] ? `color-mix(in oklab, ${src} ${MIX[s]}%, ${surface})` : src;
    return `  --color-${name}-${s}: ${v};`;
  }).join("\n");
}
const USED = ["amber","rose","sky","emerald","violet","slate","orange","neutral","indigo","teal","blue","cyan","pink","red","lime","yellow","green","stone","gray","zinc","purple","fuchsia"];
let css = "";
css += `/* Everyday colours, dark: Tailwind palettes mirrored. */\n.dark {\n${USED.map((n) => darkScale(n, base[n], "#14140f")).join("\n")}\n}\n\n`;
css += `/* Christmas colours, dark (site-wide remaps from christmas.css, mirrored). */\n.dark.theme-christmas-colors {\n${Object.keys(xmasSite).map((n) => darkScale(n, { ...base[n], ...xmasSite[n] }, "#15110f")).join("\n")}\n}\n\n`;
css += `/* Landing page Christmas mix, dark: the wrapper re-declares every palette, so all five are repeated here. */\n.dark .theme-christmas {\n${[...new Set([...Object.keys(xmasSite), ...Object.keys(xmasLanding)])].map((n) => darkScale(n, { ...base[n], ...xmasSite[n], ...(xmasLanding[n] ?? {}) }, "#15110f")).join("\n")}\n}\n`;
fs.writeFileSync(out, css);
console.log(Object.keys(xmasSite), Object.keys(xmasLanding));