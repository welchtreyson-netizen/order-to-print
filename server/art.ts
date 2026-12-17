import { readFileSync } from "node:fs";
import ot from "opentype.js";
import { sizes, type Badge } from "../shared/model.ts";
import { InputError } from "./intake.ts";

const fonts = ([500, 700] as const).map((weight) => {
  const bytes = readFileSync(
    new URL(
      "../node_modules/@fontsource/dm-sans/files/dm-sans-latin-" +
        weight +
        "-normal.woff",
      import.meta.url,
    ),
  );
  return {
    weight,
    face: ot.parse(Uint8Array.from(bytes).buffer),
    data: bytes.toString("base64"),
  };
});
const license = readFileSync(
  new URL("../node_modules/@fontsource/dm-sans/LICENSE", import.meta.url),
  "utf8",
);
function escape(text: string) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}
const defs =
  "<metadata>" +
  escape(license) +
  "</metadata><style>" +
  fonts
    .map(
      (f) =>
        "@font-face{font-family:Badge;src:url(data:font/woff;base64," +
        f.data +
        ') format("woff");font-weight:' +
        f.weight +
        "}",
    )
    .join("") +
  "</style>";
export function documentSvg(w: number, h: number, body: string) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}mm" height="${h}mm" viewBox="0 0 ${w} ${h}">${defs}${body}</svg>`;
}
function label(
  value: string,
  x: number,
  y: number,
  max: number,
  limit: number,
  bold = true,
  center = false,
) {
  const { face, weight } = fonts[bold ? 1 : 0];
  if (Array.from(value).some((c) => !face.charToGlyphIndex(c)))
    throw new InputError(
      "This typeface supports Latin text only. Check special characters.",
    );
  const width = face.getAdvanceWidth(value, 1, { kerning: false });
  const size = Math.min(max, limit / width);
  if (size < max * 0.47)
    throw new InputError("Shorten “" + value + "” to keep it readable.");
  return `<text x="${x}" y="${y}" text-anchor="${center ? "middle" : "start"}" font-family="Badge, sans-serif" font-size="${size}" textLength="${width * size}" lengthAdjust="spacingAndGlyphs" font-weight="${weight}" fill="#142237">${escape(value)}</text>`;
}

const colors = {
  Alpine: ["#fff6df", "#ff692e", "#a8c4f5", "#608ee9", "#2651bd", "#10295a"],
  Dusk: ["#f7eafa", "#ff7651", "#daa7e4", "#aa72cd", "#7843a5", "#411b66"],
  Grove: ["#eff5da", "#f7ad27", "#b6d887", "#7db174", "#348264", "#104b47"],
  Clay: ["#ffeedf", "#f5a830", "#ffb18a", "#fa7756", "#bf4540", "#762839"],
  Lagoon: ["#e3f9f7", "#ff805c", "#7ddbd9", "#42b6c5", "#147d9d", "#114569"],
};
// A fixed seed keeps the forest identical across review, approval and download.
function forest() {
  let seed = 17;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let path = "";
  for (let x = 0; x < 920; x += 6 + random() * 8) {
    const y = 516 + 37 * Math.sin((x - 125) / 178) - 0.00018 * (x - 340) ** 2;
    const h = (37 + random() * 49) * (x > 670 ? 1.65 : 1);
    const w = h * 0.21;
    path += `M${x.toFixed(1)} ${y.toFixed(1)} l${-w} 0 ${w * 0.55} ${-h * 0.39} h${-w * 0.28} l${w * 0.73} ${-h * 0.61} ${w * 0.73} ${h * 0.61} h${-w * 0.28} L${x + w} ${y} Z`;
  }
  return path.replace(/(\.\d)\d+/g, "$1");
}
const trees = forest();
function landscape(theme: Badge["theme"]) {
  const [bg, sun, haze, far, near, ink] = colors[theme];
  return `<rect width="900" height="550" fill="${bg}"/>
 <circle cx="733" cy="301" r="99" fill="${sun}"/>
 <path fill="${haze}" d="M0 385L85 365 202 405 325 373 413 396 564 325 630 354 719 297 790 332 900 234V550H0Z"/>
 <path fill="${far}" d="M0 355L164 414 255 393 311 415 450 399 567 361 639 386 784 316 900 344V550H0Z"/>
 <path fill="${near}" d="M0 388Q152 417 250 449T526 433L684 393 739 408 900 336V550H0Z"/>
 <path fill="${ink}" d="M0 442Q202 511 341 515T610 482Q727 445 900 408V550H0Z ${trees}"/>
 <path fill="none" stroke="#142237" stroke-width="3.8" stroke-linecap="round" d="M641 175q12 -1 19 7q4 -11 16 -14 M704 147q8 1 12 6q3 -8 11 -10 M620 212q6 -1 11 4q4 -7 9 -8"/>
 `;
}
const flower = Array.from(
  { length: 12 },
  (_, i) =>
    `<rect x="-3.5" y="-26" width="7" height="26" transform="rotate(${i * 30})"/>`,
).join("");
export function artwork(b: Badge, x = 0, y = 0) {
  const [w, h] = sizes[b.size];
  return `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="0 0 900 550" preserveAspectRatio="none" overflow="hidden">
 ${landscape(b.theme)}
 <g fill="#142237" transform="translate(78 76)">${flower}</g>
 ${label(b.event, 118, 88, 36, 455)}
 <rect x="651" y="47" width="196" height="56" rx="28" stroke="#142237" stroke-width="2.5" fill="none"/>
 ${label(b.role.toUpperCase(), 749, 84, 25, 158, true, true)}
 ${label(b.name, 49, 242, 100, 550)}
 ${label(b.organization, 54, 310, 43, 525, false)}
 </svg>`;
}
export function proof(b: Badge) {
  return documentSvg(...(sizes[b.size] as [number, number]), artwork(b));
}
