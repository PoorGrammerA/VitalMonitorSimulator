import {
  AlarmLevel,
  AudioSettings,
  EvaluatedVitals,
  SoundProfileId,
  ThemeId,
} from '../types/vital';

export type ResolvedSoundProfile = Exclude<SoundProfileId, 'auto'>;

export interface SoundProfileMeta {
  id: SoundProfileId;
  label: string;
  labelEn: string;
  description: string;
  descriptionEn: string;
}

export const SOUND_PROFILE_LIST: SoundProfileMeta[] = [
  {
    id: 'auto',
    label: '테마 자동 연동 (권장)',
    labelEn: 'Auto-match Monitor Theme (Recommended)',
    description: '현재 선택한 모니터/워치 테마에 맞는 실제 장비 사운드를 자동 적용',
    descriptionEn: 'Automatically selects the real-device sound matching the active monitor or watch theme',
  },
  {
    id: 'philips_iso',
    label: 'Philips MP70 (ISO / IEC · 실측)',
    labelEn: 'Philips MP70 (ISO / IEC · Measured)',
    description:
      '실측 MP70 ISO — 긴급 480·960·1440·2400Hz 5+5연타 · 주의 360·720·1440Hz 3연타 · 기술 240·480·720Hz 2연타',
    descriptionEn:
      'Measured MP70 ISO — High 480/960/1440/2400Hz 5+5 burst · Med 360/720/1440Hz 3-beep · Tech 240/480/720Hz 2-beep',
  },
  {
    id: 'philips_classic',
    label: 'Philips MP70 (Traditional · 실측)',
    labelEn: 'Philips MP70 (Traditional · Measured)',
    description:
      '실측 MP70 전통음 — 긴급 2880Hz(1초 반복) · 주의 480·1440·2400Hz 860ms 긴 차임(2초 반복) · 기술 240·480Hz',
    descriptionEn:
      'Measured MP70 Traditional — High 2880Hz (1s cycle) · Med 480/1440/2400Hz 860ms chime · Tech 240/480Hz',
  },
  {
    id: 'siemens_drager',
    label: 'Siemens SC 7000 (Infinity · 실측)',
    labelEn: 'Siemens SC 7000 (Infinity · Measured)',
    description:
      '실측 SC 7000 — 긴급 990↔495Hz 교대음 · 주의 990Hz · 안내 500Hz · 특유의 783Hz+1960Hz QRS 맥박음',
    descriptionEn:
      'Measured SC 7000 — High 990↔495Hz warble · Med 990Hz · Low 500Hz · signature 783+1960Hz QRS beep',
  },
  {
    id: 'nihon_kohden',
    label: 'Nihon Kohden LifeScope (NK1 · 실측)',
    labelEn: 'Nihon Kohden LifeScope (NK1 · Measured)',
    description:
      '실측 LifeScope TS NK1 — 긴급 938~1147Hz 600ms 트릴(1초 반복) · 주의 916Hz 순음 차임(1초 반복)',
    descriptionEn:
      'Measured LifeScope TS NK1 — High 938–1147Hz 600ms trill (1s cycle) · Med 916Hz pure-tone chime',
  },
  {
    id: 'nihon_kohden_nk2',
    label: 'Nihon Kohden LifeScope (NK2 · 실측)',
    labelEn: 'Nihon Kohden LifeScope (NK2 · Measured)',
    description:
      '실측 LifeScope TS NK2 — 긴급 1273+2544Hz(0.72초 반복) · 주의 869Hz "핍-피입" 2연타 · 안내 728+2183Hz',
    descriptionEn:
      'Measured LifeScope TS NK2 — High 1273+2544Hz (0.72s cycle) · Med 869Hz double pip · Low 728+2183Hz',
  },
  {
    id: 'iec_standard',
    label: 'IEC 60601-1-8 표준 (LifeScope 실측 멜로디)',
    labelEn: 'IEC 60601-1-8 Standard (Measured Melody)',
    description:
      '실측 LifeScope TS IEC — 심장(C-E-G-G-C 고배음)·산소(C-B-A-G-F) 공식 국제표준 멜로디 알람',
    descriptionEn:
      'Measured LifeScope TS IEC — Official international cardiac (C-E-G-G-C) & oxygenation (C-B-A-G-F) melodies',
  },
  {
    id: 'ge_carescape',
    label: 'GE (CARESCAPE / Datex)',
    labelEn: 'GE (CARESCAPE / Datex)',
    description: '따뜻한 배음의 GE 5+5 긴급 버스트와 부드러운 3연타 주의 알람',
    descriptionEn: 'Warm harmonic GE 5+5 high-priority burst with mellow 3-beep medium alarm',
  },
  {
    id: 'zoll_ems',
    label: 'ZOLL / 구급차 제세동기',
    labelEn: 'ZOLL / EMS Defibrillator',
    description: '야외 시인성·청인성 특화 — 강한 피에조 톤 QRS 핍음 및 현장 긴급 버저',
    descriptionEn: 'Field-ready high-audibility piezo QRS pip and urgent EMS buzzer',
  },
  {
    id: 'smartwatch',
    label: '스마트워치 헬스 알림',
    labelEn: 'Smartwatch Health Alerts',
    description: '부드러운 웨어러블 맥박 탭음 및 긴급 SOS 벨 핑 사운드',
    descriptionEn: 'Subtle wearable haptic-style pulse tap and emergency SOS ping',
  },
];

const THEME_TO_SOUND_MAP: Record<ThemeId, ResolvedSoundProfile> = {
  medivue: 'philips_iso',
  pulsescope: 'nihon_kohden_nk2',
  sirevue: 'siemens_drager',
  careview: 'ge_carescape',
  vitalwave: 'iec_standard',
  rescuepulse: 'zoll_ems',
  watch_round: 'smartwatch',
  watch_square: 'smartwatch',
};

type AlarmCategoryHint = 'cardiac' | 'oxygen' | 'general';

