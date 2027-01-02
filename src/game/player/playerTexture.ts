import type { Scene } from 'phaser';

export const FRAME_WIDTH = 20;
export const FRAME_HEIGHT = 33;

/** 그림이 있는 방향. 왼쪽은 오른쪽 그림을 뒤집어 쓴다 */
export const FACINGS = ['down', 'up', 'side'] as const;
export type Facing = (typeof FACINGS)[number];

/** 0: 서 있기, 1·2: 좌우 발을 번갈아 내딛기 */
const POSES = [0, 1, 2] as const;
type Pose = (typeof POSES)[number];

const LINE = '#4b302b';
/** 눕히면 이불에 덮이지 않고 보이는 머리의 줄 수 */
const PILLOW_ROWS = 16;

/** 캐릭터마다 다른 생김새 */
export interface Body {
  skin: string;
  /** 머리 그림. 글자마다 colors 의 색으로 찍고 '.' 은 비운다 */
  head: Record<Facing, readonly string[]>;
  /** 옆모습에서 눈을 감았을 때 달라지는 줄 */
  closed: Readonly<Record<number, string>>;
  /** 잘 때 달라지는 줄 */
  asleep: Partial<Record<Facing, Readonly<Record<number, string>>>>;
  colors: Readonly<Record<string, string>>;
}

export interface Clothes {
  /** 윗옷과 그 그늘 */
  top: string;
  topDark: string;
  /** 앞이 열린 윗옷이면 안에 입은 옷의 색 */
  inner?: string;
  necklace?: string;
  sleeve: 'long' | 'short';
  /** 어깨에 가로질러 멘 가방의 끈과 가방 */
  strap?: string;
  bag?: string;
  /** 치마와 그 주름. 없으면 바지를 입는다 */
  skirt?: string;
  pleat?: string;
  /** 바지나 맨다리 색 */
  legs: string;
  shoes: string;
  sole: string;
  /** 윗옷과 바지에 흩어진 무늬 */
  print?: string;
  /** 깃과 소매 끝을 두른 선 */
  piping?: string;
  /** 앞단추 */
  buttons?: string;
  /** 가슴의 리본. 리본이 있으면 윗옷 밑단이 넓게 퍼진다 */
  ribbon?: string;
}

export type Look = Body & Clothes;

export const frameName = (facing: Facing, pose: Pose) => `${facing}-${pose}`;

/** 오른쪽을 보고 앉은 모습 */
export const SIT_FRAME = 'sit';
/** 앉아서 옆 사람의 어깨에 머리를 기댄 모습. 기대는 쪽이 화면 아래인지 위인지에 따라 다르다 */
export const LEAN_FRAMES = { down: 'lean-down', up: 'lean-up' } as const;
/** 기댈 때 머리가 내려가거나 올라가는 거리 */
const HEAD_TILT = { down: 3, up: -2 } as const;
/** 정면을 보고 앉은 모습 */
export const SIT_FRONT_FRAME = 'sit-front';

/** 상대를 마주 보고 뽀뽀하거나 포옹하는 모습. 오른쪽을 본다 */
export type EmbraceStyle = 'kiss' | 'hug';
export const EMBRACE_FRAMES: Record<EmbraceStyle, string> = { kiss: 'kiss', hug: 'hug' };

/** 눈을 감고 음악을 듣는 모습. 고개를 까딱이거나 손뼉을 친다. 오른쪽을 본다 */
export const LISTEN_FRAMES = { still: 'listen-0', nod: 'listen-1', clap: 'clap' } as const;

/** 이불을 덮고 누운 모습. 발이 오른쪽을 향하며, 숨을 쉬듯 번갈아 보여 준다 */
export const LIE_FRAMES = ['lie-0', 'lie-1'] as const;
const LIE_WIDTH = 46;

/** 피아노를 치는 모습. 누르고 있는 손과 고개를 기울인 방향마다 하나씩 있다 */
const SWAYS = [-1, 0, 1] as const;
export type Sway = (typeof SWAYS)[number];
export const playFrame = (left: boolean, right: boolean, sway: Sway) =>
  `play-${Number(left)}${Number(right)}-${sway}`;

