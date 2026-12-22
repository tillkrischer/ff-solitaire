import { decodeCard, isGoalState, parseBoard, serializeBoard, type State } from "../game.ts";

/** Shared with the classic UI. */
export const WINS_KEY = "ff-solitaire:win-count";

const KEYS = {
  mode: "ff-solitaire:game-mode",
  sound: "ff-solitaire:sound-enabled",
  wins: WINS_KEY,
  game: "ff-solitaire:game",
} as const;

export type SavedGame = { state: State; previous: State | null };

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Persistence must never get in the way of playing.
  }
}

export const loadWholeRun = (): boolean => read(KEYS.mode) === "entire-stack";
export const saveWholeRun = (on: boolean): void => write(KEYS.mode, on ? "entire-stack" : "single-card");
export const loadSound = (): boolean => read(KEYS.sound) !== "false";
export const saveSound = (on: boolean): void => write(KEYS.sound, String(on));
export const saveWins = (count: number): void => write(KEYS.wins, String(count));

export function loadWins(): number {
  const count = Number(read(KEYS.wins) ?? 0);
  return Number.isSafeInteger(count) && count >= 0 ? count : 0;
}

export function saveGame(game: SavedGame): void {
  write(
    KEYS.game,
    JSON.stringify({ board: serializeBoard(game.state), previous: game.previous && serializeBoard(game.previous) }),
  );
}

/** The game in progress, or null if there is none worth resuming. */
export function loadGame(): SavedGame | null {
  try {
    const saved = JSON.parse(read(KEYS.game) ?? "null") as { board: string; previous: string | null } | null;
    if (!saved) return null;
    const state = parseBoard(saved.board, { autoMove: false });
    const previous = saved.previous ? parseBoard(saved.previous, { autoMove: false }) : null;
    if (!isComplete(state) || isGoalState(state) || (previous && !isComplete(previous))) return null;
    return { state, previous };
  } catch {
    return null;
  }
}

/** Every one of the 74 cards must be accounted for exactly once. */
function isComplete(state: State): boolean {
  if (state.tableau.length !== 11) return false;
  const loose = [...state.tableau.flat(), ...(state.park ? [state.park] : [])];
  const home = state.majorLow + 1 + (22 - state.majorHigh) + state.minor.reduce((sum, rank) => sum + rank, 0);
  return (
    new Set(loose).size === loose.length &&
    loose.length + home === 74 &&
    loose.every((card) => {
      const decoded = decodeCard(card);
      return decoded.kind === "major"
        ? decoded.rank > state.majorLow && decoded.rank < state.majorHigh
        : decoded.rank > state.minor[decoded.suitIndex] && decoded.rank <= 13;
    })
  );
}