export class MonitorAudioEngine {
  private ctx: AudioContext | null = null;
  private pulseGain: GainNode | null = null;
  private alarmGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private mixBus: GainNode | null = null;
  private speakerGain: GainNode | null = null;
  private recordDest: MediaStreamAudioDestinationNode | null = null;
  private recordGain: GainNode | null = null;

  private settings: AudioSettings | null = null;
  private activeThemeId: ThemeId = 'medivue';
  private audioPaused = false;
  private alarmCooldown = 0;
  private lastAlarmLevel: AlarmLevel = 'NONE';
  private lastShockTriggeredKey = '';
  private stateListeners = new Set<(running: boolean) => void>();

  // Continuous sound nodes for defib charge, NIBP cuff pump, and optional classic flatline
  private chargeOsc: OscillatorNode | null = null;
  private chargeGain: GainNode | null = null;
  private pumpOsc: OscillatorNode | null = null;
  private pumpGain: GainNode | null = null;
  private flatlineOsc: OscillatorNode | null = null;
  private flatlineGain: GainNode | null = null;

  public setActiveTheme(themeId: ThemeId): void {
    this.activeThemeId = themeId;
  }

  public setAudioPaused(paused: boolean): void {
    if (this.audioPaused === paused) return;
    this.audioPaused = paused;
    if (paused) {
      this.updateFlatlineTone(false);
    } else {
      this.alarmCooldown = 0.05;
    }
  }

  public getResolvedProfile(): ResolvedSoundProfile {
    const selected = this.settings?.soundProfile ?? 'auto';
    if (selected === 'auto') {
      return THEME_TO_SOUND_MAP[this.activeThemeId] ?? 'philips_iso';
    }
    return selected;
  }

  public isRunning(): boolean {
    return this.ctx?.state === 'running';
  }

  public subscribeState(cb: (running: boolean) => void): () => void {
    this.stateListeners.add(cb);
    cb(this.isRunning());
    return () => {
      this.stateListeners.delete(cb);
    };
  }

  private notifyState(): void {
    const running = this.isRunning();
    for (const cb of this.stateListeners) {
      cb(running);
    }
  }

