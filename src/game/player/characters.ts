import { MAN, WOMAN, type Wardrobe } from './looks';

export interface Character {
  id: string;
  /** 이 캐릭터를 조종하는 사람. 링크에 ?user= 로 적으며, 소문자로 쓴다 */
  user: string;
  /** 처음 서 있는 곳. 참고 이미지 좌표 기준 */
  start: { x: number; y: number };
  looks: Wardrobe;
  /** 함께 잘 때 눕는 침대 자리. 0 은 화면 위쪽, 1 은 아래쪽 */
  bedSeat: number;
  /** 피아노를 칠 줄 아는지 */
  playsPiano: boolean;
  /** 소파에서 상대의 어깨에 기대는 쪽인지 */
  leans: boolean;
}

export const CHARACTERS: readonly Character[] = [
  {
    id: 'boy',
    user: 'michael',
    start: { x: 560, y: 700 },
    looks: MAN,
    bedSeat: 1,
    playsPiano: false,
    leans: false,
  },
  {
    id: 'girl',
    user: 'woori',
    start: { x: 1120, y: 620 },
    looks: WOMAN,
    bedSeat: 0,
    playsPiano: true,
    leans: true,
  },
];

/** user 가 조종하는 캐릭터. 없으면 undefined */
export const findCharacter = (user: string) =>
  CHARACTERS.find((character) => character.user === user.trim().toLowerCase());
