import { GameObjects, Math as PhaserMath, type Scene } from 'phaser';
import type { Area } from '../Navigator';
import type { Player } from '../player/Player';

/** 여닫는 데 걸리는 시간 (ms) */
const DURATION = 260;
/** 이만큼 앞에서 미리 열기 시작한다 (도트) */
const OPEN_AHEAD = 26;
/** 다 열리지 않았으면 이만큼 앞에서 기다린다 (도트) */
const WAIT_AHEAD = 4;
/** 이만큼 벗어나야 닫힌다 (도트) */
const CLOSE_MARGIN = 5;

/** 캐릭터가 지나가려 할 때 열리고, 지나가면 닫히는 문 */
export class Door extends GameObjects.Image {
  private openness = 0;

  constructor(
    scene: Scene,
    x: number,
    y: number,
    /** 닫힘부터 열림까지 순서대로의 텍스처 */
    private readonly steps: readonly string[],
    private readonly passage: Area,
  ) {
    super(scene, x, y, steps[0]!);
    this.setOrigin(0, 0);
    scene.add.existing(this);
  }

  /** 씬의 update 에서 매 프레임 호출한다 */
  react(players: readonly Player[], delta: number) {
    const open = players.some(
      (player) =>
        player.willEnter(this.passage, OPEN_AHEAD) ||
        (this.openness > 0 && player.isInside(this.passage, CLOSE_MARGIN)),
    );
    const change = (open ? delta : -delta) / DURATION;
    this.openness = PhaserMath.Clamp(this.openness + change, 0, 1);
    this.setTexture(this.steps[Math.round(this.openness * (this.steps.length - 1))]!);
  }

  isBlocking(player: Player) {
    return this.openness < 1 && player.willEnter(this.passage, WAIT_AHEAD);
  }
}
