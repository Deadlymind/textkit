// Draws the Open Graph image (public/og.png, 1200×630).
// Run with: node scripts/make-og.mjs
// Uses sharp, which is installed alongside Next.js.
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
await mkdir(path.join(root, "public"), { recursive: true });

const W = 1200;
const H = 630;
const ink = "#0e1620";
const cyan = "#5fd4e6";
const paper = "#f4f8fa";
const serif = "Georgia, 'Times New Roman', serif";
const sans = "Segoe UI, Helvetica Neue, Arial, sans-serif";
const mono = "Consolas, Menlo, DejaVu Sans Mono, monospace";

// Ruled lines, like the writing pad on the home page.
let rules = "";
for (let y = 70; y < H; y += 40) rules += `<path d="M0 ${y}H${W}" stroke="${cyan}" stroke-opacity="0.07"/>`;

const chips = ["Counter", "Case", "Lines", "Find & replace", "Diff", "Clean up", "Generators", "Extractors", "Transforms"];
let chipSvg = "";
let x = 80;
let y = 478;
for (const label of chips) {
  const width = Math.round(label.length * 13.2 + 44);
  if (x + width > W - 80) {
    x = 80;
    y += 62;
  }
  chipSvg += `<rect x="${x}" y="${y}" width="${width}" height="46" rx="10" fill="#16222e" stroke="${cyan}" stroke-opacity="0.35"/>`;
  chipSvg += `<text x="${x + width / 2}" y="${y + 30}" text-anchor="middle" font-family="${mono}" font-size="21" fill="${paper}">${label.replace(/&/g, "&amp;")}</text>`;
  x += width + 14;
}

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <radialGradient id="glow" cx="88%" cy="8%" r="75%">
      <stop offset="0" stop-color="${cyan}" stop-opacity="0.22"/>
      <stop offset="0.6" stop-color="${cyan}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="${ink}"/>
  ${rules}
  <rect width="${W}" height="${H}" fill="url(#glow)"/>

  <g transform="translate(80 70)">
    <rect width="64" height="64" rx="14" fill="#0c7c92"/>
    <path d="M15 21h22M26 21v23" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
    <rect x="43" y="16" width="5.2" height="33" rx="2.6" fill="#a5ecf7"/>
    <text x="84" y="45" font-family="${mono}" font-size="36" font-weight="700" fill="${paper}">Text<tspan fill="${cyan}">Kit</tspan></text>
  </g>

  <text x="80" y="262" font-family="${serif}" font-size="88" fill="${paper}">Every little job</text>
  <text x="80" y="356" font-family="${serif}" font-size="88" fill="${paper}">you do to <tspan fill="${cyan}" font-style="italic">text</tspan></text>
  <rect x="648" y="288" width="7" height="78" rx="3" fill="${cyan}"/>
  <text x="80" y="420" font-family="${sans}" font-size="28" fill="#9fb2c0">Free text tools that run in your browser. Nothing is uploaded.</text>

  ${chipSvg}
</svg>`;

await sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toFile(path.join(root, "public", "og.png"));
console.log("public/og.png written");
