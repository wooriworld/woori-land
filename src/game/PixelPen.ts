/** 참고 이미지(woori_home.png) 좌표 5px = 도트 1px */
export const DOT = 5;

export type Point = readonly [x: number, y: number];

const snap = (v: number) => Math.round(v / DOT);

/**
 * 참고 이미지 좌표를 그대로 받아 도트 격자에 맞춰 찍는 펜.
 * 안티앨리어싱이 생기지 않도록 모든 도형을 fillRect 로만 그린다.
 */
export class PixelPen {
  private readonly ox: number;
  private readonly oy: number;

  constructor(
    private readonly ctx: CanvasRenderingContext2D,
    originX = 0,
    originY = 0,
  ) {
    this.ox = snap(originX);
    this.oy = snap(originY);
  }

  /** 도트 단위 사각형 */
  private dots(x: number, y: number, w: number, h: number, color: string) {
    if (w <= 0 || h <= 0) return;
    this.ctx.fillStyle = color;
    this.ctx.fillRect(x - this.ox, y - this.oy, w, h);
  }

  /** (x1, y1) ~ (x2, y2) 를 채운다 */
  rect(x1: number, y1: number, x2: number, y2: number, color: string) {
    const x = snap(x1);
    const y = snap(y1);
    this.dots(x, y, Math.max(1, snap(x2) - x), Math.max(1, snap(y2) - y), color);
  }

  /** 1도트 외곽선이 있는 사각형. cut 을 주면 모서리를 한 도트 깎는다 */
  box(x1: number, y1: number, x2: number, y2: number, fill: string, line: string, cut = false) {
    const c = cut ? DOT : 0;
    this.rect(x1 + c, y1, x2 - c, y2, line);
    this.rect(x1, y1 + c, x2, y2 - c, line);
    this.rect(x1 + DOT, y1 + DOT, x2 - DOT, y2 - DOT, fill);
  }

  /** 뒤가 비쳐 보이도록 뚫는다 */
  hole(x1: number, y1: number, x2: number, y2: number) {
    const x = snap(x1);
    const y = snap(y1);
    this.ctx.clearRect(x - this.ox, y - this.oy, snap(x2) - x, snap(y2) - y);
  }

  /** draw 가 그리는 것을 영역 안으로 제한한다 */
  clip(x1: number, y1: number, x2: number, y2: number, draw: () => void) {
    const x = snap(x1);
    const y = snap(y1);
    this.ctx.save();
    this.ctx.beginPath();
    this.ctx.rect(x - this.ox, y - this.oy, snap(x2) - x, snap(y2) - y);
    this.ctx.clip();
    draw();
    this.ctx.restore();
  }

  /** 1도트 두께의 사각 테두리 */
  frame(x1: number, y1: number, x2: number, y2: number, color: string) {
    this.rect(x1, y1, x2, y1 + DOT, color);
    this.rect(x1, y2 - DOT, x2, y2, color);
    this.rect(x1, y1, x1 + DOT, y2, color);
    this.rect(x2 - DOT, y1, x2, y2, color);
  }

  line(x1: number, y1: number, x2: number, y2: number, color: string) {
    const ax = snap(x1);
    const ay = snap(y1);
    const dx = snap(x2) - ax;
    const dy = snap(y2) - ay;
    const steps = Math.max(Math.abs(dx), Math.abs(dy), 1);
    for (let i = 0; i <= steps; i++) {
      this.dots(ax + Math.round((dx * i) / steps), ay + Math.round((dy * i) / steps), 1, 1, color);
    }
  }

  /** 스캔라인으로 채우는 다각형 */
  poly(points: readonly Point[], fill: string, line?: string) {
    const ys = points.map((p) => p[1] / DOT);
    for (let y = Math.floor(Math.min(...ys)); y < Math.max(...ys); y++) {
      const cy = y + 0.5;
      const hits: number[] = [];
      points.forEach(([px, py], i) => {
        const [qx, qy] = points[(i + 1) % points.length]!;
        const [ay, by] = [py / DOT, qy / DOT];
        if (ay <= cy !== by <= cy) {
          hits.push((px + ((cy - ay) / (by - ay)) * (qx - px)) / DOT);
        }
      });
      hits.sort((a, b) => a - b);
      for (let i = 0; i + 1 < hits.length; i += 2) {
        const x = Math.round(hits[i]!);
        this.dots(x, y, Math.round(hits[i + 1]!) - x, 1, fill);
      }
    }
    if (line) {
      points.forEach(([px, py], i) => {
        const [qx, qy] = points[(i + 1) % points.length]!;
        this.line(px, py, qx, qy, line);
      });
    }
  }

  ellipse(x1: number, y1: number, x2: number, y2: number, fill: string, line?: string) {
    const draw = (inset: number, color: string) => {
      const left = snap(x1) + inset;
      const top = snap(y1) + inset;
      const w = snap(x2) - inset - left;
      const h = snap(y2) - inset - top;
      for (let i = 0; i < h; i++) {
        const t = ((i + 0.5) / h) * 2 - 1;
        const half = (Math.sqrt(1 - t * t) * w) / 2;
        const x = Math.round(left + w / 2 - half);
        this.dots(x, top + i, Math.round(left + w / 2 + half) - x, 1, color);
      }
    };
    if (line) draw(0, line);
    draw(line ? 1 : 0, fill);
  }

  /** 유리 반사광. 영역 안에서만 그려지는 45도 사선 띠이며 bands 는 바닥 기준 [x, 너비] */
  shine(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    bands: readonly Point[],
    color = '#d9e9f0',
  ) {
    for (let y = y1; y < y2; y += DOT) {
      for (const [bx, w] of bands) {
        const x = bx + (y2 - y);
        const from = Math.max(x, x1);
        const to = Math.min(x + w, x2);
        if (to > from) this.rect(from, y, to, y + DOT, color);
      }
    }
  }
}

/** 실행할 때마다 같은 무늬가 나오도록 하는 좌표 해시 (0 이상 1 미만) */
export function noise(x: number, y: number) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}
