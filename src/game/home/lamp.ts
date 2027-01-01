import type { Area, Position } from '../Navigator';
import { DOT, type PixelPen } from '../PixelPen';
import { mixColor, type Rgb } from './daylight';
import { MAP_HEIGHT, MAP_WIDTH } from './structure';

/** 조명 색. 은은한 주황빛. 값을 낮추면 더 어두워진다 */
const LAMP_COLOR: Rgb = [226, 188, 144];
/** 햇빛과 조명의 밝기 차이가 이만큼 나면 조명 색만 보인다 */
const FULL_CONTRAST = 30;

/** 이 거리까지는 가장 밝다 */
const BRIGHT_RADIUS = 300;
/** 이 거리에 이르면 빛이 닿지 않는다 */
const REACH = 1230;

/** 좌표는 모두 참고 이미지 기준 */
export interface Lamp {
  name: string;
  /** 등의 위치 */
  at: Position;
  /** 빛이 벽에 막히지 않고 닿는 곳 */
  areas: readonly Area[];
  /** 벽에 달린 스위치의 영역 */
  switchBounds: Area;
  /** 스위치를 누를 때 서는 곳과 바라보는 방향 */
  standAt: Position;
  facing: 'left' | 'right';
}

export const LAMPS: readonly Lamp[] = [
  {
    name: 'living',
    at: { x: 470, y: 555 },
    // 벽 없이 이어진 거실·주방·복도
    areas: [
      [95, 90, 845, 1020],
      [570, 1020, 845, 1560],
      [845, 925, 1010, 1560],
    ],
    // 침실 문 위쪽 벽(x 850~895)의 거실 쪽 절반
    switchBounds: [850, 605, 870, 640],
    standAt: { x: 815, y: 690 },
    facing: 'right',
  },
  {
    name: 'bedroom',
    at: { x: 1290, y: 480 },
    areas: [[900, 90, 1675, 865]],
    // 같은 벽의 침실 쪽 절반
    switchBounds: [875, 555, 895, 590],
    standAt: { x: 945, y: 645 },
    facing: 'left',
  },
];

/** 벽 위로 번지는 빛. 안쪽부터 [번지는 거리, 세기] */
const GLOW = [
  [0, 1],
  [15, 0.6],
  [25, 0.3],
] as const;

const brightness = ([r, g, b]: Rgb) => (r + g + b) / 3;

/** 조명을 켰을 때의 빛. 햇빛이 조명보다 밝으면 햇빛 그대로다 */
export function addLamp(ambient: Rgb): Rgb {
  const contrast = (brightness(LAMP_COLOR) - brightness(ambient)) / FULL_CONTRAST;
  return mixColor(ambient, LAMP_COLOR, Math.min(1, Math.max(0, contrast)));
}

/** 켜진 등이 그 자리를 비추는 세기 (0~1). 등에서 멀수록 약해진다 */
export function lampStrength(lamps: readonly Lamp[], x: number, y: number) {
  return lamps.reduce((strongest, { at, areas }) => {
    const glow = GLOW.find(([spread]) =>
      areas.some(
        ([x1, y1, x2, y2]) =>
          x >= x1 - spread && x < x2 + spread && y >= y1 - spread && y < y2 + spread,
      ),
    );
    if (!glow) return strongest;
    const distance = Math.hypot(x - at.x, y - at.y);
    const falloff = (REACH - distance) / (REACH - BRIGHT_RADIUS);
    return Math.max(strongest, glow[1] * Math.min(1, falloff));
  }, 0);
}

/** colorAt 은 세기(0~1)에 맞는 색을 돌려준다 */
export function drawLamps(
  p: PixelPen,
  lamps: readonly Lamp[],
  colorAt: (strength: number) => string,
) {
  for (let y = 0; y < MAP_HEIGHT; y += DOT) {
    for (let x = 0; x < MAP_WIDTH; x += DOT) {
      const strength = lampStrength(lamps, x + DOT / 2, y + DOT / 2);
      if (strength > 0) p.rect(x, y, x + DOT, y + DOT, colorAt(strength));
    }
  }
}

export function drawSwitch(p: PixelPen, [x1, y1, x2, y2]: Area, on: boolean) {
  const [left, top, right, bottom] = [x1 + DOT, y1 + DOT, x2 - DOT, y2 - DOT];
  p.box(x1, y1, x2, y2, '#dcd9cf', '#5f5448');
  // 눌린 쪽은 어둡고 들린 쪽은 밝다
  p.rect(left, top, right, top + DOT * 2, on ? '#a7a295' : '#ffffff');
  p.rect(left, bottom - DOT * 2, right, bottom, on ? '#ffffff' : '#a7a295');
  // 꺼져 있을 때는 위치를 알려 주는 표시등이 켜진다
  if (!on) p.rect(left, top, right, top + DOT, '#ff8a3c');
}
