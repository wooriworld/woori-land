import { Navigator, type Area } from '../Navigator';
import { DOT } from '../PixelPen';
import { DOORS } from './doors';
import { MAP_HEIGHT, MAP_WIDTH } from './structure';

/** 참고 이미지 좌표 기준. 서로 맞닿은 영역끼리 걸어서 오갈 수 있다 */
const FLOORS: readonly Area[] = [
  [95, 380, 845, 1020], // 거실
  [780, 1020, 845, 1185], // 거실 - 주방 통로
  [710, 1185, 845, 1445], // 주방
  [845, 1095, 1010, 1560], // 복도
  [900, 380, 1675, 865], // 침실
  [1070, 1095, 1675, 1560], // 드레스룸
  [95, 1210, 515, 1410], // 욕실
  [900, 1770, 1675, 1880], // 베란다
  ...DOORS.map((door) => door.passage),
];

/** 가구가 바닥을 차지하는 영역 */
const OBSTACLES: readonly Area[] = [
  [95, 380, 335, 700], // 소파
  [95, 640, 320, 835], // 유리 선반
  [95, 885, 320, 1020], // 신발장
  [795, 380, 845, 590], // TV
  [1245, 380, 1675, 690], // 침대
  [1355, 775, 1665, 865], // 피아노
  [95, 1210, 250, 1295], // 변기
  [95, 1340, 150, 1410], // 샤워기
  [470, 1245, 515, 1400], // 수건걸이
  [830, 1385, 1010, 1560], // 냉장고
  [1070, 1190, 1170, 1280], // 전신 거울
  [1070, 1280, 1165, 1465], // 서랍장
  [1070, 1470, 1180, 1555], // 로봇 청소기
  [1495, 1095, 1675, 1560], // 옷장
  [900, 1770, 1105, 1880], // 베란다 선반
  [1540, 1770, 1675, 1880], // 세탁기
];

export const toDots = (area: Area) => area.map((v) => Math.round(v / DOT)) as unknown as Area;

export const createHomeNavigator = () =>
  new Navigator(
    Math.round(MAP_WIDTH / DOT),
    Math.round(MAP_HEIGHT / DOT),
    FLOORS.map(toDots),
    OBSTACLES.map(toDots),
  );
