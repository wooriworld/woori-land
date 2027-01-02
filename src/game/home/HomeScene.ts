import { Geom, Input, Scene, Scenes, type GameObjects } from 'phaser';
import { FloatingDots } from '../FloatingDots';
import type { Area, Navigator, Position } from '../Navigator';
import { DOT, PixelPen } from '../PixelPen';
import type { Action, ResidentState } from '../net/messages';
import { Room } from '../net/Room';
import { PianoMusic } from '../piano/PianoMusic';
import { CHARACTERS } from '../player/characters';
import { OUTFITS, type Outfit } from '../player/looks';
import { Player } from '../player/Player';
import { LISTEN_FRAMES, type EmbraceStyle } from '../player/playerTexture';
import { Brain } from './Brain';
import { Cuddle } from './Cuddle';
import { DayNight } from './DayNight';
import { Door } from './Door';
import { Embrace, findMeeting } from './Embrace';
import { DOOR_STEPS, DOORS } from './doors';
import { FURNITURE } from './furniture';
import { drawSwitch, LAMPS, type Lamp } from './lamp';
import { LISTENING_SPOT, RESTING_PLACES, seatAt, seatsOf, type RestingPlace } from './seats';
import { drawStructure, MAP_HEIGHT, MAP_WIDTH } from './structure';
import { Precipitation } from './Precipitation';
import { TvGlow } from './TvGlow';
import { createHomeNavigator, toDots } from './walkArea';
import { SeoulWeather } from './weather';

/** 도트 1px 을 캔버스 몇 px 로 그릴지. 화면 크기에 맞춰 줄여도 도트가 고르게 보이도록 크게 그린다 */
const ZOOM = 4;

export const VIEW_WIDTH = (MAP_WIDTH / DOT) * ZOOM;
export const VIEW_HEIGHT = (MAP_HEIGHT / DOT) * ZOOM;

/** 게임 registry 의 키. 조종하는 캐릭터의 ID 와 소리를 껐는지 */
export const CONTROLLED = 'controlled';
export const MUTED = 'muted';

/** game.events 로 주고받는 이벤트. 상대 캐릭터나 옷장에 띄울 메뉴와, 메뉴에서 고른 것 */
export const MENU = 'menu';
export const CHOOSE = 'choose';
export type MenuChoice = EmbraceStyle | 'sleep' | Outfit;
export interface MenuItem {
  choice: MenuChoice;
  label: string;
  /** 지금 입고 있는 옷인지 */
  selected?: boolean;
}
/** 좌표는 화면 너비와 높이에 대한 비율 */
export type Menu = Position & { items: readonly MenuItem[] };

const CHARACTER_MENU: readonly MenuItem[] = [
  { choice: 'kiss', label: 'Kiss' },
  { choice: 'hug', label: 'Hug' },
  { choice: 'sleep', label: "Let's sleep" },
];
const OUTFIT_LABELS: Record<Outfit, string> = { everyday: 'Everyday', pajamas: 'Pajamas' };

/** 옷을 갈아입을 때 서는 곳. 참고 이미지 좌표 기준 */
const WARDROBE_FRONT: Position = { x: 1450, y: 1350 };
/** 마지막으로 입은 옷을 기억하는 localStorage 키의 앞부분 */
const OUTFIT_KEY = 'woori-land:clothes:';

const isOutfit = (value: unknown): value is Outfit => OUTFITS.some((outfit) => outfit === value);

/** 조종하는 캐릭터 머리 위의 표시 */
const MARKER = ['#######', '#ooooo#', '.#ooo#.', '..#o#..', '...#...'];
const MARKER_DEPTH = 9000;

/** 같은 일을 하는 다른 화면과 이만큼 넘게 어긋나면 그 위치로 맞춘다 (도트) */
const MAX_DRIFT = 12;

