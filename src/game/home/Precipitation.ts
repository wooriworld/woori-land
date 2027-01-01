import type { GameObjects, Scene, Textures } from 'phaser';
import { DOT, noise, PixelPen } from '../PixelPen';
import { MAP_HEIGHT, MAP_WIDTH } from './structure';
import type { Weather } from './weather';
import { WINDOWS, type HomeWindow } from './windows';

/** 하늘(-0.5)보다 앞, 창틀(0)보다 뒤 */
const DEPTH = -0.4;
/** 도트 느낌이 나도록 초당 15장만 그린다 */
const FRAME_MS = 1000 / 15;

// 세기 0~3 순서. 속도와 길이는 참고 이미지 좌표 기준
const RAIN = { count: [0, 16, 30, 52], speed: [0, 380, 480, 600], length: [0, 15, 20, 25] };
const SNOW = { count: [0, 16, 32, 56], speed: [0, 38, 50, 68] };
/** 넓이가 이만한 창을 기준으로 개수를 정한다 (거실 창) */
const BASE_AREA = 440 * 170;

/** 창밖에 내리는 비와 눈 */
export class Precipitation {
  private readonly texture: Textures.CanvasTexture;
  private readonly image: GameObjects.Image;
  private drawnAt = 0;

  constructor(scene: Scene) {
    const key = 'home-precipitation';
    if (scene.textures.exists(key)) scene.textures.remove(key);
    const texture = scene.textures.createCanvas(key, MAP_WIDTH / DOT, MAP_HEIGHT / DOT);
    if (!texture) throw new Error('비와 눈 텍스처를 만들 수 없습니다');
    this.texture = texture;
    this.image = scene.add.image(0, 0, key).setOrigin(0, 0).setDepth(DEPTH).setVisible(false);
  }

  /** 씬의 update 에서 매 프레임 호출한다. time 은 씬이 시작된 뒤 흐른 시간 (ms) */
  update(time: number, { kind, intensity }: Weather) {
    this.image.setVisible(kind !== 'clear');
    if (kind === 'clear' || time - this.drawnAt < FRAME_MS) return;
    this.drawnAt = time;

    this.texture.clear();
    const pen = new PixelPen(this.texture.context);
    for (const window of WINDOWS) {
      for (const { area } of window.panes) {
        pen.clip(...area, () => {
          if (kind === 'rain') drawRain(pen, window, time / 1000, intensity);
          else drawSnow(pen, window, time / 1000, intensity);
        });
      }
    }
    this.texture.refresh();
  }
}

const fraction = (v: number) => v - Math.floor(v);

const countFor = ([x1, y1, x2, y2]: HomeWindow['bounds'], base: number) =>
  Math.max(2, Math.round((base * (x2 - x1) * (y2 - y1)) / BASE_AREA));

function drawRain(p: PixelPen, { bounds }: HomeWindow, t: number, intensity: number) {
  const [x1, y1, x2, y2] = bounds;
  const length = RAIN.length[intensity]!;
  const slant = length / 3;
  const travel = y2 - y1 + length;

  for (let i = 0; i < countFor(bounds, RAIN.count[intensity]!); i++) {
    const speed = RAIN.speed[intensity]! * (0.85 + noise(i, 1) * 0.3);
    const fall = noise(i, 2) + (t * speed) / travel;
    // 한 번 떨어질 때마다 다른 자리에서 다시 시작한다
    const x = x1 + noise(i, Math.floor(fall) % 97) * (x2 - x1 + slant);
    const y = y1 - length + fraction(fall) * travel;
    p.line(x, y, x - slant, y + length, 'rgba(232, 243, 252, 0.7)');
  }

  // 유리에 맺혔다가 흘러내리는 물방울
  for (let i = 0; i < countFor(bounds, 5 + intensity * 3); i++) {
    const cycle = noise(i, 3) + t / (5 + noise(i, 4) * 4);
    const round = Math.floor(cycle) % 97;
    const slide = Math.max(0, fraction(cycle) - 0.6) / 0.4;
    const x = x1 + noise(i + 50, round) * (x2 - x1);
    const y = y1 + noise(i + 80, round) * (y2 - y1) * 0.8 + slide * slide * 90;
    if (slide > 0) p.rect(x, y - 15, x + DOT, y, 'rgba(255, 255, 255, 0.35)');
    p.rect(x, y, x + DOT, y + DOT, 'rgba(255, 255, 255, 0.9)');
  }
}

function drawSnow(p: PixelPen, { bounds }: HomeWindow, t: number, intensity: number) {
  const [x1, y1, x2, y2] = bounds;
  const travel = y2 - y1 + 10;

  for (let i = 0; i < countFor(bounds, SNOW.count[intensity]!); i++) {
    const size = i % 4 === 0 ? DOT * 2 : DOT;
    // 큰 눈송이가 가까이 있는 것처럼 조금 더 빨리 내린다
    const speed = SNOW.speed[intensity]! * (0.75 + noise(i, 1) * 0.4 + (i % 4 === 0 ? 0.25 : 0));
    const fall = noise(i, 2) + (t * speed) / travel;
    const sway = Math.sin(t * (0.8 + noise(i, 3)) + i) * 10;
    const x = x1 + noise(i, Math.floor(fall) % 97) * (x2 - x1) + sway;
    const y = y1 - 10 + fraction(fall) * travel;
    p.rect(x, y, x + size, y + size, '#ffffff');
  }

  // 창틀 아래에 쌓인 눈
  for (let x = x1; x < x2; x += DOT) {
    const height = DOT * (intensity - 1 + Math.round(noise(Math.floor(x / 20), 5)));
    if (height > 0) p.rect(x, y2 - height, x + DOT, y2, '#f4f8fc');
  }
}
