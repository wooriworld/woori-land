import { DOT, noise, type PixelPen } from '../PixelPen';

/** 참고 이미지 기준 맵 전체 크기 */
export const MAP_WIDTH = 1770;
export const MAP_HEIGHT = 2020;

const EDGE = '#7a4f45';
const CORE = '#857458';
const FACE = '#f4ecd9';

type Rect = readonly [x1: number, y1: number, x2: number, y2: number];

/** 벽으로 둘러싸인 실내 공간. 거실·주방·복도는 서로 이어져 있다 */
const ROOMS: readonly Rect[] = [
  [95, 90, 845, 1020], // 거실
  [570, 1020, 845, 1560], // 주방
  [845, 925, 1010, 1560], // 복도
  [900, 90, 1675, 865], // 침실
  [1070, 925, 1675, 1560], // 드레스룸
  [95, 1075, 515, 1560], // 욕실
];

/** 벽 중앙의 어두운 심 */
const WALL_CORES: readonly Rect[] = [
  [50, 50, 1715, 70],
  [50, 50, 75, 640],
  [50, 950, 75, 1600],
  [1695, 50, 1715, 1675],
  [860, 70, 880, 660],
  [850, 865, 890, 915],
  [850, 880, 1695, 900],
  [1030, 900, 1060, 950],
  [1030, 1155, 1050, 1580],
  [75, 1040, 340, 1055],
  [500, 1030, 555, 1050],
  [530, 1040, 555, 1580],
  [50, 1580, 1095, 1600],
  [1465, 1580, 1715, 1600],
  [860, 1600, 880, 1620],
];

export function drawStructure(p: PixelPen) {
  drawWalls(p);
  drawLivingFloors(p);
  drawBedroom(p);
  drawDressingRoom(p);
  drawBathroom(p);
  drawVeranda(p);
  drawDoorways(p);
}

function drawWalls(p: PixelPen) {
  // 본채 아래 그림자
  p.rect(35, 1620, 845, 1675, '#33201c');
  p.rect(35, 1650, 845, 1655, '#4a3229');
  p.rect(35, 1655, 845, 1675, '#231615');

  p.rect(35, 30, 1735, 1620, EDGE);
  // 위쪽 벽은 갈색, 아래로 갈수록 올리브색
  for (let y = 35; y < 1615; y += DOT) {
    const t = Math.min(1, Math.max(0, (y - 600) / 280));
    const mix = (a: number, b: number) => Math.round(a + (b - a) * t);
    p.rect(40, y, 1730, y + DOT, `rgb(${mix(194, 170)},${mix(155, 156)},${mix(117, 120)})`);
  }

  for (const r of WALL_CORES) p.rect(...r, CORE);
  for (const [x1, y1, x2, y2] of ROOMS) p.rect(x1 - DOT, y1 - DOT, x2 + DOT, y2 + DOT, EDGE);
  for (const r of ROOMS) p.rect(...r, FACE);
}

/** 문이 열렸을 때 보이는 문틀과 바닥 */
function drawDoorways(p: PixelPen) {
  // 거실 - 침실
  p.rect(840, 672, 900, 852, EDGE);
  planks(p, 840, 680, 900, 845);

  // 복도 - 드레스룸
  p.rect(1010, 965, 1070, 1140, EDGE);
  p.rect(1010, 970, 1070, 1070, FACE);
  planks(p, 1010, 1095, 1070, 1135);
  baseboard(p, 1010, 1070, 1070);

  // 거실 - 욕실
  p.rect(333, 1035, 505, 1210, '#7a4a38');
  p.rect(338, 1045, 345, 1205, '#a5765a');
  p.rect(495, 1045, 500, 1205, '#c08a66');
  p.rect(345, 1020, 495, 1212, '#5f3324');
  planks(p, 350, 1020, 490, 1200);

  // 드레스룸 - 베란다
  planks(p, 1110, 1560, 1445, 1760, true);
  p.rect(1110, 1760, 1445, 1770, '#c3ccd0');
}

