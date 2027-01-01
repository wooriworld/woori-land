import { BlendModes, type Scene, type Textures } from 'phaser';
import { DOT, PixelPen, type Point } from '../PixelPen';
import { getDaylight, mixColor, overcast, type Daylight, type Rgb } from './daylight';
import { addLamp, drawLamps, lampStrength, type Lamp } from './lamp';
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

/** 실제 한국 시각과 조명에 맞춰 창밖 하늘과 집안 밝기를 바꾼다 */
export class DayNight {
  private readonly sky: Textures.CanvasTexture;
  /** 맵 전체에 곱해지는 빛 */
  private readonly light: Textures.CanvasTexture;
  private refreshedAt = 0;
  private weather: Weather = CLEAR;
  private lamps: readonly Lamp[] = [];

  constructor(scene: Scene) {
    this.sky = createLayer(scene, 'home-sky');
    this.light = createLayer(scene, 'home-light');
    scene.add.image(0, 0, this.sky).setOrigin(0, 0).setDepth(SKY_DEPTH);
    scene.add
      .image(0, 0, this.light)
      .setOrigin(0, 0)
      .setDepth(AMBIENT_DEPTH)
      .setBlendMode(BlendModes.MULTIPLY);
  }

  /** 씬의 update 에서 매 프레임 호출한다 */
  refresh(weather: Weather, lamps: readonly Lamp[]) {
    const now = Date.now();
    const isFresh = Math.abs(now - this.refreshedAt) < REFRESH_INTERVAL;
    if (isFresh && weather === this.weather && lamps === this.lamps) return;
    this.refreshedAt = now;
    this.weather = weather;
    this.lamps = lamps;

    const clear = getDaylight(now);
    const light = weather.kind === 'clear' ? clear : overcast(clear, weather.kind);
    const lit = addLamp(light.ambient);

    const pen = new PixelPen(this.light.context);
    pen.rect(0, 0, MAP_WIDTH, MAP_HEIGHT, toCss(light.ambient));
    drawLamps(pen, lamps, (strength) => toCss(mixColor(light.ambient, lit, strength)));
    this.light.refresh();

    drawSky(new PixelPen(this.sky.context), light, lit, lamps);
    this.sky.refresh();
  }
}

const toCss = (color: Rgb) => `rgb(${color.join()})`;

const mapColor = (color: Rgb, map: (value: number, index: number) => number): Rgb => [
  Math.round(map(color[0], 0)),
  Math.round(map(color[1], 1)),
  Math.round(map(color[2], 2)),
];

function createLayer(scene: Scene, key: string) {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const texture = scene.textures.createCanvas(
    key,
    Math.round(MAP_WIDTH / DOT),
    Math.round(MAP_HEIGHT / DOT),
  );
  if (!texture) throw new Error(`텍스처를 만들 수 없습니다: ${key}`);
  return texture;
}

function drawSky(
  p: PixelPen,
  { skyTop, skyBottom, shine, stars, ambient }: Daylight,
  lit: Rgb,
  lamps: readonly Lamp[],
) {
  // 조명은 바깥 하늘까지 밝히지 않으므로 나중에 곱해질 조명만큼 미리 덜어 낸다
  const unlit = (color: Rgb, x: number, y: number) => {
    const local = mixColor(ambient, lit, lampStrength(lamps, x, y));
    return mapColor(color, (value, i) => (value * ambient[i]!) / local[i]!);
  };

  for (const { bounds, panes } of WINDOWS) {
    const [, top, , bottom] = bounds;
    for (const { area, bands } of panes) {
      const [x1, y1, x2, y2] = area;
      for (let y = y1; y < y2; y += DOT) {
        const color = mixColor(skyTop, skyBottom, (y - top) / (bottom - top));
        p.rect(x1, y, x2, y + DOT, toCss(unlit(color, (x1 + x2) / 2, y)));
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
