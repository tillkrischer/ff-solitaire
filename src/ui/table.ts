import { decodeCard, getSourceCard, getValidMoves, isGoalState, parseBoard, type Move, type State } from "../game.ts";
import { generateReferencePoolDeal } from "../generators/referencePool.ts";
import { followersOf, playMove, settleFoundations, type Step } from "../play.ts";
import { SUIT_ART, panoramaUrl } from "./art.ts";
import { CardView, SPRINGS, type Leg, type Spring } from "./cardView.ts";
import {
  columnPose,
  computeLayout,
  panoramaWidth,
  spotPose,
  spotZ,
  spotsOf,
  type Layout,
  type Pose,
  type TableSpot,
} from "./layout.ts";
import type { Sound } from "./sound.ts";
import { Sparks } from "./sparks.ts";
import { loadGame, saveGame } from "./store.ts";

type Source = Pick<Move, "fromType" | "fromIndex"> & { view: CardView };
type Hand = {
  source: Source;
  moves: Move[];
  followers: CardView[];
  /** null once the card is only selected (tapped) rather than held. */
  pointerId: number | null;
  startX: number;
  startY: number;
  moved: boolean;
  wasSelected: boolean;
  aim: Move | null;
};

const ALL_CARDS = [
  ...Array.from({ length: 22 }, (_, rank) => `M${rank}`),
  ...["C", "S", "A", "T"].flatMap((suit) => Array.from({ length: 13 }, (_, i) => `${suit}${i + 1}`)),
];
const MOVING_Z = 1000;
const TAP_DISTANCE = 6;
const MAJOR_SPARK = "#ffc65c";
const CALM_SPRING: Spring = { stiffness: 1500, damping: 77 };

export type TableOptions = {
  root: HTMLElement;
  sound: Sound;
  wholeRun: boolean;
  /** Height reserved at the bottom of the window. */
  barHeight: () => number;
  onChange: () => void;
  /** The deal has just been won. */
  onWin: () => void;
  /** The win animation has reached the point where a new deal can be offered. */
  onWheel: () => void;
};

export class Table {
  wholeRun: boolean;
  private readonly root: HTMLElement;
  private readonly sound: Sound;
  private readonly options: TableOptions;
  private readonly views = new Map<string, CardView>();
  private readonly strip = document.createElement("div");
  private readonly slots: HTMLDivElement[] = [];
  private readonly marks: HTMLDivElement[] = [];
  private readonly parkMark: HTMLDivElement;
  private readonly sparks = new Sparks();
  private readonly calmQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

  private layout: Layout;
  private state!: State;
  private previous: State | null = null;
  private hand: Hand | null = null;
  private hovered: CardView | null = null;

  private clock = 0;
  private lastFrame = 0;
  private running = false;
  private topZ = MOVING_Z;
  private chainEnd = 0;
  private dealEnd = 0;
  private lastDealSound = 0;
  private won = false;
  private wheelAt = Infinity;
  private wheelTurning = false;

  constructor(options: TableOptions) {
    this.options = options;
    this.root = options.root;
    this.sound = options.sound;
    this.wholeRun = options.wholeRun;
    this.root.style.setProperty("--panorama", panoramaUrl());

    this.strip.className = "strip";
    this.root.append(this.strip);
    for (let i = 0; i < 11; i++) {
      this.slots.push(this.addBox("slot"));
      this.marks.push(this.addBox("mark"));
    }
    this.parkMark = this.addBox("mark");
    for (const card of ALL_CARDS) {
      const view = new CardView(card);
      this.views.set(card, view);
      this.root.append(view.el);
    }
    this.root.append(this.sparks.canvas);

    this.layout = this.measure();
    for (const view of this.views.values()) {
      view.spot = { at: "deck" };
      view.jump(this.layout.deck);
    }
    this.placeFurniture();

    const saved = loadGame();
    if (saved) this.previous = saved.previous;
    this.deal(saved ? saved.state : freshDeal(), 0.15);

    this.root.addEventListener("pointerdown", this.onPointerDown);
    this.root.addEventListener("pointermove", this.onPointerMove);
    this.root.addEventListener("pointerup", this.onPointerUp);
    this.root.addEventListener("pointercancel", this.onPointerCancel);
    this.root.addEventListener("pointerleave", () => this.hover(null));
    this.root.addEventListener("contextmenu", (event) => event.preventDefault());
    window.addEventListener("resize", this.onResize);
  }

