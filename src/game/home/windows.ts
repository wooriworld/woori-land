import type { Point } from '../PixelPen';

type Rect = readonly [x1: number, y1: number, x2: number, y2: number];

export interface HomeWindow {
  /** 창 전체 영역 (참고 이미지 좌표) */
  bounds: Rect;
  /** 유리 한 장씩. bands 는 반사광 띠 */
  panes: readonly { area: Rect; bands: readonly Point[] }[];
}

/** 바깥이 보이는 창 */
export const WINDOWS: readonly HomeWindow[] = [
  {
    // 거실
    bounds: [240, 120, 680, 290],
    panes: [
      {
        area: [240, 120, 445, 220],
        bands: [
          [255, 20],
          [300, 50],
        ],
      },
      {
        area: [475, 120, 680, 220],
        bands: [
          [555, 25],
          [590, 15],
        ],
      },
      { area: [240, 245, 445, 290], bands: [[240, 35]] },
      {
        area: [475, 245, 680, 290],
        bands: [
          [485, 20],
          [525, 15],
        ],
      },
    ],
  },
  {
    // 침실
    bounds: [1120, 120, 1510, 225],
    panes: [
      { area: [1120, 120, 1307, 225], bands: [[1125, 70]] },
      { area: [1330, 120, 1510, 225], bands: [[1390, 30]] },
    ],
  },
  {
    // 베란다
    bounds: [1700, 1710, 1710, 1840],
    panes: [{ area: [1700, 1710, 1710, 1840], bands: [] }],
  },
];
