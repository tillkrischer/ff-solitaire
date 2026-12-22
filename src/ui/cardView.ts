import { decodeCard } from "../game.ts";
import { MAJOR_STEP, SUIT_ART, cardFace } from "./art.ts";
import type { Pose, TableSpot } from "./layout.ts";

export type LandKind = "manual" | "follow" | "foundation" | "deal" | "return";
/** A scheduled movement: at `time`, start moving to `spot`. */
export type Leg = { time: number; spot: TableSpot; kind: LandKind; chain: number };

export type Spring = { stiffness: number; damping: number };
export const SPRINGS = {
  settle: { stiffness: 420, damping: 33 },
  flight: { stiffness: 230, damping: 25 },
  deal: { stiffness: 260, damping: 29 },
  drift: { stiffness: 26, damping: 9 },
} as const;

const SUBSTEP = 1 / 240;
const TILT_LIMIT = 15;

/** One card: its DOM element plus the spring state that moves it. */
export class CardView {
  readonly card: string;
  readonly el: HTMLDivElement;
  private readonly shadow: HTMLDivElement;

  x = 0;
  y = 0;
  r = 0;
  vx = 0;
  vy = 0;
  private vr = 0;
  private scale = 1;
  private vs = 0;
  private lift = 0;
  private vl = 0;
  private tilt = 0;
  private vt = 0;

  target: Pose = { x: 0, y: 0, r: 0 };
  targetScale = 1;
  /** 0 = lying on the table, 1 = held in the hand. Added to whatever lift the motion itself implies. */
  hold = 0;
  spring: Spring = SPRINGS.settle;
  spot: TableSpot = { at: "minor" };
  legs: Leg[] = [];
  /** Set while travelling to a new spot; cleared on arrival. */
  flight: Leg | null = null;
  /** While dragged, the card is pinned to the pointer at this card-local point. */
  grip: { px: number; py: number; ox: number; oy: number } | null = null;
  private zIndex = -1;
  private shownLift = -1;
  private asleep = false;

  constructor(card: string) {
    this.card = card;
    const decoded = decodeCard(card);
    this.el = document.createElement("div");
    this.el.className = `card ${decoded.kind}`;
    this.shadow = document.createElement("div");
    this.shadow.className = "shadow";
    const face = document.createElement("div");
    face.className = "face";
    if (decoded.kind === "major") face.style.setProperty("--slice", String((-decoded.rank * MAJOR_STEP) / 100));
    else face.style.background = SUIT_ART[decoded.suitIndex].paper;
    face.innerHTML = cardFace(card);
    this.el.append(this.shadow, face);
  }

  setZ(z: number): void {
    if (z === this.zIndex) return;
    this.zIndex = z;
    this.el.style.zIndex = String(z);
  }

  wake(): void {
    this.asleep = false;
  }

  aim(pose: Pose, spring: Spring): void {
    // Take the short way round.
    this.r -= 360 * Math.round((this.r - pose.r) / 360);
    this.target = pose;
    this.spring = spring;
    this.wake();
  }

  jump(pose: Pose): void {
    this.target = pose;
    this.x = pose.x;
    this.y = pose.y;
    this.r = pose.r;
    this.vx = this.vy = this.vr = 0;
    this.wake();
  }

  /** A small knock: used when another card lands on or near this one. */
  nudge(vy: number, squash = 0): void {
    this.vy += vy;
    this.vs -= squash;
    this.wake();
  }

  distance(): number {
    return Math.hypot(this.target.x - this.x, this.target.y - this.y);
  }

  private shownScale(): number {
    return this.scale * (1 + Math.max(0, this.lift) * 0.075);
  }

  /** Pins the card to a pointer position, keeping the grabbed point under it. */
  grab(px: number, py: number): void {
    const angle = (-(this.r + this.tilt) * Math.PI) / 180;
    const dx = (px - this.x) / this.shownScale();
    const dy = (py - this.y) / this.shownScale();
    this.grip = { px, py, ox: dx * Math.cos(angle) - dy * Math.sin(angle), oy: dx * Math.sin(angle) + dy * Math.cos(angle) };
    this.vx = this.vy = 0;
    this.wake();
  }

  /** True if the point lies on the card as currently drawn. */
  covers(px: number, py: number, cw: number, ch: number, slack = 0): boolean {
    const angle = (-(this.r + this.tilt) * Math.PI) / 180;
    const dx = px - this.x;
    const dy = py - this.y;
    return (
      Math.abs(dx * Math.cos(angle) - dy * Math.sin(angle)) <= cw / 2 + slack &&
      Math.abs(dx * Math.sin(angle) + dy * Math.cos(angle)) <= ch / 2 + slack
    );
  }

