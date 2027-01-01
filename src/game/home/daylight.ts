export type Rgb = readonly [r: number, g: number, b: number];

export interface Daylight {
  skyTop: Rgb;
  skyBottom: Rgb;
  /** 집 전체에 곱해지는 빛의 색. 흰색이면 원래 색 그대로 */
  ambient: Rgb;
  /** 유리창 반사광의 세기 (0~1) */
  shine: number;
  /** 별과 달이 보이는 정도 (0~1) */
  stars: number;
}

const SEOUL = { latitude: 37.57, longitude: 126.98 };
const RAD = Math.PI / 180;
const DAY_MS = 86_400_000;

/** 해의 높이(도)에 따른 빛. 낮은 순서대로 두고 사이 값은 섞어서 쓴다 */
const STOPS: readonly (Daylight & { altitude: number })[] = [
  {
    // 밤
    altitude: -14,
    skyTop: [39, 51, 107],
    skyBottom: [58, 74, 134],
    ambient: [111, 120, 180],
    shine: 0.1,
    stars: 1,
  },
  {
    // 어스름
    altitude: -7,
    skyTop: [74, 77, 146],
    skyBottom: [168, 116, 159],
    ambient: [146, 141, 190],
    shine: 0.2,
    stars: 0.4,
  },
  {
    // 해가 뜨고 질 때
    altitude: -1,
    skyTop: [127, 143, 201],
    skyBottom: [247, 162, 107],
    ambient: [222, 184, 174],
    shine: 0.4,
    stars: 0,
  },
  {
    // 낮은 햇살
    altitude: 5,
    skyTop: [148, 192, 224],
    skyBottom: [251, 214, 164],
    ambient: [252, 230, 204],
    shine: 0.55,
    stars: 0,
  },
  {
    // 낮
    altitude: 12,
    skyTop: [163, 211, 228],
    skyBottom: [163, 211, 228],
    ambient: [255, 255, 255],
    shine: 0.6,
    stars: 0,
  },
];

/** 서울에서 본 해의 높이(도). 보는 사람의 시간대와 무관하게 시각(UTC)만으로 구한다 */
export function sunAltitude(now: number) {
  const date = new Date(now);
  const dayOfYear = (now - Date.UTC(date.getUTCFullYear(), 0, 1)) / DAY_MS + 1;
  const season = (2 * Math.PI * (dayOfYear - 81)) / 365;
  const declination = 23.44 * Math.sin(season) * RAD;
  // 지구 공전 때문에 생기는 남중 시각의 오차 (분)
  const equationOfTime =
    9.87 * Math.sin(2 * season) - 7.53 * Math.cos(season) - 1.5 * Math.sin(season);
  const solarHour = (now % DAY_MS) / 3_600_000 + SEOUL.longitude / 15 + equationOfTime / 60;
  const hourAngle = (solarHour - 12) * 15 * RAD;
  const latitude = SEOUL.latitude * RAD;
  return (
    Math.asin(
      Math.sin(latitude) * Math.sin(declination) +
        Math.cos(latitude) * Math.cos(declination) * Math.cos(hourAngle),
    ) / RAD
  );
}

export const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export const mixColor = (a: Rgb, b: Rgb, t: number): Rgb => [
  Math.round(mix(a[0], b[0], t)),
  Math.round(mix(a[1], b[1], t)),
  Math.round(mix(a[2], b[2], t)),
];

export function getDaylight(now: number): Daylight {
  const altitude = sunAltitude(now);
  const upper = STOPS.findIndex((stop) => altitude < stop.altitude);
  if (upper === 0) return STOPS[0]!;
  if (upper < 0) return STOPS[STOPS.length - 1]!;

  const a = STOPS[upper - 1]!;
  const b = STOPS[upper]!;
  const t = (altitude - a.altitude) / (b.altitude - a.altitude);
  return {
    skyTop: mixColor(a.skyTop, b.skyTop, t),
    skyBottom: mixColor(a.skyBottom, b.skyBottom, t),
    ambient: mixColor(a.ambient, b.ambient, t),
    shine: mix(a.shine, b.shine, t),
    stars: mix(a.stars, b.stars, t),
  };
}

/** 비나 눈이 올 때의 빛. 하늘은 잿빛이 되고 별과 달이 가려진다 */
export function overcast(light: Daylight, kind: 'rain' | 'snow'): Daylight {
  // 눈 오는 하늘은 비 오는 하늘보다 밝다
  const brightness = kind === 'snow' ? 0.9 : 0.76;
  const gray = (color: Rgb, amount: number, scale: number) => {
    const level = ((color[0] + color[1] + color[2]) / 3) * scale;
    return mixColor(color, [level * 0.95, level, level * 1.06], amount);
  };
  return {
    skyTop: gray(light.skyTop, 0.85, brightness * 0.92),
    skyBottom: gray(light.skyBottom, 0.85, brightness),
    ambient: gray(light.ambient, 0.8, kind === 'snow' ? 0.93 : 0.84),
    shine: light.shine * 0.5,
    stars: 0,
  };
}