function baseboard(p: PixelPen, x1: number, x2: number, y: number) {
  p.rect(x1, y, x2, y + 5, '#e3ae70');
  p.rect(x1, y + 5, x2, y + 20, '#cd8a45');
  p.rect(x1, y + 15, x2, y + 20, '#bb7638');
  p.rect(x1, y + 20, x2, y + 25, '#8d5638');
}

/** 세로 마루. 널마다 이음매 높이와 색을 조금씩 다르게 한다 */
function planks(p: PixelPen, x1: number, y1: number, x2: number, y2: number, warm = false) {
  const tones = warm ? ['#e6bd78', '#e9c27e', '#e2b671'] : ['#e8c684', '#ebca8a', '#e5c07c'];
  const seam = warm ? '#c98f63' : '#d3a273';
  const light = '#f6dd9f';
  const w = 40;
  const h = 160;
  const starts = [60, 130, 15, 100];

  for (let col = Math.floor(x1 / w); col * w < x2; col++) {
    const left = Math.max(x1, col * w);
    const right = Math.min(x2, (col + 1) * w);
    if (right <= left) continue;
    for (let y = starts[col % 4]! - h; y < y2; y += h) {
      const top = Math.max(y1, y);
      const bottom = Math.min(y2, y + h);
      if (bottom <= top) continue;
      const n = noise(col, y);
      p.rect(left, top, right, bottom, tones[Math.floor(n * 3)]!);
      if (n > 0.4) p.rect(left, top, left + DOT, top + (bottom - top) * n, light);
      // 은은한 나뭇결
      if (right - left > 25 && bottom - top > 90) {
        p.rect(left + 15, top + 30 + n * 30, left + 20, top + 60 + n * 30, tones[2]!);
      }
      if (y >= y1) {
        p.rect(left, y, right, y + DOT, seam);
        if (y + DOT < y2) p.rect(left, y + DOT, right, y + DOT * 2, light);
      }
    }
    if (right === (col + 1) * w) p.rect(right - DOT, y1, right, y2, seam);
  }
}

function drawLivingFloors(p: PixelPen) {
  planks(p, 95, 380, 845, 1020);
  planks(p, 570, 1020, 845, 1560);
  planks(p, 845, 1095, 1010, 1560);
  baseboard(p, 95, 845, 355);
  p.rect(95, 380, 845, 385, '#d9b272');
  baseboard(p, 845, 1010, 1070);
  p.rect(840, 920, 845, 1095, EDGE);

  // 현관 타일
  p.rect(95, 735, 340, 1020, '#cf9f7a');
  for (let x = 165; x < 340; x += 75) p.rect(x, 735, x + DOT, 1020, '#b98563');
  for (let y = 770; y < 1020; y += 70) {
    p.rect(95, y, 340, y + DOT, '#b98563');
    p.rect(95, y + DOT, 340, y + DOT * 2, '#dcb08c');
  }
  p.rect(320, 735, 340, 1020, '#deb389');
  p.rect(335, 735, 340, 1020, '#b98563');
  p.rect(320, 735, 340, 740, '#b98563');
}

function drawBedroom(p: PixelPen) {
  planks(p, 900, 380, 1675, 865);
  baseboard(p, 900, 1675, 355);
  p.rect(900, 380, 1675, 385, '#d9b272');
}

function drawDressingRoom(p: PixelPen) {
  planks(p, 1070, 1095, 1675, 1560, true);
  baseboard(p, 1070, 1675, 1070);
}

