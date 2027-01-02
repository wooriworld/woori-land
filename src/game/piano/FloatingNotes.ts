import type { Scene } from 'phaser';
import type { Position } from '../Navigator';

const KEYS = ['note-single', 'note-double'] as const;
const SHAPES: Record<(typeof KEYS)[number], readonly string[]> = {
  'note-single': ['..##.', '..#.#', '..#..', '###..', '###..'],
  'note-double': ['.#####', '.#...#', '.#...#', '##..##', '##..##'],
};
const COLORS = ['#4b5fa8', '#b0553f', '#3f7f5a'] as const;
const DEPTH = 176;
/** 음표 사이의 최소 간격 (ms) */
const INTERVAL = 420;

/** 연주하는 동안 머리 위로 떠오르는 음표 */
export class FloatingNotes {
  private count = 0;
  private last = -Infinity;

  constructor(private readonly scene: Scene) {
    for (const key of KEYS) {
      COLORS.forEach((color, i) => {
        if (scene.textures.exists(`${key}-${i}`)) return;
        const rows = SHAPES[key];
        const texture = scene.textures.createCanvas(`${key}-${i}`, rows[0]!.length, rows.length);
        if (!texture) return;
        texture.context.fillStyle = color;
        rows.forEach((row, y) =>
          [...row].forEach((dot, x) => {
            if (dot === '#') texture.context.fillRect(x, y, 1, 1);
          }),
        );
        texture.refresh();
      });
    }
  }

  rise({ x, y }: Position, time: number) {
    if (time - this.last < INTERVAL) return;
    this.last = time;
    const n = this.count++;
    // 머리 양옆에서 번갈아 떠오른다
    const side = n % 2 ? 1 : -1;
    const key = `${KEYS[n % KEYS.length]!}-${n % COLORS.length}`;
    const note = this.scene.add.image(x + side * 12, y - 16, key).setDepth(DEPTH);
    this.scene.tweens.add({
      targets: note,
      x: note.x + side * 5,
      y: note.y - 20,
      alpha: { from: 1, to: 0 },
      duration: 1400,
      onComplete: () => note.destroy(),
    });
  }
}