  get canUndo(): boolean {
    return this.previous !== null && !this.won;
  }

  /* ---------- commands ---------- */

  newDeal(): void {
    this.dropHand();
    // An unfinished game can be brought back with undo.
    this.previous = this.won ? null : this.state;
    this.won = false;
    this.wheelAt = Infinity;
    this.wheelTurning = false;
    this.sound.sweep();
    let i = 0;
    for (const view of this.views.values()) {
      view.targetScale = 1;
      view.legs = [{ time: this.clock + (this.calm ? 0 : i++ * 0.003), spot: { at: "deck" }, kind: "return", chain: 0 }];
      view.el.classList.remove("covered", "buried", "home");
    }
    this.deal(freshDeal(), 0.42);
  }

  undo(): void {
    if (!this.previous || this.won || this.hand?.pointerId != null) return;
    this.dropHand();
    this.state = this.previous;
    this.previous = null;
    this.chainEnd = this.clock;
    this.dealEnd = 0;
    this.sound.sweep();
    let i = 0;
    for (const [card, spot] of spotsOf(this.state, ALL_CARDS)) {
      const view = this.views.get(card)!;
      const pending = view.legs.length > 0;
      view.legs = [];
      if (!pending && sameSpot(view.spot, spot)) continue;
      view.legs = [{ time: this.clock + (this.calm ? 0 : Math.min(i++ * 0.025, 0.3)), spot, kind: "return", chain: 0 }];
    }
    this.afterChange();
  }

  setWholeRun(on: boolean): void {
    this.wholeRun = on;
    this.dropHand();
  }

  /* ---------- playing ---------- */

  private play(move: Move): void {
    const thrown = this.hand?.moved ?? false;
    this.dropHand(false);
    this.previous = this.state;
    const result = playMove(this.state, move, this.wholeRun);
    this.state = result.state;
    this.schedule(result.steps, thrown);
    this.won = isGoalState(this.state);
    if (this.won) this.options.onWin();
    this.afterChange();
  }

  /** Turns the logical steps into a timeline. The state is already final; only the pictures catch up. */
  private schedule(steps: readonly Step[], thrown: boolean): void {
    const calm = this.calm;
    let time = this.clock;
    let gap = 0.125;
    let chain = 0;
    let previousKind: Step["kind"] | null = null;
    steps.forEach((step, i) => {
      if (step.kind === "follow") {
        time += calm ? 0 : i === 1 ? 0.075 : 0.052;
      } else if (step.kind === "foundation") {
        if (previousKind !== "foundation") {
          time = Math.max(time + (calm ? 0.05 : previousKind ? 0.21 : 0), this.chainEnd);
        } else {
          time += calm ? 0.03 : gap;
          gap = Math.max(0.062, gap * 0.94);
        }
      }
      const view = this.views.get(step.card)!;
      const leg: Leg = { time, spot: step.to, kind: step.kind, chain: step.kind === "foundation" ? chain++ : i };
      if (step.kind === "manual") {
        view.legs = [];
        this.launch(view, leg, thrown ? SPRINGS.settle : SPRINGS.flight);
      } else {
        view.legs.push(leg);
      }
      previousKind = step.kind;
    });
    if (previousKind === "foundation") this.chainEnd = time + 0.1;
  }

  private afterChange(): void {
    saveGame({ state: this.state, previous: this.previous });
    this.reflow();
    this.options.onChange();
    this.start();
  }

