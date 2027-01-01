import { BlendModes, Display, type GameObjects, type Scene, type Textures } from 'phaser';
import { DOT, PixelPen, type Point } from '../PixelPen';
import { getDaylight, mixColor, overcast, type Daylight } from './daylight';
import { MAP_HEIGHT, MAP_WIDTH } from './structure';
import { CLEAR, type Weather } from './weather';
import { WINDOWS } from './windows';

/** 하늘을 다시 그리는 간격 (ms) */
const REFRESH_INTERVAL = 30_000;
/** 벽(-1)보다 앞, 창틀(0)보다 뒤 */
const SKY_DEPTH = -0.5;
const AMBIENT_DEPTH = 10_000;

const STARS: readonly Point[] = [
  [265, 140],
  [310, 175],
  [345, 135],
  [400, 160],
  [425, 205],
  [500, 180],
  [535, 140],
  [575, 200],
  [290, 265],
  [390, 275],
  [540, 265],
  [650, 275],
  [1175, 150],
  [1215, 195],
  [1260, 140],
  [1290, 180],
  [1345, 145],
  [1385, 190],
  [1440, 150],
];

/** 실제 한국 시각에 맞춰 창밖 하늘과 집안 밝기를 바꾼다 */
export class DayNight {
  private readonly sky: Textures.CanvasTexture;
  private readonly ambient: GameObjects.Rectangle;
  private refreshedAt = 0;
  private weather: Weather = CLEAR;

  constructor(scene: Scene) {
    const key = 'home-sky';
    const width = Math.round(MAP_WIDTH / DOT);
    const height = Math.round(MAP_HEIGHT / DOT);
    if (scene.textures.exists(key)) scene.textures.remove(key);
    const sky = scene.textures.createCanvas(key, width, height);
    if (!sky) throw new Error('하늘 텍스처를 만들 수 없습니다');
    this.sky = sky;

    scene.add.image(0, 0, key).setOrigin(0, 0).setDepth(SKY_DEPTH);
    this.ambient = scene.add
      .rectangle(0, 0, width, height, 0xffffff)
      .setOrigin(0, 0)
      .setDepth(AMBIENT_DEPTH)
      .setBlendMode(BlendModes.MULTIPLY);
  }

  /** 씬의 update 에서 매 프레임 호출한다 */
  refresh(weather: Weather) {
    const now = Date.now();
    const isFresh = Math.abs(now - this.refreshedAt) < REFRESH_INTERVAL;
    if (isFresh && weather === this.weather) return;
    this.refreshedAt = now;
    this.weather = weather;

    const clear = getDaylight(now);
    const light = weather.kind === 'clear' ? clear : overcast(clear, weather.kind);
    this.ambient.setFillStyle(Display.Color.GetColor(...light.ambient));
    drawSky(new PixelPen(this.sky.context), light);
    this.sky.refresh();
  }
}

function drawSky(p: PixelPen, { skyTop, skyBottom, shine, stars }: Daylight) {
  for (const { bounds, panes } of WINDOWS) {
    const [, top, , bottom] = bounds;
    for (const { area, bands } of panes) {
      const [x1, y1, x2, y2] = area;
      for (let y = y1; y < y2; y += DOT) {
        const color = mixColor(skyTop, skyBottom, (y - top) / (bottom - top));
        p.rect(x1, y, x2, y + DOT, `rgb(${color.join()})`);
      }
      p.shine(x1, y1, x2, y2, bands, `rgba(255, 255, 255, ${shine})`);
    }
  }

  if (stars <= 0) return;
  for (const [x, y] of STARS) p.rect(x, y, x + DOT, y + DOT, `rgba(255, 250, 220, ${stars})`);
  // 초승달
  const moon = `rgba(255, 240, 180, ${stars})`;
  p.rect(630, 135, 645, 140, moon);
  p.rect(640, 140, 655, 145, moon);
  p.rect(645, 145, 660, 160, moon);
  p.rect(640, 160, 655, 165, moon);
  p.rect(630, 165, 645, 170, moon);
}
