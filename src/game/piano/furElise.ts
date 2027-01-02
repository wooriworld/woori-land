/** 한 마디를 16분음표 6칸으로 나눈 악보. '-' 는 새로 치는 음이 없는 칸 */
type Bar = readonly [right: string, left: string];

/** 16분음표 하나의 길이 (초) */
export const STEP_SECONDS = 0.2;

/** 못갖춘마디를 빼고 첫 마디부터 일곱 마디. 되풀이될 때마다 마지막 마디만 달라진다 */
const THEME: readonly Bar[] = [
  ['E5 D#5 E5 B4 D5 C5', '- - - - - -'],
  ['A4 - - C4 E4 A4', 'A2 E3 A3 - - -'],
  ['B4 - - E4 G#4 B4', 'E2 E3 G#3 - - -'],
  ['C5 - - E4 E5 D#5', 'A2 E3 A3 - - -'],
  ['E5 D#5 E5 B4 D5 C5', '- - - - - -'],
  ['A4 - - C4 E4 A4', 'A2 E3 A3 - - -'],
  ['B4 - - E4 C5 B4', 'E2 E3 G#3 - - -'],
];
/** 주제의 처음으로 되돌아가는 마디 */
const AGAIN: Bar = ['A4 - - - E5 D#5', 'A2 E3 A3 - - -'];
const TO_MIDDLE: Bar = ['A4 - - B4 C5 D5', 'A2 E3 A3 - - -'];
const MIDDLE: readonly Bar[] = [
  ['E5 - - G4 F5 E5', 'C3 G3 C4 - - -'],
  ['D5 - - F4 E5 D5', 'G2 G3 B3 - - -'],
  ['C5 - - E4 D5 C5', 'A2 E3 A3 - - -'],
  ['B4 - - E4 E5 -', 'E2 E3 E4 - - -'],
  ['- E5 E6 - - D#5', '- - - - - -'],
  ['E5 - - D#5 E5 D#5', '- - - - - -'],
];

/** 베토벤 「엘리제를 위하여」 앞부분. 끝나면 처음으로 이어진다 */
const BARS = [...THEME, AGAIN, ...THEME, TO_MIDDLE, ...MIDDLE, ...THEME, AGAIN];

const SEMITONES: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** 음이름(C#4)을 주파수로 바꾼다 */
function toFrequency(name: string) {
  const sharp = name.includes('#') ? 1 : 0;
  const midi = 12 * (Number(name.at(-1)) + 1) + SEMITONES[name[0]!]! + sharp;
  return 440 * 2 ** ((midi - 69) / 12);
}

const parse = (notes: string) =>
  notes.split(' ').map((name) => (name === '-' ? undefined : toFrequency(name)));

export type Hand = 'left' | 'right';

/** 칸마다 각 손이 치는 음의 주파수 */
export const STEPS: readonly Partial<Record<Hand, number>>[] = [
  ...BARS.flatMap(([right, left]) => {
    const lefts = parse(left);
    return parse(right).map((frequency, i) => ({
      ...(frequency && { right: frequency }),
      ...(lefts[i] && { left: lefts[i] }),
    }));
  }),
];

/** 처음 연주를 시작하는 칸. 마지막 마디 끝의 두 음이 첫 마디를 이끈다 */
export const FIRST_STEP = STEPS.length - 2;
