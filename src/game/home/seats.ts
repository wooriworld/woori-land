import type { Area, Position } from '../Navigator';
import { DOT } from '../PixelPen';
import type { Seat } from '../player/Player';

/** 누르면 앉거나 눕거나 연주하는 가구. 좌표는 참고 이미지 기준 */
export interface RestingPlace {
  /** FURNITURE 의 name */
  furniture: string;
  /** 누를 수 있는 영역 */
  area: Area;
  seat: Seat;
  /** 자리가 둘이면 아래쪽 자리와, 그 자리가 시작하는 y */
  lower?: { from: number; seat: Seat };
}

/** 다리가 좌판 앞으로 내려오도록 앞쪽에 걸터앉는다 */
const sofaSeat = (y: number): Seat => ({
  at: { x: 300 / DOT, y: y / DOT },
  standAt: { x: 370 / DOT, y: y / DOT },
  pose: 'sit',
  facing: 'right',
  // 소파(바닥 기준 y 640)보다 앞에 그린다
  depth: 640 / DOT + 0.5,
});

/** 두 베개가 함께 쓰는 침대 옆자리. 이곳이 같으면 누운 채로 굴러서 옮겨 간다 */
const BEDSIDE: Position = { x: 1495 / DOT, y: 715 / DOT };

/** 오르내릴 때 걸터앉는 침대 끝. 발이 침대 앞으로 내려온다 */
const BED_EDGE: Position = { x: 1495 / DOT, y: 660 / DOT };

/** 침대 끝에 걸터앉았다가 안쪽으로 들어가 베개를 베고 눕는다. 발이 왼쪽으로 간다 */
const bedSeat = (y: number): Seat => ({
  at: { x: 1495 / DOT, y: y / DOT },
  standAt: BEDSIDE,
  edge: BED_EDGE,
  pose: 'lie',
  facing: 'left',
  // 침대(바닥 기준 y 700)보다 앞에 그린다
  depth: 700 / DOT + 0.5,
});

/** 건반 앞에 앉는다. 다리는 피아노에 가려진다 */
const PIANO_SEAT: Seat = {
  at: { x: 1510 / DOT, y: 785 / DOT },
  standAt: { x: 1510 / DOT, y: 715 / DOT },
  pose: 'play',
  facing: 'right',
  // 피아노(바닥 기준 y 870)보다 앞에 그려 손이 건반 위로 보인다
  depth: 870 / DOT + 0.5,
};

/** 연주하는 사람의 옆. 오른쪽을 보고 서서 듣는다 */
export const LISTENING_SPOT: Position = { x: 1405 / DOT, y: 755 / DOT };

export const RESTING_PLACES: readonly RestingPlace[] = [
  {
    furniture: 'sofa',
    area: [95, 335, 330, 640],
    seat: sofaSeat(475),
    lower: { from: 505, seat: sofaSeat(560) },
  },
  {
    furniture: 'bed',
    area: [1247, 333, 1669, 685],
    seat: bedSeat(470),
    lower: { from: 472, seat: bedSeat(575) },
  },
  {
    furniture: 'keyboard-piano',
    area: [1350, 720, 1670, 865],
    seat: PIANO_SEAT,
  },
];

export const seatsOf = ({ seat, lower }: RestingPlace): readonly Seat[] =>
  lower ? [seat, lower.seat] : [seat];

/** 누른 곳(도트)에서 가까운 자리 */
export const seatAt = ({ seat, lower }: RestingPlace, { y }: Position) =>
  lower && y >= lower.from / DOT ? lower.seat : seat;
