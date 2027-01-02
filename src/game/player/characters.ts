import { MAN, WOMAN } from './looks';
import type { Look } from './playerTexture';

export interface Character {
  /** accounts 테이블의 character 에 적는 이름 */
  id: string;
  /** 처음 서 있는 곳. 참고 이미지 좌표 기준 */
  start: { x: number; y: number };
  look: Look;
}

export const CHARACTERS: readonly Character[] = [
  {
    id: 'boy',
    start: { x: 560, y: 700 },
    look: MAN,
  },
  {
    id: 'girl',
    start: { x: 1120, y: 620 },
    look: WOMAN,
  },
];

/** 없으면 undefined */
export const findCharacter = (id: string) => CHARACTERS.find((character) => character.id === id);
