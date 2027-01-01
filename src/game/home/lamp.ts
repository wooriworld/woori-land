import type { Area } from '../Navigator';
import { DOT, type PixelPen } from '../PixelPen';
import { mixColor, type Rgb } from './daylight';
import { MAP_HEIGHT, MAP_WIDTH } from './structure';

/** 조명 색. 은은한 주황빛. 값을 낮추면 더 어두워진다 */
const LAMP_COLOR: Rgb = [226, 188, 144];
/** 햇빛과 조명의 밝기 차이가 이만큼 나면 조명 색만 보인다 */
const FULL_CONTRAST = 30;

/** 거실등의 위치. 거실 한가운데 (참고 이미지 좌표) */
const LAMP_AT = { x: 470, y: 555 };
/** 이 거리까지는 가장 밝다 */
const BRIGHT_RADIUS = 300;
/** 이 거리에 이르면 빛이 닿지 않는다 */
const REACH = 1230;

/** 빛이 벽에 막히지 않고 닿는 곳. 벽 없이 이어진 거실·주방·복도 */
const LIT_AREAS: readonly Area[] = [
  [95, 90, 845, 1020], // 거실
  [570, 1020, 845, 1560], // 주방
  [845, 925, 1010, 1560], // 복도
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

/** 그 자리에 닿는 조명의 세기 (0~1). 등에서 멀수록 약해진다 */
export function lampStrength(x: number, y: number) {
  const glow = GLOW.find(([spread]) =>
    LIT_AREAS.some(
      ([x1, y1, x2, y2]) =>
        x >= x1 - spread && x < x2 + spread && y >= y1 - spread && y < y2 + spread,
    ),
  );
  if (!glow) return 0;
  const distance = Math.hypot(x - LAMP_AT.x, y - LAMP_AT.y);
  const falloff = (REACH - distance) / (REACH - BRIGHT_RADIUS);
  return glow[1] * Math.min(1, Math.max(0, falloff));
}

/** colorAt 은 세기(0~1)에 맞는 색을 돌려준다 */
export function drawLamp(p: PixelPen, colorAt: (strength: number) => string) {
  for (let y = 0; y < MAP_HEIGHT; y += DOT) {
    for (let x = 0; x < MAP_WIDTH; x += DOT) {
      const strength = lampStrength(x + DOT / 2, y + DOT / 2);
      if (strength > 0) p.rect(x, y, x + DOT, y + DOT, colorAt(strength));
    }
  }
}

/** 거실과 침실 사이 벽의 스위치 */
export const SWITCH = {
  bounds: [855, 600, 885, 645] as Area,
  base: 0,
  /** 스위치를 누를 때 서는 곳 */
  standAt: { x: 815 / DOT, y: 690 / DOT },
  draw(p: PixelPen, on: boolean) {
    p.box(855, 600, 885, 645, '#f7f6f0', '#5f5448', true);
    // 눌린 쪽이 어둡고, 꺼져 있을 때는 위치를 알려 주는 표시등이 켜진다
    p.rect(865, 610, 875, 635, '#dcd9cf');
    p.rect(865, on ? 610 : 625, 875, on ? 620 : 635, '#a7a295');
    p.rect(865, on ? 625 : 610, 875, on ? 635 : 620, '#ffffff');
    if (!on) p.rect(865, 610, 875, 615, '#ff8a3c');
  },
};
