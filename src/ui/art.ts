/**
 * All card artwork, as SVG strings. Card faces use a 100 x 160 viewBox.
 *
 * The 22 majors are windows onto one continuous landscape (dusk -> night -> dawn).
 * Neighbouring cards overlap by a fixed step in the major foundation, so a finished
 * foundation shows the whole picture.
 */
import { decodeCard } from "../game.ts";

export const CARD_W = 100;
export const CARD_H = 160;
/** Horizontal distance between neighbouring majors in the foundation, in card units. */
export const MAJOR_STEP = 27.4;
export const PANORAMA_W = MAJOR_STEP * 21 + CARD_W;

type SuitArt = { ink: string; mid: string; paper: string; glyph: string };

const CREAM = "#fdf0dc";
const GOLD = "#ffc65c";
const CORAL = "#ff8163";
const SHADE = "#1b1338";

// Glyphs are drawn around 0,0 and span roughly -11..11.
export const SUIT_ART: readonly SuitArt[] = [
  {
    ink: "#a92f2b",
    mid: "#e58168",
    paper: "#fadccf",
    glyph: `<path d="M-8.4-10H8.4C8.6-1.6 5.6 3 1.7 4.2V7.4L6 10.6H-6L-1.7 7.4V4.2C-5.6 3-8.6-1.6-8.4-10Z"/>`,
  },
  {
    ink: "#23568c",
    mid: "#79a9cf",
    paper: "#d6e6f0",
    glyph: `<path d="M0-12 3-7.6V2.6H7.4V5.6H1.6V8.4A2.2 2.2 0 1 1-1.6 8.4V5.6H-7.4V2.6H-3V-7.6Z"/>`,
  },
  {
    ink: "#9a6400",
    mid: "#e5ad3b",
    paper: "#fae8b4",
    glyph: `<path fill-rule="evenodd" d="${starPath(8, 11.4, 5.6)}M0-2.7A2.7 2.7 0 1 0 0 2.7 2.7 2.7 0 1 0 0-2.7Z"/>`,
  },
  {
    ink: "#2f6b3c",
    mid: "#84b577",
    paper: "#d9e9c9",
    glyph: `<path d="M0-12C4.6-9 5.4-4.6 1.4-2V.4L6.8-2 1.4 4.4V6L5.4 5.4 1.4 9.4V11.4H-1.4V7L-6.8 7.6-1.4 2.6V1.6L-5.8 1-1.4-1.6V-2C-5.4-4.6-4.6-9 0-12Z"/>`,
  },
];

const RANK_LABELS: Record<number, string> = { 1: "A", 11: "J", 12: "Q", 13: "K" };

export function rankLabel(rank: number): string {
  return RANK_LABELS[rank] ?? String(rank);
}

/* ---------- helpers ---------- */

function starPath(points: number, outer: number, inner: number, cx = 0, cy = 0, turn = 0): string {
  let d = "";
  for (let i = 0; i < points * 2; i++) {
    const radius = i % 2 === 0 ? outer : inner;
    const angle = (i * Math.PI) / points - Math.PI / 2 + turn;
    d += `${i === 0 ? "M" : "L"}${(cx + Math.cos(angle) * radius).toFixed(2)} ${(cy + Math.sin(angle) * radius).toFixed(2)}`;
  }
  return `${d}Z`;
}

const star = (points: number, outer: number, inner: number, cx: number, cy: number, fill: string, turn = 0): string =>
  `<path fill="${fill}" d="${starPath(points, outer, inner, cx, cy, turn)}"/>`;

const circle = (cx: number, cy: number, r: number, fill: string, extra = ""): string =>
  `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" ${extra}/>`;

const ring = (cx: number, cy: number, r: number, stroke: string, width: number): string =>
  `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${stroke}" stroke-width="${width}"/>`;

const path = (d: string, fill: string, extra = ""): string => `<path d="${d}" fill="${fill}" ${extra}/>`;

