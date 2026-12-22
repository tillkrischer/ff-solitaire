import "@fontsource/grenze/latin-600.css";
import "./ui/styles.css";
import { Sound } from "./ui/sound.ts";
import { WINS_KEY, loadSound, loadWholeRun, loadWins, saveSound, saveWholeRun, saveWins } from "./ui/store.ts";
import { Table } from "./ui/table.ts";

const byId = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;

const bar = byId("bar");
const undoButton = byId<HTMLButtonElement>("undo");
const soundButton = byId<HTMLButtonElement>("sound");
const againButton = byId<HTMLButtonElement>("again");
const winsLabel = byId("wins-count");
const modeInputs = document.querySelectorAll<HTMLInputElement>('input[name="mode"]');

let wins = loadWins();
winsLabel.textContent = String(wins);

const sound = new Sound(loadSound());
const showSound = (): void => soundButton.setAttribute("aria-pressed", String(sound.enabled));
showSound();

const wholeRun = loadWholeRun();
modeInputs.forEach((input) => (input.checked = (input.value === "stack") === wholeRun));

let table: Table | null = null;
table = new Table({
  root: byId("table"),
  sound,
  wholeRun,
  barHeight: () => bar.offsetHeight,
  onChange: () => queueMicrotask(() => (undoButton.disabled = !table?.canUndo)),
  onWin: () => {
    // Re-read first: the count is shared with the classic UI, which may be open in another tab.
    wins = loadWins() + 1;
    saveWins(wins);
  },
  onWheel: () => {
    winsLabel.textContent = String(wins);
    byId("wins").classList.add("bump");
    againButton.hidden = false;
  },
});

function newDeal(): void {
  sound.unlock();
  againButton.hidden = true;
  winsLabel.textContent = String(wins);
  byId("wins").classList.remove("bump");
  table!.newDeal();
}

byId("new").addEventListener("click", newDeal);
againButton.addEventListener("click", newDeal);
undoButton.addEventListener("click", () => {
  sound.unlock();
  table!.undo();
});
soundButton.addEventListener("click", () => {
  sound.enabled = !sound.enabled;
  saveSound(sound.enabled);
  showSound();
  sound.unlock();
  sound.chime(3);
});
modeInputs.forEach((input) =>
  input.addEventListener("change", () => {
    const on = input.value === "stack" && input.checked;
    saveWholeRun(on);
    table!.setWholeRun(on);
  }),
);
window.addEventListener("storage", (event) => {
  if (event.key !== WINS_KEY) return;
  wins = loadWins();
  winsLabel.textContent = String(wins);
});
window.addEventListener("keydown", (event) => {
  if ((event.metaKey || event.ctrlKey) && !event.shiftKey && event.key.toLowerCase() === "z") {
    event.preventDefault();
    table!.undo();
  }
});
