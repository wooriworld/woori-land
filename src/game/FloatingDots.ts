import type { Scene } from 'phaser';
import type { Position } from './Navigator';

const DEPTH = 9500;

interface Options {
  /** 텍스처 이름의 앞부분 */
  name: string;
  /** '#' 이 도트 하나 */
  shapes: readonly (readonly string[])[];
  colors: readonly string[];
  /** 잇달아 띄울 때의 최소 간격 (ms) */
  interval: number;
  /** 가운데에서 좌우로 떨어진 거리 (도트) */
  spread: number;
}

/** 머리 위로 떠오르며 사라지는 작은 그림. 음표나 하트에 쓴다 */
export class FloatingDots {
  private count = 0;
  private last = -Infinity;

  constructor(
    private readonly scene: Scene,
    private readonly options: Options,
  ) {
    const { name, shapes, colors } = options;
    shapes.forEach((rows, i) =>
      colors.forEach((color, j) => {
        const key = `${name}-${i}-${j}`;
        if (scene.textures.exists(key)) return;
        const texture = scene.textures.createCanvas(key, rows[0]!.length, rows.length);
        if (!texture) return;
        texture.context.fillStyle = color;
        rows.forEach((row, y) =>
          [...row].forEach((dot, x) => {
            if (dot === '#') texture.context.fillRect(x, y, 1, 1);
          }),
        );
        texture.refresh();
      }),
    );
  }

  rise({ x, y }: Position, time: number) {
    const { name, shapes, colors, interval, spread } = this.options;
    if (time - this.last < interval) return;
    this.last = time;
    const n = this.count++;
    // 양옆에서 번갈아 떠오른다
    const side = n % 2 ? 1 : -1;
    const key = `${name}-${n % shapes.length}-${n % colors.length}`;
    const image = this.scene.add.image(x + side * spread, y, key).setDepth(DEPTH);
    this.scene.tweens.add({
      targets: image,
      x: image.x + side * 5,
      y: image.y - 20,
      alpha: { from: 1, to: 0 },
      duration: 1400,
      onComplete: () => image.destroy(),
    });
  }
}
