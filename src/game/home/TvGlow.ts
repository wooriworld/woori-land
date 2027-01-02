import type { GameObjects, Scene } from 'phaser';

/** TV 화면의 왼쪽 위(바닥이 시작하는 높이)와 아래까지의 길이, 빛이 퍼지는 거리 (도트) */
const SCREEN = { x: 160, y: 77, height: 38 };
const REACH = 46;
const KEY = 'tv-glow';
/** 벽과 바닥보다 위, 캐릭터보다 아래에 그린다 */
const DEPTH = 1;
/** 장면이 바뀌듯 빛의 색과 밝기를 바꾸는 간격 (ms) */
const FLICKER = 420;
const COLORS = [0x8fc4ff, 0xa9dcff, 0xc9b8ff, 0x9ab8ff, 0xc4e8ff];

/** TV 를 보는 동안 화면에서 나오는 빛 */
export class TvGlow {
  private readonly image: GameObjects.Image;
  private strength = 0;

  constructor(scene: Scene) {
    const height = SCREEN.height + REACH / 2;
    if (!scene.textures.exists(KEY)) {
      const texture = scene.textures.createCanvas(KEY, REACH, height);
      if (!texture) throw new Error(`텍스처를 만들 수 없습니다: ${KEY}`);
      for (let x = 0; x < REACH; x++) {
        // 벽에 닿지 않게 아래로만 퍼지며, 화면에서 멀수록 옅어진다. 도트 그림에 맞게 몇 단계로 나눈다
        const away = REACH - x;
        const alpha = Math.ceil((1 - away / (REACH + 1)) * 6) / 6;
        const length = SCREEN.height + Math.round(away / 2);
        texture.context.fillStyle = `rgba(255, 255, 255, ${alpha * 0.55})`;
        texture.context.fillRect(x, 0, 1, length);
      }
      texture.refresh();
    }
    this.image = scene.add
      .image(SCREEN.x, SCREEN.y, KEY)
      .setOrigin(1, 0)
      .setDepth(DEPTH)
      .setVisible(false);
  }

  update(on: boolean, time: number, delta: number) {
    this.strength = Math.min(1, Math.max(0, this.strength + (on ? delta : -delta) / 600));
    this.image.setVisible(this.strength > 0);
    if (!this.strength) return;
    const scene = Math.floor(time / FLICKER);
    this.image
      .setTint(COLORS[(scene * 7) % COLORS.length])
      .setAlpha(this.strength * (0.55 + 0.15 * (scene % 3)));
  }
}