/** 누운 채 화면 아래로 구를 때 차례로 보이는 모습. 위로 구를 때는 거꾸로 쓴다 */
export const ROLL_FRAMES = ['roll-down', 'roll-back', 'roll-up'] as const;

/** 누운 채 상대를 마주 보고 안은 모습. 아래쪽에 누운 캐릭터(up)가 상대에게 팔을 두른다 */
export const cuddleFrame = (toward: 'down' | 'up', breath: 0 | 1) =>
  `cuddle-${toward}-${breath}` as const;

type LyingFrame =
  (typeof LIE_FRAMES)[number] | (typeof ROLL_FRAMES)[number] | ReturnType<typeof cuddleFrame>;
const LYING_FRAMES: readonly LyingFrame[] = [
  ...LIE_FRAMES,
  ...ROLL_FRAMES,
  cuddleFrame('down', 0),
  cuddleFrame('down', 1),
  cuddleFrame('up', 0),
  cuddleFrame('up', 1),
];

export function createPlayerTexture(scene: Scene, key: string, look: Look) {
  if (scene.textures.exists(key)) return;
  const texture = scene.textures.createCanvas(
    key,
    FRAME_WIDTH * POSES.length,
    FRAME_HEIGHT * (FACINGS.length + 1 + LYING_FRAMES.length + 6),
  );
  if (!texture) throw new Error('캐릭터 텍스처를 만들 수 없습니다');

  const add = (
    name: string,
    col: number,
    row: number,
    draw: (ctx: CanvasRenderingContext2D) => void,
    width = FRAME_WIDTH,
  ) => {
    const x = col * FRAME_WIDTH;
    const y = row * FRAME_HEIGHT;
    texture.context.save();
    texture.context.translate(x, y);
    draw(texture.context);
    texture.context.restore();
    texture.add(name, 0, x, y, width, FRAME_HEIGHT);
  };
  FACINGS.forEach((facing, row) => {
    POSES.forEach((pose, col) => {
      add(frameName(facing, pose), col, row, (ctx) => drawFrame(ctx, look, facing, pose));
    });
  });
  add(SIT_FRAME, 0, FACINGS.length, (ctx) => drawFrame(ctx, look, 'side', 'sit'));
  add(SIT_FRONT_FRAME, 1, FACINGS.length, (ctx) => drawFrame(ctx, look, 'down', 'sit'));
  add(LEAN_FRAMES.down, 2, FACINGS.length, (ctx) =>
    drawFrame(ctx, look, 'side', 'sit', HEAD_TILT.down),
  );
  // 앉은 모습 아래 줄들이 이어지므로 맨 아래에 둔다
  const last = FACINGS.length + 1 + LYING_FRAMES.length + 4;
  add(EMBRACE_FRAMES.kiss, 0, last, (ctx) => drawFrame(ctx, look, 'side', 'kiss'));
  add(EMBRACE_FRAMES.hug, 1, last, (ctx) => drawFrame(ctx, look, 'side', 'hug'));
  add(LISTEN_FRAMES.still, 0, last + 1, (ctx) => drawFrame(ctx, look, 'side', 'listen'));
  add(LISTEN_FRAMES.nod, 1, last + 1, (ctx) => drawFrame(ctx, look, 'side', 'listen', 1));
  add(LISTEN_FRAMES.clap, 2, last + 1, (ctx) => drawFrame(ctx, look, 'side', 'clap'));
  add(LEAN_FRAMES.up, 2, last, (ctx) => drawFrame(ctx, look, 'side', 'sit', HEAD_TILT.up));
  LYING_FRAMES.forEach((name, i) => {
    add(name, 0, FACINGS.length + 1 + i, (ctx) => drawLying(ctx, look, name), LIE_WIDTH);
  });
  [false, true].forEach((left, i) => {
    [false, true].forEach((right, j) => {
      const row = FACINGS.length + 1 + LYING_FRAMES.length + i * 2 + j;
      SWAYS.forEach((sway, col) => {
        add(playFrame(left, right, sway), col, row, (ctx) =>
          drawPlaying(ctx, look, left, right, sway),
        );
      });
    });
  });
  texture.refresh();
}

