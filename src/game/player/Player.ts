import { GameObjects, type Scene } from 'phaser';
import type { Area, Navigator, Position } from '../Navigator';
import {
  createPlayerTexture,
  cuddleFrame,
  FACINGS,
  FRAME_HEIGHT,
  frameName,
  LEAN_FRAMES,
  LIE_FRAMES,
  playFrame,
  ROLL_FRAMES,
  SIT_FRAME,
  SIT_FRONT_FRAME,
  type Facing,
  type Sway,
} from './playerTexture';
import { DEFAULT_OUTFIT, OUTFITS, type Outfit, type Wardrobe } from './looks';

/** 초당 이동 거리 (도트) */
const SPEED = 70;
/** 눕기 전에 걸터앉아 있는 시간 (ms) */
const LIE_DOWN_DELAY = 450;
/** 일어날 때 몸을 일으켜 앉아 있는 시간과 오르내릴 때 침대 끝에 걸터앉아 있는 시간 (ms) */
const SIT_UP_DELAY = 400;
const EDGE_DELAY = 250;
/** 앉은 채 침대 끝과 누울 자리 사이를 옮겨 가는 초당 거리 (도트) */
const SCOOT_SPEED = 45;
/** 누운 채 굴러서 옮겨 갈 때의 초당 이동 거리 (도트) */
const ROLL_SPEED = 30;

export type Direction = 'left' | 'right' | 'up' | 'down';

/** 앉거나 눕거나 연주하는 자리. 좌표는 도트 단위 */
export interface Seat {
  /** 앉거나 누웠을 때의 위치. 앉으면 발, 누우면 몸 가운데 */
  at: Position;
  /** 올라가기 전에 서는 곳 */
  standAt: Position;
  /** 오르내릴 때 걸터앉는 끝자리. 여기서 at 까지는 앉은 채로 오간다 */
  edge?: Position;
  pose: 'sit' | 'lie' | 'play';
  /** 앉아서 바라보는 방향. 누우면 발이 향하는 방향 */
  facing: 'left' | 'right';
  /** 자리에 있는 동안의 depth. 가구보다 앞에 보여야 한다 */
  depth: number;
}

/** 발 위치가 곧 (x, y) 인 캐릭터 */
export class Player extends GameObjects.Sprite {
  private path: Position[] = [];
  private speed = SPEED;
  private facing: Facing = 'down';
  private onArrive: (() => void) | undefined;
  /** 쉬고 있거나 쉬려고 오르는 중인 자리 */
  private seat: Seat | undefined;
  /** 자리에 올라가 있는 동안, 내려올 바닥 위치와 depth */
  private perch: { floor: Position; edge: Position | undefined; depth: number } | undefined;
  /** 자세를 잡느라 움직이지 않고 기다릴 남은 시간 (ms) */
  private pause = 0;
  /** 쓰고 있거나 쓰러 가는 자리 */
  private claimed: Seat | undefined;
  private wearing: Outfit = DEFAULT_OUTFIT;

  constructor(
    scene: Scene,
    private readonly navigator: Navigator,
    { x, y }: Position,
    /** 텍스처와 애니메이션 이름으로 쓰므로 캐릭터마다 달라야 한다 */
    private readonly baseKey: string,
    looks: Wardrobe,
  ) {
    for (const outfit of OUTFITS) createPlayerTexture(scene, `${baseKey}-${outfit}`, looks[outfit]);
    super(scene, x, y, `${baseKey}-${DEFAULT_OUTFIT}`, frameName('down', 0));
    this.setOrigin(0.5, 31 / FRAME_HEIGHT).setDepth(y);
    scene.add.existing(this);

    for (const outfit of OUTFITS) this.createAnimations(`${baseKey}-${outfit}`);
  }

  /** 옷마다 텍스처가 달라 움직임도 따로 만든다 */
  private createAnimations(key: string) {
    const { scene } = this;
    const walkKey = (facing: Facing) => `${key}-walk-${facing}`;
    const rollKey = (direction: 'down' | 'up') => `${key}-roll-${direction}`;
    const lieKey = `${key}-lie`;
    for (const facing of FACINGS) {
      if (scene.anims.exists(walkKey(facing))) continue;
      scene.anims.create({
        key: walkKey(facing),
        frames: ([1, 0, 2, 0] as const).map((pose) => ({
          key,
          frame: frameName(facing, pose),
        })),
        frameRate: 8,
        repeat: -1,
      });
    }
    if (!scene.anims.exists(lieKey)) {
      scene.anims.create({
        key: lieKey,
        frames: LIE_FRAMES.map((frame) => ({ key, frame })),
        frameRate: 0.8,
        repeat: -1,
      });
      for (const direction of ['down', 'up'] as const) {
        const turn = direction === 'down' ? ROLL_FRAMES : [...ROLL_FRAMES].reverse();
        scene.anims.create({
          key: rollKey(direction),
          frames: [LIE_FRAMES[0], ...turn, LIE_FRAMES[0]].map((frame) => ({
            key,
            frame,
          })),
          frameRate: 7,
        });
      }
    }
  }

