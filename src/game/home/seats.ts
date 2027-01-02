import type { Area, Position } from '../Navigator';
import { DOT } from '../PixelPen';
import type { Seat } from '../player/Player';

/** 누르면 앉는 영역 (위쪽 팔걸이부터 아래쪽 팔걸이까지). 참고 이미지 좌표 기준 */
export const SOFA_AREA: Area = [95, 335, 330, 640];

/** 좌판 두 칸의 경계 */
const SEAM = 505;

/** 다리가 좌판 앞으로 내려오도록 앞쪽에 걸터앉는다 */
const sofaSeat = (y: number): Seat => ({
  at: { x: 300 / DOT, y: y / DOT },
  standAt: { x: 370 / DOT, y: y / DOT },
  facing: 'right',
  // 소파(바닥 기준 y 640)보다 앞에 그린다
  depth: 640 / DOT + 0.5,
});

const UPPER_SEAT = sofaSeat(475);
const LOWER_SEAT = sofaSeat(560);

/** 누른 곳(도트)에 해당하는 칸 */
export const sofaSeatAt = ({ y }: Position) => (y < SEAM / DOT ? UPPER_SEAT : LOWER_SEAT);