/** 건반에 손을 올리고 앉은 모습. 다리는 피아노에 가려 그리지 않는다 */
function drawPlaying(
  ctx: CanvasRenderingContext2D,
  look: Look,
  left: boolean,
  right: boolean,
  sway: Sway,
) {
  const { rect, box } = createBrush(ctx);
  drawTorso(ctx, look, 'down', 20);
  // 화면을 보고 앉아 있어 왼손이 화면 오른쪽에 온다
  for (const [x, pressed] of [
    [2, right],
    [14, left],
  ] as const) {
    const hand = pressed ? 30 : 29;
    box(x, 21, 4, hand - 18, look.skin);
    rect(x + 1, 22, 2, look.sleeve === 'long' ? 5 : 2, look.top);
    if (look.piping) rect(x + 1, 26, 2, 1, look.piping);
  }
  ctx.save();
  ctx.translate(sway, 0);
  drawHead(ctx, look, 'down', 6);
  ctx.restore();
}

function createBrush(ctx: CanvasRenderingContext2D) {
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
  return { rect, box };
}

function drawFrame(
  ctx: CanvasRenderingContext2D,
  look: Look,
  facing: Facing,
  pose: Pose | 'sit' | 'listen' | 'clap' | EmbraceStyle,
  tilt = 0,
) {
  const { rect, box } = createBrush(ctx);
  const leg = (x: number, bottom: number) => {
    box(x, 22, 5, bottom - 22, look.legs);
    if (look.print) rect(x + (x % 2 ? 1 : 3), 25, 1, 1, look.print);
    box(x, bottom - 4, 5, 4, look.shoes);
    rect(x + 1, bottom - 2, 3, 1, look.sole);
  };
  const arm = (x: number, y: number) => {
    box(x, y, 4, 8, look.skin);
    rect(x + 1, y + 1, 2, look.sleeve === 'long' ? 4 : 2, look.top);
    if (look.print) rect(x + 1, y + 2, 1, 1, look.print);
    if (look.piping) rect(x + 1, y + 4, 2, 1, look.piping);
  };

  // 그림자. 옆으로 앉으면 발밑에만 생기고, 정면으로 앉으면 없다
  const sitting = pose === 'sit';
  if (sitting) {
    if (facing === 'side') rect(14, 30, 6, 2, 'rgba(70, 40, 20, 0.25)');
  } else {
    rect(4, 29, 12, 4, 'rgba(70, 40, 20, 0.25)');
    rect(2, 30, 16, 2, 'rgba(70, 40, 20, 0.25)');
  }

  // 걸을 때는 몸이 한 도트 들리고, 앉으면 내려간다
  const reaching = pose === 'kiss' || pose === 'hug' || pose === 'clap';
  const up = sitting ? -3 : pose === 1 || pose === 2 ? 1 : 0;
  const swing = pose === 1 ? 1 : pose === 2 ? -1 : 0;

  const torso = 15 - up;
  if (sitting && facing === 'side') {
    drawTorso(ctx, look, facing, torso);
    // 종아리를 먼저 그리고 허벅지를 이어 붙인다
    box(15, 24, 5, 7, look.legs);
    box(15, 27, 5, 4, look.shoes);
    rect(16, 29, 3, 1, look.sole);
    box(7, 23, 13, 5, look.skirt ?? look.legs);
    if (look.pleat) rect(9, 25, 9, 1, look.pleat);
    if (look.print) for (const x of [12, 16]) rect(x, 25, 1, 1, look.print);
    arm(8, 16 - up);
  } else if (sitting) {
    arm(2, 16 - up);
    arm(14, 16 - up);
    drawTorso(ctx, look, facing, torso);
    for (const x of [5, 10]) {
      box(x, 24, 5, 7, look.legs);
      box(x, 27, 5, 4, look.shoes);
      rect(x + 1, 29, 3, 1, look.sole);
    }
    if (look.skirt) drawSkirt(ctx, look, 4, 23, 12, 5);
  } else if (facing === 'side') {
    leg(8 - swing * 3, pose === 1 ? 30 : 31);
    leg(8 + swing * 3, pose === 2 ? 30 : 31);
    if (look.skirt) drawSkirt(ctx, look, 5, 22 - up, 11, 7);
    drawTorso(ctx, look, facing, torso);
    if (reaching) {
      // 앞으로 팔을 뻗는다. 포옹할 때는 상대의 등까지 감싼다
      const reach = pose === 'hug' ? 10 : 7;
      box(10, 18, reach, 4, look.skin);
      rect(11, 19, look.sleeve === 'long' ? reach - 4 : 2, 2, look.top);
      if (look.piping) rect(6 + reach, 19, 1, 2, look.piping);
    } else {
      arm(8 - swing * 3, 16 - up);
    }
  } else {
    leg(5, pose === 1 ? 29 : 31);
    leg(10, pose === 2 ? 29 : 31);
    if (look.skirt) drawSkirt(ctx, look, 4, 22 - up, 12, 7);
    arm(2, 16 - up + swing);
    arm(14, 16 - up - swing);
    drawTorso(ctx, look, facing, torso);
  }

  drawHead(ctx, look, facing, 1 - up + tilt, reaching || pose === 'listen' ? 'closed' : 'open');
}