  private get lieKey() {
    return `${this.texture.key}-lie`;
  }

  private readonly walkKey = (facing: Facing) => `${this.texture.key}-walk-${facing}`;

  private readonly rollKey = (direction: 'down' | 'up') => `${this.texture.key}-roll-${direction}`;

  get outfit() {
    return this.wearing;
  }

  /** 하던 동작을 이어 가며 옷만 갈아입는다 */
  wear(outfit: Outfit) {
    if (outfit === this.wearing) return;
    const before = this.texture.key;
    const playing = this.anims.isPlaying ? this.anims.currentAnim?.key : undefined;
    this.wearing = outfit;
    this.setTexture(`${this.baseKey}-${outfit}`, this.frame.name);
    if (playing) this.play(this.texture.key + playing.slice(before.length));
  }

  /** onArrive 는 도착했을 때 한 번 불린다. 도중에 다른 곳으로 가면 불리지 않는다 */
  walkTo(target: Position, onArrive?: () => void) {
    this.claimed = undefined;
    this.headTo(target, onArrive);
  }

  private headTo(target: Position, onArrive?: () => void) {
    const { floor, edge } = this.perch ?? {};
    const lying = this.seat?.pose === 'lie' && !this.isClimbing();
    // 앉은 채 옮겨 가던 중이면 그대로 침대 끝으로 간다
    const scooting =
      edge !== undefined &&
      (this.seat ? this.path[0] === this.seat.at && this.pause <= 0 : this.path[0] === edge);
    if (lying) this.sitUp();
    else if (!scooting) this.pause = 0;
    this.seat = undefined;
    // 자리에 올라가 있었다면 앞의 바닥으로 먼저 내려온다
    this.path = this.navigator.findPath(floor ?? this, target);
    if (floor) this.path.unshift(floor);
    if (edge && (lying || scooting)) this.path.unshift(edge);
    this.onArrive = onArrive;
    if (!this.path.length) this.arrive();
    else if (this.pause <= 0) this.faceNext();
  }

  /** 누운 자리에서 몸을 일으켜 앉는다 */
  private sitUp() {
    this.stop();
    this.setFrame(SIT_FRAME);
    this.pause = SIT_UP_DELAY;
  }

  /** 자리로 올라가는 중인지. 누운 채 구르는 중은 아니다 */
  private isClimbing() {
    return this.path.length > 0 && this.speed !== ROLL_SPEED;
  }

  /** 자리 앞까지 걸어가서 앉거나 눕는다 */
  restOn(seat: Seat) {
    this.claimed = seat;
    if (this.seat === seat) return;
    if (this.seat?.pose === 'lie' && this.seat.standAt === seat.standAt) {
      this.moveOver(seat);
      return;
    }
    // 일어나 침대 끝으로 가던 중이면 바닥까지 내려가지 않고 돌아간다
    const edge = this.perch?.edge;
    if (edge && !this.seat && edge === seat.edge && this.path[0] === edge) {
      this.seat = seat;
      this.path = [seat.at];
      this.onArrive = () => this.settle(seat);
      if (this.pause <= 0) this.faceNext();
      return;
    }
    this.headTo(seat.standAt, () => {
      this.seat = seat;
      this.perch = { floor: { x: this.x, y: this.y }, edge: seat.edge, depth: seat.depth };
      this.path = seat.edge ? [seat.edge, seat.at] : [seat.at];
      this.onArrive = () => this.settle(seat);
      this.faceNext();
    });
  }

  /** 자리에 앉는다. 누울 자리면 잠시 뒤 눕는다 */
  private settle(seat: Seat) {
    this.face(seat.facing);
    if (seat.pose === 'play') {
      this.setFlipX(false);
      this.playPiano(false, false, 0);
      return;
    }
    this.setFrame(SIT_FRAME);
    if (seat.pose === 'lie') this.play({ key: this.lieKey, delay: LIE_DOWN_DELAY });
  }

  /** 침대에서 내려오지 않고 옆자리로 옮겨 눕는다 */
  private moveOver(seat: Seat) {
    const climbing = this.isClimbing();
    this.seat = seat;
    // 아직 올라가는 중이면 마지막 목적지만 바꾼다
    if (climbing) {
      this.path[this.path.length - 1] = seat.at;
      this.onArrive = () => this.settle(seat);
      if (this.pause <= 0) this.faceNext();
      return;
    }
    this.path = [seat.at];
    this.speed = ROLL_SPEED;
    this.play(this.rollKey(seat.at.y > this.y ? 'down' : 'up'));
    this.onArrive = () => {
      this.face(seat.facing);
      this.play(this.lieKey);
    };
  }

  /** 제자리에서 바라보는 방향만 바꾼다 */
  face(direction: Direction) {
    this.facing = direction === 'left' || direction === 'right' ? 'side' : direction;
    this.setFlipX(direction === 'left');
    this.stand();
  }

