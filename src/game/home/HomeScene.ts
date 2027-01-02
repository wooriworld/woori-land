import { Geom, Input, Scene, type GameObjects } from 'phaser';
import type { Area, Position } from '../Navigator';
import { DOT, PixelPen } from '../PixelPen';
import { FloatingNotes } from '../piano/FloatingNotes';
import { PianoMusic } from '../piano/PianoMusic';
import { Player } from '../player/Player';
import { DayNight } from './DayNight';
import { Door } from './Door';
import { DOOR_STEPS, DOORS } from './doors';
import { FURNITURE } from './furniture';
import { drawSwitch, LAMPS, type Lamp } from './lamp';
import { RESTING_PLACES, seatAt, type RestingPlace } from './seats';
import { drawStructure, MAP_HEIGHT, MAP_WIDTH } from './structure';
import { Precipitation } from './Precipitation';
import { createHomeNavigator, toDots } from './walkArea';
import { SeoulWeather } from './weather';

/** 도트 1px 을 캔버스 몇 px 로 그릴지. 화면 크기에 맞춰 줄여도 도트가 고르게 보이도록 크게 그린다 */
const ZOOM = 4;

export const VIEW_WIDTH = (MAP_WIDTH / DOT) * ZOOM;
export const VIEW_HEIGHT = (MAP_HEIGHT / DOT) * ZOOM;

/** 캐릭터가 처음 서 있는 곳 (거실 가운데) */
const START = { x: 560 / DOT, y: 700 / DOT };

/** 연주하며 고개를 까딱이는 순서와 간격 (ms) */
const SWAYING = [-1, 0, 1, 0] as const;
const SWAY_INTERVAL = 600;

export class HomeScene extends Scene {
  private player!: Player;
  private doors: Door[] = [];
  private dayNight!: DayNight;
  private precipitation!: Precipitation;
  private music!: PianoMusic;
  private notes!: FloatingNotes;
  private readonly weather = new SeoulWeather();
  private readonly restingPlaces = new Map<GameObjects.GameObject, RestingPlace>();
  private readonly switches = new Map<Lamp, GameObjects.Image>();
  /** 켜져 있는 등 */
  private litLamps: readonly Lamp[] = [];

  constructor() {
    super('home');
  }

  create() {
    this.cameras.main.setOrigin(0, 0).setZoom(ZOOM);

    this.paint('home-structure', [0, 0, MAP_WIDTH, MAP_HEIGHT], drawStructure).setDepth(-1);

    // 가구는 바닥 기준 y 를 depth 로 써서, 캐릭터도 같은 방식으로 앞뒤에 끼워 넣을 수 있다
    for (const { name, bounds, base, draw } of FURNITURE) {
      const image = this.paint(`home-${name}`, bounds, draw)
        .setName(name)
        .setDepth((base ?? bounds[3]) / DOT);
      const place = RESTING_PLACES.find(({ furniture }) => furniture === name);
      if (!place) continue;
      const [x1, y1, x2, y2] = toDots(place.area);
      this.makeClickable(image, new Geom.Rectangle(x1 - image.x, y1 - image.y, x2 - x1, y2 - y1));
      this.restingPlaces.set(image, place);
    }

    this.doors = DOORS.map(({ name, bounds, base, passage, draw }) => {
      const steps = Array.from({ length: DOOR_STEPS }, (_, step) => {
        const key = `home-${name}-${step}`;
        this.bake(key, bounds, (pen) => draw(pen, step));
        return key;
      });
      const [x, y] = toDots(bounds);
      return new Door(this, x, y, steps, toDots(passage)).setName(name).setDepth(base / DOT);
    });

    for (const lamp of LAMPS) this.createSwitch(lamp);
    this.dayNight = new DayNight(this);
    this.precipitation = new Precipitation(this);
    this.player = new Player(this, createHomeNavigator(), START);
    this.music = new PianoMusic(this);
    this.notes = new FloatingNotes(this);
    // 누를 수 있는 영역이 겹치는 스위치를 모두 받아 가까운 쪽을 고른다
    this.input.setTopOnly(false);
    this.input.on(
      Input.Events.POINTER_DOWN,
      (pointer: Input.Pointer, targets: GameObjects.GameObject[]) => {
        const point = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
        const lamp = this.switchAt(point, targets);
        const place = targets.map((target) => this.restingPlaces.get(target)).find(Boolean);
        if (lamp) {
          const { x, y } = lamp.standAt;
          this.player.walkTo({ x: x / DOT, y: y / DOT }, () => {
            this.player.face(lamp.facing);
            this.toggle(lamp);
          });
        } else if (place) {
          this.player.restOn(seatAt(place, point));
        } else {
          this.player.walkTo(point);
        }
      },
    );
  }

