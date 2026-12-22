import { decodeCard, type State } from "../game.ts";
import type { Spot } from "../play.ts";
import { MAJOR_STEP, PANORAMA_W } from "./art.ts";

/** A game spot, or the off-screen deck cards are dealt from. */
export type TableSpot = Spot | { at: "deck" };

export type Pose = { x: number; y: number; r: number };

export type Layout = {
  width: number;
  height: number;
  /** Card size in px. */
  cw: number;
  ch: number;
  /** Cards too small for detailed faces. */
  tiny: boolean;
  /** Left edge of the board and centre height of the foundation row. */
  left: number;
  rowY: number;
  columnX: number[];
  /** Centre of the first card in a column. */
  columnY: number;
  fan: number;
  bottom: number;
  park: Pose;
  deck: Pose;
};

const COLUMNS = 11;
const GAP = 0.16;
const ASPECT = 1.6;

/** All positions are card centres in CSS px. */
export function computeLayout(width: number, height: number, barHeight: number): Layout {
  const across = COLUMNS + (COLUMNS - 1) * GAP;
  const byWidth = (width - Math.max(12, width * 0.03)) / across;
  const byHeight = (height - barHeight) / 7;
  const cw = Math.floor(Math.max(18, Math.min(byWidth, byHeight, 190)));
  const ch = Math.round(cw * ASPECT);
  const tiny = cw < 62;
  const left = Math.round((width - cw * across) / 2);
  const top = Math.round(Math.max(cw * 0.26, Math.min((height - barHeight - cw * 7) * 0.25, cw * 0.8)));
  const rowY = top + ch / 2;
  const columnTop = top + ch + cw * (tiny ? 0.7 : 0.42);
  const bottom = height - barHeight - 4;
  const columnX = Array.from({ length: COLUMNS }, (_, i) => Math.round(left + cw / 2 + i * cw * (1 + GAP)));
  return {
    width,
    height,
    cw,
    ch,
    tiny,
    left,
    rowY,
    columnX,
    columnY: columnTop + ch / 2,
    fan: Math.min((bottom - columnTop - ch) / (tiny ? 6 : 8), cw * (tiny ? 0.6 : 0.32)),
    bottom,
    park: { x: (columnX[7] + columnX[10]) / 2, y: rowY + ch * 0.06, r: -90 },
    deck: { x: width / 2, y: height + ch, r: 0 },
  };
}

export function columnPose(layout: Layout, column: number, index: number, count: number): Pose {
  const room = layout.bottom - layout.columnY - layout.ch / 2;
  const fan = count > 1 ? Math.min(layout.fan, room / (count - 1)) : layout.fan;
  return { x: layout.columnX[column], y: layout.columnY + index * fan, r: 0 };
}

export function spotPose(layout: Layout, state: State, card: string, spot: TableSpot): Pose {
  if (spot.at === "deck") return layout.deck;
  if (spot.at === "park") return layout.park;
  if (spot.at === "column") {
    const count = Math.max(state.tableau[spot.column].length, spot.index + 1);
    return columnPose(layout, spot.column, spot.index, count);
  }
  const decoded = decodeCard(card);
  if (decoded.kind === "minor") return { x: layout.columnX[7 + decoded.suitIndex], y: layout.rowY, r: 0 };
  return { x: layout.columnX[0] + (decoded.rank * MAJOR_STEP * layout.cw) / 100, y: layout.rowY, r: 0 };
}

export function panoramaWidth(layout: Layout): number {
  return (PANORAMA_W * layout.cw) / 100;
}

/** Resting stacking order. Moving cards are lifted above all of these. */
export function spotZ(card: string, spot: TableSpot): number {
  if (spot.at === "column") return 100 + spot.index;
  if (spot.at === "park") return 90;
  const { rank } = decodeCard(card);
  return spot.at === "high" ? 40 - rank : 10 + rank;
}

export function spotsOf(state: State, cards: Iterable<string>): Map<string, Spot> {
  const spots = new Map<string, Spot>();
  for (const card of cards) {
    const decoded = decodeCard(card);
    if (decoded.kind === "minor") spots.set(card, { at: "minor" });
    else spots.set(card, { at: decoded.rank <= state.majorLow ? "low" : "high" });
  }
  state.tableau.forEach((column, columnIndex) =>
    column.forEach((card, index) => spots.set(card, { at: "column", column: columnIndex, index })),
  );
  if (state.park) spots.set(state.park, { at: "park" });
  return spots;
}
