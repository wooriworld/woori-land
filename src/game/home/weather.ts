export interface Weather {
  kind: 'clear' | 'rain' | 'snow';
  /** 0: 안 내림, 1: 약함, 2: 보통, 3: 강함 */
  intensity: 0 | 1 | 2 | 3;
}

export const CLEAR: Weather = { kind: 'clear', intensity: 0 };

/** 서울의 현재 날씨. 가입 없이 비상업 용도로 무료 (https://open-meteo.com) */
const API_URL =
  'https://api.open-meteo.com/v1/forecast?latitude=37.57&longitude=126.98&current=weather_code';
const POLL_INTERVAL = 15 * 60_000;
const TIMEOUT = 10_000;
const KST_OFFSET = 9 * 3_600_000;

/** 비나 눈을 보여 줄 달 (여름, 겨울) */
const MONTHS: readonly number[] = [6, 7, 8, 12, 1, 2];

const isSeason = (now: number) => MONTHS.includes(new Date(now + KST_OFFSET).getUTCMonth() + 1);

/** WMO 날씨 코드별 세기. 여기 없는 코드(맑음, 흐림, 안개)는 아무것도 내리지 않는다 */
const RAIN: Record<number, 1 | 2 | 3> = {
  ...{ 51: 1, 53: 1, 55: 2, 56: 1, 57: 2 }, // 이슬비
  ...{ 61: 1, 63: 2, 65: 3, 66: 1, 67: 3 }, // 비
  ...{ 80: 1, 81: 2, 82: 3 }, // 소나기
  ...{ 95: 3, 96: 3, 99: 3 }, // 뇌우
};
const SNOW: Record<number, 1 | 2 | 3> = { 71: 1, 73: 2, 75: 3, 77: 1, 85: 1, 86: 3 };

function toWeather(code: unknown): Weather {
  if (typeof code !== 'number') return CLEAR;
  const rain = RAIN[code];
  if (rain) return { kind: 'rain', intensity: rain };
  const snow = SNOW[code];
  if (snow) return { kind: 'snow', intensity: snow };
  return CLEAR;
}

/** 여름과 겨울에만 서울 날씨를 주기적으로 확인한다. 확인하지 못하면 맑은 것으로 본다 */
export class SeoulWeather {
  current: Weather = CLEAR;
  private checkedAt = -Infinity;

  /** 씬의 update 에서 매 프레임 호출한다 */
  poll() {
    const now = Date.now();
    if (Math.abs(now - this.checkedAt) < POLL_INTERVAL) return;
    this.checkedAt = now;
    if (isSeason(now)) void this.check();
    else this.current = CLEAR;
  }

  private async check() {
    try {
      const response = await fetch(API_URL, { signal: AbortSignal.timeout(TIMEOUT) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = (await response.json()) as { current?: { weather_code?: unknown } };
      this.current = toWeather(data.current?.weather_code);
    } catch (error) {
      console.warn('서울 날씨를 확인하지 못했습니다', error);
      this.current = CLEAR;
    }
  }
}