  /** Deals every card from the deck to its place in `target`, then lets foundations settle. */
  private deal(target: State, delay: number): void {
    const settled = settleFoundations(target);
    const spots = spotsOf(target, ALL_CARDS);
    const depth = (spot: TableSpot): number => (spot.at === "column" ? 1 + spot.index * 11 + spot.column : 0);
    const order = [...spots].sort((a, b) => depth(a[1]) - depth(b[1]) || spotZ(a[0], a[1]) - spotZ(b[0], b[1]));
    let time = this.clock + (this.calm ? 0.05 : delay);
    for (const [card, spot] of order) {
      this.views.get(card)!.legs.push({ time, spot, kind: "deal", chain: 0 });
      time += this.calm ? 0 : 0.013;
    }
    this.dealEnd = time;
    this.chainEnd = time + 0.35;
    this.state = settled.state;
    this.schedule(settled.steps, false);
    this.won = false;
    this.afterChange();
  }

  /** Skips the rest of the dealing animation. */
  private hurry(): void {
    if (this.clock >= this.dealEnd) return;
    this.dealEnd = 0;
    for (const view of this.views.values()) {
      if (view.legs.length > 0) view.legs = [{ ...view.legs[view.legs.length - 1], time: this.clock, kind: "deal" }];
    }
    this.start();
  }

  private launch(view: CardView, leg: Leg, spring: Spring): void {
    const { cw } = this.layout;
    view.grip = null;
    view.hold = 0;
    view.spot = leg.spot;
    view.flight = leg;
    view.el.classList.remove("buried", "covered", "home");
    view.aim(spotPose(this.layout, this.state, view.card, leg.spot), this.calm ? CALM_SPRING : spring);
    view.setZ(this.topZ++);
    if (this.calm) return;
    // A sideways push turns straight lines into arcs.
    if (leg.kind === "follow") view.vy -= cw * 5;
    if (leg.kind === "foundation") view.vx += (view.target.x > view.x ? -1 : 1) * cw * 3.4;
    if (leg.kind === "deal") view.vx += (view.target.x - view.x) * 2;
  }

  private land(view: CardView): void {
    const leg = view.flight!;
    const { cw, ch } = this.layout;
    view.flight = null;
    view.setZ(spotZ(view.card, view.spot));
    switch (leg.kind) {
      case "manual":
        this.sound.place();
        this.knockPile(view, 1);
        break;
      case "follow":
        this.sound.follow(leg.chain);
        this.knockPile(view, 0.6);
        break;
      case "foundation": {
        this.sound.chime(leg.chain);
        view.nudge(0, 1.5);
        const decoded = decodeCard(view.card);
        if (!this.calm) {
          const color = decoded.kind === "major" ? MAJOR_SPARK : SUIT_ART[decoded.suitIndex].mid;
          this.sparks.burst(view.target.x, view.target.y, cw, ch, color, 12);
        }
        break;
      }
      case "deal":
        if (this.clock - this.lastDealSound > 0.028) {
          this.lastDealSound = this.clock;
          this.sound.deal();
        }
        break;
      case "return":
        break;
    }
    this.updateFoundations();
    if (this.won && this.wheelAt === Infinity && !this.anyPending()) this.celebrate();
  }

  /** The landing card presses the pile down a little. */
  private knockPile(view: CardView, force: number): void {
    if (this.calm) return;
    view.nudge(0, 0.9 * force);
    if (view.spot.at !== "column") return;
    const { column, index } = view.spot;
    for (const other of this.views.values()) {
      if (other === view || other.flight || other.grip || other.spot.at !== "column" || other.spot.column !== column) continue;
      const depth = index - other.spot.index;
      if (depth > 0 && depth < 5) other.nudge((this.layout.cw * 0.95 * force) / depth);
    }
  }

