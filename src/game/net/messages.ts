import type { Position } from '../Navigator';
import type { Direction } from '../player/Player';
import type { Outfit } from '../player/looks';
import type { EmbraceStyle } from '../player/playerTexture';

/** 캐릭터가 하는 일. 모두의 화면에서 같은 일을 하도록 그대로 주고받는다. 좌표는 도트 단위 */
export type Action =
  | { kind: 'walk'; to: Position; facing?: Direction }
  /** seat 는 가구의 몇 번째 자리인지. together 면 상대와 함께 자는 중이다 */
  | { kind: 'rest'; furniture: string; seat: number; together?: boolean }
  /** 상대와 함께 침대로 가서 잔다 */
  | { kind: 'sleep'; partner: string }
  | { kind: 'switch'; lamp: string; on: boolean }
  /** 피아노 옆에 가서 연주를 듣는다 */
  | { kind: 'listen' }
  /** 옷장에 가서 갈아입는다 */
  | { kind: 'dress'; outfit: Outfit }
  /** spots 는 다가가는 캐릭터와 상대가 마주 설 자리 */
  | {
      kind: 'embrace';
      style: EmbraceStyle;
      partner: string;
      spots: readonly [Position, Position];
    };

export interface ResidentState {
  id: string;
  x: number;
  y: number;
  moving: boolean;
  outfit: Outfit;
  /** 마지막으로 시작한 일과 그 번호. 번호가 같으면 같은 일을 하고 있는 것이다 */
  action: Action | null;
  turn: string;
}

export type Message =
  | { type: 'action'; id: string; action: Action; from: ResidentState }
  | {
      type: 'state';
      states: ResidentState[];
      /** 켜져 있는 등의 이름. 대표로 알리는 사람만 보낸다 */
      lamps?: string[];
      /** 새로 들어온 한 사람에게만 보낼 때 그 사람의 키 */
      to?: string;
    };
