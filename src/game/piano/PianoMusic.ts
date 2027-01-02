import { Sound, type Scene } from 'phaser';
import { FIRST_STEP, STEP_SECONDS, STEPS, type Hand } from './furElise';

/** 전체 음량 */
const VOLUME = 0.3;
/** 화면이 잠깐 끊겨도 박자가 밀리지 않도록 미리 예약해 두는 시간 (초) */
const LOOKAHEAD = 0.25;
/** 건반을 누르고 있는 시간 (초) */
const PRESS_SECONDS = 0.11;
/** 연주를 멈출 때 소리가 잦아드는 시간 (초) */
const FADE_SECONDS = 0.35;
/** 배음의 세기. 첫 값은 기본음 */
const HARMONICS = [1, 0.45, 0.22, 0.14, 0.07, 0.04, 0.02];

interface Press {
  hand: Hand;
  time: number;
}

/** 음원 파일 없이 피아노 소리를 합성해 연주한다 */
export class PianoMusic {
  private readonly context: AudioContext | undefined;
  private readonly destination: AudioNode | undefined;
  private wave: PeriodicWave | undefined;
  /** 연주 중일 때만 있다 */
  private output: GainNode | undefined;
  private step = 0;
  private nextTime = 0;
  private presses: Press[] = [];
  /** 소리를 낼 수 없는 동안 손만 움직이며 연주한 시간 (초) */
  private silent = 0;

  constructor(scene: Scene) {
    // 웹 오디오를 쓸 수 없는 브라우저에서는 소리 없이 지나간다
    if (!(scene.sound instanceof Sound.WebAudioSoundManager)) return;
    this.context = scene.sound.context;
    this.destination = scene.sound.destination;
  }

  /** 매 프레임 호출한다. playing 이 바뀌면 처음부터 연주하거나 멈춘다 */
  update(playing: boolean, delta: number) {
    const { context } = this;
    // 화면을 한 번 누르기 전에는 브라우저가 소리를 막으므로 손만 움직인다
    if (context?.state !== 'running') {
      this.silent = playing ? this.silent + delta / 1000 : 0;
      if (context && !playing && this.output) this.stop(context);
      return;
    }
    this.silent = 0;
    if (playing && !this.output) this.start(context);
    if (!playing && this.output) this.stop(context);
    if (!this.output) return;

    const now = context.currentTime;
    // 화면이 가려져 있던 동안 밀린 음은 건너뛰고 이어서 친다
    if (this.nextTime < now) this.nextTime = now + 0.05;
    while (this.nextTime < now + LOOKAHEAD) {
      const { left, right } = STEPS[this.step]!;
      if (left) this.strike(context, this.output, 'left', left);
      if (right) this.strike(context, this.output, 'right', right);
      this.step = (this.step + 1) % STEPS.length;
      this.nextTime += STEP_SECONDS;
    }
    this.presses = this.presses.filter(({ time }) => time + PRESS_SECONDS > now);
  }

  /** 지금 그 손이 건반을 누르고 있는지 */
  isPressing(hand: Hand) {
    if (this.silent) {
      const step = (FIRST_STEP + Math.floor(this.silent / STEP_SECONDS)) % STEPS.length;
      return this.silent % STEP_SECONDS < PRESS_SECONDS && STEPS[step]![hand] !== undefined;
    }
    const now = this.context?.currentTime ?? 0;
    return this.presses.some((press) => press.hand === hand && press.time <= now);
  }

  private start(context: AudioContext) {
    this.wave ??= context.createPeriodicWave(
      new Float32Array(HARMONICS.length + 1),
      new Float32Array([0, ...HARMONICS]),
    );
    this.output = context.createGain();
    this.output.gain.value = VOLUME;
    this.output.connect(this.destination!);
    this.step = FIRST_STEP;
    this.nextTime = context.currentTime + 0.3;
  }

  private stop(context: AudioContext) {
    const output = this.output!;
    const now = context.currentTime;
    output.gain.setValueAtTime(VOLUME, now);
    output.gain.linearRampToValueAtTime(0, now + FADE_SECONDS);
    setTimeout(() => output.disconnect(), FADE_SECONDS * 1000 + 100);
    this.output = undefined;
    this.presses = [];
  }

  /** 세게 울렸다가 서서히 사라지는 음 하나. 높은 음일수록 빨리 사라진다 */
  private strike(context: AudioContext, output: GainNode, hand: Hand, frequency: number) {
    const time = this.nextTime;
    const length = Math.min(2.6, 1.9 * Math.sqrt(440 / frequency));
    const peak = hand === 'right' ? 0.5 : 0.36;

    const volume = context.createGain();
    volume.gain.setValueAtTime(0, time);
    volume.gain.linearRampToValueAtTime(peak, time + 0.006);
    volume.gain.exponentialRampToValueAtTime(peak * 0.4, time + 0.25);
    volume.gain.exponentialRampToValueAtTime(0.001, time + length);

    // 치는 순간은 밝고 곧 부드러워진다
    const tone = context.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.setValueAtTime(Math.min(9000, frequency * 9), time);
    tone.frequency.exponentialRampToValueAtTime(frequency * 2.5, time + length * 0.6);
    tone.connect(volume).connect(output);

    // 조금 어긋난 두 줄이 함께 울려 소리가 도톰해진다
    for (const detune of [-2, 2]) {
      const string = context.createOscillator();
      string.setPeriodicWave(this.wave!);
      string.frequency.value = frequency;
      string.detune.value = detune;
      string.connect(tone);
      string.start(time);
      string.stop(time + length);
    }
    this.presses.push({ hand, time });
  }
}
