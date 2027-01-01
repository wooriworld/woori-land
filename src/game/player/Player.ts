import { GameObjects, type Scene } from 'phaser';
import type { Area, Navigator, Position } from '../Navigator';
import {
  createPlayerTexture,
  FACINGS,
  FRAME_HEIGHT,
  frameName,
  PLAYER_TEXTURE,
  type Facing,
} from './playerTexture';

/** 초당 이동 거리 (도트) */
const SPEED = 70;
const walkKey = (facing: Facing) => `player-walk-${facing}`;

/** 발 위치가 곧 (x, y) 인 캐릭터 */
export class Player extends GameObjects.Sprite {
  private path: Position[] = [];
  private facing: Facing = 'down';
  private onArrive: (() => void) | undefined;

  constructor(
    scene: Scene,
    private readonly navigator: Navigator,
    { x, y }: Position,
  ) {
    createPlayerTexture(scene);
    super(scene, x, y, PLAYER_TEXTURE, frameName('down', 0));
    this.setOrigin(0.5, 31 / FRAME_HEIGHT).setDepth(y);
    scene.add.existing(this);

    for (const facing of FACINGS) {
      if (scene.anims.exists(walkKey(facing))) continue;
      scene.anims.create({
        key: walkKey(facing),
        frames: ([1, 0, 2, 0] as const).map((pose) => ({
          key: PLAYER_TEXTURE,
          frame: frameName(facing, pose),
        })),
        frameRate: 8,
        repeat: -1,
      });
    }
  }

  /** onArrive 는 도착했을 때 한 번 불린다. 도중에 다른 곳으로 가면 불리지 않는다 */
  walkTo(target: Position, onArrive?: () => void) {
    this.path = this.navigator.findPath(this, target);
    this.onArrive = onArrive;
    if (this.path.length) this.faceNext();
    else this.arrive();
  }

  /** 제자리에서 바라보는 방향만 바꾼다 */
  face(direction: 'left' | 'right') {
    this.facing = 'side';
    this.setFlipX(direction === 'left');
    this.stand();
  }

  isInside([x1, y1, x2, y2]: Area, margin = 0, { x, y }: Position = this) {
    return x >= x1 - margin && x <= x2 + margin && y >= y1 - margin && y <= y2 + margin;
  }

  /** 앞으로 distance 만큼 걷는 동안 area 에 들어가는지 */
  willEnter(area: Area, distance: number) {
    let from: Position = { x: this.x, y: this.y };
    let left = distance;
    for (const to of this.path) {
      const length = Math.hypot(to.x - from.x, to.y - from.y);
      for (let d = 0; d <= Math.min(length, left); d++) {
        const t = length ? d / length : 0;
        const point = { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t };
        if (this.isInside(area, 0, point)) return true;
      }
      left -= length;
      if (left <= 0) return false;
      from = to;
    }
    return false;
  }

  /** 씬의 update 에서 매 프레임 호출한다 */
  walk(delta: number) {
    if (!this.path.length) return;

    let distance = (SPEED * delta) / 1000;
    let next = this.path[0];
    while (next && distance > 0) {
      const remaining = Math.hypot(next.x - this.x, next.y - this.y);
      if (remaining > distance) {
        const t = distance / remaining;
        this.setPosition(this.x + (next.x - this.x) * t, this.y + (next.y - this.y) * t);
        break;
      }
      this.setPosition(next.x, next.y);
      distance -= remaining;
      this.path.shift();
      next = this.path[0];
      if (next) this.faceNext();
    }

    this.setDepth(this.y);
    if (!next) this.arrive();
  }

  private arrive() {
    this.stand();
    const onArrive = this.onArrive;
    this.onArrive = undefined;
    onArrive?.();
  }

  /** 다음 지점을 바라보며 걷는다 */
  private faceNext() {
    const next = this.path[0]!;
    const dx = next.x - this.x;
    const dy = next.y - this.y;
    if (dx || dy) {
      if (Math.abs(dx) >= Math.abs(dy)) {
        this.facing = 'side';
        this.setFlipX(dx < 0);
      } else {
        this.facing = dy > 0 ? 'down' : 'up';
        this.setFlipX(false);
      }
    }
    this.play(walkKey(this.facing), true);
  }

  private stand() {
    this.stop();
    this.setFrame(frameName(this.facing, 0));
  }
}