const line = (d: string, stroke: string, width: number, extra = ""): string =>
  `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;

const mirror = (content: string): string => `${content}<g transform="scale(-1 1)">${content}</g>`;

const around = (count: number, draw: (index: number) => string, turn = 0): string =>
  Array.from({ length: count }, (_, i) => `<g transform="rotate(${((i * 360) / count + turn).toFixed(2)})">${draw(i)}</g>`).join("");

/* ---------- majors: drawn around 0,0, roughly 76 wide and 100 tall ---------- */

const MAJOR_ART: readonly string[] = [
  // 0 fool
  mirror(
    path("M0 8V-26C-10-40-36-38-37-6-30-18-22-12-20 8Z", CORAL) + circle(-37, -3, 4.6, GOLD),
  ) +
    path("M-11 8C-12-14-6-32 0-44 6-32 12-14 11 8Z", CREAM) +
    circle(0, -45, 4.6, GOLD) +
    path("M-20 14H20V20A20 24 0 0 1-20 20Z", CREAM) +
    `<rect x="-23" y="6" width="46" height="9" rx="4.5" fill="${GOLD}"/>` +
    mirror(path("M-13 24A4.5 4.5 0 0 1-4 24Z", SHADE)) +
    line("M-8 32Q0 39 8 32", SHADE, 2.4),
  // 1 magician
  `<g transform="scale(1.16)">` +
    line("M0-32C7-43 26-44 26-32S7-21 0-32-26-43-26-32-7-21 0-32Z", GOLD, 5) +
    `<g transform="rotate(38 0 14)"><rect x="-3.6" y="-14" width="7.2" height="58" rx="3.6" fill="${CREAM}"/><rect x="-3.6" y="-14" width="7.2" height="11" rx="3" fill="${CORAL}"/><rect x="-3.6" y="34" width="7.2" height="10" rx="3" fill="${CORAL}"/></g>` +
    star(4, 11, 2.6, 22, -10, GOLD) +
    star(4, 7, 1.8, -18, 0, CREAM) +
    star(4, 5, 1.4, -24, 24, GOLD) +
    star(4, 6, 1.6, 24, 30, CREAM) +
    "</g>",
  // 2 priestess
  `<rect x="-37" y="-32" width="13" height="70" fill="${CREAM}"/><rect x="-40" y="-40" width="19" height="8" rx="2" fill="${CREAM}"/><rect x="-40" y="38" width="19" height="7" rx="2" fill="${CREAM}"/>` +
    `<rect x="24" y="-32" width="13" height="70" fill="${SHADE}"/><rect x="21" y="-40" width="19" height="8" rx="2" fill="${SHADE}"/><rect x="21" y="38" width="19" height="7" rx="2" fill="${SHADE}"/>` +
    path("M-15-26A17 17 0 1 0 15-26 13 13 0 1 1-15-26Z", GOLD) +
    circle(0, -28, 6, CREAM) +
    path("M0-4C12 8 15 24 15 45H-15C-15 24-12 8 0-4Z", CREAM) +
    line("M0 12V38M-6 20H6", CORAL, 3),
  // 3 empress
  path("M-9-25-15-44-5-36 0-47 5-36 15-44 9-25Z", GOLD) +
    circle(0, 8, 34, CORAL) +
    path("M0-20C17-8 17 24 0 36-17 24-17-8 0-20Z", CREAM) +
    [[0, -9], [-5, 1], [5, 1], [0, 10], [-5, 19], [5, 19], [0, 28]]
      .map(([x, y]) => path(`M${x} ${y - 5}C${x + 4} ${y} ${x + 3} ${y + 4} ${x} ${y + 4}S${x - 4} ${y} ${x} ${y - 5}Z`, "#c8323e"))
      .join(""),
  // 4 emperor
  mirror(line("M-9-20C-42-38-46 16-22 15-8 14-10-6-22-3", GOLD, 8.5)) +
    path("M-14-22H14L10 24 0 38-10 24Z", CREAM) +
    path("M-14-27-17-45-7-36 0-48 7-36 17-45 14-27Z", CORAL) +
    mirror(path("M-10-4-3 0-9 3Z", SHADE)) +
    path("M-5 25H5L0 32Z", SHADE),
  // 5 hierophant
  [-36, 36]
    .map((angle, i) => {
      const fill = i ? GOLD : CREAM;
      return `<g transform="rotate(${angle})">${ring(0, -34, 10, fill, 6)}<rect x="-3.2" y="-25" width="6.4" height="70" rx="2" fill="${fill}"/><path d="M2 28H15V34H10V38H15V44H2Z" fill="${fill}"/></g>`;
    })
    .join("") +
    circle(0, 0, 7, CORAL) +
    line("M0-47V-24M-8-40H8M-5.5-32H5.5", CORAL, 3.4),
  // 6 lovers
  `<g transform="translate(-9 6) rotate(-14)">${path("M0 32C-42 4-30-24-13-24-5-24 0-18 0-12 0-18 5-24 13-24 30-24 42 4 0 32Z", CORAL)}</g>` +
    `<g transform="translate(11 0) rotate(14) scale(.82)">${path("M0 32C-42 4-30-24-13-24-5-24 0-18 0-12 0-18 5-24 13-24 30-24 42 4 0 32Z", CREAM)}</g>` +
    line("M-34 38 32-38", GOLD, 3.4) +
    path("M38-45 34-28 22-38Z", GOLD) +
    line("M-34 38V28M-34 38H-24M-29 32V22M-29 32H-19", GOLD, 2.6),
  // 7 chariot
  mirror(
    path("M-14-4C-24-30-38-32-41-33-41-20-36-6-18 6Z", CREAM) +
      path("M-14 4C-26-6-36-8-40-8-38 4-30 14-16 14Z", GOLD),
  ) +
    circle(0, 14, 25, SHADE) +
    ring(0, 14, 23, GOLD, 5) +
    `<g transform="translate(0 14)">${around(8, () => `<rect x="-1.7" y="-22" width="3.4" height="18" fill="${CREAM}"/>`)}</g>` +
    circle(0, 14, 6.5, CORAL) +
    star(4, 12, 3, 0, -30, GOLD),
  // 8 strength
  star(14, 42, 31, 0, 0, CORAL) +
    star(14, 34, 27, 0, 0, GOLD, Math.PI / 14) +
    mirror(circle(-17, -18, 7, CREAM)) +
    path("M-21-10C-21-28 21-28 21-10 21 10 13 25 0 25S-21 10-21-10Z", CREAM) +
    mirror(line("M-14-8Q-9-13-5-8", SHADE, 2.8)) +
    path("M-7 4H7L0 12Z", SHADE) +
    line("M0 11V16M-8 15Q-4 20 0 16 4 20 8 15", SHADE, 2.2),
  // 9 hermit
  `<g transform="translate(0 6)">${around(8, () => `<rect x="-1.2" y="-44" width="2.4" height="9" rx="1.2" fill="${GOLD}"/>`, 22.5)}</g>` +
    ring(0, -36, 7, CREAM, 3.6) +
    path("M-20-14C-14-27 14-27 20-14Z", CREAM) +
    path("M-17-12H17L21 30H-21Z", SHADE) +
    star(6, 17, 8, 0, 10, GOLD) +
    star(6, 8, 4, 0, 10, CREAM) +
    line("M-17-12-21 30M17-12 21 30", CREAM, 3.4) +
    `<rect x="-25" y="29" width="50" height="9" rx="3" fill="${CREAM}"/>`,
  // 10 fortune
  ring(0, 0, 33, GOLD, 6) +
    around(8, (i) => `<rect x="-2" y="-31" width="4" height="22" fill="${CREAM}"/>${circle(0, -39, 4.4, i % 2 ? CORAL : CREAM)}`) +
    ring(0, 0, 18, CREAM, 2.6) +
    circle(0, 0, 9, CORAL) +
    star(4, 7, 2, 0, 0, CREAM),
  // 11 justice
  path("M0-48 4.5-40V32H-4.5V-40Z", CREAM) +
    `<rect x="-11" y="30" width="22" height="5" rx="2" fill="${GOLD}"/><rect x="-2.6" y="34" width="5.2" height="9" fill="${CORAL}"/>${circle(0, 45, 4, GOLD)}` +
    line("M-28-22Q0-31 28-22", GOLD, 4.4) +
    mirror(line("M-28-22-38 8M-28-22-18 8", CREAM, 1.8) + path("M-41 8H-15A13 12 0 0 1-41 8Z", CORAL)),
  // 12 hanged one
  `<rect x="-36" y="-46" width="72" height="8" rx="3" fill="${CREAM}"/>` +
    mirror(`<rect x="-34" y="-46" width="6" height="90" rx="2" fill="${CREAM}"/>`) +
    line("M0-38V-24", GOLD, 3) +
    line("M0-24V2M0 2-13-8 0-16", CORAL, 7.4) +
    path("M-9 0H9L7 22H-7Z", GOLD) +
    line("M-7 20-15 8M7 20 15 8", GOLD, 5) +
    star(12, 14, 10, 0, 33, GOLD) +
    circle(0, 32, 8, CREAM),
  // 13 death
  line("M-34 44 22-40", CREAM, 4.4) +
    path("M26-46C2-50-22-42-36-22-18-32 0-34 17-31Z", GOLD) +
    path("M-23 4C-23-18-12-24 2-24S27-18 27 4C27 13 22 17 17 19V32H-13V19C-18 17-23 13-23 4Z", CREAM) +
    circle(-8, 4, 6.6, SHADE) +
    circle(12, 4, 6.6, SHADE) +
    path("M2 10 5.6 18H-1.6Z", SHADE) +
    line("M-5 25V32M2 25V32M9 25V32", SHADE, 2.2),
  // 14 temperance
  line("M-13-24C6-20-12 6 12 12", "#8ed8e2", 7) +
    `<g transform="translate(-22 -26) rotate(62)">${path("M-13-13H13C13 2 7 8 2.6 9V17H9V21H-9V17H-2.6V9C-7 8-13 2-13-13Z", GOLD)}</g>` +
    `<g transform="translate(13 23)">${path("M-15-13H15C15 3 8 9 3 10V18H10V23H-10V18H-3V10C-8 9-15 3-15-13Z", CREAM)}</g>` +
    star(4, 9, 2.4, 25, -26, CREAM) +
    star(4, 6, 1.6, -26, 20, GOLD),
  // 15 devil
  mirror(path("M-9-18C-20-22-26-32-22-48-40-34-36-6-16-2Z", GOLD)) +
    mirror(path("M-17-4-38-6-20 8Z", CORAL)) +
    path("M-20-14Q0-24 20-14L15 20 0 45-15 20Z", CORAL) +
    mirror(path("M-15-2-4 4-13 7Z", CREAM)) +
    star(5, 7, 2.8, 0, -11, GOLD, Math.PI) +
    mirror(path("M-8 19-2 21-6 27Z", CREAM)) +
    line("M-9 18Q0 23 9 18", SHADE, 2.4),
  // 16 tower
  `<g transform="translate(5 -26) rotate(16)">${path("M-19 0V-15H-12V-9H-5V-15H5V-9H12V-15H19V0Z", GOLD)}</g>` +
    path("M-15-18H15L20 45H-20Z", CREAM) +
    path("M-4 45V34A4 4 0 0 1 4 34V45ZM-9-6A3 3 0 0 1-3-6V4H-9ZM5 11A3 3 0 0 1 11 11V21H5Z", SHADE) +
    path("M36-44 12-6 21-4 8 26 34-12 24-14Z", CORAL) +
    circle(-28, 4, 3, GOLD) +
    circle(-31, 22, 2.4, CORAL) +
    circle(31, 30, 3, GOLD),
  // 17 star
  star(8, 38, 11, 0, -8, GOLD) +
    star(8, 20, 8, 0, -8, CREAM, Math.PI / 8) +
    [[-29, -38], [29, -38], [-34, 18], [34, 18]].map(([x, y]) => star(4, 7, 1.8, x, y, CREAM)).join("") +
    line("M-32 34Q-24 28-16 34T0 34 16 34 32 34", "#8ed8e2", 3.4) +
    line("M-22 43Q-15 38-7 43T8 43 22 43", "#8ed8e2", 3.4),
  // 18 moon
  path("M12-45A33 33 0 1 0 12 19C-6 13-8 4 1 1L-5-8 3-14C-4-24 2-38 12-45Z", CREAM) +
    line("M-15-15Q-10-11-5-15", SHADE, 2.6) +
    star(4, 8, 2, 25, -20, GOLD) +
    star(4, 5, 1.4, 31, 2, CREAM) +
    [[-24, 34], [-8, 38], [8, 38], [24, 34]].map(([x, y]) => path(`M${x} ${y - 9}C${x + 6} ${y + 1} ${x + 4} ${y + 6} ${x} ${y + 6}S${x - 6} ${y + 1} ${x} ${y - 9}Z`, GOLD)).join(""),
  // 19 sun
  around(8, () => path("M-6-24 0-46 6-24Z", GOLD)) +
    around(8, () => line("M0-25C5-30-5-34 0-40", CORAL, 3.6), 22.5) +
    circle(0, 0, 23, GOLD) +
    circle(0, 0, 18.5, CREAM) +
    mirror(line("M-10-3Q-7-7-4-3", SHADE, 2.4)) +
    line("M-7 6Q0 12 7 6", SHADE, 2.4),
  // 20 judgement
  `<g transform="rotate(-38)"><rect x="-38" y="-3" width="56" height="6" rx="3" fill="${GOLD}"/>${path("M14-4C24-5 30-9 36-16V16C30 9 24 5 14 4Z", GOLD)}${circle(-38, 0, 4.4, CREAM)}${path("M-22 3H4V31L-9 23-22 31Z", CREAM)}${line("M-9 7V19M-15 12H-3", CORAL, 4)}</g>` +
    line("M20-44 23-52M34-34 41-40M38-20 46-20", CORAL, 3.4) +
    star(4, 8, 2, -26, -26, CREAM) +
    star(4, 6, 1.6, 28, 30, GOLD),
  // 21 world
  mirror(
    Array.from({ length: 9 }, (_, i) => {
      const angle = (100 + i * 20.5) * (Math.PI / 180);
      const x = Math.cos(angle) * 31;
      const y = Math.sin(angle) * 40;
      return `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="4.6" ry="9.4" fill="${i % 2 ? CREAM : GOLD}" transform="rotate(${(100 + i * 20.5 + 28).toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)})"/>`;
    }).join(""),
  ) +
    circle(0, 0, 18, "#8ed8e2") +
    path("M-14-11C-4-19 6-14 2-7S-10-2-8 4-16 6-17.6-3ZM5 1C13-3 18 1 17.6 5 15 14 8 17 3 17.6 7 11 0 6 5 1Z", CREAM) +
    line("M-9 45 0 39 9 45", CORAL, 4.4),
];

/* ---------- courts ---------- */

const SKIN = ["#8d5140", "#e0a884", "#5f3a36", "#c68460"];

function court(rank: number, suit: number): string {
  const { ink, mid, paper, glyph } = SUIT_ART[suit];
  const skin = SKIN[(suit + rank) % SKIN.length];
  const dark = `color-mix(in oklab, ${ink} 62%, #130b22)`;
  const badge = (x: number, y: number, size: number, fill: string): string =>
    `<g transform="translate(${x} ${y}) scale(${size})" fill="${fill}">${glyph}</g>`;
  const face =
    `<rect x="43.5" y="98" width="13" height="20" fill="color-mix(in oklab, ${skin} 80%, #130b22)"/>` +
    path("M35 74H65V90C65 102 57 109 50 109S35 102 35 90Z", skin) +
    line("M40.5 85.5Q43.5 83 46.5 85.5M53.5 85.5Q56.5 83 59.5 85.5", "#1c1026", 2) +
    line("M50 86V95H52.5", `color-mix(in oklab, ${skin} 62%, #130b22)`, 1.8);
  const lips = path("M45.5 100.5Q50 98 54.5 100.5 50 104.5 45.5 100.5Z", "#7c2430");

  if (rank === 11) {
    return (
      path("M29 80C27 58 73 58 71 80L73 103H27Z", dark) +
      path("M6 160C6 131 24 117 50 117S94 131 94 160Z", ink) +
      face +
      lips +
      path("M35 116 50 136 65 116 72 121 50 150 28 121Z", mid) +
      path("M27 76C24 52 46 44 72 56 78 60 76 68 71 76Z", ink) +
      `<rect x="28" y="72" width="44" height="7" rx="3.5" fill="${mid}"/>` +
      path("M66 57C70 40 82 36 90 38 88 50 82 58 70 62Z", mid) +
      line("M68 60Q76 46 88 40", ink, 1.6) +
      badge(50, 147, 0.62, paper)
    );
  }
  if (rank === 12) {
    return (
      path("M50 56C22 56 24 90 21 126 20 140 14 150 10 160H90C86 150 80 140 79 126 76 90 78 56 50 56Z", dark) +
      path("M16 160C18 134 32 121 50 121S82 134 84 160Z", ink) +
      face +
      lips +
      path("M35 82C36 72 44 68 50 67 56 68 64 72 65 82V72H35Z", dark) +
      path("M30 71 25 45 38 57 50 38 62 57 75 45 70 71Z", mid) +
      circle(25, 44, 3.2, ink) +
      circle(50, 37, 3.6, ink) +
      circle(75, 44, 3.2, ink) +
      `<rect x="29.5" y="66" width="41" height="6" rx="2" fill="${ink}"/>` +
      [-14, -7, 0, 7, 14].map((x) => circle(50 + x, 127 - (x * x) / 40, 3, mid)).join("") +
      badge(50, 145, 0.78, paper)
    );
  }
  return (
    path("M2 160C2 130 22 116 50 116S98 130 98 160Z", ink) +
    path("M26 121 50 160H34L12 131ZM74 121 50 160H66L88 131Z", mid) +
    path("M31 76H69V104H31Z", dark) +
    face +
    path("M31 88C36 90 37 97 43 97.5 47 98 48 96.5 50 96.5S53 98 57 97.5C63 97 64 90 69 88 72 112 62 122 50 139 38 122 28 112 31 88Z", dark) +
    path("M45.5 102.5Q50 100.5 54.5 102.5 50 105.5 45.5 102.5Z", "#b5534f") +
    path("M28 75V46L37 54 43.5 40 50 48 56.5 40 63 54 72 46V75Z", mid) +
    `<rect x="26" y="69" width="48" height="8" rx="3" fill="${ink}"/>` +
    badge(50, 60, 0.6, ink) +
    badge(19, 149, 0.55, paper) +
    badge(81, 149, 0.55, paper)
  );
}