interface Resident {
  id: string;
  player: Player;
  brain: Brain;
  /** 마지막으로 시작한 일과 그 번호 */
  action: Action | null;
  turn: string;
  /** 지금 스스로 생활하도록 이 화면이 돌보고 있는지 */
  tended: boolean;
  /** 연주를 들으며 좋아하는 중인지 */
  enjoying: boolean;
}

/** 연주하며 고개를 까딱이는 순서와 간격 (ms) */
const SWAYING = [-1, 0, 1, 0] as const;
const SWAY_INTERVAL = 600;

/** 연주를 들을 때의 동작과 간격 (ms). 고개를 까딱이다가 손뼉을 친다 */
const { still, nod, clap } = LISTEN_FRAMES;
const ENJOYING = [
  ...[still, nod, still, nod, still, nod, still, nod],
  ...[still, nod, still, nod, still, nod, still, nod],
  ...[clap, still, clap, still, clap, still, clap, still],
];
const ENJOY_INTERVAL = 300;

const NOTE_SHAPES = [
  ['..##.', '..#.#', '..#..', '###..', '###..'],
  ['.#####', '.#...#', '.#...#', '##..##', '##..##'],
];
const HEART_SHAPES = [
  ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'],
  ['.#.#.', '#####', '.###.', '..#..'],
];

