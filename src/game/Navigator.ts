export interface Position {
  x: number;
  y: number;
}

export type Area = readonly [x1: number, y1: number, x2: number, y2: number];

/** 발이 차지하는 크기 (중심에서의 거리, 도트) */
const FOOT_HALF_WIDTH = 5;
const FOOT_HALF_HEIGHT = 1;

/** 길찾기 격자 한 칸의 크기 (도트) */
const CELL = 2;
const STRAIGHT = 5;
const DIAGONAL = 7;

/** 걸을 수 있는 영역을 들고 있다가 벽과 가구를 피해 가는 길을 찾는다. 좌표는 모두 도트 단위 */
export class Navigator {
  /** 발을 둘 수 있는 도트면 1 */
  private readonly standable: Uint8Array;
  private readonly cols: number;
  private readonly rows: number;

  constructor(
    private readonly width: number,
    private readonly height: number,
    floors: readonly Area[],
    obstacles: readonly Area[],
  ) {
    this.cols = Math.ceil(width / CELL);
    this.rows = Math.ceil(height / CELL);

    const floor = new Uint8Array(width * height);
    const fill = ([x1, y1, x2, y2]: Area, value: number) => {
      for (let y = Math.max(0, y1); y < Math.min(height, y2); y++) {
        floor.fill(value, y * width + Math.max(0, x1), y * width + Math.min(width, x2));
      }
    };
    floors.forEach((area) => fill(area, 1));
    obstacles.forEach((area) => fill(area, 0));

    this.standable = new Uint8Array(width * height);
    for (let y = FOOT_HALF_HEIGHT; y < height - FOOT_HALF_HEIGHT; y++) {
      for (let x = FOOT_HALF_WIDTH; x < width - FOOT_HALF_WIDTH; x++) {
        let free = 1;
        for (let dy = -FOOT_HALF_HEIGHT; free && dy <= FOOT_HALF_HEIGHT; dy++) {
          for (let dx = -FOOT_HALF_WIDTH; free && dx <= FOOT_HALF_WIDTH; dx++) {
            free = floor[(y + dy) * width + x + dx]!;
          }
        }
        this.standable[y * width + x] = free;
      }
    }
  }

  canStand(x: number, y: number) {
    const px = Math.round(x);
    const py = Math.round(y);
    if (px < 0 || py < 0 || px >= this.width || py >= this.height) return false;
    return this.standable[py * this.width + px] === 1;
  }

  /**
   * from 에서 to 까지 거쳐 갈 지점들. to 에 설 수 없으면 걸어서 갈 수 있는 가장 가까운 곳으로 간다.
   * 이미 도착해 있으면 빈 배열
   */
  findPath(from: Position, to: Position): Position[] {
    const start = this.nearestCell(from);
    if (start === undefined) return [];

    const previous = this.flood(start);
    let goal = start;
    let best = Infinity;
    previous.forEach((prev, cell) => {
      if (prev < 0) return;
      const { x, y } = this.toPosition(cell);
      const distance = (x - to.x) ** 2 + (y - to.y) ** 2;
      if (distance < best) {
        best = distance;
        goal = cell;
      }
    });
    if (goal === start) return [];

    const cells = [this.toPosition(goal)];
    for (let cell = goal; cell !== start; cell = previous[cell]!) {
      cells.push(this.toPosition(previous[cell]!));
    }
    return this.straighten(from, cells.reverse());
  }

  /** start 에서 갈 수 있는 모든 칸의 직전 칸을 구한다 (다익스트라). 갈 수 없는 칸은 -1 */
  private flood(start: number) {
    const previous = new Int32Array(this.cols * this.rows).fill(-1);
    const costs = new Float64Array(this.cols * this.rows).fill(Infinity);
    const buckets: (number[] | undefined)[] = [[start]];
    previous[start] = start;
    costs[start] = 0;

    for (let cost = 0; cost < buckets.length; cost++) {
      for (const cell of buckets[cost] ?? []) {
        if (costs[cell] !== cost) continue;
        const col = cell % this.cols;
        const row = Math.floor(cell / this.cols);
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if ((!dx && !dy) || !this.isOpen(col + dx, row + dy)) continue;
            // 모서리를 가로질러 가지 않는다
            if (dx && dy && !(this.isOpen(col + dx, row) && this.isOpen(col, row + dy))) continue;
            const next = cell + dy * this.cols + dx;
            const nextCost = cost + (dx && dy ? DIAGONAL : STRAIGHT);
            if (nextCost >= costs[next]!) continue;
            costs[next] = nextCost;
            previous[next] = cell;
            (buckets[nextCost] ??= []).push(next);
          }
        }
      }
    }
    return previous;
  }

  /** 곧장 갈 수 있는 구간의 중간 지점을 없앤다 */
  private straighten(from: Position, cells: Position[]) {
    const path: Position[] = [];
    let current = from;
    let index = 0;
    while (index < cells.length) {
      let next = cells.length - 1;
      while (next > index && !this.isClear(current, cells[next]!)) next--;
      current = cells[next]!;
      path.push(current);
      index = next + 1;
    }
    return path;
  }

  private isClear(a: Position, b: Position) {
    const steps = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) * 2);
    for (let i = 0; i <= steps; i++) {
      const t = steps ? i / steps : 0;
      if (!this.canStand(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t)) return false;
    }
    return true;
  }

  private nearestCell({ x, y }: Position) {
    let nearest: number | undefined;
    let best = Infinity;
    for (let row = 0; row < this.rows; row++) {
      for (let col = 0; col < this.cols; col++) {
        const distance = (col * CELL - x) ** 2 + (row * CELL - y) ** 2;
        if (distance < best && this.isOpen(col, row)) {
          best = distance;
          nearest = row * this.cols + col;
        }
      }
    }
    return nearest;
  }

  private isOpen(col: number, row: number) {
    return this.canStand(col * CELL, row * CELL);
  }

  private toPosition(cell: number): Position {
    return { x: (cell % this.cols) * CELL, y: Math.floor(cell / this.cols) * CELL };
  }
}