/* ---------- pips ---------- */

const L = 31;
const R = 69;
const M = 50;
const PIPS: Record<number, readonly (readonly [number, number])[]> = {
  2: [[M, 66], [M, 122]],
  3: [[M, 56], [M, 94], [M, 132]],
  4: [[L, 66], [R, 66], [L, 122], [R, 122]],
  5: [[L, 62], [R, 62], [M, 94], [L, 126], [R, 126]],
  6: [[L, 58], [R, 58], [L, 94], [R, 94], [L, 130], [R, 130]],
  7: [[L, 58], [R, 58], [M, 76], [L, 94], [R, 94], [L, 130], [R, 130]],
  8: [[L, 58], [R, 58], [M, 76], [L, 94], [R, 94], [M, 112], [L, 130], [R, 130]],
  9: [[L, 53], [R, 53], [L, 80], [R, 80], [M, 94], [L, 108], [R, 108], [L, 135], [R, 135]],
  10: [[L, 53], [R, 53], [M, 66.5], [L, 80], [R, 80], [L, 108], [R, 108], [M, 121.5], [L, 135], [R, 135]],
};

/* ---------- faces ---------- */

const text = (x: number, y: number, size: number, anchor: string, fill: string, value: string): string =>
  `<text x="${x}" y="${y}" font-size="${size}" text-anchor="${anchor}" fill="${fill}">${value}</text>`;