  public ensureInitialized(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;

      this.ctx = new AudioCtx();
      this.ctx.onstatechange = () => {
        this.notifyState();
      };
      this.pulseGain = this.ctx.createGain();
      this.alarmGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.mixBus = this.ctx.createGain();
      this.speakerGain = this.ctx.createGain();
      this.recordGain = this.ctx.createGain();
      this.recordDest = this.ctx.createMediaStreamDestination();

      this.pulseGain.connect(this.mixBus);
      this.alarmGain.connect(this.mixBus);
      this.sfxGain.connect(this.mixBus);

      this.mixBus.connect(this.speakerGain);
      this.speakerGain.connect(this.ctx.destination);

      this.mixBus.connect(this.recordGain);
      this.recordGain.connect(this.recordDest);

      if (this.settings) {
        this.applySettings(this.settings);
      }
      this.notifyState();
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().then(() => this.notifyState()).catch(() => {});
    }
    return this.ctx;
  }

  public getRecordingAudioTrack(): MediaStreamTrack | null {
    this.ensureInitialized();
    const tracks = this.recordDest?.stream.getAudioTracks();
    return tracks && tracks.length > 0 ? tracks[0] : null;
  }

  public applySettings(settings: AudioSettings): void {
    this.settings = settings;
    if (
      !this.ctx ||
      !this.pulseGain ||
      !this.alarmGain ||
      !this.sfxGain ||
      !this.speakerGain ||
      !this.recordGain
    ) {
      return;
    }
    const now = this.ctx.currentTime;
    const master = settings.masterMuted ? 0 : settings.masterVolume;

    this.pulseGain.gain.setTargetAtTime(
      settings.pulseMuted ? 0 : settings.pulseVolume * 0.28,
      now,
      0.02
    );
    this.alarmGain.gain.setTargetAtTime(
      settings.alarmMuted ? 0 : settings.alarmVolume * 0.24,
      now,
      0.02
    );
    this.sfxGain.gain.setTargetAtTime(
      settings.sfxMuted ? 0 : settings.sfxVolume * 0.3,
      now,
      0.02
    );
    this.speakerGain.gain.setTargetAtTime(master, now, 0.02);
    this.recordGain.gain.setTargetAtTime(
      settings.includeAudioInRecording ? settings.masterVolume : 0,
      now,
      0.02
    );
  }

  public previewSound(kind: 'pulse' | 'low' | 'medium' | 'high'): void {
    this.ensureInitialized();
    if (!this.ctx) return;
    const run = () => {
      if (kind === 'pulse') {
        this.triggerPulseBeep(98);
      } else if (kind === 'low') {
        this.playProfileAlarm('LOW', 'general');
      } else if (kind === 'medium') {
        this.playProfileAlarm('MEDIUM', 'oxygen');
      } else {
        this.playProfileAlarm('HIGH', 'cardiac');
      }
    };
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().then(run).catch(() => {});
    } else {
      run();
    }
  }

  /**
   * Brand-accurate SpO2 Variable-Pitch Pulse Tone (with real FFT-measured Siemens SC 7000 timbre!)
   */
  public triggerPulseBeep(spo2: number | null): void {
    if (!this.ctx || !this.pulseGain || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const profile = this.getResolvedProfile();
    const s = spo2 !== null ? Math.max(60, Math.min(100, spo2)) : 98;
    const drop = 100 - s;

    if (profile === 'smartwatch') {
      const baseFreq = 520 * Math.pow(0.985, drop);
      this.playAdditivePulse(this.pulseGain, {
        freq: baseFreq,
        start: now,
        duration: 0.055,
        attack: 0.004,
        release: 0.032,
        amp: 0.55,
        harmonics: [
          { ratio: 1, gain: 1.0, type: 'sine' },
          { ratio: 2.0, gain: 0.14, type: 'sine' },
        ],
      });
      return;
    }

    if (profile === 'siemens_drager') {
      // FFT-measured Siemens SC 7000 QRS pulse beep (HR83.wav):
      // 783.3 Hz (1.00) + 1959.5 Hz (~2.50x, 0.26) + 4705 Hz (~6.0x, 0.09), 260ms bell-like decay!
      const baseFreq = 783.3 * Math.pow(0.98, drop);
      this.playExactPartials(this.pulseGain, {
        start: now,
        duration: 0.24,
        attack: 0.005,
        decayMode: 'exp',
        amp: 0.72,
        partials: [
          { freq: baseFreq, gain: 1.0, type: 'sine' },
          { freq: baseFreq * 2.5016, gain: 0.26, type: 'sine' },
          { freq: baseFreq * 6.006, gain: 0.09, type: 'sine' },
        ],
      });
      return;
    }

    if (profile === 'nihon_kohden' || profile === 'nihon_kohden_nk2') {
      // Nihon Kohden SpO2-2 crisp 1%-step electronic ward "pip"
      const freq = 920 * Math.pow(0.972, drop);
      this.playAdditivePulse(this.pulseGain, {
        freq,
        start: now,
        duration: 0.058,
        attack: 0.003,
        release: 0.014,
        amp: 0.82,
        harmonics: [
          { ratio: 1, gain: 1.0, type: 'triangle' },
          { ratio: 3, gain: 0.16, type: 'sine' },
        ],
        lowpassHz: 2900,
      });
      return;
    }

    if (profile === 'zoll_ems') {
      const freq = 1180 * Math.pow(0.978, drop);
      this.playAdditivePulse(this.pulseGain, {
        freq,
        start: now,
        duration: 0.046,
        attack: 0.002,
        release: 0.012,
        amp: 0.88,
        harmonics: [
          { ratio: 1, gain: 1.0, type: 'square' },
          { ratio: 2, gain: 0.25, type: 'sine' },
        ],
        lowpassHz: 3600,
      });
      return;
    }

    if (profile === 'ge_carescape') {
      const freq = 760 * Math.pow(0.979, drop);
      this.playAdditivePulse(this.pulseGain, {
        freq,
        start: now,
        duration: 0.075,
        attack: 0.006,
        release: 0.024,
        amp: 0.85,
        harmonics: [
          { ratio: 1, gain: 1.0, type: 'sine' },
          { ratio: 2, gain: 0.12, type: 'sine' },
        ],
      });
      return;
    }

    // Philips IntelliVue FAST-SpO2 / IEC clean resonant hospital tone
    const freq =
      profile === 'philips_iso' || profile === 'philips_classic'
        ? 860 * Math.pow(0.976, drop)
        : 680 * Math.pow(0.978, drop);
    this.playAdditivePulse(this.pulseGain, {
      freq,
      start: now,
      duration: 0.072,
      attack: 0.005,
      release: 0.022,
      amp: 0.86,
      harmonics: [
        { ratio: 1, gain: 1.0, type: 'sine' },
        { ratio: 2, gain: 0.14, type: 'sine' },
      ],
    });
  }

  public update(vitals: EvaluatedVitals, isPlaying: boolean, dt: number): void {
    if (!isPlaying) {
      this.stopContinuousSfx();
      return;
    }
    if (!this.ctx || this.ctx.state !== 'running') return;

    const wantFlatline =
      !this.audioPaused &&
      Boolean(this.settings?.asystoleFlatlineTone) &&
      vitals.rhythm === 'ASYSTOLE' &&
      !vitals.artifacts.ecgLeadOff &&
      !vitals.artifacts.adenosinePause;
    this.updateFlatlineTone(wantFlatline);

    const level = vitals.highestAlarmLevel;
    if (level !== this.lastAlarmLevel) {
      this.lastAlarmLevel = level;
      this.alarmCooldown = level === 'NONE' ? 0 : 0.05;
    }

    if (!this.audioPaused && level !== 'NONE' && !wantFlatline) {
      this.alarmCooldown -= dt;
      if (this.alarmCooldown <= 0) {
        const category = this.inferAlarmCategory(vitals);
        const nextInterval = this.playProfileAlarm(level, category);
        this.alarmCooldown = nextInterval;
      }
    }

    if (vitals.chargingProgress !== null && vitals.chargingProgress < 0.99) {
      this.updateDefibCharge(vitals.chargingProgress);
    } else {
      this.stopDefibCharge();
    }

    if (vitals.shockElapsedSec !== null && vitals.shockElapsedSec < 0.15) {
      const key = `${vitals.stageIndex}-${Math.floor(
        vitals.timeSec - vitals.shockElapsedSec
      )}`;
      if (key !== this.lastShockTriggeredKey) {
        this.lastShockTriggeredKey = key;
        this.playDefibShock();
      }
    }

    if (vitals.nibpMeasuring && vitals.nibpCuffPressure > 10) {
      this.updateNibpPump(true);
    } else {
      this.updateNibpPump(false);
    }
  }

  public reset(): void {
    this.alarmCooldown = 0.2;
    this.lastAlarmLevel = 'NONE';
    this.lastShockTriggeredKey = '';
    this.stopContinuousSfx();
  }

  public stopContinuousSfx(): void {
    this.stopDefibCharge();
    this.updateNibpPump(false);
    this.updateFlatlineTone(false);
  }

  private inferAlarmCategory(vitals: EvaluatedVitals): AlarmCategoryHint {
    const top = vitals.alarms[0];
    if (!top) return 'general';
    const m = top.messageEn.toUpperCase();
    if (
      m.includes('SPO2') ||
      m.includes('DESAT') ||
      m.includes('APNEA') ||
      m.includes('ETCO2') ||
      m.includes('TUBE')
    ) {
      return 'oxygen';
    }
    if (
      m.includes('V-FIB') ||
      m.includes('V-TACH') ||
      m.includes('TORSADES') ||
      m.includes('ASYSTOLE') ||
      m.includes('AGONAL') ||
      m.includes('PACER') ||
      m.includes('BLOCK') ||
      m.includes('ALTERNANS') ||
      m.includes('HR') ||
      m.includes('TACHY') ||
      m.includes('BRADY') ||
      m.includes('PEA') ||
      m.includes('ABP') ||
      m.includes('ST')
    ) {
      return 'cardiac';
    }
    return 'general';
  }

  /**
   * Plays FFT-calibrated brand-accurate alarm bursts and returns repetition interval (seconds)
   */
  private playProfileAlarm(
    level: AlarmLevel,
    category: AlarmCategoryHint
  ): number {
    if (!this.ctx || !this.alarmGain) return 3.0;
    const now = this.ctx.currentTime;
    const profile = this.getResolvedProfile();

    // =========================================================================
    // 1) Philips IntelliVue MP70 — ISO / IEC Mode (Exact FFT measured!)
    // =========================================================================
    if (profile === 'philips_iso') {
      if (level === 'HIGH') {
        // Measured MP70 ISO_APNEA.wav:
        // Exact harmonics of 480 Hz: 480(0.18), 960(0.75), 1440(1.00), 1920(0.10), 2400(0.45)
        // Exact 5+5 timing: [0, 215, 430, 850, 1065ms] + repeat at +2050ms, dur=165ms
        const offsets = [0, 0.215, 0.43, 0.85, 1.065];
        for (let rep = 0; rep < 2; rep++) {
          const base = now + rep * 2.05;
          for (const off of offsets) {
            this.playExactPartials(this.alarmGain, {
              start: base + off,
              duration: 0.165,
              attack: 0.008,
              decayMode: 'soft-exp',
              amp: 0.65,
              partials: [
                { freq: 480.5, gain: 0.18, type: 'sine' },
                { freq: 960.9, gain: 0.75, type: 'sine' },
                { freq: 1440.0, gain: 1.0, type: 'sine' },
                { freq: 1919.1, gain: 0.1, type: 'sine' },
                { freq: 2401.0, gain: 0.45, type: 'sine' },
              ],
            });
          }
        }
        return 5.4;
      }
      if (level === 'MEDIUM') {
        // Measured MP70 ISO_RR.wav:
        // Exact harmonics of 360 Hz: 360(0.22), 720(1.00), 1080(0.12), 1440(0.35)
        // 3 pulses: dur=254ms, ioi=304ms
        for (let i = 0; i < 3; i++) {
          this.playExactPartials(this.alarmGain, {
            start: now + i * 0.304,
            duration: 0.254,
            attack: 0.01,
            decayMode: 'soft-exp',
            amp: 0.68,
            partials: [
              { freq: 360.7, gain: 0.22, type: 'sine' },
              { freq: 721.4, gain: 1.0, type: 'sine' },
              { freq: 1079.4, gain: 0.12, type: 'sine' },
              { freq: 1440.0, gain: 0.35, type: 'sine' },
            ],
          });
        }
        return 6.2;
      }
      // Measured MP70 ISO INOP (LL_LEAD_OFF / CANNOT_ANALYZE_ECG / NOISY_SIGN):
      // Exact harmonics of 240 Hz: 240(0.42), 480(1.00), 720(0.30), 960(0.09)
      // 2 pulses: dur=265ms, ioi=430ms
      for (let i = 0; i < 2; i++) {
        this.playExactPartials(this.alarmGain, {
          start: now + i * 0.43,
          duration: 0.265,
          attack: 0.01,
          decayMode: 'flat',
          amp: 0.56,
          partials: [
            { freq: 239.6, gain: 0.42, type: 'sine' },
            { freq: 479.1, gain: 1.0, type: 'sine' },
            { freq: 721.4, gain: 0.3, type: 'sine' },
            { freq: 960.9, gain: 0.09, type: 'sine' },
          ],
        });
      }
      return 5.5;
    }

    // =========================================================================
    // 2) Philips IntelliVue MP70 — Traditional Mode (Exact FFT measured!)
    // =========================================================================
    if (profile === 'philips_classic') {
      if (level === 'HIGH') {
        // Measured MP70 TRADITIONAL_APNEA.wav:
        // Sharp 2880 Hz (1.00) + 960 Hz (0.08), dur=305ms flat beep, ioi=1024ms!
        this.playExactPartials(this.alarmGain, {
          start: now,
          duration: 0.305,
          attack: 0.008,
          decayMode: 'flat',
          amp: 0.62,
          partials: [
            { freq: 960.9, gain: 0.08, type: 'sine' },
            { freq: 2880.1, gain: 1.0, type: 'sine' },
          ],
        });
        return 1.024;
      }
      if (level === 'MEDIUM') {
        // Measured MP70 TRADITIONAL_RR.wav:
        // Iconic 860ms decaying bell chime: 480(0.17) + 1440(0.86) + 2401(1.00), ioi=2050ms!
        this.playExactPartials(this.alarmGain, {
          start: now,
          duration: 0.86,
          attack: 0.012,
          decayMode: 'exp',
          amp: 0.58,
          partials: [
            { freq: 480.5, gain: 0.17, type: 'sine' },
            { freq: 1440.7, gain: 0.86, type: 'sine' },
            { freq: 2401.0, gain: 1.0, type: 'sine' },
          ],
        });
        return 2.05;
      }
      // Technical INOP: 240(0.42) + 480(1.00) + 720(0.30) single chime every 2.05s
      this.playExactPartials(this.alarmGain, {
        start: now,
        duration: 0.265,
        attack: 0.01,
        decayMode: 'flat',
        amp: 0.55,
        partials: [
          { freq: 239.6, gain: 0.42, type: 'sine' },
          { freq: 479.1, gain: 1.0, type: 'sine' },
          { freq: 721.4, gain: 0.3, type: 'sine' },
        ],
      });
      return 2.05;
    }

    // =========================================================================
    // 3) Siemens SC 7000 (Infinity) — Exact FFT measured from Siemens_SC_7000.mp4!
    // =========================================================================
    if (profile === 'siemens_drager') {
      if (level === 'HIGH') {
        // Measured SC 7000 t=10.5..14.5s: Iconic alternating 990Hz (500ms) <-> 495Hz (500ms)!
        const seq = [
          { freq: 990.5, start: 0, dur: 0.49 },
          { freq: 495.3, start: 0.5, dur: 0.49 },
          { freq: 990.5, start: 1.0, dur: 0.49 },
          { freq: 495.3, start: 1.5, dur: 0.49 },
        ];
        for (const step of seq) {
          this.playExactPartials(this.alarmGain, {
            start: now + step.start,
            duration: step.dur,
            attack: 0.01,
            decayMode: 'flat',
            amp: 0.72,
            partials: [
              { freq: step.freq, gain: 1.0, type: 'sine' },
              { freq: step.freq * 2, gain: 0.06, type: 'sine' },
            ],
          });
        }
        return 2.0;
      }
      if (level === 'MEDIUM') {
        // Measured SC 7000 t=3.2..6.1s: Clean 990Hz urgent tone bursts
        for (let i = 0; i < 2; i++) {
          this.playExactPartials(this.alarmGain, {
            start: now + i * 0.45,
            duration: 0.32,
            attack: 0.01,
            decayMode: 'flat',
            amp: 0.65,
            partials: [
              { freq: 990.5, gain: 1.0, type: 'sine' },
              { freq: 1981.0, gain: 0.06, type: 'sine' },
            ],
          });
        }
        return 2.8;
      }
      // Measured SC 7000 advisory: soft 500Hz tone
      this.playExactPartials(this.alarmGain, {
        start: now,
        duration: 0.3,
        attack: 0.012,
        decayMode: 'soft-exp',
        amp: 0.55,
        partials: [{ freq: 498.0, gain: 1.0, type: 'sine' }],
      });
      return 4.5;
    }

    // =========================================================================
    // 4) Nihon Kohden LifeScope TS — NK1 Mode (Exact FFT measured!)
    // =========================================================================
    if (profile === 'nihon_kohden') {
      if (level === 'HIGH') {
        // Measured NK1_CRISIS: 600ms warble/FM trill centered around 1040-1147Hz + 938Hz sidebands, ioi=1000ms!
        this.playFmWarblePulse(this.alarmGain, {
          start: now,
          duration: 0.6,
          carrierHz: 1045,
          modRateHz: 69.5, // exact measured sideband spacing (1146.6 - 1078 - 1008 - 938 - 869)
          modDepthHz: 105,
          amp: 0.68,
        });
        return 1.0;
      }
      if (level === 'MEDIUM') {
        // Measured NK1_WARNING: Pure 915.5 Hz smooth decaying chime, dur=365ms, ioi=1000ms!
        this.playExactPartials(this.alarmGain, {
          start: now,
          duration: 0.365,
          attack: 0.01,
          decayMode: 'exp',
          amp: 0.72,
          partials: [{ freq: 915.5, gain: 1.0, type: 'sine' }],
        });
        return 1.0;
      }
      // Measured NK1_ADVISORY: 918 Hz soft 250ms chime
      this.playExactPartials(this.alarmGain, {
        start: now,
        duration: 0.25,
        attack: 0.008,
        decayMode: 'exp',
        amp: 0.55,
        partials: [{ freq: 917.9, gain: 1.0, type: 'sine' }],
      });
      return 3.5;
    }

    // =========================================================================
    // 5) Nihon Kohden LifeScope TS — NK2 Mode (Exact FFT measured!)
    // =========================================================================
    if (profile === 'nihon_kohden_nk2') {
      if (level === 'HIGH') {
        // Measured NK2_CRISIS: Crisp 1273 Hz (1.00) + 2544 Hz (0.58), dur=175ms, ioi=722ms!
        this.playExactPartials(this.alarmGain, {
          start: now,
          duration: 0.175,
          attack: 0.007,
          decayMode: 'flat',
          amp: 0.68,
          partials: [
            { freq: 1273.2, gain: 1.0, type: 'sine' },
            { freq: 2544.0, gain: 0.58, type: 'sine' },
          ],
        });
        return 0.722;
      }
      if (level === 'MEDIUM') {
        // Measured NK2_WARNING: Iconic "short-long" double beep at 869.4 Hz (1.00) + 1738.8 Hz (0.19)!
        // P1: 90ms at 0ms | P2: 250ms at 292ms | repeat every 1.96s
        this.playExactPartials(this.alarmGain, {
          start: now,
          duration: 0.09,
          attack: 0.007,
          decayMode: 'flat',
          amp: 0.7,
          partials: [
            { freq: 869.4, gain: 1.0, type: 'sine' },
            { freq: 1738.8, gain: 0.19, type: 'sine' },
          ],
        });
        this.playExactPartials(this.alarmGain, {
          start: now + 0.292,
          duration: 0.25,
          attack: 0.007,
          decayMode: 'flat',
          amp: 0.7,
          partials: [
            { freq: 869.4, gain: 1.0, type: 'sine' },
            { freq: 1738.8, gain: 0.19, type: 'sine' },
          ],
        });
        return 1.96;
      }
      // Measured NK2_ADVISORY: 728 Hz (1.00) + 2183 Hz (0.33), 640ms decaying chime
      this.playExactPartials(this.alarmGain, {
        start: now,
        duration: 0.64,
        attack: 0.01,
        decayMode: 'exp',
        amp: 0.58,
        partials: [
          { freq: 728.1, gain: 1.0, type: 'sine' },
          { freq: 2182.9, gain: 0.33, type: 'sine' },
        ],
      });
      return 4.0;
    }

    // =========================================================================
    // 6) GE CARESCAPE / Datex-Ohmeda
    // =========================================================================
    if (profile === 'ge_carescape') {
      if (level === 'HIGH') {
        const notes = [698.46, 880, 698.46, 880, 880];
        const offs = [0, 0.135, 0.27, 0.5, 0.635];
        for (let rep = 0; rep < 2; rep++) {
          const base = now + rep * 1.02;
          notes.forEach((f, i) => {
            this.playBellChime(f, base + offs[i], 0.105, 0.85, [
              { ratio: 1, gain: 1.0, type: 'triangle' },
              { ratio: 2, gain: 0.3, type: 'sine' },
              { ratio: 3, gain: 0.12, type: 'sine' },
            ]);
          });
        }
        return 3.1;
      }
      if (level === 'MEDIUM') {
        const notes = [587.33, 739.99, 587.33];
        notes.forEach((f, i) => {
          this.playBellChime(f, now + i * 0.24, 0.17, 0.75, [
            { ratio: 1, gain: 1.0, type: 'triangle' },
            { ratio: 2, gain: 0.26, type: 'sine' },
          ]);
        });
        return 4.8;
      }
      this.playBellChime(493.88, now, 0.22, 0.55, [
        { ratio: 1, gain: 1.0, type: 'sine' },
        { ratio: 2, gain: 0.18, type: 'sine' },
      ]);
      return 6.5;
    }

    // =========================================================================
    // 7) ZOLL / EMS Defibrillator Piezo Alarm
    // =========================================================================
    if (profile === 'zoll_ems') {
      if (level === 'HIGH') {
        const freqs = [1174.66, 1479.98, 1174.66, 1479.98];
        freqs.forEach((f, i) => {
          this.playAdditivePulse(this.alarmGain!, {
            freq: f,
            start: now + i * 0.15,
            duration: 0.105,
            attack: 0.004,
            release: 0.015,
            amp: 0.88,
            harmonics: [
              { ratio: 1, gain: 1.0, type: 'square' },
              { ratio: 2, gain: 0.28, type: 'triangle' },
            ],
            lowpassHz: 3800,
          });
        });
        return 1.35;
      }
      if (level === 'MEDIUM') {
        for (let i = 0; i < 3; i++) {
          this.playAdditivePulse(this.alarmGain, {
            freq: 932.33,
            start: now + i * 0.2,
            duration: 0.12,
            attack: 0.005,
            release: 0.02,
            amp: 0.76,
            harmonics: [
              { ratio: 1, gain: 1.0, type: 'square' },
              { ratio: 2, gain: 0.2, type: 'sine' },
            ],
            lowpassHz: 3000,
          });
        }
        return 3.2;
      }
      this.playAdditivePulse(this.alarmGain, {
        freq: 698.46,
        start: now,
        duration: 0.14,
        attack: 0.005,
        release: 0.02,
        amp: 0.58,
        harmonics: [{ ratio: 1, gain: 1.0, type: 'triangle' }],
      });
      return 5.0;
    }

    // =========================================================================
    // 8) Smartwatch Health Alert
    // =========================================================================
    if (profile === 'smartwatch') {
      if (level === 'HIGH') {
        [1046.5, 1318.5, 1567.98].forEach((f, i) => {
          this.playBellChime(f, now + i * 0.16, 0.28, 0.82, [
            { ratio: 1, gain: 1.0, type: 'sine' },
            { ratio: 2.0, gain: 0.25, type: 'sine' },
            { ratio: 3.0, gain: 0.08, type: 'sine' },
          ]);
        });
        return 2.4;
      }
      if (level === 'MEDIUM') {
        [880, 1174.66].forEach((f, i) => {
          this.playBellChime(f, now + i * 0.18, 0.26, 0.68, [
            { ratio: 1, gain: 1.0, type: 'sine' },
            { ratio: 2.0, gain: 0.2, type: 'sine' },
          ]);
        });
        return 4.5;
      }
      this.playBellChime(740, now, 0.24, 0.5, [
        { ratio: 1, gain: 1.0, type: 'sine' },
        { ratio: 2.0, gain: 0.15, type: 'sine' },
      ]);
      return 7.0;
    }

    // =========================================================================
    // 9) Official IEC 60601-1-8 Melodies (Calibrated to LifeScope TS IEC FFT!)
    // Notice how real hardware boosts 3rd/4th/5th harmonics (1044/988/1949/2089Hz)
    // so the C4-E4-G4-G4-C5 chord rings brightly through small medical speakers!
    // =========================================================================
    if (level === 'HIGH') {
      const notes =
        category === 'oxygen'
          ? [523.25, 493.88, 440.0, 392.0, 349.23]
          : [261.1, 329.6, 390.3, 390.3, 522.2]; // Measured C4-E4-G4-G4-C5!
      // Measured LifeScope TS IEC_CRISIS timing: [0, 234, 474, 953, 1197ms] + 2nd at +1800ms
      const offsets = [0, 0.234, 0.474, 0.953, 1.197];
      for (let repeat = 0; repeat < 2; repeat++) {
        const base = now + repeat * 1.8;
        notes.forEach((f, i) => {
          this.playExactPartials(this.alarmGain!, {
            start: base + offsets[i],
            duration: 0.16,
            attack: 0.01,
            decayMode: 'soft-exp',
            amp: 0.58,
            partials: [
              { freq: f, gain: 0.35, type: 'sine' },
              { freq: f * 2, gain: 0.32, type: 'sine' },
              { freq: f * 3, gain: 0.72, type: 'sine' },
              { freq: f * 4, gain: 0.95, type: 'sine' },
              { freq: f * 5, gain: 0.58, type: 'sine' },
            ],
          });
        });
      }
      return 5.4;
    }

    if (level === 'MEDIUM') {
      // Measured LifeScope TS IEC_WARNING: C4-E4-G4 (or Oxygen C5-B4-A4), dur=180ms, ioi=350ms
      const notes =
        category === 'oxygen'
          ? [523.25, 493.88, 440.0]
          : [261.1, 329.6, 390.3];
      notes.forEach((f, i) => {
        this.playExactPartials(this.alarmGain!, {
          start: now + i * 0.35,
          duration: 0.18,
          attack: 0.01,
          decayMode: 'soft-exp',
          amp: 0.58,
          partials: [
            { freq: f, gain: 0.35, type: 'sine' },
            { freq: f * 2, gain: 0.3, type: 'sine' },
            { freq: f * 3, gain: 0.72, type: 'sine' },
            { freq: f * 4, gain: 0.9, type: 'sine' },
            { freq: f * 5, gain: 0.52, type: 'sine' },
          ],
        });
      });
      return 6.2;
    }

    // Measured LifeScope TS IEC_ADVISORY: E4 -> C4 (dur=200ms, ioi=350ms)
    [329.6, 261.1].forEach((f, i) => {
      this.playExactPartials(this.alarmGain!, {
        start: now + i * 0.35,
        duration: 0.2,
        attack: 0.012,
        decayMode: 'soft-exp',
        amp: 0.48,
        partials: [
          { freq: f, gain: 0.35, type: 'sine' },
          { freq: f * 3, gain: 0.85, type: 'sine' },
          { freq: f * 4, gain: 0.55, type: 'sine' },
          { freq: f * 5, gain: 0.42, type: 'sine' },
        ],
      });
    });
    return 7.5;
  }

  /**
   * Direct additive synthesis of exact FFT-measured partial frequencies and amplitude ratios
   */
  private playExactPartials(
    dest: AudioNode,
    opts: {
      start: number;
      duration: number;
      attack: number;
      decayMode: 'flat' | 'soft-exp' | 'exp';
      amp: number;
      partials: Array<{ freq: number; gain: number; type: OscillatorType }>;
    }
  ): void {
    if (!this.ctx) return;
    const { start, duration, attack, decayMode, amp, partials } = opts;
    const normSum = partials.reduce((s, p) => s + p.gain, 0) || 1;
    const scale = amp / Math.sqrt(normSum);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, start);
    env.gain.linearRampToValueAtTime(scale, start + attack);

    if (decayMode === 'exp') {
      // Exponential bell-like decay (e.g. Philips Traditional Yellow 860ms, NK1 Warning)
      env.gain.exponentialRampToValueAtTime(
        Math.max(0.0002, scale * 0.22),
        start + duration * 0.85
      );
      env.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    } else if (decayMode === 'soft-exp') {
      // Moderate clinical decay (e.g. Philips ISO, LifeScope IEC)
      env.gain.exponentialRampToValueAtTime(
        Math.max(0.0002, scale * 0.52),
        start + duration * 0.82
      );
      env.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    } else {
      // Crisp flat-top sustain beep (e.g. Philips Traditional Red, Siemens SC 7000 High, NK2)
      const relStart = Math.max(start + attack + 0.005, start + duration - 0.018);
      env.gain.setValueAtTime(scale * 0.94, relStart);
      env.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    }

    env.connect(dest);

    for (const p of partials) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = p.type;
      osc.frequency.setValueAtTime(p.freq, start);
      g.gain.setValueAtTime(p.gain, start);
      osc.connect(g);
      g.connect(env);
      osc.start(start);
      osc.stop(start + duration + 0.02);
    }
  }

  /**
   * FM-modulated warble/trill pulse calibrated to Nihon Kohden NK1 Crisis (69.5 Hz sidebands)
   */
  private playFmWarblePulse(
    dest: AudioNode,
    opts: {
      start: number;
      duration: number;
      carrierHz: number;
      modRateHz: number;
      modDepthHz: number;
      amp: number;
    }
  ): void {
    if (!this.ctx) return;
    const { start, duration, carrierHz, modRateHz, modDepthHz, amp } = opts;

    const carrier = this.ctx.createOscillator();
    const harm2 = this.ctx.createOscillator();
    const mod = this.ctx.createOscillator();
    const modGain = this.ctx.createGain();
    const harm2Gain = this.ctx.createGain();
    const env = this.ctx.createGain();

    carrier.type = 'sine';
    carrier.frequency.setValueAtTime(carrierHz, start);
    harm2.type = 'sine';
    harm2.frequency.setValueAtTime(carrierHz * 2.18, start);
    harm2Gain.gain.setValueAtTime(0.24, start);

    mod.type = 'sine';
    mod.frequency.setValueAtTime(modRateHz, start);
    modGain.gain.setValueAtTime(modDepthHz, start);

    mod.connect(modGain);
    modGain.connect(carrier.frequency);

    env.gain.setValueAtTime(0.0001, start);
    env.gain.linearRampToValueAtTime(amp, start + 0.012);
    env.gain.setValueAtTime(amp * 0.92, start + duration - 0.025);
    env.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    carrier.connect(env);
    harm2.connect(harm2Gain);
    harm2Gain.connect(env);
    env.connect(dest);

    mod.start(start);
    carrier.start(start);
    harm2.start(start);
    mod.stop(start + duration + 0.02);
    carrier.stop(start + duration + 0.02);
    harm2.stop(start + duration + 0.02);
  }

  private playAdditivePulse(
    dest: AudioNode,
    opts: {
      freq: number;
      start: number;
      duration: number;
      attack: number;
      release: number;
      amp: number;
      harmonics: Array<{ ratio: number; gain: number; type: OscillatorType }>;
      lowpassHz?: number;
    }
  ): void {
    if (!this.ctx) return;
    const { freq, start, duration, attack, release, amp, harmonics, lowpassHz } =
      opts;

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, start);
    env.gain.linearRampToValueAtTime(amp, start + attack);
    const holdEnd = Math.max(start + attack + 0.005, start + duration - release);
    env.gain.setValueAtTime(amp * 0.92, holdEnd);
    env.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    const targetNode: AudioNode = env;
    if (lowpassHz) {
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(lowpassHz, start);
      env.connect(lp);
      lp.connect(dest);
    } else {
      env.connect(dest);
    }

    for (const h of harmonics) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = h.type;
      osc.frequency.setValueAtTime(freq * h.ratio, start);
      g.gain.setValueAtTime(h.gain, start);
      osc.connect(g);
      g.connect(targetNode);
      osc.start(start);
      osc.stop(start + duration + 0.015);
    }
  }

  private playBellChime(
    freq: number,
    start: number,
    duration: number,
    amp: number,
    harmonics: Array<{ ratio: number; gain: number; type: OscillatorType }>
  ): void {
    if (!this.ctx || !this.alarmGain) return;
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, start);
    env.gain.linearRampToValueAtTime(amp, start + 0.007);
    env.gain.exponentialRampToValueAtTime(amp * 0.32, start + duration * 0.65);
    env.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(3400, start);
    env.connect(lp);
    lp.connect(this.alarmGain);

    for (const h of harmonics) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = h.type;
      osc.frequency.setValueAtTime(freq * h.ratio, start);
      g.gain.setValueAtTime(h.gain, start);
      osc.connect(g);
      g.connect(env);
      osc.start(start);
      osc.stop(start + duration + 0.02);
    }
  }

  private updateFlatlineTone(active: boolean): void {
    if (!this.ctx || !this.alarmGain) return;
    const now = this.ctx.currentTime;
    if (active) {
      if (!this.flatlineOsc || !this.flatlineGain) {
        this.flatlineOsc = this.ctx.createOscillator();
        this.flatlineGain = this.ctx.createGain();
        this.flatlineOsc.type = 'sine';
        this.flatlineOsc.frequency.setValueAtTime(880, now);
        this.flatlineGain.gain.setValueAtTime(0.0001, now);
        this.flatlineGain.gain.linearRampToValueAtTime(0.62, now + 0.08);
        this.flatlineOsc.connect(this.flatlineGain);
        this.flatlineGain.connect(this.alarmGain);
        this.flatlineOsc.start(now);
      }
    } else if (this.flatlineOsc && this.flatlineGain) {
      try {
        this.flatlineGain.gain.setTargetAtTime(0.0001, now, 0.03);
        this.flatlineOsc.stop(now + 0.09);
      } catch {
        // ignore
      }
      this.flatlineOsc = null;
      this.flatlineGain = null;
    }
  }

  private updateDefibCharge(progress: number): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const freq = 420 + Math.pow(progress, 1.35) * 1850;

    if (!this.chargeOsc || !this.chargeGain) {
      this.chargeOsc = this.ctx.createOscillator();
      this.chargeGain = this.ctx.createGain();
      this.chargeOsc.type = 'sawtooth';

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1400, now);
      filter.Q.setValueAtTime(1.8, now);

      this.chargeOsc.frequency.setValueAtTime(freq, now);
      this.chargeGain.gain.setValueAtTime(0.001, now);
      this.chargeGain.gain.linearRampToValueAtTime(0.32, now + 0.15);

      this.chargeOsc.connect(filter);
      filter.connect(this.chargeGain);
      this.chargeGain.connect(this.sfxGain);
      this.chargeOsc.start(now);
    } else {
      this.chargeOsc.frequency.setTargetAtTime(freq, now, 0.04);
    }
  }

  private stopDefibCharge(): void {
    if (this.chargeOsc && this.chargeGain && this.ctx) {
      const now = this.ctx.currentTime;
      try {
        this.chargeGain.gain.setTargetAtTime(0.0001, now, 0.03);
        this.chargeOsc.stop(now + 0.08);
      } catch {
        // ignore
      }
      this.chargeOsc = null;
      this.chargeGain = null;
    }
  }

  private playDefibShock(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;

    const thump = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(190, now);
    thump.frequency.exponentialRampToValueAtTime(38, now + 0.18);

    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(1.1, now + 0.005);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);

    thump.connect(env);
    env.connect(this.sfxGain);
    thump.start(now);
    thump.stop(now + 0.26);

    const beep = this.ctx.createOscillator();
    const bEnv = this.ctx.createGain();
    beep.type = 'square';
    beep.frequency.setValueAtTime(1320, now);
    bEnv.gain.setValueAtTime(0.28, now);
    bEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
    beep.connect(bEnv);
    bEnv.connect(this.sfxGain);
    beep.start(now);
    beep.stop(now + 0.12);
  }

  private updateNibpPump(active: boolean): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;

    if (active) {
      if (!this.pumpOsc || !this.pumpGain) {
        this.pumpOsc = this.ctx.createOscillator();
        this.pumpGain = this.ctx.createGain();
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(220, now);

        this.pumpOsc.type = 'sawtooth';
        this.pumpOsc.frequency.setValueAtTime(78, now);
        this.pumpGain.gain.setValueAtTime(0.001, now);
        this.pumpGain.gain.linearRampToValueAtTime(0.18, now + 0.12);

        this.pumpOsc.connect(filter);
        filter.connect(this.pumpGain);
        this.pumpGain.connect(this.sfxGain);
        this.pumpOsc.start(now);
      }
    } else if (this.pumpOsc && this.pumpGain) {
      try {
        this.pumpGain.gain.setTargetAtTime(0.0001, now, 0.04);
        this.pumpOsc.stop(now + 0.1);
      } catch {
        // ignore
      }
      this.pumpOsc = null;
      this.pumpGain = null;
    }
  }

  public dispose(): void {
    this.stopContinuousSfx();
    if (this.ctx) {
      this.ctx.onstatechange = null;
      void this.ctx.close();
      this.ctx = null;
      this.pulseGain = null;
      this.alarmGain = null;
      this.sfxGain = null;
      this.mixBus = null;
      this.speakerGain = null;
      this.recordGain = null;
      this.recordDest = null;
    }
  }
}