  /** Advances the simulation. Returns false if the card was already at rest and needs no drawing. */
  update(dt: number, cw: number, calm: boolean): boolean {
    if (this.asleep && !this.grip) return false;
    const steps = Math.max(1, Math.ceil(dt / SUBSTEP));
    const h = dt / steps;
    const startX = this.x;
    const startY = this.y;
    for (let i = 0; i < steps; i++) this.integrate(h, cw, calm);

    if (this.grip) {
      // Pinned to the pointer without lag; velocity is only measured, for tilt and throwing.
      const { px, py, ox, oy } = this.grip;
      const angle = ((this.r + this.tilt) * Math.PI) / 180;
      const scale = this.shownScale();
      this.x = px - (ox * Math.cos(angle) - oy * Math.sin(angle)) * scale;
      this.y = py - (ox * Math.sin(angle) + oy * Math.cos(angle)) * scale;
      const blend = 1 - Math.exp(-dt / 0.02);
      const limit = cw * 45;
      this.vx += (clamp((this.x - startX) / dt, -limit, limit) - this.vx) * blend;
      this.vy += (clamp((this.y - startY) / dt, -limit, limit) - this.vy) * blend;
    } else if (
      this.distance() < 0.1 &&
      Math.abs(this.vx) + Math.abs(this.vy) < 3 &&
      Math.abs(this.target.r - this.r) + Math.abs(this.tilt) < 0.05 &&
      Math.abs(this.lift - this.hold) < 0.004 &&
      Math.abs(this.scale - this.targetScale) < 0.0008 &&
      Math.abs(this.vs) < 0.01
    ) {
      this.x = this.target.x;
      this.y = this.target.y;
      this.r = this.target.r;
      this.vx = this.vy = this.vr = this.vt = this.vs = this.vl = this.tilt = 0;
      this.scale = this.targetScale;
      this.lift = this.hold;
      this.asleep = true;
    }
    return true;
  }

  private integrate(h: number, cw: number, calm: boolean): void {
    const { stiffness, damping } = this.spring;
    if (!this.grip) {
      this.vx += ((this.target.x - this.x) * stiffness - this.vx * damping) * h;
      this.vy += ((this.target.y - this.y) * stiffness - this.vy * damping) * h;
      this.x += this.vx * h;
      this.y += this.vy * h;
    }
    // Rotation is a touch softer than position, so cards swing into place.
    const turn = this.grip ? SPRINGS.settle : this.spring;
    this.vr += ((this.target.r - this.r) * turn.stiffness * 0.8 - this.vr * turn.damping * 0.9) * h;
    this.r += this.vr * h;

    // Lean into the direction of travel, like paper dragged through air.
    const lean = calm ? 0 : clamp((this.vx / cw) * (this.grip ? 0.85 : 0.55), -TILT_LIMIT, TILT_LIMIT);
    this.vt += ((lean - this.tilt) * 210 - this.vt * 17) * h;
    this.tilt += this.vt * h;

    // Travelling cards rise off the table and come down as they arrive.
    const airborne = this.flight && !this.grip ? Math.min(1, this.distance() / (cw * 1.1)) * 0.85 : 0;
    const lift = Math.max(this.hold, airborne);
    this.vl += ((lift - this.lift) * 520 - this.vl * 38) * h;
    this.lift += this.vl * h;
    this.vs += ((this.targetScale - this.scale) * 520 - this.vs * 25) * h;
    this.scale += this.vs * h;
  }

  render(cw: number, ch: number): void {
    const lift = Math.max(0, this.lift);
    const scale = this.shownScale();
    this.el.style.transform =
      `translate3d(${(this.x - cw / 2).toFixed(2)}px,${(this.y - ch / 2).toFixed(2)}px,0) ` +
      `rotate(${(this.r + this.tilt).toFixed(3)}deg) scale(${scale.toFixed(4)})`;
    if (Math.abs(lift - this.shownLift) > 0.004) {
      this.shownLift = lift;
      // The light is above the table, so the shadow must fall down the screen even on turned cards.
      const angle = (-this.r * Math.PI) / 180;
      const drop = lift * cw * 0.17;
      this.shadow.style.transform = `translate(${(-Math.sin(angle) * drop).toFixed(2)}px,${(Math.cos(angle) * drop).toFixed(2)}px) scale(${(1 + lift * 0.03).toFixed(3)})`;
      this.shadow.style.opacity = (0.4 + Math.min(1, lift) * 0.6).toFixed(3);
    }
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