export class HomeScene extends Scene {
  private residents: readonly Resident[] = [];
  /** 이 화면에서 조종하는 캐릭터 */
  private controlled: Resident | undefined;
  private marker!: GameObjects.Image;
  private room!: Room;
  private doors: Door[] = [];
  private dayNight!: DayNight;
  private precipitation!: Precipitation;
  private music!: PianoMusic;
  private notes!: FloatingDots;
  private hearts!: FloatingDots;
  private navigator!: Navigator;
  /** 메뉴를 띄운 상대 */
  private picked: Resident | undefined;
  private wardrobe!: GameObjects.Image;
  private isWardrobeOpen = false;
  private embrace: Embrace | undefined;
  private cuddle!: Cuddle;
  private tvGlow!: TvGlow;
  private listenerHearts!: FloatingDots;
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
      if (name === 'wardrobe') {
        this.wardrobe = image;
        this.makeClickable(image, new Geom.Rectangle(0, 0, image.width, image.height));
      }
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
    this.createResidents();
    this.marker = this.createMarker();
    this.joinRoom();
    this.music = new PianoMusic(this);
    this.notes = new FloatingDots(this, {
      name: 'note',
      shapes: NOTE_SHAPES,
      colors: ['#4b5fa8', '#b0553f', '#3f7f5a'],
      interval: 420,
      spread: 12,
    });
    this.hearts = new FloatingDots(this, {
      name: 'heart',
      shapes: HEART_SHAPES,
      colors: ['#e8506a', '#f58aa0'],
      interval: 380,
      spread: 4,
    });
    this.listenerHearts = this.createSoftHearts('listener-heart');
    this.cuddle = new Cuddle(
      this.residents.map(({ player }) => player),
      this.residents[CHARACTERS.findIndex(({ leans }) => leans)]?.player,
      this.createSoftHearts('cuddle-heart'),
    );
    this.tvGlow = new TvGlow(this);
    const choose = (choice: MenuChoice) => this.choose(choice);
    this.game.events.on(CHOOSE, choose);
    this.events.once(Scenes.Events.DESTROY, () => this.game.events.off(CHOOSE, choose));
    // 누를 수 있는 영역이 겹치는 스위치를 모두 받아 가까운 쪽을 고른다
    this.input.setTopOnly(false);
    this.input.on(
      Input.Events.POINTER_DOWN,
      (pointer: Input.Pointer, targets: GameObjects.GameObject[]) => {
        const resident = this.controlled;
        if (!resident) return;
        this.picked = this.residents.find(
          (other) => other !== resident && targets.includes(other.player),
        );
        this.isWardrobeOpen = !this.picked && targets.includes(this.wardrobe);
        if (this.picked || this.isWardrobeOpen) return;
        const point = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
        const lamp = this.switchAt(point, targets);
        const place = targets.map((target) => this.restingPlaces.get(target)).find(Boolean);
        if (lamp) {
          const on = !this.litLamps.includes(lamp);
          this.start(resident, { kind: 'switch', lamp: lamp.name, on });
        } else if (place) {
          this.rest(resident, place, point);
        } else {
          this.start(resident, { kind: 'walk', to: { x: point.x, y: point.y } });
        }
      },
    );
  }

  /** 일을 시작하고 함께 접속한 사람들에게 알린다 */
  private start(resident: Resident, action: Action) {
    this.perform(resident, action, crypto.randomUUID());
    this.room.sendAction(resident.id, action);
  }

  /** 메뉴에서 고른 옷으로 갈아입거나, 메뉴를 띄운 상대와 고른 일을 함께 한다 */
  private choose(choice: MenuChoice) {
    const { controlled, picked } = this;
    this.picked = undefined;
    this.isWardrobeOpen = false;
    if (!controlled) return;
    if (isOutfit(choice)) {
      this.start(controlled, { kind: 'dress', outfit: choice });
      return;
    }
    if (!picked) return;
    if (choice === 'sleep') {
      this.start(controlled, { kind: 'sleep', partner: picked.id });
      return;
    }
    const spots = findMeeting(this.navigator, controlled.player.ground, picked.player.ground);
    if (spots)
      this.start(controlled, { kind: 'embrace', style: choice, partner: picked.id, spots });
  }

  private stopEmbrace() {
    this.embrace?.finish();
    this.embrace = undefined;
  }

  private perform(resident: Resident, action: Action, turn: string) {
    const { player } = resident;
    if (this.embrace?.involves(player)) this.stopEmbrace();
    if (action.kind === 'sleep') {
      const partner = this.residents.find(({ id }) => id === action.partner);
      if (!partner || partner === resident) return;
      for (const one of [resident, partner]) {
        const seat = CHARACTERS.find(({ id }) => id === one.id)!.bedSeat;
        this.perform(one, { kind: 'rest', furniture: 'bed', seat, together: true }, turn);
      }
      return;
    }
    if (action.kind === 'embrace') {
      const partner = this.residents.find(({ id }) => id === action.partner);
      if (!partner || partner === resident) return;
      this.stopEmbrace();
      // 나중에 들어온 사람에게는 둘이 마주 서러 가는 것으로 알린다
      [resident, partner].forEach((one, i) => {
        this.perform(one, { kind: 'walk', to: action.spots[i as 0 | 1] }, turn);
      });
      this.embrace = new Embrace(action.style, [player, partner.player], action.spots, this.hearts);
      return;
    }
    resident.action = action;
    resident.turn = turn;
    if (action.kind === 'walk') {
      const { to, facing } = action;
      player.walkTo(to, () => facing && player.face(facing));
    } else if (action.kind === 'rest') {
      const seat = this.findSeat(action);
      if (seat) player.restOn(seat);
    } else if (action.kind === 'listen') {
      player.walkTo(LISTENING_SPOT, () => player.face('right'));
    } else if (action.kind === 'dress') {
      const { x, y } = WARDROBE_FRONT;
      player.walkTo({ x: x / DOT, y: y / DOT }, () => {
        player.face('right');
        this.dress(resident, action.outfit);
      });
    } else {
      const lamp = LAMPS.find(({ name }) => name === action.lamp);
      if (!lamp) return;
      const { x, y } = lamp.standAt;
      player.walkTo({ x: x / DOT, y: y / DOT }, () => {
        player.face(lamp.facing);
        this.turnLamp(lamp, action.on);
      });
    }
  }

  private dress({ id, player }: Resident, outfit: Outfit) {
    player.wear(outfit);
    localStorage.setItem(OUTFIT_KEY + id, outfit);
  }

  private findSeat({ furniture, seat }: Extract<Action, { kind: 'rest' }>) {
    const place = RESTING_PLACES.find((other) => other.furniture === furniture);
    return place && seatsOf(place)[seat];
  }

  private joinRoom() {
    this.room = new Room({
      onAction: (id, action, from) => {
        const resident = this.residents.find((other) => other.id === id);
        if (!resident) return;
        const { player } = resident;
        const drift = Math.hypot(player.x - from.x, player.y - from.y);
        // 가구에 올라가 있으면 스스로 내려오게 둔다
        if (drift > MAX_DRIFT && !player.isPerched) player.placeAt(from);
        this.perform(resident, action, from.turn);
      },
      onState: (states, lamps) => {
        for (const state of states) this.follow(state);
        if (lamps) for (const lamp of LAMPS) this.turnLamp(lamp, lamps.includes(lamp.name));
      },
      snapshot: (ids) =>
        this.residents
          .filter(({ id }) => !ids || ids.includes(id))
          .map(({ id, player, action, turn }) => ({
            id,
            x: player.x,
            y: player.y,
            moving: player.isMoving,
            outfit: player.outfit,
            action,
            turn,
          })),
      litLamps: () => this.litLamps.map(({ name }) => name),
    });
    this.events.once(Scenes.Events.DESTROY, () => this.room.destroy());
  }

  /** 다른 화면에서 알려 온 모습과 다르면 그대로 맞춘다 */
  private follow(state: ResidentState) {
    const resident = this.residents.find(({ id }) => id === state.id);
    if (!resident) return;
    const { player } = resident;
    const { action, turn, moving, outfit } = state;
    // 같은 일로 걷는 중이면 도착해서 갈아입는다. 이전 버전의 화면은 옷을 알리지 않는다
    const settled = !moving && !player.isMoving;
    if (isOutfit(outfit) && (settled || turn !== resident.turn)) this.dress(resident, outfit);
    const drift = Math.hypot(player.x - state.x, player.y - state.y);
    if (turn === resident.turn && (player.isMoving || moving || drift < MAX_DRIFT)) return;
    if (this.embrace?.involves(player)) this.stopEmbrace();

    resident.action = action;
    resident.turn = turn;
    const seat = action?.kind === 'rest' ? this.findSeat(action) : undefined;
    if (seat && !moving) {
      player.placeOn(seat);
      return;
    }
    player.placeAt(state);
    if (action && moving) this.perform(resident, action, turn);
    else if (action?.kind === 'walk' && action.facing) player.face(action.facing);
    else if (action?.kind === 'dress' || action?.kind === 'listen') player.face('right');
  }

  private createResidents() {
    const navigator = createHomeNavigator();
    this.navigator = navigator;
    const players = CHARACTERS.map(({ id, start, looks }) => {
      const position = { x: start.x / DOT, y: start.y / DOT };
      const player = new Player(this, navigator, position, `player-${id}`, looks);
      const outfit = localStorage.getItem(OUTFIT_KEY + id);
      if (isOutfit(outfit)) player.wear(outfit);
      return player;
    });
    this.residents = players.map((player, i) => ({
      id: CHARACTERS[i]!.id,
      player,
      brain: new Brain(
        player,
        players.filter((other) => other !== player),
        CHARACTERS[i]!.playsPiano,
        (action) => this.start(this.residents[i]!, action),
      ),
      action: null,
      turn: '',
      tended: true,
      enjoying: false,
    }));
  }

  private createMarker() {
    const key = 'player-marker';
    if (!this.textures.exists(key)) {
      const texture = this.textures.createCanvas(key, MARKER[0]!.length, MARKER.length);
      if (!texture) throw new Error(`텍스처를 만들 수 없습니다: ${key}`);
      MARKER.forEach((row, y) =>
        [...row].forEach((dot, x) => {
          if (dot === '.') return;
          texture.context.fillStyle = dot === '#' ? '#4b302b' : '#ffd84a';
          texture.context.fillRect(x, y, 1, 1);
        }),
      );
      texture.refresh();
    }
    return this.add.image(0, 0, key).setDepth(MARKER_DEPTH).setVisible(false);
  }

  /** 누른 자리를 다른 캐릭터가 쓰고 있으면 옆자리로 가고, 옆자리가 없으면 비켜 달라고 한다 */
  private rest(resident: Resident, place: RestingPlace, point: Position) {
    const seat = seatAt(place, point);
    const seats = seatsOf(place);
    const character = CHARACTERS.find(({ id }) => id === resident.id);
    if (seat.pose === 'play' && !character?.playsPiano) {
      // 피아노를 칠 줄 모르면 옆에 가서 듣는다
      this.start(resident, { kind: 'listen' });
      return;
    }
    const occupant = this.residents.find(
      (other) => other !== resident && other.player.claimedSeat === seat,
    );
    const beside = seats.find((other) => other !== seat);
    if (occupant && !beside) {
      // 다른 사람이 조종하는 캐릭터는 비키게 할 수 없으니 옆에 가서 선다
      if (this.room.isControlled(occupant.id)) {
        this.start(resident, { kind: 'walk', to: seat.standAt });
        return;
      }
      occupant.brain.wander();
    }
    const chosen = occupant && beside ? beside : seat;
    this.start(resident, {
      kind: 'rest',
      furniture: place.furniture,
      seat: seats.indexOf(chosen),
    });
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

  private turnLamp(lamp: Lamp, turnOn: boolean) {
    if (this.litLamps.includes(lamp) === turnOn) return;
    this.litLamps = turnOn ? [...this.litLamps, lamp] : this.litLamps.filter((lit) => lit !== lamp);
    this.switches.get(lamp)?.setTexture(`home-switch-${lamp.name}-${turnOn ? 'on' : 'off'}`);
  }

  override update(time: number, delta: number) {
    this.weather.poll();
    this.dayNight.refresh(this.weather.current, this.litLamps);
    this.precipitation.update(time, this.weather.current);
    this.applySettings();
    const players = this.residents.map(({ player }) => player);
    for (const resident of this.residents) this.tend(resident, delta);
    this.room.update(
      delta,
      this.residents.map(({ id }) => id),
    );
    for (const door of this.doors) door.react(players, delta);
    for (const player of players) {
      // 문이 다 열릴 때까지 문 앞에서 기다린다
      if (!this.doors.some((door) => door.isBlocking(player))) player.walk(delta);
    }
    this.playPiano(time, delta);
    this.enjoyMusic(time);
    if (this.embrace && !this.embrace.update(time, delta)) this.embrace = undefined;
    this.cuddle.update(time, delta);
    this.tvGlow.update(this.cuddle.isWatchingTv, time, delta);
    this.updateMarker();
    this.updateMenu();
  }

  /** 메뉴를 옷장 위나 상대의 머리 위에 띄운다. 상대가 움직이면 따라다닌다 */
  private updateMenu() {
    const menuAt = (x: number, y: number, items: readonly MenuItem[]): Menu => ({
      x: (x * ZOOM) / VIEW_WIDTH,
      y: (y * ZOOM) / VIEW_HEIGHT,
      items,
    });
    const { picked, controlled, wardrobe } = this;
    let menu: Menu | undefined;
    if (picked) menu = menuAt(picked.player.x, picked.player.y - 34, CHARACTER_MENU);
    else if (controlled && this.isWardrobeOpen) {
      const items = OUTFITS.map((outfit) => ({
        choice: outfit,
        label: OUTFIT_LABELS[outfit],
        selected: controlled.player.outfit === outfit,
      }));
      menu = menuAt(wardrobe.getCenter().x, wardrobe.y, items);
    }
    this.game.events.emit(MENU, menu);
  }

  /** 아무도 조종하지 않는 캐릭터를 생활하게 한다. 함께 접속했으면 한 화면만 맡는다 */
  private tend(resident: Resident, delta: number) {
    const { id, player, brain } = resident;
    const tended = this.room.isMine(id) && !this.room.isControlled(id);
    if (tended && !resident.tended) brain.takeOver();
    resident.tended = tended;
    if (!tended) return;
    if (this.embrace?.involves(player) || this.isSleepingWithPlayer(resident)) {
      brain.takeOver();
      return;
    }
    // 동시에 같은 자리를 골랐으면 비켜 준다
    const clash = this.residents.some(
      (other) =>
        other !== resident && player.claimedSeat && other.player.claimedSeat === player.claimedSeat,
    );
    if (clash) brain.wander();
    else brain.update(delta);
  }

  /** 누군가 조종하는 상대와 함께 자는 중인지. 상대가 일어날 때까지 같이 잔다 */
  private isSleepingWithPlayer(resident: Resident) {
    const isTogether = ({ action }: Resident) => action?.kind === 'rest' && action.together;
    return (
      isTogether(resident) &&
      this.residents.some(
        (other) => other !== resident && isTogether(other) && this.room.isControlled(other.id),
      )
    );
  }

  /** 조종하는 캐릭터와 소리 설정을 따른다 */
  private applySettings() {
    const id: unknown = this.registry.get(CONTROLLED);
    if (this.controlled?.id !== id) {
      this.controlled = this.residents.find((resident) => resident.id === id);
      this.room.identify(this.controlled?.id);
      this.picked = undefined;
      this.isWardrobeOpen = false;
      // 조종하는 캐릭터가 있을 때 나머지를 누를 수 있다. 자세마다 그림의 크기가 다르다
      for (const resident of this.residents) {
        const { player } = resident;
        if (!this.controlled || resident === this.controlled) player.disableInteractive();
        else {
          player.setInteractive({
            hitArea: new Geom.Rectangle(),
            hitAreaCallback: (_: unknown, x: number, y: number) =>
              x >= 0 && x <= player.width && y >= 0 && y <= player.height,
            useHandCursor: true,
          });
        }
      }
    }
    const muted = this.registry.get(MUTED) === true;
    if (this.sound.mute !== muted) this.sound.mute = muted;
  }

  private updateMarker() {
    const player = this.controlled?.player;
    this.marker.setVisible(player !== undefined && !player.isResting && !this.embrace?.isTogether);
    if (player) this.marker.setPosition(Math.round(player.x), Math.round(player.y) - 36);
  }

  /** 피아노 앞에 앉아 있는 동안 음악에 맞춰 손을 움직인다 */
  private playPiano(time: number, delta: number) {
    const { music } = this;
    const player = this.residents.find((resident) => resident.player.isAtPiano)?.player;
    music.update(player !== undefined, delta);
    if (!player) return;
    const left = music.isPressing('left');
    const right = music.isPressing('right');
    player.playPiano(left, right, SWAYING[Math.floor(time / SWAY_INTERVAL) % SWAYING.length]!);
    if (left || right) this.notes.rise({ x: player.x, y: player.y - 16 }, time);
  }

  /** 피아노 옆에서 듣는 캐릭터가 리듬을 타며 좋아한다 */
  private enjoyMusic(time: number) {
    for (const resident of this.residents) {
      const { player, action } = resident;
      const enjoying =
        action?.kind === 'listen' &&
        !player.isMoving &&
        this.residents.some((other) => other !== resident && other.player.isAtPiano);
      if (enjoying) {
        player.pose(ENJOYING[Math.floor(time / ENJOY_INTERVAL) % ENJOYING.length]!, 'right');
        this.listenerHearts.rise({ x: player.x, y: player.y - 32 }, time);
      } else if (resident.enjoying && !player.isMoving) player.face('right');
      resident.enjoying = enjoying;
    }
  }

  /** 천천히 하나씩 떠오르는 하트 */
  private createSoftHearts(name: string) {
    return new FloatingDots(this, {
      name,
      shapes: HEART_SHAPES,
      colors: ['#e8506a', '#f58aa0'],
      interval: 2200,
      spread: 3,
    });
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