/** y 는 어깨의 높이 */
function drawTorso(ctx: CanvasRenderingContext2D, look: Look, facing: Facing, y: number) {
  const { rect, box } = createBrush(ctx);
  // 치마를 입으면 윗옷을 치마 속에 넣어 짧게 보인다
  const height = look.skirt ? 9 : 10;
  if (facing === 'side') {
    box(6, y, 9, height, look.top);
    rect(7, y + height - 2, 7, 1, look.topDark);
    if (look.inner) rect(12, y + 1, 2, height - 2, look.inner);
    if (look.ribbon) drawHem(ctx, look, 5, y + 6, 11);
    if (look.print)
      for (const [dx, dy] of [
        [7, 4],
        [12, 5],
        [13, 2],
      ] as const)
        rect(dx, y + dy, 1, 1, look.print);
    if (look.bag) box(5, y + 5, 6, 6, look.bag);
    return;
  }

  box(5, y, 10, height, look.top);
  rect(6, y + height - 2, 8, 1, look.topDark);
  const front = facing === 'down';
  if (look.ribbon) drawHem(ctx, look, 4, y + 6, 12);
  if (look.print) {
    for (const [dx, dy] of [
      [6, 4],
      [13, 3],
      [7, 7],
      [12, 6],
    ] as const) {
      rect(dx, y + dy, 1, 1, look.print);
    }
  }
  if (front && look.piping) {
    // 깃. 가운데가 벌어져 목이 보인다
    rect(6, y + 1, 8, 2, look.top);
    rect(6, y + 3, 3, 1, look.piping);
    rect(11, y + 3, 3, 1, look.piping);
    rect(9, y + 1, 2, 2, look.skin);
  }
  if (front && look.buttons) for (const dy of [4, 6, 8]) rect(10, y + dy, 1, 1, look.buttons);
  if (front && look.ribbon) {
    for (const x of [8, 11]) rect(x, y + 4, 1, 2, look.ribbon);
    rect(9, y + 5, 2, 1, look.ribbon);
  }
  if (front && look.inner) {
    rect(8, y + 1, 4, height - 2, look.inner);
    for (const x of [7, 12]) rect(x, y + 1, 1, height - 2, look.topDark);
  }
  if (front && look.necklace) {
    for (const x of [8, 11]) rect(x, y + 3, 1, 1, look.necklace);
    rect(9, y + 4, 2, 1, look.necklace);
  }
  // 끈은 한쪽 어깨에서 반대쪽 허리의 가방으로 내려온다. 뒤에서 보면 반대로 보인다
  if (look.strap) {
    for (let i = 0; i < 7; i++) rect(front ? 6 + i : 13 - i, y + 1 + i, 1, 1, look.strap);
  }
  if (look.bag) box(front ? 11 : 4, y + 6, 5, 5, look.bag);
}