  private switchAt({ x, y }: Position, targets: GameObjects.GameObject[]) {
    let nearest: Lamp | undefined;
    let best = Infinity;
    for (const [lamp, image] of this.switches) {
      if (!targets.includes(image)) continue;
      const center = image.getCenter();
      const distance = Math.hypot(center.x - x, center.y - y);
      if (distance < best) {
        best = distance;
        nearest = lamp;
      }
    }
    return nearest;
  }

  private createSwitch(lamp: Lamp) {
    const { name, switchBounds } = lamp;
    const draw = (on: boolean) => (pen: PixelPen) => drawSwitch(pen, switchBounds, on);
    this.bake(`home-switch-${name}-on`, switchBounds, draw(true));
    const image = this.paint(`home-switch-${name}-off`, switchBounds, draw(false));
    // 작아서 누르기 어려우므로 누를 수 있는 영역을 사방으로 넓힌다
    const margin = 4;
    this.makeClickable(
      image.setName(name),
      new Geom.Rectangle(-margin, -margin, image.width + margin * 2, image.height + margin * 2),
    );
    this.switches.set(lamp, image);
  }

  /** hitArea 는 이미지 왼쪽 위 기준 */
  private makeClickable(image: GameObjects.Image, hitArea: Geom.Rectangle) {
    image.setInteractive({
      hitArea,
      hitAreaCallback: (area: Geom.Rectangle, x: number, y: number) => area.contains(x, y),
      useHandCursor: true,
    });
  }

  private toggle(lamp: Lamp) {
    const turnOn = !this.litLamps.includes(lamp);
    this.litLamps = turnOn ? [...this.litLamps, lamp] : this.litLamps.filter((lit) => lit !== lamp);
    this.switches.get(lamp)?.setTexture(`home-switch-${lamp.name}-${turnOn ? 'on' : 'off'}`);
  }

  override update(time: number, delta: number) {
    this.weather.poll();
    this.dayNight.refresh(this.weather.current, this.litLamps);
    this.precipitation.update(time, this.weather.current);
    for (const door of this.doors) door.react(this.player, delta);
    // 문이 다 열릴 때까지 문 앞에서 기다린다
    if (!this.doors.some((door) => door.isBlocking(this.player))) this.player.walk(delta);
    this.playPiano(time);
  }

  /** 피아노 앞에 앉아 있는 동안 음악에 맞춰 손을 움직인다 */
  private playPiano(time: number) {
    const { player, music } = this;
    music.update(player.isAtPiano);
    if (!player.isAtPiano) return;
    const left = music.isPressing('left');
    const right = music.isPressing('right');
    player.playPiano(left, right, SWAYING[Math.floor(time / SWAY_INTERVAL) % SWAYING.length]!);
    if (left || right) this.notes.rise(player, time);
  }

  private paint(key: string, bounds: Area, draw: (pen: PixelPen) => void) {
    this.bake(key, bounds, draw);
    const [x, y] = toDots(bounds);
    return this.add.image(x, y, key).setOrigin(0, 0);
  }

  /** 참고 이미지 좌표의 bounds 영역을 그려 텍스처로 만든다 */
  private bake(key: string, bounds: Area, draw: (pen: PixelPen) => void) {
    if (this.textures.exists(key)) return;
    const [x1, y1, x2, y2] = toDots(bounds);
    const texture = this.textures.createCanvas(key, x2 - x1, y2 - y1);
    if (!texture) throw new Error(`텍스처를 만들 수 없습니다: ${key}`);
    draw(new PixelPen(texture.context, bounds[0], bounds[1]));
    texture.refresh();
  }
}
