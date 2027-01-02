import type { FloatingDots } from '../FloatingDots';
import type { Player } from '../player/Player';

/** 이 시간마다 붙어 있을지 새로 정한다 (ms) */
const TURN = 24_000;
/** 붙어 있을 가능성 */
const CHANCE = 0.5;
/** 둘 다 자리를 잡은 뒤 기다리는 시간과 다가가는 데 걸리는 시간 (ms) */
const SETTLE = 3000;
const APPROACH = 900;
const BREATH = 1250;

/** 침대에서는 서로, 소파에서는 기대는 쪽만 다가간다 (도트) */
const BED_LEAN = 3;
const SOFA_LEAN = 1;

/** 모두의 화면에서 같은 때에 붙도록, 무작위이지만 시각만으로 정한다 */
function isCuddleTime(now: number) {
  let n = Math.imul(Math.floor(now / TURN) ^ 0x9e3779b9, 0x85ebca6b);
  n = Math.imul(n ^ (n >>> 13), 0xc2b2ae35);
  return ((n ^ (n >>> 16)) >>> 0) / 2 ** 32 < CHANCE;
}

/** 둘이 침대에 누우면 이따금 안고 자고, 소파에 앉으면 이따금 어깨에 기대어 TV 를 본다 */
export class Cuddle {
  /** 둘 다 자리를 잡은 뒤로 지난 시간 */
  private together = 0;
  /** 0 이면 제자리, 1 이면 꼭 붙은 것 */
  private closeness = 0;
  private place: 'bed' | 'sofa' = 'bed';

  constructor(
    private readonly players: readonly Player[],
    /** 소파에서 어깨에 기대는 쪽 */
    private readonly leaner: Player | undefined,
    private readonly hearts: FloatingDots,
  ) {}

  /** 소파에서 기대어 TV 를 보고 있는지 */
  get isWatchingTv() {
    return this.place === 'sofa' && this.closeness === 1;
  }

  /** 매 프레임 호출한다 */
  update(time: number, delta: number) {
    const { players } = this;
    const place = players.every((player) => player.isLying)
      ? 'bed'
      : players.every((player) => player.isSitting)
        ? 'sofa'
        : undefined;
    if (!place || players.length < 2) {
      // 한쪽이 일어나면 남은 쪽은 제자리로 바로 돌아간다
      if (this.closeness > 0) this.separate();
      this.together = 0;
      return;
    }

    this.place = place;
    this.together += delta;
    const wanted = this.together > SETTLE && isCuddleTime(Date.now());
    const before = this.closeness;
    this.closeness = Math.min(1, Math.max(0, before + (wanted ? delta : -delta) / APPROACH));
    if (this.closeness === 0) {
      if (before > 0) this.separate();
      return;
    }
    const [upper, lower] = [...players].sort((a, b) => a.y - b.y) as [Player, Player];
    if (place === 'bed') {
      const shift = Math.round(BED_LEAN * this.closeness);
      const breath = Math.floor(time / BREATH) % 2 ? 1 : 0;
      upper.cuddle('down', shift, breath);
      lower.cuddle('up', -shift, breath);
    } else {
      const toward = this.leaner === upper ? 'down' : 'up';
      const shift = Math.round(SOFA_LEAN * this.closeness) * (toward === 'down' ? 1 : -1);
      this.leaner?.lean(toward, shift, this.closeness === 1);
    }
    if (this.closeness === 1) {
      const [dx, dy] = place === 'bed' ? [14, -20] : [0, -32];
      this.hearts.rise({ x: upper.x + dx, y: upper.y + dy }, time);
    }
  }

  private separate() {
    this.closeness = 0;
    for (const player of this.players) player.returnToSeat();
  }
}