/** 아래로 퍼지는 윗옷 밑단 */
function drawHem(ctx: CanvasRenderingContext2D, look: Look, x: number, y: number, width: number) {
  const { rect, box } = createBrush(ctx);
  box(x, y, width, 5, look.top);
  // 몸통과 이어지도록 윗선을 지운다
  rect(x + 2, y, width - 4, 1, look.top);
  for (let fold = x + 3; fold < x + width - 2; fold += 3) rect(fold, y + 2, 1, 2, look.topDark);
}

function drawSkirt(
  ctx: CanvasRenderingContext2D,
  look: Look,
  x: number,
  y: number,
  width: number,
  height: number,
) {
  const { rect, box } = createBrush(ctx);
  box(x, y, width, height, look.skirt!);
  for (let fold = x + 2; fold < x + width - 1; fold += 3) {
    rect(fold, y + 2, 1, height - 3, look.pleat ?? look.skirt!);
  }
}

function drawLying(ctx: CanvasRenderingContext2D, look: Look, name: LyingFrame) {
  // 머리를 정수리가 왼쪽으로 가도록 눕힌다. 옆얼굴은 위를 보며, 뒤집으면 아래를 본다
  ctx.save();
  if (name === 'roll-down' || name.startsWith('cuddle-down')) ctx.transform(0, 1, 1, 0, -1, 11);
  else ctx.transform(0, -1, 1, 0, -1, 31);
  const facing = name === 'roll-back' ? 'up' : /^(roll|cuddle)/.test(name) ? 'side' : 'down';
  drawHead(ctx, look, facing, 1, 'asleep');
  ctx.restore();

  // 몸은 이불에 덮여 불룩한 모양만 보인다
  const { rect } = createBrush(ctx);
  // 숨을 들이쉬거나 등을 보일 때는 이불이 한 도트 부푼다
  const top = name.endsWith('-1') || name === 'roll-back' ? 13 : 14;
  const edge = 'rgba(150, 100, 75, 0.45)';
  const end = LIE_WIDTH - 1;
  rect(16, top, end - 18, 1, edge);
  rect(end - 2, top + 1, 2, 1, edge);
  rect(end, top + 2, 1, 26 - top, edge);
  rect(end - 2, 28, 2, 1, edge);
  rect(16, 29, end - 18, 1, edge);
  rect(16, top + 1, end - 18, 2, 'rgba(255, 255, 255, 0.6)');
  rect(16, 26, end - 17, 2, 'rgba(150, 100, 75, 0.2)');
  rect(16, 28, end - 18, 1, 'rgba(150, 100, 75, 0.3)');

  if (name.startsWith('cuddle-up')) {
    // 이불 위로 상대의 등까지 팔을 두른다
    const arm = (color: string, from: number, to: number, x: number, width: number) => {
      for (let i = from; i <= to; i++) rect(17 + Math.floor(i / 3) + x, 21 - i, width, 1, color);
    };
    arm(LINE, 0, 16, 0, 6);
    arm(LINE, 17, 17, 1, 4);
    arm(look.skin, 0, 16, 1, 4);
    arm(look.top, 0, look.sleeve === 'long' ? 12 : 4, 1, 4);
    if (look.piping) arm(look.piping, 12, 12, 1, 4);
    if (look.print) for (const i of [3, 8]) arm(look.print, i, i, 2 + (i % 2), 1);
  }
}

function drawHead(
  ctx: CanvasRenderingContext2D,
  look: Look,
  facing: Facing,
  top: number,
  eyes: 'open' | 'closed' | 'asleep' = 'open',
) {
  const rows = look.head[facing];
  const changed = { open: undefined, closed: look.closed, asleep: look.asleep[facing] }[eyes];
  rows.slice(0, eyes === 'asleep' ? PILLOW_ROWS : rows.length).forEach((row, y) => {
    const dots = changed?.[y] ?? row;
    [...dots].forEach((dot, x) => {
      const color = look.colors[dot];
      if (!color) return;
      ctx.fillStyle = color;
      ctx.fillRect(x, top + y, 1, 1);
    });
  });
}
