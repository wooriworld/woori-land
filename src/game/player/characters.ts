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
    look: {
      hair: '#744632',
      hairLight: '#94604a',
      shirt: '#5f94c9',
      shirtDark: '#4673a6',
      legs: '#565d7c',
      shoes: '#8a4f35',
    },
  },
  {
    id: 'girl',
    start: { x: 1120, y: 620 },
    look: {
      hair: '#7a4a30',
      hairLight: '#a06b48',
      longHair: true,
      shirt: '#f0a3ad',
      shirtDark: '#d9808f',
      skirt: '#c9627a',
      legs: '#f8d6b4',
      shoes: '#a8455a',
    },
  },
];

/** 없으면 undefined */
export const findCharacter = (id: string) => CHARACTERS.find((character) => character.id === id);