/** `.full` is shown at normal sizes, `.tiny` when cards are too small for fine detail. */
export function cardFace(card: string): string {
  const decoded = decodeCard(card);
  let body: string;
  if (decoded.kind === "major") {
    const label = String(decoded.rank);
    // Two digits have to fit the sliver left visible in the foundation.
    const [inset, size] = decoded.rank > 9 ? [4.5, 23] : [8, 26];
    body =
      `<g class="full">${text(inset, 24.5, size, "start", CREAM, label)}${text(CARD_W - inset, 24.5, size, "end", CREAM, label)}</g>` +
      `<g class="tiny">${text(50, 33, 42, "middle", CREAM, label)}</g>` +
      `<g class="emblem" transform="translate(50 91)">${MAJOR_ART[decoded.rank]}</g>`;
  } else {
    const { ink, glyph } = SUIT_ART[decoded.suitIndex];
    const label = rankLabel(decoded.rank);
    const at = (x: number, y: number, scale: number): string =>
      `<g transform="translate(${x} ${y}) scale(${scale})" fill="${ink}">${glyph}</g>`;
    const pips = PIPS[decoded.rank];
    const art =
      decoded.rank === 1 ? at(50, 92, 3.5) : pips ? pips.map(([x, y]) => at(x, y, decoded.rank > 8 ? 0.98 : 1.12)).join("") : court(decoded.rank, decoded.suitIndex);
    body =
      `<g class="full">${text(8, 24.5, 27, "start", ink, label)}${at(84, 16, 0.84)}${art}</g>` +
      `<g class="tiny">${text(5, 33, 42, "start", ink, label)}${at(79, 19, 1.25)}${at(50, 104, 3.2)}</g>`;
  }
  return `<svg viewBox="0 0 ${CARD_W} ${CARD_H}" aria-hidden="true">${body}</svg>`;
}

