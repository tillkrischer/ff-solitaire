import {
  applyManualOnly,
  canMoveToFoundation,
  canStackOn,
  cloneState,
  decodeCard,
  moveCardToFoundation,
  type Move,
  type State,
} from "./game.ts";

/** Where a card lies. Foundation spots are derived from the card's own rank and suit. */
export type Spot =
  | { at: "column"; column: number; index: number }
  | { at: "park" }
  | { at: "low" }
  | { at: "high" }
  | { at: "minor" };

export type Step = { card: string; kind: "manual" | "follow" | "foundation"; to: Spot };

/** Cards below the top of a column that would follow it when moving a whole run, nearest first. */
export function followersOf(state: State, column: number): string[] {
  const cards = state.tableau[column];
  const run: string[] = [];
  for (let index = cards.length - 2; index >= 0 && canStackOn(cards[index], cards[index + 1]); index--) {
    run.push(cards[index]);
  }
  return run;
}

/**
 * Plays one manual move and everything that follows from it.
 * Returns the resulting state plus the individual card movements in order, for animation.
 */
export function playMove(state: State, move: Move, wholeRun: boolean): { state: State; steps: Step[] } {
  const steps: Step[] = [];
  const followers = wholeRun && move.fromType === "column" && move.toType === "column" ? followersOf(state, move.fromIndex) : [];

  let current = state;
  for (let i = 0; i <= followers.length; i++) {
    const source = current.tableau[move.fromIndex];
    const card = move.fromType === "park" ? current.park! : source[source.length - 1];
    current = applyManualOnly(current, move);
    const to: Spot =
      move.toType === "park"
        ? { at: "park" }
        : { at: "column", column: move.toIndex, index: current.tableau[move.toIndex].length - 1 };
    steps.push({ card, kind: i === 0 ? "manual" : "follow", to });
  }

  const settled = settleFoundations(current);
  return { state: settled.state, steps: [...steps, ...settled.steps] };
}

/** Same order as `autoMoveFoundations`: park first, then columns left to right, repeated. */
export function settleFoundations(input: State): { state: State; steps: Step[] } {
  const state = cloneState(input);
  const steps: Step[] = [];
  for (;;) {
    const card = takeEligibleCard(state);
    if (!card) return { state, steps };
    const decoded = decodeCard(card);
    const at = decoded.kind === "minor" ? "minor" : decoded.rank === state.majorLow + 1 ? "low" : "high";
    moveCardToFoundation(state, card);
    steps.push({ card, kind: "foundation", to: { at } });
  }
}

function takeEligibleCard(state: State): string | null {
  if (state.park && canMoveToFoundation(state, state.park, true)) {
    const card = state.park;
    state.park = null;
    return card;
  }
  for (const column of state.tableau) {
    const card = column[column.length - 1];
    if (card && canMoveToFoundation(state, card, false)) {
      column.pop();
      return card;
    }
  }
  return null;
}