  private updateFoundations(): void {
    const settled = (card: string, at: TableSpot["at"]): boolean => {
      const view = this.views.get(card);
      return !!view && view.spot.at === at && !view.flight && view.legs.length === 0;
    };
    for (const view of this.views.values()) {
      const decoded = decodeCard(view.card);
      const suit = view.card[0];
      const resting = !view.flight && view.legs.length === 0;
      if (decoded.kind === "minor") {
        const home = resting && view.spot.at === "minor";
        view.el.classList.toggle("home", home);
        let buried = false;
        for (let rank = decoded.rank + 1; home && rank <= 13 && !buried; rank++) buried = settled(`${suit}${rank}`, "minor");
        view.el.classList.toggle("buried", buried);
      } else {
        const next = decoded.rank + 1;
        const covered =
          resting &&
          ((view.spot.at === "low" && (settled(`M${next}`, "low") || settled(`M${next}`, "high"))) ||
            (view.spot.at === "high" && settled(`M${decoded.rank - 1}`, "high")));
        view.el.classList.toggle("covered", covered);
      }
    }
    const parked = this.state.park !== null && settled(this.state.park, "park");
    this.root.classList.toggle("parked", parked);
  }

  private anyPending(): boolean {
    for (const view of this.views.values()) if (view.flight || view.legs.length > 0) return true;
    return false;
  }

  /* ---------- winning ---------- */

  private celebrate(): void {
    this.wheelAt = this.clock + (this.calm ? 0.2 : 1.35);
    this.sound.win();
    if (this.calm) return;
    // A wave runs through the finished landscape.
    for (let rank = 0; rank < 22; rank++) {
      const view = this.views.get(`M${rank}`)!;
      window.setTimeout(() => {
        if (!this.won) return;
        view.nudge(-this.layout.cw * 4.5);
        this.sparks.burst(view.x, view.y, this.layout.cw, this.layout.ch, MAJOR_SPARK, 5);
        this.start();
      }, rank * 32);
    }
  }

  /** After a win the whole deck becomes a slowly turning wheel. */
  private turnWheel(): void {
    const { cw, ch, width, bottom } = this.layout;
    const age = this.clock - this.wheelAt;
    const cx = width / 2;
    const cy = bottom / 2 + 4;
    const reach = Math.min(cy, cx) - 10;
    const outerScale = Math.min(0.82, (reach * 0.42) / ch);
    const outer = reach - (ch * outerScale) / 2;
    const innerScale = outerScale * 0.68;
    const inner = outer - (ch * (outerScale + innerScale)) / 2 - cw * 0.06;
    const spring = age < 2.2 ? SPRINGS.drift : SPRINGS.settle;

    if (!this.wheelTurning) {
      this.wheelTurning = true;
      this.root.classList.remove("parked");
      ALL_CARDS.forEach((card, i) => {
        const view = this.views.get(card)!;
        view.el.classList.remove("covered", "buried", "home");
        view.setZ(MOVING_Z + (i < 22 ? 100 : 0) + (i % 60));
      });
      this.options.onWheel();
    }
    ALL_CARDS.forEach((card, i) => {
      const view = this.views.get(card)!;
      const isMajor = i < 22;
      const turn = isMajor ? i / 22 + age * 0.012 : (i - 22) / 52 - age * 0.018;
      const angle = turn * Math.PI * 2 - Math.PI / 2;
      const radius = isMajor ? outer : inner;
      view.targetScale = isMajor ? outerScale : innerScale;
      view.aim({ x: cx + Math.cos(angle) * radius, y: cy + Math.sin(angle) * radius, r: turn * 360 }, spring);
    });
  }

  /* ---------- pointer ---------- */

