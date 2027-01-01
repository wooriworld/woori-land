import { Scene } from 'phaser';
import { DOT, PixelPen } from '../PixelPen';
import { FURNITURE } from './furniture';
import { drawStructure, MAP_HEIGHT, MAP_WIDTH } from './structure';

/** 도트 1px 을 캔버스 몇 px 로 그릴지. 화면 크기에 맞춰 줄여도 도트가 고르게 보이도록 크게 그린다 */
const ZOOM = 4;

export const VIEW_WIDTH = (MAP_WIDTH / DOT) * ZOOM;
export const VIEW_HEIGHT = (MAP_HEIGHT / DOT) * ZOOM;

export class HomeScene extends Scene {
  constructor() {
    super('home');
  }

  create() {
    this.cameras.main.setOrigin(0, 0).setZoom(ZOOM);

    this.paint('home-structure', [0, 0, MAP_WIDTH, MAP_HEIGHT], drawStructure).setDepth(-1);

    // 가구는 바닥 기준 y 를 depth 로 써서, 캐릭터도 같은 방식으로 앞뒤에 끼워 넣을 수 있다
    for (const { name, bounds, base, draw } of FURNITURE) {
      this.paint(`home-${name}`, bounds, draw)
        .setName(name)
        .setDepth((base ?? bounds[3]) / DOT);
    }
  }

  private paint(
    key: string,
    [x1, y1, x2, y2]: readonly [number, number, number, number],
    draw: (pen: PixelPen) => void,
  ) {
    const x = Math.round(x1 / DOT);
    const y = Math.round(y1 / DOT);

    if (!this.textures.exists(key)) {
      const width = Math.round(x2 / DOT) - x;
      const height = Math.round(y2 / DOT) - y;
      const texture = this.textures.createCanvas(key, width, height);
      if (!texture) throw new Error(`텍스처를 만들 수 없습니다: ${key}`);
      draw(new PixelPen(texture.context, x1, y1));
      texture.refresh();
    }

    return this.add.image(x, y, key).setOrigin(0, 0);
  }
}