/* ---------- panorama ---------- */

export function panoramaUrl(): string {
  const width = PANORAMA_W;
  const sky = ["#c9472f", "#bb3550", "#8d2b68", "#57307f", "#323584", "#214a86", "#1f6684", "#2a7f7c", "#6b9169", "#cf9440"];
  const stops = sky.map((color, i) => `<stop offset="${(i / (sky.length - 1)).toFixed(3)}" stop-color="${color}"/>`).join("");

  let seed = 7;
  const random = (): number => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  let stars = "";
  for (let i = 0; i < 230; i++) {
    // Triangular distribution: the sky is starriest in the middle, at midnight.
    const x = ((random() + random()) / 2) * width;
    const y = 6 + random() * 112;
    const r = 0.35 + random() * 0.8;
    stars += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(2)}" opacity="${(0.25 + random() * 0.55).toFixed(2)}"/>`;
  }

  const ridge = (base: number, amplitude: number, frequency: number, phase: number): string => {
    let d = `M0 ${CARD_H}`;
    for (let x = 0; x <= width + 4; x += 4) {
      const y =
        base +
        Math.sin(x * frequency + phase) * amplitude +
        Math.sin(x * frequency * 2.3 + phase * 1.7) * amplitude * 0.45 +
        Math.sin(x * frequency * 5.1 + phase) * amplitude * 0.12;
      d += `L${x} ${y.toFixed(1)}`;
    }
    return `${d}L${width + 4} ${CARD_H}Z`;
  };

  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width * 3}" height="${CARD_H * 3}" viewBox="0 0 ${width} ${CARD_H}" preserveAspectRatio="none">` +
    `<defs><linearGradient id="s">${stops}</linearGradient>` +
    `<linearGradient id="v" x2="0" y2="1"><stop stop-color="#0c0626" stop-opacity=".5"/><stop offset=".5" stop-color="#0c0626" stop-opacity=".12"/><stop offset=".85" stop-color="#ffd9a0" stop-opacity=".2"/></linearGradient>` +
    `<radialGradient id="g"><stop stop-color="#ffd27a" stop-opacity=".85"/><stop offset="1" stop-color="#ffb060" stop-opacity="0"/></radialGradient></defs>` +
    `<rect width="${width}" height="${CARD_H}" fill="url(#s)"/><rect width="${width}" height="${CARD_H}" fill="url(#v)"/>` +
    `<g fill="#fff3dc">${stars}</g>` +
    `<ellipse cx="30" cy="138" rx="120" ry="80" fill="url(#g)"/><ellipse cx="${width - 34}" cy="136" rx="150" ry="95" fill="url(#g)"/>` +
    `<path d="${ridge(131, 7, 0.021, 0.6)}" fill="#160b33" opacity=".34"/>` +
    `<path d="${ridge(141, 6, 0.033, 2.4)}" fill="#130930" opacity=".5"/>` +
    `<path d="${ridge(151, 3.4, 0.05, 4.4)}" fill="#0e0627" opacity=".72"/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}