  /** 제자리에서 한 방향을 보며 자세를 잡는다 */
  pose(frame: string, direction: 'left' | 'right') {
    this.face(direction);
    this.setFrame(frame);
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
    if (this.pause > 0) {
      this.pause -= delta;
      if (this.pause <= 0) this.faceNext();
      return;
    }

    let distance = (this.speed * delta) / 1000;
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
      const reached = this.path.shift();
      next = this.path[0];
      if (reached === this.perch?.edge) {
        this.sitFront();
        this.pause = EDGE_DELAY;
        break;
      }
      // 자리에서 바닥으로 내려왔다
      if (reached === this.perch?.floor) this.perch = undefined;
      if (next) this.faceNext();
    }

    // 같은 가구에 둘이 있으면 아래쪽에 있는 캐릭터가 앞에 보인다
    this.setDepth(this.perch ? this.perch.depth + this.y / 1000 : this.y);
    if (!next) this.arrive();
  }

  private arrive() {
    this.stand();
    const onArrive = this.onArrive;
    this.onArrive = undefined;
    onArrive?.();
  }

  /** 다음 지점을 바라보며 걷는다. 침대 끝과 누울 자리 사이는 앉은 채로 간다 */
  private faceNext() {
    const next = this.path[0]!;
    const edge = this.perch?.edge;
    if (edge && next === (this.seat ? this.seat.at : edge)) {
      this.speed = SCOOT_SPEED;
      this.sitFront();
      return;
    }
    this.speed = SPEED;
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
    this.play(this.walkKey(this.facing), true);
  }

  /** 걷지 않고 바로 그 자리에 세운다 */
  placeAt({ x, y }: Position) {
    this.path = [];
    this.pause = 0;
    this.onArrive = undefined;
    this.seat = undefined;
    this.perch = undefined;
    this.claimed = undefined;
    this.setPosition(x, y).setDepth(y);
    this.stand();
  }

  /** 걷지 않고 바로 그 자리에 앉히거나 눕힌다 */
  placeOn(seat: Seat) {
    this.placeAt(seat.at);
    this.seat = seat;
    this.claimed = seat;
    this.perch = { floor: seat.standAt, edge: seat.edge, depth: seat.depth };
    this.setDepth(seat.depth + this.y / 1000);
    this.settle(seat);
  }

  /** 바닥에서의 위치. 가구에 올라가 있으면 내려설 곳 */
  get ground(): Position {
    return this.perch?.floor ?? { x: this.x, y: this.y };
  }

  /** 가구에 올라가 있는지 */
  get isPerched() {
    return this.perch !== undefined;
  }

  get claimedSeat() {
    return this.claimed;
  }

  get isMoving() {
    return this.path.length > 0;
  }

  get isResting() {
    return this.seat !== undefined && !this.isMoving;
  }

  /** 침대에 누워 있는지 */
  get isLying() {
    return this.isResting && this.seat?.pose === 'lie';
  }

  /** 누운 채 상대 쪽으로 shift 만큼 다가가 안는다 */
  cuddle(toward: 'down' | 'up', shift: number, breath: 0 | 1) {
    if (!this.seat) return;
    this.stop();
    this.setFrame(cuddleFrame(toward, breath));
    this.setPosition(this.seat.at.x, this.seat.at.y + shift);
  }

  /** 소파에 앉아 있는지 */
  get isSitting() {
    return this.isResting && this.seat?.pose === 'sit';
  }

  /** 앉은 채 옆 사람 쪽으로 shift 만큼 다가가고, 다 다가가면 어깨에 머리를 기댄다 */
  lean(toward: 'down' | 'up', shift: number, resting: boolean) {
    if (!this.seat) return;
    this.setFrame(resting ? LEAN_FRAMES[toward] : SIT_FRAME);
    this.setPosition(this.seat.at.x, this.seat.at.y + shift);
  }

  /** 상대에게 붙어 있다가 제자리로 돌아간다. 이미 일어났으면 그대로 둔다 */
  returnToSeat() {
    if (!this.seat || !this.isResting) return;
    this.setPosition(this.seat.at.x, this.seat.at.y);
    if (this.seat.pose === 'lie') this.play(this.lieKey);
    else this.setFrame(SIT_FRAME);
  }

  /** 피아노 앞에 앉아 있는지 */
  get isAtPiano() {
    return this.isResting && this.seat?.pose === 'play';
  }

  /** 누르고 있는 손과 고개를 기울인 방향에 맞춰 자세를 바꾼다 */
  playPiano(left: boolean, right: boolean, sway: Sway) {
    this.setFrame(playFrame(left, right, sway));
  }

  private sitFront() {
    this.stop();
    this.setFlipX(false).setFrame(SIT_FRONT_FRAME);
  }

  private stand() {
    this.stop();
    this.setFrame(frameName(this.facing, 0));
  }
}
