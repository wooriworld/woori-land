import type { Position } from '../Navigator';
import { DOT } from '../PixelPen';
import type { Action } from '../net/messages';
import type { Direction, Player, Seat } from '../player/Player';
import { LISTENING_SPOT, RESTING_PLACES, seatsOf } from './seats';

const SECOND = 1000;
const KST_OFFSET = 9 * 60 * 60 * SECOND;
/** 다른 캐릭터가 이 안에 있으면 그곳으로 가지 않는다 (도트) */
const PERSONAL_SPACE = 14;

type Range = readonly [min: number, max: number];

/** 잠깐 서서 둘러보는 곳. 참고 이미지 좌표 기준 */
const SPOTS: readonly (Position & { facing: Direction })[] = [
  { x: 470, y: 400, facing: 'up' }, // 거실 창가
  { x: 620, y: 560, facing: 'right' }, // TV 앞
  { x: 380, y: 950, facing: 'left' }, // 신발장
  { x: 560, y: 820, facing: 'down' }, // 거실 가운데
  { x: 745, y: 1300, facing: 'left' }, // 주방
  { x: 925, y: 1350, facing: 'down' }, // 냉장고 앞
  { x: 310, y: 1390, facing: 'down' }, // 세면대
  { x: 1120, y: 410, facing: 'up' }, // 침실 창가
  { x: 1020, y: 720, facing: 'down' }, // 침실 문 앞
  { x: 1215, y: 1235, facing: 'left' }, // 전신 거울
  { x: 1450, y: 1350, facing: 'right' }, // 옷장
  { x: 1300, y: 1820, facing: 'down' }, // 베란다
];

/** 가구마다 고를 가능성과 머무는 시간 (초). 한 곳에 서서 둘러볼 가능성은 WANDER_WEIGHT */
const WANDER_WEIGHT = 5;
const DAY_HABITS: Record<string, { weight: number; stay: Range }> = {
  sofa: { weight: 2.5, stay: [12, 30] },
  bed: { weight: 1, stay: [15, 35] },
  'keyboard-piano': { weight: 1, stay: [20, 38] },
};
/** 밤에는 오래 자고 피아노를 치지 않는다 */
const NIGHT_HABITS: typeof DAY_HABITS = {
  sofa: { weight: 1.5, stay: [12, 30] },
  bed: { weight: 8, stay: [60, 150] },
};
const WANDER_STAY: Range = [3, 8];
/** 연주가 들리면 들으러 갈 가능성과, 가기 전에 머뭇거리는 시간 (초) */
const LISTEN_CHANCE = 0.25;
const LISTEN_DELAY: Range = [2, 6];

const between = ([min, max]: Range) => min + Math.random() * (max - min);
const pick = <T>(items: readonly T[]) => items[Math.floor(Math.random() * items.length)];

function isNight() {
  const hour = new Date(Date.now() + KST_OFFSET).getUTCHours();
  return hour >= 23 || hour < 7;
}

/** 조종하는 사람이 없는 캐릭터가 스스로 할 일을 고르게 한다 */
export class Brain {
  /** 지금 하는 일을 마치기까지 남은 시간 (ms) */
  private remaining = between([1, 3]) * SECOND;
  private heardMusic = false;
  /** 지금 하는 일을 마치면 연주를 들으러 간다 */
  private wantsToListen = false;

  constructor(
    private readonly player: Player,
    private readonly others: readonly Player[],
    private readonly playsPiano: boolean,
    private readonly act: (action: Action) => void,
  ) {}

  /** 매 프레임 호출한다. 머무는 시간은 도착한 뒤부터 센다 */
  update(delta: number) {
    const hearsMusic = !this.playsPiano && this.others.some((player) => player.isAtPiano);
    if (hearsMusic && !this.heardMusic) this.considerListening();
    this.heardMusic = hearsMusic;
    if (!hearsMusic) this.wantsToListen = false;
    if (this.player.isMoving) return;
    // 연주가 끝날 때까지 듣고, 끝나면 잠시 뒤 다른 일을 한다
    if (hearsMusic && this.isAtListeningSpot) {
      this.remaining = between(LISTEN_DELAY) * SECOND;
      return;
    }
    this.remaining -= delta;
    if (this.remaining <= 0) this.decide();
  }

  private get isAtListeningSpot() {
    const { x, y } = LISTENING_SPOT;
    return Math.hypot(this.player.x - x, this.player.y - y) < 2;
  }

  /** 연주가 시작되면 하던 일을 곧 멈추고 들으러 갈지 정한다 */
  private considerListening() {
    this.wantsToListen = Math.random() < LISTEN_CHANCE;
    if (this.wantsToListen) this.remaining = between(LISTEN_DELAY) * SECOND;
  }

  /** 직접 조종하다가 손을 뗐을 때, 잠시 그대로 있다가 생활을 이어 간다 */
  takeOver() {
    this.remaining = between(WANDER_STAY) * SECOND;
  }

  /** 하던 일을 그만두고 다른 곳으로 간다 */
  wander() {
    const isFree = ({ x, y }: Position) =>
      [this.player, ...this.others].every(
        (player) => Math.hypot(player.x - x / DOT, player.y - y / DOT) > PERSONAL_SPACE,
      );
    const spot = pick(SPOTS.filter(isFree)) ?? SPOTS[0]!;
    this.act({ kind: 'walk', to: { x: spot.x / DOT, y: spot.y / DOT }, facing: spot.facing });
    this.remaining = between(WANDER_STAY) * SECOND;
  }

  private decide() {
    if (this.wantsToListen) {
      this.wantsToListen = false;
      this.act({ kind: 'listen' });
      return;
    }
    const habits = isNight() ? NIGHT_HABITS : DAY_HABITS;
    const choices = RESTING_PLACES.flatMap((place) => {
      const habit = habits[place.furniture];
      const seats = [...seatsOf(place).entries()].filter(([, seat]) => this.isFree(seat));
      return habit && seats.length ? [{ ...habit, furniture: place.furniture, seats }] : [];
    });

    let dice = Math.random() * choices.reduce((sum, { weight }) => sum + weight, WANDER_WEIGHT);
    for (const { weight, furniture, seats, stay } of choices) {
      dice -= weight;
      if (dice > 0) continue;
      this.act({ kind: 'rest', furniture, seat: pick(seats)![0] });
      this.remaining = between(stay) * SECOND;
      return;
    }
    this.wander();
  }

  /** 쓸 줄 알고 아무도 쓰지 않는 자리인지. 방금까지 쓰던 자리도 다시 고르지 않는다 */
  private isFree(seat: Seat) {
    if (seat.pose === 'play' && !this.playsPiano) return false;
    return [this.player, ...this.others].every(({ claimedSeat }) => claimedSeat !== seat);
  }
}
