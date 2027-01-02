import type { Scene } from 'phaser';

export const PLAYER_TEXTURE = 'player';
export const FRAME_WIDTH = 20;
export const FRAME_HEIGHT = 33;

/** 그림이 있는 방향. 왼쪽은 오른쪽 그림을 뒤집어 쓴다 */
export const FACINGS = ['down', 'up', 'side'] as const;
export type Facing = (typeof FACINGS)[number];

/** 0: 서 있기, 1·2: 좌우 발을 번갈아 내딛기 */
const POSES = [0, 1, 2] as const;
type Pose = (typeof POSES)[number];

const LINE = '#4b302b';
const HAIR = '#744632';
const HAIR_LIGHT = '#94604a';
const SKIN = '#f8d6b4';
const BLUSH = '#eda68e';
const SHIRT = '#5f94c9';
const SHIRT_DARK = '#4673a6';
const PANTS = '#565d7c';
const SHOES = '#8a4f35';

export const frameName = (facing: Facing, pose: Pose) => `${facing}-${pose}`;

/** 오른쪽을 보고 앉은 모습 */
export const SIT_FRAME = 'sit';

export function createPlayerTexture(scene: Scene) {
  if (scene.textures.exists(PLAYER_TEXTURE)) return;
  const texture = scene.textures.createCanvas(
    PLAYER_TEXTURE,
    FRAME_WIDTH * POSES.length,
    FRAME_HEIGHT * (FACINGS.length + 1),
  );
  if (!texture) throw new Error('캐릭터 텍스처를 만들 수 없습니다');

  const add = (name: string, col: number, row: number, facing: Facing, pose: Pose | 'sit') => {
    const x = col * FRAME_WIDTH;
    const y = row * FRAME_HEIGHT;
    texture.context.save();
    texture.context.translate(x, y);
    drawFrame(texture.context, facing, pose);
    texture.context.restore();
    texture.add(name, 0, x, y, FRAME_WIDTH, FRAME_HEIGHT);
  };
  FACINGS.forEach((facing, row) => {
    POSES.forEach((pose, col) => add(frameName(facing, pose), col, row, facing, pose));
  });
  add(SIT_FRAME, 0, FACINGS.length, 'side', 'sit');
  texture.refresh();
}

function drawFrame(ctx: CanvasRenderingContext2D, facing: Facing, pose: Pose | 'sit') {
  const rect = (x: number, y: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  /** 모서리를 깎은 외곽선 상자 */
  const box = (x: number, y: number, w: number, h: number, fill: string) => {
    rect(x + 1, y, w - 2, h, LINE);
    rect(x, y + 1, w, h - 2, LINE);
    rect(x + 1, y + 1, w - 2, h - 2, fill);
  };
  const leg = (x: number, bottom: number) => {
    box(x, 22, 5, bottom - 22, PANTS);
    box(x, bottom - 4, 5, 4, SHOES);
  };
  const arm = (x: number, y: number) => {
    box(x, y, 4, 8, SHIRT);
    rect(x + 1, y + 5, 2, 2, SKIN);
  };

  // 그림자. 앉으면 발밑에만 생긴다
  const sitting = pose === 'sit';
  if (sitting) {
    rect(14, 30, 6, 2, 'rgba(70, 40, 20, 0.25)');
  } else {
    rect(4, 29, 12, 4, 'rgba(70, 40, 20, 0.25)');
    rect(2, 30, 16, 2, 'rgba(70, 40, 20, 0.25)');
  }

  // 걸을 때는 몸이 한 도트 들리고, 앉으면 내려간다
  const up = sitting ? -3 : pose ? 1 : 0;
  const swing = pose === 1 ? 1 : pose === 2 ? -1 : 0;

  if (sitting) {
    box(6, 15 - up, 9, 10, SHIRT);
    rect(7, 22 - up, 7, 2, SHIRT_DARK);
    // 종아리를 먼저 그리고 허벅지를 이어 붙인다
    box(15, 24, 5, 7, PANTS);
    box(15, 27, 5, 4, SHOES);
    box(7, 23, 13, 5, PANTS);
    arm(8, 16 - up);
  } else if (facing === 'side') {
    leg(8 - swing * 3, pose === 1 ? 30 : 31);
    leg(8 + swing * 3, pose === 2 ? 30 : 31);
    box(6, 15 - up, 9, 10, SHIRT);
    rect(7, 22 - up, 7, 2, SHIRT_DARK);
    arm(8 - swing * 3, 16 - up);
  } else {
    leg(5, pose === 1 ? 29 : 31);
    leg(10, pose === 2 ? 29 : 31);
    arm(2, 16 - up + swing);
    arm(14, 16 - up - swing);
    box(5, 15 - up, 10, 10, SHIRT);
    rect(6, 22 - up, 8, 2, SHIRT_DARK);
  }

  // 머리
  const top = 1 - up;
  box(3, top, 14, 15, facing === 'up' ? HAIR : SKIN);
  rect(5, top, 10, 1, LINE);
  rect(4, top + 1, 12, 5, HAIR);
  rect(6, top + 2, 6, 1, HAIR_LIGHT);
  if (facing === 'down') {
    rect(4, top + 6, 2, 4, HAIR);
    rect(14, top + 6, 2, 4, HAIR);
    rect(8, top + 6, 3, 1, HAIR);
    rect(7, top + 8, 1, 3, LINE);
    rect(12, top + 8, 1, 3, LINE);
    rect(5, top + 11, 2, 1, BLUSH);
    rect(13, top + 11, 2, 1, BLUSH);
    rect(9, top + 12, 2, 1, BLUSH);
  } else if (facing === 'side') {
    rect(4, top + 6, 6, 7, HAIR);
    rect(10, top + 6, 2, 2, HAIR);
    rect(9, top + 9, 2, 2, SKIN);
    rect(14, top + 8, 1, 3, LINE);
    rect(12, top + 11, 2, 1, BLUSH);
  } else {
    rect(5, top + 12, 10, 1, HAIR_LIGHT);
  }
}
