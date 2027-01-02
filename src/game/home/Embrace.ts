import type { FloatingDots } from '../FloatingDots';
import type { Navigator, Position } from '../Navigator';
import type { Player } from '../player/Player';
import { EMBRACE_FRAMES, type EmbraceStyle } from '../player/playerTexture';

/** 마주 설 때 둘 사이의 거리 (도트). 길찾기 격자에 맞도록 짝수로 둔다 */
const GAP = 16;
/** 마주 설 자리를 찾는 범위 (도트) */
const SEARCH = 60;
/** 이만큼 지나도 만나지 못하면 그만둔다 (ms) */
const PATIENCE = 30_000;

/** 마주 보기, 다가가 있기, 떨어지기에 걸리는 시간 (ms) 과 각자 다가가는 거리 (도트) */
const TIMING: Record<EmbraceStyle, { face: number; hold: number; lean: number }> = {
  kiss: { face: 350, hold: 1500, lean: 1 },
  hug: { face: 300, hold: 3000, lean: 2 },
};
const LEAN_TIME = 200;

/** partner 가까이에서 둘이 마주 설 수 있는 자리 [다가가는 쪽, partner] */
export function findMeeting(
  navigator: Navigator,
  from: Position,
  partner: Position,
): readonly [Position, Position] | undefined {
  const even = (v: number) => Math.round(v / 2) * 2;
  let best: readonly [Position, Position] | undefined;
  let bestCost = Infinity;
  for (let dy = -SEARCH; dy <= SEARCH; dy += 2) {
    for (let dx = -SEARCH; dx <= SEARCH; dx += 2) {
      const x = even(partner.x) + dx;
      const y = even(partner.y) + dy;
      const moved = Math.hypot(dx, dy);
      if (moved >= bestCost) continue;
      for (const side of [-1, 1]) {
        // 되도록 partner 가 덜 움직이고, 같으면 다가오는 쪽에 가까운 편에 선다
        const cost = moved + Math.hypot(x + side * GAP - from.x, y - from.y) / 1000;
        if (cost >= bestCost) continue;
        let clear = true;
        for (let step = 0; clear && step <= GAP; step++) {
          clear = navigator.canStand(x + side * step, y);
        }
        if (!clear) continue;
        bestCost = cost;
        best = [
          { x: x + side * GAP, y },
          { x, y },
        ];
      }
    }
  }
  return best;
}

/** 둘이 만나서 뽀뽀하거나 포옹하는 동안의 움직임 */
export class Embrace {
  private waited = 0;
  /** 마주 선 뒤로 지난 시간. 만나기 전에는 undefined */
  private elapsed: number | undefined;

  constructor(
    private readonly style: EmbraceStyle,
    private readonly players: readonly [Player, Player],
    private readonly spots: readonly [Position, Position],
    private readonly hearts: FloatingDots,
  ) {}

  involves(player: Player) {
    return this.players.includes(player);
  }

  /** 만나서 움직이기 시작했는지 */
  get isTogether() {
    return this.elapsed !== undefined;
  }

  /** 매 프레임 호출한다. 끝나면 false */
  update(time: number, delta: number) {
    if (this.elapsed === undefined) {
      this.waited += delta;
      if (this.waited > PATIENCE) return false;
      if (this.players.some((player) => player.isMoving)) return true;
      this.elapsed = 0;
    }
    this.elapsed += delta;

    const { face, hold, lean } = TIMING[this.style];
    const since = this.elapsed - face;
    if (since > hold + LEAN_TIME) {
      this.finish();
      return false;
    }
    const closeness = Math.min(
      1,
      Math.max(0, Math.min(since, hold + LEAN_TIME - since) / LEAN_TIME),
    );
    // 포옹하는 동안에는 함께 천천히 흔들린다
    const sway = this.style === 'hug' && closeness === 1 ? Math.round(Math.sin(since / 320)) : 0;
    this.players.forEach((player, i) => {
      const spot = this.spots[i]!;
      const direction = this.directionOf(i);
      const forward = direction === 'right' ? 1 : -1;
      if (closeness > 0) player.pose(EMBRACE_FRAMES[this.style], direction);
      else player.face(direction);
      player.setPosition(spot.x + forward * Math.round(lean * closeness) + sway, spot.y);
    });
    if (closeness === 1) {
      const [a, b] = this.spots;
      this.hearts.rise({ x: (a.x + b.x) / 2, y: a.y - 32 }, time);
    }
    return true;
  }

  /** 도중에 그만두더라도 제자리에 바로 선다 */
  finish() {
    if (this.elapsed === undefined) return;
    this.players.forEach((player, i) => {
      const { x, y } = this.spots[i]!;
      player.setPosition(x, y);
      player.face(this.directionOf(i));
    });
  }

  private directionOf(index: number) {
    const self = this.spots[index]!;
    const other = this.spots[1 - index]!;
    return self.x < other.x ? 'right' : 'left';
  }
}