  private readonly onPointerDown = (event: PointerEvent): void => {
    if (event.button !== 0 || !event.isPrimary || this.won) return;
    this.sound.unlock();
    this.hurry();
    if (this.hand?.pointerId != null) return;
    const { x, y } = this.toTable(event);
    const selected = this.hand;

    // With a card selected, pressing one of its destinations plays the move.
    if (selected) {
      const move = this.moveAt(selected.moves, x, y);
      if (move) {
        this.play(move);
        return;
      }
    }

    const source = this.sourceAt(x, y, event.pointerType === "touch" ? 8 : 0);
    const wasSelected = !!source && selected?.source.view === source.view;
    this.dropHand();
    this.hover(null);
    if (!source) return;
    event.preventDefault();

    const { view } = source;
    const followers =
      this.wholeRun && source.fromType === "column"
        ? followersOf(this.state, source.fromIndex).map((card) => this.views.get(card)!)
        : [];
    this.hand = {
      source,
      moves: getValidMoves(this.state).filter((move) => move.fromType === source.fromType && move.fromIndex === source.fromIndex),
      followers,
      pointerId: event.pointerId,
      startX: x,
      startY: y,
      moved: false,
      wasSelected,
      aim: null,
    };
    this.root.setPointerCapture(event.pointerId);
    this.root.classList.add("holding");
    view.legs = [];
    view.flight = null;
    // It may have been caught before its queued move began.
    view.spot =
      source.fromType === "park"
        ? { at: "park" }
        : { at: "column", column: source.fromIndex, index: this.state.tableau[source.fromIndex].length - 1 };
    view.el.classList.remove("home");
    view.grab(x, y);
    this.setHold(view, 1);
    followers.forEach((follower) => this.setHold(follower, 0.28));
    view.setZ(this.topZ++);
    this.sound.lift();
    this.showMarks();
    this.start();
  };

  private readonly onPointerMove = (event: PointerEvent): void => {
    const { x, y } = this.toTable(event);
    const hand = this.hand;
    if (hand && hand.pointerId === event.pointerId) {
      if (!hand.moved && Math.hypot(x - hand.startX, y - hand.startY) > TAP_DISTANCE) hand.moved = true;
      const { grip } = hand.source.view;
      if (grip) {
        grip.px = x;
        grip.py = y;
      }
      this.start();
    } else if (!hand && event.pointerType === "mouse" && !this.won) {
      this.hover(this.sourceAt(x, y, 0)?.view ?? null);
    }
  };

  private readonly onPointerUp = (event: PointerEvent): void => {
    const hand = this.hand;
    if (!hand || hand.pointerId !== event.pointerId) return;
    hand.pointerId = null;
    this.root.classList.remove("holding");
    if (hand.moved) {
      this.updateAim();
      if (hand.aim) this.play(hand.aim);
      else this.dropHand();
      return;
    }
    // A tap selects the card; tapping it again puts it back.
    if (hand.wasSelected || hand.moves.length === 0) {
      this.dropHand();
      return;
    }
    const { view } = hand.source;
    view.grip = null;
    const pose = spotPose(this.layout, this.state, view.card, view.spot);
    view.aim({ ...pose, y: pose.y - this.layout.cw * 0.09 }, SPRINGS.settle);
    this.setHold(view, 0.7);
    this.start();
  };

  private readonly onPointerCancel = (event: PointerEvent): void => {
    if (this.hand?.pointerId === event.pointerId) this.dropHand();
  };

  /** Lets go of the held or selected card; it returns to its spot. */
  private dropHand(refused = true): void {
    const hand = this.hand;
    if (!hand) return;
    this.hand = null;
    this.root.classList.remove("holding");
    for (const mark of [...this.marks, this.parkMark]) mark.classList.remove("on", "aim");
    hand.followers.forEach((follower) => this.setHold(follower, 0));
    const { view } = hand.source;
    view.grip = null;
    view.hold = 0;
    view.flight = { time: 0, spot: view.spot, kind: "return", chain: 0 };
    if (hand.moved && refused) this.sound.refuse();
    view.aim(spotPose(this.layout, this.state, view.card, view.spot), this.calm ? CALM_SPRING : SPRINGS.settle);
    this.start();
  }

