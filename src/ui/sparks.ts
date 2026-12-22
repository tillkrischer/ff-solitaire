type Spark = { x: number; y: number; vx: number; vy: number; age: number; life: number; size: number; spin: number; color: string };

/** Four-pointed sparks on a canvas above the table. */
export class Sparks {
  readonly canvas = document.createElement("canvas");
  private readonly context = this.canvas.getContext("2d")!;
  private sparks: Spark[] = [];
  private ratio = 1;

  constructor() {
    this.canvas.className = "sparks";
  }

  resize(width: number, height: number): void {
    this.ratio = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(width * this.ratio);
    this.canvas.height = Math.round(height * this.ratio);
  }

  /** Throws sparks outward from the edge of a card-sized rectangle. */
  burst(x: number, y: number, width: number, height: number, color: string, count: number): void {
    for (let i = 0; i < count; i++) {
      const angle = ((i + Math.random()) / count) * Math.PI * 2;
      const dx = Math.cos(angle);
      const dy = Math.sin(angle);
      const edge = Math.min(width / 2 / Math.max(Math.abs(dx), 0.001), height / 2 / Math.max(Math.abs(dy), 0.001));
      const speed = width * (0.7 + Math.random() * 1.7);
      this.sparks.push({
        x: x + dx * edge,
        y: y + dy * edge,
        vx: dx * speed,
        vy: dy * speed,
        age: 0,
        life: 0.35 + Math.random() * 0.4,
        size: width * (0.035 + Math.random() * 0.055),
        spin: Math.random() * Math.PI,
        color: Math.random() < 0.35 ? "#fff3dc" : color,
      });
    }
  }

  /** Returns false when nothing is left to draw. */
  update(dt: number): boolean {
    if (this.sparks.length === 0) return false;
    const { context } = this;
    context.setTransform(this.ratio, 0, 0, this.ratio, 0, 0);
    context.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.sparks = this.sparks.filter((spark) => (spark.age += dt) < spark.life);
    const drag = Math.exp(-dt * 4.5);
    for (const spark of this.sparks) {
      spark.vx *= drag;
      spark.vy *= drag;
      spark.x += spark.vx * dt;
      spark.y += spark.vy * dt;
      const size = spark.size * (1 - (spark.age / spark.life) ** 2);
      context.save();
      context.translate(spark.x, spark.y);
      context.rotate(spark.spin + spark.age * 2);
      context.fillStyle = spark.color;
      context.beginPath();
      for (let i = 0; i < 8; i++) {
        const radius = i % 2 === 0 ? size : size * 0.28;
        context.lineTo(Math.cos((i * Math.PI) / 4) * radius, Math.sin((i * Math.PI) / 4) * radius);
      }
      context.fill();
      context.restore();
    }
    return true;
  }
}