function drawBathroom(p: PixelPen) {
  baseboard(p, 95, 515, 1185);
  p.rect(95, 1210, 515, 1415, '#dadcd9');
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 8; col++) {
      const x = 95 + col * 60;
      const y = 1210 + row * 60;
      const x2 = Math.min(515, x + 60);
      const y2 = Math.min(1415, y + 60);
      if (x2 <= x || y2 <= y) continue;
      const n = noise(col + 3, row + 7);
      if (n > 0.55) p.rect(x, y, x2, y2, '#cfd2d0');
      if (n < 0.45) p.rect(x + 15, y + 15, Math.min(x2, x + 40), Math.min(y2, y + 30), '#e6e8e5');
      p.rect(x, y2 - DOT, x2, y2, '#c6b6ab');
      p.rect(x2 - DOT, y, x2, y2, n > 0.5 ? '#f7f7f4' : '#c6b6ab');
    }
  }
  p.rect(95, 1210, 515, 1215, '#b8b9b6');

  // 대리석 세면대 상판
  p.rect(95, 1410, 515, 1415, '#2f5f95');
  p.rect(95, 1415, 515, 1500, '#eeeeea');
  for (const [x, y, len] of [
    [165, 1470, 45],
    [190, 1490, 60],
    [395, 1480, 55],
    [420, 1495, 75],
    [110, 1440, 20],
  ] as const) {
    p.line(x, y, x + len, y - len * 0.8, '#d6cfc6');
  }
  p.rect(95, 1500, 515, 1505, '#3c5878');
  p.rect(95, 1505, 515, 1560, '#f4f4f2');
  p.rect(95, 1550, 515, 1560, '#e6e6e3');
}

function drawVeranda(p: PixelPen) {
  // 외벽
  p.rect(845, 1620, 1735, 1990, '#7d6355');
  p.rect(850, 1620, 1730, 1910, '#ece3d0');
  p.rect(850, 1905, 1730, 1910, '#fbf7ec');
  p.rect(850, 1915, 1730, 1985, '#b9ac9a');
  p.rect(850, 1965, 1730, 1985, '#ada08e');
  for (const [x, y] of [
    [940, 1950],
    [1150, 1935],
    [1155, 1940],
    [1160, 1945],
    [1410, 1920],
    [1420, 1925],
    [1550, 1945],
    [1545, 1955],
    [1690, 1920],
    [870, 1650],
    [865, 1700],
    [1015, 1900],
  ] as const) {
    p.rect(x, y, x + 10, y + 10, '#998b7a');
  }

  // 본채 오른쪽 벽이 베란다 창 위까지 내려온다
  p.rect(1680, 1615, 1735, 1690, EDGE);
  p.rect(1680, 1610, 1730, 1685, '#aa9c78');
  p.rect(1695, 1600, 1715, 1675, CORE);

  // 실내
  p.rect(895, 1615, 1680, 1885, EDGE);
  p.rect(900, 1620, 1675, 1770, '#f3e2c9');
  p.rect(900, 1765, 1675, 1770, '#8a6650');
  p.rect(900, 1770, 1675, 1880, '#e1cdb3');
  for (let x = 985; x < 1675; x += 75) {
    p.rect(x, 1770, x + 5, 1880, '#b5a28d');
    p.rect(x + 5, 1770, x + 10, 1880, '#ecdcc5');
  }
  p.rect(900, 1830, 1675, 1835, '#b5a28d');
  for (let x = 905; x < 1675; x += 75) {
    p.rect(x, 1835, x + 50, 1840, '#fbf5e8');
    p.rect(x, 1775, x + 35, 1780, '#fbf5e8');
  }

  // 오른쪽 벽의 세로 창
  p.rect(1680, 1690, 1730, 1860, '#efe6d3');
  p.box(1685, 1690, 1725, 1705, '#fffdf5', '#9b7b64');
  p.box(1685, 1845, 1725, 1860, '#fffdf5', '#9b7b64');
  p.box(1690, 1700, 1720, 1850, '#fffdf5', '#9b7b64');
  p.rect(1700, 1710, 1710, 1840, '#a9cfea');
  p.rect(1700, 1710, 1705, 1840, '#7f9dbd');
}