  private hover(view: CardView | null): void {
    if (view === this.hovered) return;
    if (this.hovered && this.hovered !== this.hand?.source.view) this.setHold(this.hovered, 0);
    this.hovered = view;
    if (view) this.setHold(view, 0.3);
    this.root.classList.toggle("over-card", view !== null);
    this.start();
  }

  private setHold(view: CardView, hold: number): void {
    view.hold = hold;
    view.wake();
  }

  private sourceAt(x: number, y: number, slack: number): Source | null {
    const { cw, ch } = this.layout;
    const { park, tableau } = this.state;
    if (park) {
      const view = this.views.get(park)!;
      if (view.covers(x, y, cw, ch, slack)) return { fromType: "park", fromIndex: 0, view };
    }
    for (let i = 0; i < tableau.length; i++) {
      const card = getSourceCard(this.state, "column", i);
      const view = card && this.views.get(card);
      if (view && view.covers(x, y, cw, ch, slack)) return { fromType: "column", fromIndex: i, view };
    }
    return null;
  }

  private inParkZone(x: number, y: number): boolean {
    const { rowY, ch, columnY, columnX } = this.layout;
    return y < (rowY + columnY) / 2 - ch * 0.02 && x > columnX[6];
  }

  /** The move whose destination is nearest to a point; whole columns count, not just their top card. */
  private moveAt(moves: readonly Move[], x: number, y: number): Move | null {
    const { cw, ch, rowY, columnX } = this.layout;
    if (this.inParkZone(x, y)) return moves.find((move) => move.toType === "park") ?? null;
    if (y < rowY + ch * 0.35) return null;
    let best: Move | null = null;
    let bestDistance = cw * 0.92;
    for (const move of moves) {
      if (move.toType !== "column") continue;
      const distance = Math.abs(columnX[move.toIndex] - x);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = move;
      }
    }
    return best;
  }

  private updateAim(): void {
    const hand = this.hand;
    if (!hand) return;
    const { view, fromType, fromIndex } = hand.source;
    // Look slightly ahead, so a flick lands where it was heading.
    const x = view.x + clamp(view.vx * 0.045, this.layout.cw * 0.6);
    const y = view.y + clamp(view.vy * 0.045, this.layout.cw * 0.6);
    let aim = this.moveAt(hand.moves, x, y);
    // Hovering over where it came from means putting it back.
    if (aim?.toType === "column" && fromType === "column") {
      const home = Math.abs(this.layout.columnX[fromIndex] - x);
      if (home < Math.abs(this.layout.columnX[aim.toIndex] - x)) aim = null;
    }
    const canPark = fromType === "park" || hand.moves.some((move) => move.toType === "park");
    view.target = { ...view.target, r: canPark && this.inParkZone(x, y) ? -90 : 0 };
    if (aim === hand.aim) return;
    hand.aim = aim;
    this.marks.forEach((mark, i) => mark.classList.toggle("aim", aim?.toType === "column" && aim.toIndex === i));
    this.parkMark.classList.toggle("aim", aim?.toType === "park");
  }

  private showMarks(): void {
    for (const move of this.hand?.moves ?? []) {
      if (move.toType === "park") {
        this.parkMark.classList.add("on");
        continue;
      }
      const count = this.state.tableau[move.toIndex].length;
      const mark = this.marks[move.toIndex];
      placeBox(mark, columnPose(this.layout, move.toIndex, Math.max(0, count - 1), Math.max(1, count)), this.layout);
      mark.classList.add("on");
    }
  }

  private toTable(event: PointerEvent): { x: number; y: number } {
    return { x: event.clientX, y: event.clientY };
  }

  /* ---------- frame loop ---------- */

  private start(): void {
    if (this.running) return;
    this.running = true;
    this.lastFrame = 0;
    requestAnimationFrame(this.frame);
  }

  private readonly frame = (now: number): void => {
    const dt = this.lastFrame === 0 ? 1 / 60 : Math.min(0.05, Math.max(0.001, (now - this.lastFrame) / 1000));
    this.lastFrame = now;
    this.clock += dt;
    const { cw, ch } = this.layout;
    let active = this.sparks.update(dt);

    if (this.clock >= this.wheelAt) {
      this.turnWheel();
      active = true;
    } else if (this.wheelAt !== Infinity) {
      active = true;
    }

    for (const view of this.views.values()) {
      while (view.legs.length > 0 && view.legs[0].time <= this.clock) {
        const leg = view.legs.shift()!;
        this.launch(view, leg, leg.kind === "deal" ? SPRINGS.deal : SPRINGS.flight);
      }
      if (view.legs.length > 0) active = true;
      if (!view.update(dt, cw, this.calm)) continue;
      active = true;
      view.render(cw, ch);
      if (view.flight && view.legs.length === 0 && view.distance() < cw * (view.flight.kind === "manual" ? 0.22 : 0.09)) {
        this.land(view);
      }
    }
    if (this.hand?.pointerId != null && this.hand.moved) this.updateAim();

    if (active) requestAnimationFrame(this.frame);
    else {
      this.running = false;
      this.topZ = MOVING_Z;
    }
  };

  /* ---------- layout ---------- */

  private get calm(): boolean {
    return this.calmQuery.matches;
  }

  private measure(): Layout {
    const width = window.innerWidth;
    const height = window.innerHeight;
    const layout = computeLayout(width, height, this.options.barHeight());
    this.root.style.setProperty("--cw", `${layout.cw}px`);
    this.root.style.setProperty("--ch", `${layout.ch}px`);
    this.root.classList.toggle("is-tiny", layout.tiny);
    this.sparks.resize(width, height);
    return layout;
  }

  private placeFurniture(): void {
    const { layout } = this;
    this.strip.style.transform = `translate(${layout.left}px,${layout.rowY - layout.ch / 2}px)`;
    this.strip.style.width = `${panoramaWidth(layout)}px`;
    this.slots.forEach((slot, i) => placeBox(slot, columnPose(layout, i, 0, 1), layout));
    placeBox(this.parkMark, layout.park, layout);
  }

  /** Moves resting cards to where the current layout wants them, e.g. when a column gets longer. */
  private reflow(): void {
    for (const view of this.views.values()) {
      if (view.legs.length > 0 || view.grip) continue;
      const pose = spotPose(this.layout, this.state, view.card, view.spot);
      if (Math.abs(pose.x - view.target.x) + Math.abs(pose.y - view.target.y) < 0.01 && pose.r === view.target.r) continue;
      view.aim(pose, view.flight ? view.spring : SPRINGS.settle);
    }
  }

  private readonly onResize = (): void => {
    this.dropHand();
    this.layout = this.measure();
    this.placeFurniture();
    for (const view of this.views.values()) {
      view.flight = null;
      if (this.wheelTurning) continue;
      view.jump(spotPose(this.layout, this.state, view.card, view.spot));
      view.setZ(spotZ(view.card, view.spot));
    }
    this.updateFoundations();
    this.start();
  };

  private addBox(className: string): HTMLDivElement {
    const box = document.createElement("div");
    box.className = className;
    this.root.append(box);
    return box;
  }
}

function freshDeal(): State {
  return parseBoard(generateReferencePoolDeal().board, { autoMove: false });
}

function placeBox(box: HTMLElement, pose: Pose, layout: Layout): void {
  box.style.transform = `translate(${pose.x - layout.cw / 2}px,${pose.y - layout.ch / 2}px) rotate(${pose.r}deg)`;
}

function sameSpot(a: TableSpot, b: TableSpot): boolean {
  if (a.at !== b.at) return false;
  return a.at !== "column" || b.at !== "column" || (a.column === b.column && a.index === b.index);
}

function clamp(value: number, limit: number): number {
  return Math.min(limit, Math.max(-limit, value));
}
