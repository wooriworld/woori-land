import { GameObjects, type Scene } from 'phaser';
import type { Area, Navigator, Position } from '../Navigator';
import {
  createPlayerTexture,
  FACINGS,
  FRAME_HEIGHT,
  frameName,
  PLAYER_TEXTURE,
  SIT_FRAME,
  type Facing,
} from './playerTexture';

/** 초당 이동 거리 (도트) */
const SPEED = 70;
const walkKey = (facing: Facing) => `player-walk-${facing}`;

/** 앉을 수 있는 자리. 좌표는 도트 단위 */
export interface Seat {
  /** 앉았을 때의 발 위치 */
  at: Position;
  /** 앉기 전에 서는 곳 */
  standAt: Position;
  facing: 'left' | 'right';
  /** 앉아 있는 동안의 depth. 가구보다 앞에 보여야 한다 */
  depth: number;
}

/** 발 위치가 곧 (x, y) 인 캐릭터 */
export class Player extends GameObjects.Sprite {
  private path: Position[] = [];
  private facing: Facing = 'down';
  private onArrive: (() => void) | undefined;
  /** 앉아 있거나 앉으려고 오르는 중인 자리 */
  private seat: Seat | undefined;
  /** 자리에 올라가 있는 동안, 내려올 바닥 위치와 depth */
  private perch: { floor: Position; depth: number } | undefined;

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
    this.seat = undefined;
    // 자리에 앉아 있었다면 앞의 바닥으로 먼저 내려온다
    const floor = this.perch?.floor;
    this.path = this.navigator.findPath(floor ?? this, target);
    if (floor) this.path.unshift(floor);
    this.onArrive = onArrive;
    if (this.path.length) this.faceNext();
    else this.arrive();
  }

  /** 자리 앞까지 걸어가서 앉는다 */
  sitOn(seat: Seat) {
    if (this.seat === seat) return;
    this.walkTo(seat.standAt, () => {
      this.seat = seat;
      this.perch = { floor: { x: this.x, y: this.y }, depth: seat.depth };
      this.path = [seat.at];
      this.onArrive = () => {
        this.face(seat.facing);
        this.setFrame(SIT_FRAME);
      };
      this.faceNext();
    });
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
      // 자리에서 바닥으로 내려왔다
      if (!this.seat) this.perch = undefined;
      next = this.path[0];
      if (next) this.faceNext();
    }

    this.setDepth(this.perch?.depth ?? this.y);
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
