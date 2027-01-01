import { type PixelPen, type Point } from '../PixelPen';

type Rect = readonly [x1: number, y1: number, x2: number, y2: number];

export interface DoorDef {
  name: string;
  /** 참고 이미지 좌표 기준 그리기 영역 */
  bounds: Rect;
  /** 앞뒤 순서를 정하는 바닥 기준 y */
  base: number;
  /** 문이 열렸을 때 지나다니는 바닥 */
  passage: Rect;
  /** step 은 0(닫힘)부터 DOOR_STEPS - 1(활짝 열림)까지 */
  draw: (p: PixelPen, step: number) => void;
}

export const DOOR_STEPS = 4;

const SIDE_DOOR = { face: '#b98a46', light: '#d3a85c', dark: '#8d4f32', line: '#5b2b22' };
const BATH_DOOR = { face: '#a5633c', light: '#b8744a', dark: '#7d452b', line: '#5f3324' };

export const DOORS: readonly DoorDef[] = [
  {
    // 거실 - 침실: 위쪽 경첩을 축으로 침실 안으로 열린다
    name: 'bedroom-door',
    bounds: [840, 500, 1045, 865],
    base: 690,
    passage: [845, 690, 900, 840],
    draw: (p, step) => drawSideDoor(p, step, [842, 672, 898, 852], [895, 690], 1),
  },
  {
    // 복도 - 드레스룸: 복도 벽에 붙도록 열린다
    name: 'dressing-door',
    bounds: [870, 915, 1075, 1270],
    base: 1095,
    passage: [1010, 1095, 1070, 1135],
    draw: (p, step) => drawSideDoor(p, step, [1012, 965, 1068, 1140], [1015, 1095], -1),
  },
  {
    // 거실 - 욕실: 오른쪽 경첩을 축으로 욕실 안으로 열린다
    name: 'bathroom-door',
    bounds: [340, 1020, 505, 1270],
    base: 1260,
    passage: [350, 1020, 490, 1210],
    draw(p, step) {
      if (step > 0) {
        const [dx, dy] = (
          [
            [-115, 22],
            [-65, 38],
            [-20, 45],
          ] as const
        )[step - 1]!;
        drawLeaf(p, [493, 1210], dx, dy, 180, BATH_DOOR, '#f4f7fa');
        return;
      }
      p.box(347, 1025, 493, 1212, BATH_DOOR.face, BATH_DOOR.line);
      p.rect(352, 1028, 488, 1038, '#ee8c42');
      p.rect(352, 1040, 488, 1045, BATH_DOOR.line);
      p.rect(352, 1045, 488, 1050, BATH_DOOR.light);
      p.rect(480, 1050, 488, 1205, '#975634');
      p.box(362, 1118, 373, 1143, '#f4f7fa', '#2c5c9e');
      p.box(377, 1130, 398, 1143, '#f4f7fa', '#2c5c9e');
    },
  },
  {
    // 드레스룸 - 베란다: 왼쪽 문짝이 오른쪽으로 밀린다
    name: 'veranda-glass-door',
    bounds: [1100, 1555, 1455, 1775],
    base: 0,
    passage: [1130, 1560, 1275, 1770],
    draw(p, step) {
      const line = '#6f8bab';
      drawGlass(p, 1280, 1435);
      drawGlass(p, 1120 + [0, 55, 105, 150][step]!, 1285 + [0, 55, 105, 150][step]!);
      // 문틀
      for (const x of [1107, 1430]) {
        p.box(x, 1558, x + 20, 1770, '#f4f6f6', line);
        p.rect(x + 5, 1570, x + 15, 1575, line);
        p.rect(x + 10, 1578, x + 15, 1763, '#dbe2e4');
      }
    },
  },
];

/** 좌우 벽에 난 나무문. 닫히면 위에서 본 두께가, 열리면 문짝의 앞면이 보인다 */
function drawSideDoor(
  p: PixelPen,
  step: number,
  [x1, y1, x2, y2]: Rect,
  hinge: Point,
  direction: 1 | -1,
) {
  if (step > 0) {
    const [dx, dy] = (
      [
        [55, 125],
        [105, 70],
        [135, 0],
      ] as const
    )[step - 1]!;
    drawLeaf(p, hinge, dx * direction, dy, 170, SIDE_DOOR, '#f0dca0');
    return;
  }
  p.box(x1, y1, x2, y2, SIDE_DOOR.dark, SIDE_DOOR.line);
  p.rect(x1 + 12, y1 + 5, x2 - 12, y2 - 5, SIDE_DOOR.face);
  p.rect(x1 + 15, y1 + 12, x1 + 22, y2 - 30, SIDE_DOOR.light);
  p.rect(x1 + 30, y1 + 30, x1 + 35, y2 - 12, '#a06f33');
  p.rect(x1 + 12, y1 + 80, x2 - 12, y1 + 85, SIDE_DOOR.dark);
  p.rect(x2 - 22, y1 + 95, x2 - 15, y1 + 108, '#f0dca0');
}

/** 경첩 아래끝에서 (dx, dy) 만큼 뻗은, 젖혀진 문짝 */
function drawLeaf(
  p: PixelPen,
  [hx, hy]: Point,
  dx: number,
  dy: number,
  height: number,
  color: typeof SIDE_DOOR,
  knob: string,
) {
  /** u: 경첩에서 문 끝까지 0~1, v: 바닥에서 문 위까지 0~1 */
  const at = (u: number, v: number): Point => [hx + dx * u, hy + dy * u - height * v];
  const panel = (u1: number, v1: number, u2: number, v2: number, fill: string, line: string) =>
    p.poly([at(u1, v1), at(u2, v1), at(u2, v2), at(u1, v2)], fill, line);

  panel(0, 0, 1, 1, color.face, color.line);
  if (Math.abs(dx) > 40) {
    panel(0.18, 0.55, 0.82, 0.9, color.light, color.dark);
    panel(0.18, 0.1, 0.82, 0.45, color.light, color.dark);
  }
  const [kx, ky] = at(0.9, 0.5);
  p.rect(kx - 5, ky - 5, kx + 5, ky + 5, knob);
}

/** 미닫이 유리 문짝 */
function drawGlass(p: PixelPen, x1: number, x2: number) {
  const line = '#6f8bab';
  const floor = '#a08a72';
  p.rect(x1, 1563, x2, 1768, '#b9b783');
  // 유리 너머로 비치는 마루
  for (let x = x1 + 28, i = 0; x < x2 - 20; x += 38, i++) {
    p.rect(x, 1580, x + 5, 1745, floor);
    for (let y = 1600 + (i % 2) * 40; y < 1745; y += 80) {
      p.rect(x, y, Math.min(x + 38, x2 - 15), y + 5, floor);
    }
  }
  p.shine(
    x1 + 15,
    1580,
    x2 - 15,
    1745,
    [
      [x1 + 15, 14],
      [x1 + 50, 22],
    ],
    '#d3d4c6',
  );
  p.box(x1, 1563, x2, 1582, '#f4f6f6', line);
  p.box(x1, 1745, x2, 1770, '#eef1f0', line);
  for (const x of [x1, x2 - 15]) p.box(x, 1560, x + 15, 1770, '#f4f6f6', line);
  p.box(x2 - 20, 1660, x2 - 8, 1690, '#e9f2f8', line);
}
