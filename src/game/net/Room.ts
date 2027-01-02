import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import { getSupabase } from '@/supabase';
import type { Action, Message, ResidentState } from './messages';

const CHANNEL = 'home';
const EVENT = 'message';
/** 바뀐 것이 없어도 어긋난 상태를 바로잡도록 다시 알리는 간격 (ms) */
const STATE_INTERVAL = 10_000;

/** 접속자가 자신에 대해 알리는 정보 */
interface Peer {
  key: string;
  /** 로그인한 캐릭터의 ID */
  id: string | null;
  /** 들어온 순서를 정하는 시각. 먼저 있던 사람보다 항상 크다 */
  since: number;
  /** 화면을 보고 있는지. 가려진 탭에서는 게임이 멈춘다 */
  active: boolean;
}

export interface RoomHandlers {
  onAction(id: string, action: Action, from: ResidentState): void;
  onState(states: readonly ResidentState[], lamps: readonly string[] | undefined): void;
  /** 새로 들어온 접속자에게 보낼 집 안 전체의 모습 */
  snapshot(ids?: readonly string[]): ResidentState[];
  litLamps(): string[];
}

/**
 * 같은 집에 접속한 사람들을 Supabase Realtime 으로 잇는다.
 * 설정이 없거나 연결되지 않으면 혼자 있는 것처럼 동작한다.
 */
export class Room {
  private readonly me: Peer = {
    key: crypto.randomUUID(),
    id: null,
    since: Date.now(),
    active: !document.hidden,
  };
  private peers: readonly Peer[] = [this.me];
  private channel: RealtimeChannel | undefined;
  private joined = false;
  private closed = false;
  private disconnect: (() => void) | undefined;
  private untilState = STATE_INTERVAL;

  constructor(private readonly handlers: RoomHandlers) {
    document.addEventListener('visibilitychange', this.onVisibility);
    getSupabase()
      ?.then((client) => this.connect(client))
      .catch((error: unknown) => {
        console.warn('함께 접속하기를 시작하지 못했습니다', error);
      });
  }

  /** 로그인한 캐릭터를 알린다 */
  identify(id: string | undefined) {
    this.me.id = id ?? null;
    this.announce();
  }

  /** 누군가 로그인해서 조종하는 캐릭터인지 */
  isControlled(id: string) {
    return this.peers.some((peer) => peer.id === id);
  }

  /** 그 캐릭터의 상태를 책임지는지. 조종하는 사람이 없으면 가장 먼저 들어온 사람이 맡는다 */
  isMine(id: string) {
    const players = this.peers.filter((peer) => peer.id === id);
    return (players.length ? players[0] : this.host())?.key === this.me.key;
  }

  sendAction(id: string, action: Action) {
    const [from] = this.handlers.snapshot([id]);
    if (from) this.send({ type: 'action', id, action, from });
  }

  /** 매 프레임 호출한다 */
  update(delta: number, ids: readonly string[]) {
    this.untilState -= delta;
    if (this.untilState > 0) return;
    this.untilState = STATE_INTERVAL;
    const mine = ids.filter((id) => this.isMine(id));
    if (mine.length) this.sendState(mine);
  }

  destroy() {
    this.closed = true;
    document.removeEventListener('visibilitychange', this.onVisibility);
    this.disconnect?.();
  }

  private async connect(client: SupabaseClient) {
    const { REALTIME_SUBSCRIBE_STATES } = await import('@supabase/supabase-js');
    if (this.closed) return;
    const channel = client.channel(CHANNEL, {
      config: { presence: { key: this.me.key }, broadcast: { self: false } },
    });
    this.channel = channel;
    this.disconnect = () => void client.removeChannel(channel);
    channel
      .on('presence', { event: 'sync' }, () => this.onPresence(channel.presenceState<Peer>()))
      .on('broadcast', { event: EVENT }, ({ payload }) => this.receive(payload as Message))
      .subscribe((status, error) => {
        // 들어간 뒤의 일은 접속자 목록을 처음 받았을 때 이어진다
        if (status === REALTIME_SUBSCRIBE_STATES.SUBSCRIBED) return;
        // 끊기면 다시 이어질 때까지 혼자 지낸다
        this.joined = false;
        this.peers = [this.me];
        if (error) console.warn('함께 접속하기 연결이 끊겼습니다', error);
      });
  }

  private announce() {
    if (this.joined) void this.channel?.track({ ...this.me });
  }

  private readonly onVisibility = () => {
    this.me.active = !document.hidden;
    this.announce();
  };

  private onPresence(presence: Record<string, Peer[]>) {
    const others = Object.entries(presence).flatMap(([key, metas]) => {
      const meta = metas.at(-1);
      return meta && key !== this.me.key ? [{ ...meta, key }] : [];
    });
    const known = new Set(this.peers.map(({ key }) => key));
    const newcomers = this.joined ? others.filter(({ key }) => !known.has(key)) : [];
    if (!this.joined) {
      // 기기마다 시계가 달라도 이미 있던 사람들보다 뒤에 오도록 한다
      this.me.since = Math.max(Date.now(), ...others.map(({ since }) => since + 1));
      this.joined = true;
      this.announce();
    }
    // 모두가 같은 순서로 보도록 먼저 들어온 순으로 늘어놓는다
    this.peers = [this.me, ...others].sort((a, b) => a.since - b.since || (a.key < b.key ? -1 : 1));
    for (const { key } of newcomers) {
      // 새로 들어온 사람을 빼고 가장 먼저 있던 사람이 집 안의 모습을 알려 준다
      if (this.host(key)?.key === this.me.key) this.sendState(undefined, key);
    }
  }

  private host(except?: string) {
    const peers = this.peers.filter(({ key }) => key !== except);
    return peers.find(({ active }) => active) ?? peers[0];
  }

  private sendState(ids?: readonly string[], to?: string) {
    const isHost = this.host(to)?.key === this.me.key;
    this.send({
      type: 'state',
      states: this.handlers.snapshot(ids),
      ...(isHost && { lamps: this.handlers.litLamps() }),
      ...(to && { to }),
    });
  }

  private send(message: Message) {
    if (!this.joined || this.peers.length < 2) return;
    void this.channel?.send({ type: 'broadcast', event: EVENT, payload: message });
  }

  private receive(message: Message) {
    if (message.type === 'action') {
      this.handlers.onAction(message.id, message.action, message.from);
      return;
    }
    if (message.to && message.to !== this.me.key) return;
    // 막 들어왔을 때 받은 모습은 그대로 따르고, 그 뒤로는 내가 맡은 캐릭터를 남이 바꾸지 못한다
    const states = message.to
      ? message.states
      : message.states.filter(({ id }) => !this.isMine(id));
    this.handlers.onState(states, message.lamps);
  }
}
