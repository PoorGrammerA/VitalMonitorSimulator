import {
  EvaluatedVitals,
  MonitorSettings,
  RHYTHM_CATALOG,
} from '../types/vital';
import { WaveformSample } from '../engine/waveformSynthesizer';
import { MONITOR_THEMES, MonitorTheme } from './themes';
import {
  ChannelBuffer,
  LayoutRenderArgs,
  drawCrtOverlay,
  drawRoundedRect,
  formatClock,
  formatPauseClock,
} from './layouts/shared';
import { renderPhilipsLayout } from './layouts/philipsLayout';
import { renderNihonKohdenLayout } from './layouts/nihonKohdenLayout';
import { renderSiemensLayout } from './layouts/siemensLayout';
import { renderGeLayout } from './layouts/geLayout';
import { renderMindrayLayout } from './layouts/mindrayLayout';
import { renderZollLayout } from './layouts/zollLayout';

const BUFFER_SIZE = 960;
const SLOW_BUFFER_SIZE = 960;

function createBuffer(size: number): ChannelBuffer {
  return {
    data: new Float32Array(size),
    v1: new Float32Array(size),
    v2: new Float32Array(size),
    markers: new Uint8Array(size),
    valid: new Uint8Array(size),
    cursor: 0,
  };
}

interface DecimatedBucket {
  v1: number;
  v2: number;
  last: number;
  marked: boolean;
}

/**
 * Chronological min-max envelope decimator (same technique used on clinical bedside
 * monitors & oscilloscopes): preserves BOTH the minimum and maximum of every bucket
 * in the order they occurred, so narrow R-peaks, S-troughs, pacer spikes, and shock
 * discharges never shrink or disappear even at 6.25 mm/s sweep speed.
 */
class MinMaxDecimator {
  private minVal = 0;
  private maxVal = 0;
  private minIdx = 0;
  private maxIdx = 0;
  private count = 0;
  private lastIn = 0;
  private marked = false;

  public offer(value: number, marked = false): void {
    this.lastIn = value;
    if (marked) this.marked = true;
    if (this.count === 0) {
      this.minVal = value;
      this.maxVal = value;
      this.minIdx = 0;
      this.maxIdx = 0;
    } else {
      if (value < this.minVal) {
        this.minVal = value;
        this.minIdx = this.count;
      }
      if (value > this.maxVal) {
        this.maxVal = value;
        this.maxIdx = this.count;
      }
    }
    this.count += 1;
  }

  public take(): DecimatedBucket {
    if (this.count === 0) {
      return { v1: this.lastIn, v2: this.lastIn, last: this.lastIn, marked: false };
    }
    const isMarked = this.marked;
    const out: DecimatedBucket =
      this.minIdx <= this.maxIdx
        ? { v1: this.minVal, v2: this.maxVal, last: this.lastIn, marked: isMarked }
        : { v1: this.maxVal, v2: this.minVal, last: this.lastIn, marked: isMarked };
    this.count = 0;
    this.marked = false;
    return out;
  }

  public reset(): void {
    this.minVal = 0;
    this.maxVal = 0;
    this.minIdx = 0;
    this.maxIdx = 0;
    this.count = 0;
    this.lastIn = 0;
    this.marked = false;
  }
}

export class MonitorCanvasRenderer {
  private fastBuffers: Record<'ecg' | 'abp' | 'spo2', ChannelBuffer> = {
    ecg: createBuffer(BUFFER_SIZE),
    abp: createBuffer(BUFFER_SIZE),
    spo2: createBuffer(BUFFER_SIZE),
  };

  private slowBuffers: Record<'etco2' | 'resp', ChannelBuffer> = {
    etco2: createBuffer(SLOW_BUFFER_SIZE),
    resp: createBuffer(SLOW_BUFFER_SIZE),
  };

  private decimators: Record<'ecg' | 'abp' | 'spo2' | 'etco2' | 'resp', MinMaxDecimator> = {
    ecg: new MinMaxDecimator(),
    abp: new MinMaxDecimator(),
    spo2: new MinMaxDecimator(),
    etco2: new MinMaxDecimator(),
    resp: new MinMaxDecimator(),
  };

  private fastAccum = 0;
  private slowAccum = 0;
  private heartBeatFlash = 0;

  public clearBuffers(): void {
    Object.values(this.decimators).forEach((d) => d.reset());
    (['ecg', 'abp', 'spo2'] as const).forEach((k) => {
      this.fastBuffers[k].data.fill(0);
      this.fastBuffers[k].v1.fill(0);
      this.fastBuffers[k].v2.fill(0);
      this.fastBuffers[k].markers.fill(0);
      this.fastBuffers[k].valid.fill(0);
      this.fastBuffers[k].cursor = 0;
    });
    (['etco2', 'resp'] as const).forEach((k) => {
      this.slowBuffers[k].data.fill(0);
      this.slowBuffers[k].v1.fill(0);
      this.slowBuffers[k].v2.fill(0);
      this.slowBuffers[k].markers.fill(0);
      this.slowBuffers[k].valid.fill(0);
      this.slowBuffers[k].cursor = 0;
    });
    this.fastAccum = 0;
    this.slowAccum = 0;
    this.heartBeatFlash = 0;
  }

  public pushSample(
    sample: WaveformSample,
    dt: number,
    settings: MonitorSettings
  ): void {
    if (sample.rPeak) {
      this.heartBeatFlash = 1.0;
    } else {
      this.heartBeatFlash = Math.max(0, this.heartBeatFlash - dt * 4.5);
    }

    // Screen duration based on clinical sweep speed:
    // 25 mm/s -> ~6.0s across waveform panel; 12.5 -> ~12s; 6.25 -> ~24s
    const fastWindowSec = (25 / settings.sweepSpeed) * 6.0;
    const fastRate = BUFFER_SIZE / fastWindowSec;
    this.fastAccum += dt * fastRate;

    // The synthesizer runs at 240 Hz but the display buffer holds fewer points per second
    // (160 Hz at 25 mm/s, 40 Hz at 6.25 mm/s). Peak-preserving decimation keeps narrow
    // features (R-waves, pacer spikes, shock spikes) instead of randomly skipping them.
    this.decimators.ecg.offer(sample.ecg, sample.syncMarker);
    this.decimators.abp.offer(sample.abp);
    this.decimators.spo2.offer(sample.pleth);
    while (this.fastAccum >= 1) {
      this.fastAccum -= 1;
      this.writeBuffer(this.fastBuffers.ecg, this.decimators.ecg.take());
      this.writeBuffer(this.fastBuffers.abp, this.decimators.abp.take());
      this.writeBuffer(this.fastBuffers.spo2, this.decimators.spo2.take());
    }

    // Slow channels (RESP / EtCO2) run at half speed (~12s window at 25 mm/s)
    const slowWindowSec = fastWindowSec * 2.1;
    const slowRate = SLOW_BUFFER_SIZE / slowWindowSec;
    this.slowAccum += dt * slowRate;

    this.decimators.etco2.offer(sample.etco2);
    this.decimators.resp.offer(sample.resp);
    while (this.slowAccum >= 1) {
      this.slowAccum -= 1;
      this.writeBuffer(this.slowBuffers.etco2, this.decimators.etco2.take());
      this.writeBuffer(this.slowBuffers.resp, this.decimators.resp.take());
    }
  }

  private writeBuffer(buf: ChannelBuffer, bucket: DecimatedBucket): void {
    buf.data[buf.cursor] = bucket.last;
    buf.v1[buf.cursor] = bucket.v1;
    buf.v2[buf.cursor] = bucket.v2;
    buf.markers[buf.cursor] = bucket.marked ? 1 : 0;
    buf.valid[buf.cursor] = 1;
    buf.cursor = (buf.cursor + 1) % buf.data.length;
  }

  public render(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    vitals: EvaluatedVitals,
    settings: MonitorSettings,
    audioPauseRemainingSec = 0
  ): void {
    const theme = MONITOR_THEMES[settings.themeId] ?? MONITOR_THEMES.medivue;
    const isKo = settings.language === 'ko';

    if (theme.isWatch === 'round') {
      this.renderRoundWatch(
        ctx,
        width,
        height,
        vitals,
        settings,
        theme,
        isKo,
        audioPauseRemainingSec
      );
      return;
    }
    if (theme.isWatch === 'square') {
      this.renderSquareWatch(
        ctx,
        width,
        height,
        vitals,
        settings,
        theme,
        isKo,
        audioPauseRemainingSec
      );
      return;
    }

    const layoutArgs: LayoutRenderArgs = {
      ctx,
      width,
      height,
      vitals,
      settings,
      theme,
      isKo,
      buffers: {
        ecg: this.fastBuffers.ecg,
        abp: this.fastBuffers.abp,
        spo2: this.fastBuffers.spo2,
        etco2: this.slowBuffers.etco2,
        resp: this.slowBuffers.resp,
      },
      heartBeatFlash: this.heartBeatFlash,
      audioPauseRemainingSec,
    };

    switch (theme.layout) {
      case 'philips':
        renderPhilipsLayout(layoutArgs);
        return;
      case 'nihon_kohden':
        renderNihonKohdenLayout(layoutArgs);
        return;
      case 'siemens':
        renderSiemensLayout(layoutArgs);
        return;
      case 'ge':
        renderGeLayout(layoutArgs);
        return;
      case 'mindray':
        renderMindrayLayout(layoutArgs);
        return;
      case 'ems':
        renderZollLayout(layoutArgs);
        return;
      default:
        renderPhilipsLayout(layoutArgs);
        return;
    }
  }

  private drawCrtOverlay(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number
  ): void {
    drawCrtOverlay(ctx, width, height);
  }

  /**
   * Shared crisp live waveform tracer for both Round & Square smartwatch OLED screens
   */
  private drawWatchTrace(
    ctx: CanvasRenderingContext2D,
    buf: ChannelBuffer,
    x: number,
    w: number,
    color: string,
    lineWidth: number,
    mapY: (val: number) => number,
    settings: MonitorSettings,
    showDot = true
  ): void {
    const len = buf.data.length;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.shadowColor = color;
    ctx.shadowBlur = 6;

    if (settings.sweepMode === 'erase') {
      const gapSamples = Math.max(16, Math.round(len * 0.04));
      const head = buf.cursor;
      const halfStep = (0.5 / (len - 1)) * w;
      ctx.beginPath();
      let drawing = false;
      for (let i = 0; i < len; i++) {
        const distAhead = (i - head + len) % len;
        if (distAhead < gapSamples || buf.valid[i] === 0) {
          drawing = false;
          continue;
        }
        const px = x + (i / (len - 1)) * w;
        const y1 = mapY(buf.v1[i]);
        const y2 = mapY(buf.v2[i]);
        if (!drawing) {
          ctx.moveTo(px, y1);
          drawing = true;
        } else {
          ctx.lineTo(px, y1);
        }
        if (Math.abs(y2 - y1) > 0.2) {
          ctx.lineTo(Math.min(x + w, px + halfStep), y2);
        }
      }
      ctx.stroke();

      if (showDot) {
        const prevIdx = (head - 1 + len) % len;
        if (buf.valid[prevIdx]) {
          const hx = x + (prevIdx / (len - 1)) * w;
          const hy = mapY(buf.data[prevIdx]);
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(hx, hy, Math.max(2.5, lineWidth * 1.15), 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else {
      const halfStep = (0.5 / (len - 1)) * w;
      ctx.beginPath();
      let drawing = false;
      for (let i = 0; i < len; i++) {
        const idx = (buf.cursor + i) % len;
        if (buf.valid[idx] === 0) {
          drawing = false;
          continue;
        }
        const px = x + (i / (len - 1)) * w;
        const y1 = mapY(buf.v1[idx]);
        const y2 = mapY(buf.v2[idx]);
        if (!drawing) {
          ctx.moveTo(px, y1);
          drawing = true;
        } else {
          ctx.lineTo(px, y1);
        }
        if (Math.abs(y2 - y1) > 0.2) {
          ctx.lineTo(Math.min(x + w, px + halfStep), y2);
        }
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  /**
   * Round Smartwatch Renderer (Galaxy Watch / Pixel Watch Health OLED style)
   */
  private renderRoundWatch(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    vitals: EvaluatedVitals,
    settings: MonitorSettings,
    theme: MonitorTheme,
    isKo: boolean,
    audioPauseRemainingSec = 0
  ): void {
    const cx = width / 2;
    const cy = height / 2;
    const s = Math.min(width, height) / 1080;

    ctx.save();
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, width, height);

    const screenR = Math.round((settings.showWatchBezel ? 404 : 504) * s);

    // 1. Optional realistic brushed-titanium round smartwatch hardware chassis
    if (settings.showWatchBezel) {
      const outerR = Math.round(456 * s);

      // Watch strap bands (top & bottom)
      const strapW = Math.round(310 * s);
      const strapGrad = ctx.createLinearGradient(cx - strapW / 2, 0, cx + strapW / 2, 0);
      strapGrad.addColorStop(0, '#0f131a');
      strapGrad.addColorStop(0.25, '#1d2430');
      strapGrad.addColorStop(0.5, '#242c3a');
      strapGrad.addColorStop(0.75, '#1d2430');
      strapGrad.addColorStop(1, '#0f131a');
      ctx.fillStyle = strapGrad;
      drawRoundedRect(ctx, cx - strapW / 2, 0, strapW, Math.round(145 * s), Math.round(18 * s));
      ctx.fill();
      drawRoundedRect(
        ctx,
        cx - strapW / 2,
        height - Math.round(145 * s),
        strapW,
        Math.round(145 * s),
        Math.round(18 * s)
      );
      ctx.fill();

      // Metallic strap lugs
      ctx.fillStyle = '#2d3748';
      const lugW = Math.round(356 * s);
      drawRoundedRect(ctx, cx - lugW / 2, Math.round(62 * s), lugW, Math.round(92 * s), Math.round(28 * s));
      ctx.fill();
      drawRoundedRect(
        ctx,
        cx - lugW / 2,
        height - Math.round(154 * s),
        lugW,
        Math.round(92 * s),
        Math.round(28 * s)
      );
      ctx.fill();

      // Right physical Home (ECG electrode) & Back buttons
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.44);
      drawRoundedRect(ctx, outerR - 6 * s, -34 * s, 30 * s, 68 * s, 10 * s);
      ctx.fillStyle = '#475569';
      ctx.fill();
      ctx.strokeStyle = '#ff3b5c';
      ctx.lineWidth = 3 * s;
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(0.44);
      drawRoundedRect(ctx, outerR - 6 * s, -30 * s, 26 * s, 60 * s, 9 * s);
      ctx.fillStyle = '#334155';
      ctx.fill();
      ctx.restore();

      // Outer titanium case ring
      const caseGrad = ctx.createLinearGradient(
        cx - outerR,
        cy - outerR,
        cx + outerR,
        cy + outerR
      );
      caseGrad.addColorStop(0, '#4b5563');
      caseGrad.addColorStop(0.35, '#1f2937');
      caseGrad.addColorStop(0.7, '#111827');
      caseGrad.addColorStop(1, '#374151');
      ctx.beginPath();
      ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
      ctx.fillStyle = caseGrad;
      ctx.fill();

      // Inner dark rotating-bezel rim with subtle minute tick marks
      ctx.beginPath();
      ctx.arc(cx, cy, outerR - 14 * s, 0, Math.PI * 2);
      ctx.fillStyle = '#090c11';
      ctx.fill();

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
      for (let i = 0; i < 60; i++) {
        const ang = (i / 60) * Math.PI * 2;
        const isMajor = i % 5 === 0;
        const r1 = screenR + 6 * s;
        const r2 = screenR + (isMajor ? 22 : 13) * s;
        ctx.lineWidth = (isMajor ? 2.6 : 1.3) * s;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1);
        ctx.lineTo(cx + Math.cos(ang) * r2, cy + Math.sin(ang) * r2);
        ctx.stroke();
      }
    }

    // 2. Clip inside circular AMOLED screen
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, screenR, 0, Math.PI * 2);
    ctx.clip();

    // Pitch-black AMOLED glass background
    const bgGrad = ctx.createRadialGradient(cx, cy * 0.85, screenR * 0.1, cx, cy, screenR);
    bgGrad.addColorStop(0, '#0a0f18');
    bgGrad.addColorStop(1, '#020408');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(cx - screenR, cy - screenR, screenR * 2, screenR * 2);

    // Subtle circular alarm halo on HIGH / MEDIUM alarms
    if (vitals.highestAlarmLevel === 'HIGH') {
      const pulse = 0.45 + 0.55 * Math.abs(Math.sin(vitals.timeSec * Math.PI * 3.5));
      ctx.strokeStyle = `rgba(239, 68, 68, ${(0.35 + pulse * 0.6).toFixed(2)})`;
      ctx.lineWidth = 14 * s;
      ctx.beginPath();
      ctx.arc(cx, cy, screenR - 7 * s, 0, Math.PI * 2);
      ctx.stroke();
    } else if (vitals.highestAlarmLevel === 'MEDIUM') {
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.55)';
      ctx.lineWidth = 9 * s;
      ctx.beginPath();
      ctx.arc(cx, cy, screenR - 5 * s, 0, Math.PI * 2);
      ctx.stroke();
    } else if (vitals.highestAlarmLevel === 'LOW') {
      ctx.strokeStyle = 'rgba(14, 165, 233, 0.55)';
      ctx.lineWidth = 8 * s;
      ctx.beginPath();
      ctx.arc(cx, cy, screenR - 4 * s, 0, Math.PI * 2);
      ctx.stroke();
    }

    const rScale = screenR / 404; // automatically scales interior cleanly for bezel ON vs OFF

    // Top Clock + Live Status
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = audioPauseRemainingSec > 0 ? '#facc15' : '#e2e8f0';
    ctx.font = `700 ${Math.round(32 * rScale)}px "JetBrains Mono", monospace`;
    ctx.fillText(
      audioPauseRemainingSec > 0
        ? `🔇 ${formatPauseClock(audioPauseRemainingSec)}`
        : formatClock(settings, vitals.timeSec).slice(0, 5),
      cx,
      cy - Math.round(330 * rScale)
    );

    // Sub-header: Alarm Pill OR Brand / Lead I label
    const primaryAlarm = vitals.alarms[0];
    if (primaryAlarm) {
      const blink =
        primaryAlarm.level === 'HIGH'
          ? Math.sin(vitals.timeSec * Math.PI * 4.5) > -0.25
          : true;
      const pillW = Math.round(360 * rScale);
      const pillH = Math.round(44 * rScale);
      const pillY = cy - Math.round(290 * rScale);
      drawRoundedRect(ctx, cx - pillW / 2, pillY, pillW, pillH, Math.round(22 * rScale));
      ctx.fillStyle =
        primaryAlarm.level === 'HIGH'
          ? blink
            ? '#dc2626'
            : '#7f1d1d'
          : primaryAlarm.level === 'MEDIUM'
            ? '#f59e0b'
            : '#0284c7';
      ctx.fill();

      ctx.fillStyle =
        primaryAlarm.level === 'MEDIUM' ? '#09090b' : '#ffffff';
      ctx.font = `800 ${Math.round(21 * rScale)}px ${theme.fontUi}`;
      ctx.fillText(
        isKo ? primaryAlarm.messageKo : primaryAlarm.messageEn,
        cx,
        pillY + pillH / 2,
        pillW - 24 * rScale
      );
    } else {
      ctx.fillStyle = theme.textMuted;
      ctx.font = `700 ${Math.round(19 * rScale)}px ${theme.fontUi}`;
      const brandLabel = settings.showBrandLogo
        ? settings.customBrandName.trim() || theme.defaultBrandText
        : isKo
          ? '1유도 심전도 · 실시간'
          : '1-LEAD ECG · LIVE';
      ctx.fillText(brandLabel, cx, cy - Math.round(268 * rScale));
    }

    // Upper-Center Hero: Live 1-Lead ECG Strip (sized inside circular chord with clean margin)
    const ecgW = Math.round(584 * rScale);
    const ecgH = Math.round(150 * rScale);
    const ecgX = cx - ecgW / 2;
    const ecgY = cy - Math.round(220 * rScale);

    if (settings.channels.ecg) {
      drawRoundedRect(ctx, ecgX, ecgY, ecgW, ecgH, Math.round(22 * rScale));
      ctx.fillStyle = 'rgba(20, 26, 36, 0.92)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 59, 92, 0.25)';
      ctx.lineWidth = 1.5 * rScale;
      ctx.stroke();

      // Subtle watch ECG grid
      ctx.save();
      drawRoundedRect(ctx, ecgX, ecgY, ecgW, ecgH, Math.round(22 * rScale));
      ctx.clip();
      const gStep = Math.round(26 * rScale);
      ctx.strokeStyle = theme.gridColor;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let gx = ecgX; gx <= ecgX + ecgW; gx += gStep) {
        ctx.moveTo(gx, ecgY);
        ctx.lineTo(gx, ecgY + ecgH);
      }
      for (let gy = ecgY; gy <= ecgY + ecgH; gy += gStep) {
        ctx.moveTo(ecgX, gy);
        ctx.lineTo(ecgX + ecgW, gy);
      }
      ctx.stroke();

      // Tiny Lead I label inside watch ECG box
      ctx.fillStyle = 'rgba(255, 130, 150, 0.85)';
      ctx.font = `700 ${Math.round(15 * rScale)}px ${theme.fontUi}`;
      ctx.textAlign = 'left';
      ctx.fillText(isKo ? '심전도 Lead I' : 'ECG Lead I', ecgX + 16 * rScale, ecgY + 20 * rScale);
      ctx.textAlign = 'right';
      ctx.fillStyle = theme.textMuted;
      ctx.fillText(`${settings.sweepSpeed} mm/s`, ecgX + ecgW - 16 * rScale, ecgY + 20 * rScale);

      if (vitals.artifacts.ecgLeadOff) {
        const midY = ecgY + ecgH * 0.56;
        ctx.strokeStyle = theme.colors.ecg;
        ctx.lineWidth = 2.5 * rScale;
        ctx.setLineDash([10 * rScale, 8 * rScale]);
        ctx.beginPath();
        ctx.moveTo(ecgX + 14 * rScale, midY);
        ctx.lineTo(ecgX + ecgW - 14 * rScale, midY);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#38bdf8';
        ctx.font = `700 ${Math.round(19 * rScale)}px ${theme.fontUi}`;
        ctx.fillText(
          isKo ? '손목·전극 접촉 확인' : 'CHECK WATCH CONTACT',
          cx,
          midY - 20 * rScale
        );
      } else {
        this.drawWatchTrace(
          ctx,
          this.fastBuffers.ecg,
          ecgX + 12 * rScale,
          ecgW - 24 * rScale,
          theme.colors.ecg,
          theme.lineWidth * rScale,
          (val) => {
            const norm = (val + 0.9) / 2.7;
            return (
              ecgY +
              26 * rScale +
              (ecgH - 34 * rScale) * (1 - Math.max(-0.1, Math.min(1.08, norm)))
            );
          },
          settings
        );
      }
      ctx.restore();
    }

    // Center Hero: Pulsing Heart + Giant BPM + Rhythm tag
    const hrCenterY = cy + Math.round(14 * rScale);
    const hrVal = vitals.displayHr !== null ? String(vitals.displayHr) : '---';

    const heartAlpha = 0.35 + this.heartBeatFlash * 0.65;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Draw Heart + HR number centered nicely
    ctx.font = `800 ${Math.round(112 * rScale)}px ${theme.fontNumeric}`;
    const numW = ctx.measureText(hrVal).width;
    const heartX = cx - numW / 2 - Math.round(42 * rScale);
    ctx.fillStyle = `rgba(255, 59, 92, ${heartAlpha.toFixed(2)})`;
    ctx.font = `700 ${Math.round(52 * rScale)}px ${theme.fontUi}`;
    ctx.fillText('♥', heartX, hrCenterY - 4 * rScale);

    ctx.fillStyle = '#ffffff';
    ctx.font = `800 ${Math.round(112 * rScale)}px ${theme.fontNumeric}`;
    ctx.fillText(hrVal, cx, hrCenterY);

    ctx.fillStyle = theme.textMuted;
    ctx.font = `700 ${Math.round(24 * rScale)}px ${theme.fontUi}`;
    ctx.textAlign = 'left';
    ctx.fillText('BPM', cx + numW / 2 + 12 * rScale, hrCenterY + 22 * rScale);

    // Rhythm subtext right under HR
    const rInfo = RHYTHM_CATALOG[vitals.rhythm];
    ctx.textAlign = 'center';
    ctx.fillStyle =
      vitals.highestAlarmLevel === 'HIGH'
        ? '#f87171'
        : vitals.highestAlarmLevel === 'MEDIUM'
          ? '#fbbf24'
          : '#34d399';
    ctx.font = `700 ${Math.round(20 * rScale)}px ${theme.fontUi}`;
    ctx.fillText(
      isKo ? rInfo.nameKo : rInfo.nameEn,
      cx,
      hrCenterY + Math.round(68 * rScale)
    );

    // Lower Row: Watch-Capable Metric Pills (SpO2, BP, RESP, TEMP — auto-excludes ABP & EtCO2)
    interface WatchMetric {
      label: string;
      value: string;
      unit: string;
      color: string;
      sub?: string;
    }
    const metrics: WatchMetric[] = [];
    if (settings.channels.spo2) {
      metrics.push({
        label: isKo ? '산소포화도' : 'SpO2',
        value: vitals.displaySpo2 !== null ? `${vitals.displaySpo2}%` : '---',
        unit: '',
        color: theme.colors.spo2,
      });
    }
    if (settings.channels.nibp) {
      metrics.push({
        label: isKo ? '혈압 BP' : 'BP',
        value: vitals.nibpMeasuring
          ? `${vitals.nibpCuffPressure}`
          : vitals.nibpSys > 0
            ? `${vitals.nibpSys}/${vitals.nibpDia}`
            : '---',
        unit: vitals.nibpMeasuring ? 'CUFF' : '',
        color: theme.colors.nibp,
      });
    }
    if (settings.channels.resp) {
      metrics.push({
        label: isKo ? '호흡수' : 'RESP',
        value: vitals.displayRr !== null ? `${vitals.displayRr}` : '---',
        unit: '/m',
        color: theme.colors.resp,
      });
    }
    if (settings.channels.temp) {
      metrics.push({
        label: isKo ? '피부온도' : 'TEMP',
        value: `${vitals.temp.toFixed(1)}°`,
        unit: '',
        color: theme.colors.temp,
      });
    }

    if (metrics.length > 0) {
      const pillGap = Math.round(12 * rScale);
      const maxRowW = Math.round((metrics.length >= 4 ? 596 : 552) * rScale);
      const pillW = (maxRowW - pillGap * (metrics.length - 1)) / metrics.length;
      const pillH = Math.round(104 * rScale);
      const rowStartX = cx - maxRowW / 2;
      const rowY = cy + Math.round(118 * rScale);

      metrics.forEach((m, idx) => {
        const px = rowStartX + idx * (pillW + pillGap);
        drawRoundedRect(ctx, px, rowY, pillW, pillH, Math.round(22 * rScale));
        ctx.fillStyle = 'rgba(20, 27, 38, 0.94)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
        ctx.lineWidth = 1.5 * rScale;
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.fillStyle = m.color;
        ctx.font = `700 ${Math.round(16 * rScale)}px ${theme.fontUi}`;
        ctx.fillText(m.label, px + pillW / 2, rowY + Math.round(26 * rScale));

        ctx.fillStyle = '#ffffff';
        ctx.font = `800 ${Math.round(
          (metrics.length >= 4 ? 28 : 34) * rScale
        )}px ${theme.fontNumeric}`;
        ctx.fillText(
          `${m.value}${m.unit ? ' ' + m.unit : ''}`,
          px + pillW / 2,
          rowY + Math.round(68 * rScale),
          pillW - 14 * rScale
        );
      });
    }

    // Bottom Arc: Live mini Pleth wave OR pulsing Emergency SOS badge
    const bottomY = cy + Math.round(295 * rScale);
    if (vitals.highestAlarmLevel === 'HIGH') {
      const sosW = Math.round(240 * rScale);
      const sosH = Math.round(48 * rScale);
      drawRoundedRect(ctx, cx - sosW / 2, bottomY - sosH / 2, sosW, sosH, Math.round(24 * rScale));
      ctx.fillStyle = '#dc2626';
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = `800 ${Math.round(20 * rScale)}px ${theme.fontUi}`;
      ctx.textAlign = 'center';
      ctx.fillText(isKo ? '긴급 SOS · 119' : 'EMERGENCY SOS', cx, bottomY);
    } else if (settings.channels.spo2 && !vitals.artifacts.spo2SensorOff) {
      const pw = Math.round(290 * rScale);
      const ph = Math.round(48 * rScale);
      this.drawWatchTrace(
        ctx,
        this.fastBuffers.spo2,
        cx - pw / 2,
        pw,
        theme.colors.spo2,
        2.5 * rScale,
        (val) => bottomY - ph / 2 + ph * (1 - Math.max(0.02, Math.min(0.98, val))),
        settings,
        false
      );
    } else {
      ctx.fillStyle = theme.textMuted;
      ctx.font = `600 ${Math.round(17 * rScale)}px ${theme.fontUi}`;
      ctx.textAlign = 'center';
      ctx.fillText(settings.patientName || 'ADULT', cx, bottomY);
    }

    ctx.restore(); // end circular screen clip

    // Subtle glass rim reflection highlight
    if (settings.showWatchBezel) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.lineWidth = 2 * s;
      ctx.beginPath();
      ctx.arc(cx, cy, screenR, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (settings.crtEffect) {
      this.drawCrtOverlay(ctx, width, height);
    }
    ctx.restore();
  }

  /**
   * Square Smartwatch Renderer (Apple Watch Ultra / Huawei Watch D2 style)
   */
  private renderSquareWatch(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    vitals: EvaluatedVitals,
    settings: MonitorSettings,
    theme: MonitorTheme,
    isKo: boolean,
    audioPauseRemainingSec = 0
  ): void {
    const cx = width / 2;
    const cy = height / 2;
    const s = Math.min(width, height) / 1080;

    ctx.save();
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, width, height);

    const scrW = Math.round((settings.showWatchBezel ? 632 : 804) * s);
    const scrH = Math.round((settings.showWatchBezel ? 784 : 980) * s);
    const scrX = Math.round(cx - scrW / 2);
    const scrY = Math.round(cy - scrH / 2);
    const scrR = Math.round((settings.showWatchBezel ? 114 : 138) * s);

    // 1. Optional realistic titanium rounded-square watch hardware frame + Digital Crown
    if (settings.showWatchBezel) {
      const casePad = Math.round(40 * s);
      const caseW = scrW + casePad * 2;
      const caseH = scrH + casePad * 2;
      const caseX = scrX - casePad;
      const caseY = scrY - casePad;
      const caseR = scrR + Math.round(32 * s);

      // Watch strap peeking top & bottom
      const strapW = Math.round(390 * s);
      const strapGrad = ctx.createLinearGradient(cx - strapW / 2, 0, cx + strapW / 2, 0);
      strapGrad.addColorStop(0, '#10141c');
      strapGrad.addColorStop(0.5, '#252d3c');
      strapGrad.addColorStop(1, '#10141c');
      ctx.fillStyle = strapGrad;
      ctx.fillRect(cx - strapW / 2, 0, strapW, Math.round(125 * s));
      ctx.fillRect(cx - strapW / 2, height - Math.round(125 * s), strapW, Math.round(125 * s));

      // Right Digital Crown + electrode red ring + Side Button
      const crownX = caseX + caseW - Math.round(6 * s);
      const crownY = cy - Math.round(185 * s);
      const crownW = Math.round(38 * s);
      const crownH = Math.round(122 * s);
      drawRoundedRect(ctx, crownX, crownY, crownW, crownH, Math.round(13 * s));
      ctx.fillStyle = '#475569';
      ctx.fill();
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 2 * s;
      ctx.stroke();

      // Crown grip ridges
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.7)';
      ctx.lineWidth = 3 * s;
      for (let ry = crownY + 18 * s; ry < crownY + crownH - 14 * s; ry += 12 * s) {
        ctx.beginPath();
        ctx.moveTo(crownX + 8 * s, ry);
        ctx.lineTo(crownX + crownW - 5 * s, ry);
        ctx.stroke();
      }
      // Subtle red ECG electrode accent line on crown
      ctx.fillStyle = '#ff2d55';
      ctx.fillRect(crownX + 2 * s, crownY + 14 * s, 5 * s, crownH - 28 * s);

      // Side flat button
      drawRoundedRect(
        ctx,
        crownX,
        cy + Math.round(10 * s),
        Math.round(24 * s),
        Math.round(156 * s),
        Math.round(9 * s)
      );
      ctx.fillStyle = '#334155';
      ctx.fill();

      // Outer metallic titanium case
      const caseGrad = ctx.createLinearGradient(caseX, caseY, caseX + caseW, caseY + caseH);
      caseGrad.addColorStop(0, '#64748b');
      caseGrad.addColorStop(0.3, '#263040');
      caseGrad.addColorStop(0.75, '#141a24');
      caseGrad.addColorStop(1, '#475569');
      drawRoundedRect(ctx, caseX, caseY, caseW, caseH, caseR);
      ctx.fillStyle = caseGrad;
      ctx.fill();

      // Inner black glass bezel
      drawRoundedRect(
        ctx,
        caseX + 12 * s,
        caseY + 12 * s,
        caseW - 24 * s,
        caseH - 24 * s,
        caseR - 10 * s
      );
      ctx.fillStyle = '#05070a';
      ctx.fill();
    }

    // 2. Clip inside rounded-rectangle OLED display
    ctx.save();
    drawRoundedRect(ctx, scrX, scrY, scrW, scrH, scrR);
    ctx.clip();

    ctx.fillStyle = '#030508';
    ctx.fillRect(scrX, scrY, scrW, scrH);

    const ws = scrW / 632; // internal typography scale
    const pad = Math.round(32 * ws);
    const innerW = scrW - pad * 2;
    let curY = scrY + Math.round(30 * ws);

    // Top WatchOS Status Header
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = theme.colors.ecg;
    ctx.font = `800 ${Math.round(24 * ws)}px ${theme.fontUi}`;
    const topLeftLabel = settings.showBrandLogo
      ? settings.customBrandName.trim() || theme.defaultBrandText
      : isKo
        ? '심전도 · 바이탈'
        : 'ECG · VITALS';
    ctx.fillText(topLeftLabel, scrX + pad + 8 * ws, curY + 14 * ws);

    ctx.textAlign = 'right';
    ctx.fillStyle = audioPauseRemainingSec > 0 ? '#facc15' : '#f8fafc';
    ctx.font = `700 ${Math.round(26 * ws)}px "JetBrains Mono", monospace`;
    ctx.fillText(
      audioPauseRemainingSec > 0
        ? `🔇 ${formatPauseClock(audioPauseRemainingSec)}`
        : formatClock(settings, vitals.timeSec).slice(0, 5),
      scrX + scrW - pad - 8 * ws,
      curY + 14 * ws
    );

    curY += Math.round(44 * ws);

    // Alarm Notification Strip (if active)
    const primaryAlarm = vitals.alarms[0];
    if (primaryAlarm) {
      const blink =
        primaryAlarm.level === 'HIGH'
          ? Math.sin(vitals.timeSec * Math.PI * 4.5) > -0.25
          : true;
      const alertH = Math.round(44 * ws);
      drawRoundedRect(ctx, scrX + pad, curY, innerW, alertH, Math.round(14 * ws));
      ctx.fillStyle =
        primaryAlarm.level === 'HIGH'
          ? blink
            ? '#ef4444'
            : '#7f1d1d'
          : primaryAlarm.level === 'MEDIUM'
            ? '#facc15'
            : '#0a84ff';
      ctx.fill();

      ctx.textAlign = 'center';
      ctx.fillStyle = primaryAlarm.level === 'MEDIUM' ? '#09090b' : '#ffffff';
      ctx.font = `800 ${Math.round(20 * ws)}px ${theme.fontUi}`;
      ctx.fillText(
        isKo ? primaryAlarm.messageKo : primaryAlarm.messageEn,
        cx,
        curY + alertH / 2,
        innerW - 24 * ws
      );
      curY += alertH + Math.round(14 * ws);
    }

    // Hero ECG App Card
    const ecgCardH = Math.round((primaryAlarm ? 174 : 206) * ws);
    if (settings.channels.ecg) {
      drawRoundedRect(ctx, scrX + pad, curY, innerW, ecgCardH, Math.round(22 * ws));
      ctx.fillStyle = '#121620';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 45, 85, 0.28)';
      ctx.lineWidth = 1.5 * ws;
      ctx.stroke();

      ctx.save();
      drawRoundedRect(ctx, scrX + pad, curY, innerW, ecgCardH, Math.round(22 * ws));
      ctx.clip();

      // Subtle watch ECG grid
      const gStep = Math.round(24 * ws);
      ctx.strokeStyle = theme.gridColor;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let gx = scrX + pad; gx <= scrX + pad + innerW; gx += gStep) {
        ctx.moveTo(gx, curY);
        ctx.lineTo(gx, curY + ecgCardH);
      }
      for (let gy = curY; gy <= curY + ecgCardH; gy += gStep) {
        ctx.moveTo(scrX + pad, gy);
        ctx.lineTo(scrX + pad + innerW, gy);
      }
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.fillStyle = '#ff6b86';
      ctx.font = `700 ${Math.round(16 * ws)}px ${theme.fontUi}`;
      ctx.fillText(
        isKo ? '1유도 심전도 (Lead I)' : 'ECG · Lead I',
        scrX + pad + 16 * ws,
        curY + 22 * ws
      );

      ctx.textAlign = 'right';
      ctx.fillStyle = theme.textMuted;
      ctx.font = `600 ${Math.round(14 * ws)}px "JetBrains Mono", monospace`;
      ctx.fillText(
        `${settings.sweepSpeed} mm/s`,
        scrX + pad + innerW - 16 * ws,
        curY + 22 * ws
      );

      if (vitals.artifacts.ecgLeadOff) {
        const midY = curY + ecgCardH * 0.58;
        ctx.strokeStyle = theme.colors.ecg;
        ctx.lineWidth = 2.5 * ws;
        ctx.setLineDash([10 * ws, 8 * ws]);
        ctx.beginPath();
        ctx.moveTo(scrX + pad + 14 * ws, midY);
        ctx.lineTo(scrX + pad + innerW - 14 * ws, midY);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#38bdf8';
        ctx.font = `700 ${Math.round(19 * ws)}px ${theme.fontUi}`;
        ctx.fillText(
          isKo ? '전극·손목 접촉 불량 (LEAD OFF)' : 'ECG CONTACT LOST',
          cx,
          midY - 22 * ws
        );
      } else {
        this.drawWatchTrace(
          ctx,
          this.fastBuffers.ecg,
          scrX + pad + 10 * ws,
          innerW - 20 * ws,
          theme.colors.ecg,
          theme.lineWidth * ws,
          (val) => {
            const norm = (val + 0.9) / 2.7;
            return (
              curY +
              32 * ws +
              (ecgCardH - 42 * ws) * (1 - Math.max(-0.1, Math.min(1.08, norm)))
            );
          },
          settings
        );
      }
      ctx.restore();
      curY += ecgCardH + Math.round(16 * ws);
    }

    // Primary HR & Live Pleth Summary Row
    const hrRowH = Math.round(124 * ws);
    drawRoundedRect(ctx, scrX + pad, curY, innerW, hrRowH, Math.round(22 * ws));
    ctx.fillStyle = '#121620';
    ctx.fill();

    const heartAlpha = 0.35 + this.heartBeatFlash * 0.65;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = `rgba(255, 45, 85, ${heartAlpha.toFixed(2)})`;
    ctx.font = `700 ${Math.round(38 * ws)}px ${theme.fontUi}`;
    ctx.fillText('♥', scrX + pad + 20 * ws, curY + hrRowH * 0.44);

    const hrStr = vitals.displayHr !== null ? String(vitals.displayHr) : '---';
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 ${Math.round(78 * ws)}px ${theme.fontNumeric}`;
    ctx.fillText(hrStr, scrX + pad + 64 * ws, curY + hrRowH * 0.45);
    const hrW = ctx.measureText(hrStr).width;

    ctx.fillStyle = theme.textMuted;
    ctx.font = `700 ${Math.round(20 * ws)}px ${theme.fontUi}`;
    ctx.fillText('BPM', scrX + pad + 74 * ws + hrW, curY + hrRowH * 0.56);

    const rInfo = RHYTHM_CATALOG[vitals.rhythm];
    ctx.fillStyle =
      vitals.highestAlarmLevel === 'HIGH'
        ? '#f87171'
        : vitals.highestAlarmLevel === 'MEDIUM'
          ? '#facc15'
          : '#30d158';
    ctx.font = `700 ${Math.round(17 * ws)}px ${theme.fontUi}`;
    ctx.fillText(
      isKo ? rInfo.nameKo : rInfo.nameEn,
      scrX + pad + 22 * ws,
      curY + hrRowH - Math.round(20 * ws)
    );

    // Right side of HR card: live Pleth pulse sparkline
    if (settings.channels.spo2 && !vitals.artifacts.spo2SensorOff) {
      const spW = Math.round(205 * ws);
      const spH = Math.round(62 * ws);
      const spX = scrX + pad + innerW - spW - Math.round(18 * ws);
      const spY = curY + Math.round(30 * ws);
      this.drawWatchTrace(
        ctx,
        this.fastBuffers.spo2,
        spX,
        spW,
        theme.colors.spo2,
        2.5 * ws,
        (val) => spY + spH * (1 - Math.max(0.02, Math.min(0.98, val))),
        settings,
        false
      );
    }

    curY += hrRowH + Math.round(16 * ws);

    // Bottom Modular Complication Grid (SpO2, BP, RESP, TEMP — auto-excludes ABP & EtCO2)
    interface CompTile {
      key: string;
      label: string;
      value: string;
      unit: string;
      color: string;
      ringPct?: number;
      cuffBarPct?: number;
    }
    const tiles: CompTile[] = [];
    if (settings.channels.spo2) {
      tiles.push({
        key: 'spo2',
        label: isKo ? '산소포화도' : 'SpO2',
        value: vitals.displaySpo2 !== null ? `${vitals.displaySpo2}%` : '---',
        unit: vitals.artifacts.spo2SensorOff ? (isKo ? '센서확인' : 'OFF') : 'O₂',
        color: theme.colors.spo2,
        ringPct: vitals.displaySpo2 !== null ? vitals.displaySpo2 / 100 : 0,
      });
    }
    if (settings.channels.nibp) {
      tiles.push({
        key: 'bp',
        label: isKo ? '혈압 BP' : 'BLOOD PRESSURE',
        value: vitals.nibpMeasuring
          ? `${vitals.nibpCuffPressure}`
          : vitals.nibpSys > 0
            ? `${vitals.nibpSys}/${vitals.nibpDia}`
            : '---',
        unit: vitals.nibpMeasuring
          ? isKo
            ? '커프 가압 중'
            : 'CUFF mmHg'
          : 'mmHg',
        color: theme.colors.nibp,
        cuffBarPct: vitals.nibpMeasuring
          ? Math.min(1, vitals.nibpCuffPressure / 200)
          : undefined,
      });
    }
    if (settings.channels.resp) {
      tiles.push({
        key: 'resp',
        label: isKo ? '호흡수' : 'RESP RATE',
        value: vitals.displayRr !== null ? String(vitals.displayRr) : '---',
        unit: isKo ? '회/분' : '/min',
        color: theme.colors.resp,
      });
    }
    if (settings.channels.temp) {
      tiles.push({
        key: 'temp',
        label: isKo ? '피부 온도' : 'SKIN TEMP',
        value: `${vitals.temp.toFixed(1)}°`,
        unit: '°C',
        color: theme.colors.temp,
      });
    }

    const footerReserve = Math.round(52 * ws);
    const availH = scrY + scrH - footerReserve - curY;

    if (tiles.length > 0 && availH > 60 * ws) {
      const cols = tiles.length === 1 ? 1 : 2;
      const rows = Math.ceil(tiles.length / cols);
      const gap = Math.round(14 * ws);
      const tileW = (innerW - gap * (cols - 1)) / cols;
      const tileH = Math.min(
        Math.round(145 * ws),
        (availH - gap * (rows - 1)) / rows
      );

      tiles.forEach((tile, idx) => {
        const colIdx = idx % cols;
        const rowIdx = Math.floor(idx / cols);
        const spanFull = tiles.length === 3 && idx === 2;
        const thisTileW = spanFull ? innerW : tileW;
        const tx = scrX + pad + (spanFull ? 0 : colIdx * (tileW + gap));
        const ty = curY + rowIdx * (tileH + gap);

        drawRoundedRect(ctx, tx, ty, thisTileW, tileH, Math.round(22 * ws));
        ctx.fillStyle = '#121620';
        ctx.fill();
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
        ctx.lineWidth = 1.4 * ws;
        ctx.stroke();

        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillStyle = tile.color;
        ctx.font = `800 ${Math.round(17 * ws)}px ${theme.fontUi}`;
        ctx.fillText(tile.label, tx + 18 * ws, ty + 14 * ws);

        // Mini circular ring gauge for SpO2
        if (tile.ringPct !== undefined) {
          const r = Math.round(20 * ws);
          const rx = tx + thisTileW - 18 * ws - r;
          const ry = ty + 16 * ws + r;
          ctx.strokeStyle = 'rgba(255,255,255,0.12)';
          ctx.lineWidth = 5 * ws;
          ctx.beginPath();
          ctx.arc(rx, ry, r, 0, Math.PI * 2);
          ctx.stroke();

          ctx.strokeStyle = tile.color;
          ctx.beginPath();
          ctx.arc(
            rx,
            ry,
            r,
            -Math.PI / 2,
            -Math.PI / 2 + Math.PI * 2 * tile.ringPct
          );
          ctx.stroke();
        }

        ctx.fillStyle = '#ffffff';
        ctx.font = `800 ${Math.round(
          (tile.value.length > 5 ? 40 : 48) * ws
        )}px ${theme.fontNumeric}`;
        ctx.textBaseline = 'bottom';
        ctx.fillText(
          tile.value,
          tx + 18 * ws,
          ty + tileH - Math.round(14 * ws),
          thisTileW - 36 * ws
        );

        ctx.textAlign = 'right';
        ctx.fillStyle = theme.textMuted;
        ctx.font = `600 ${Math.round(15 * ws)}px ${theme.fontUi}`;
        ctx.fillText(tile.unit, tx + thisTileW - 18 * ws, ty + tileH - Math.round(18 * ws));

        if (tile.cuffBarPct !== undefined) {
          const bx = tx + 18 * ws;
          const by = ty + tileH - 10 * ws;
          const bw = thisTileW - 36 * ws;
          ctx.fillStyle = 'rgba(255,255,255,0.12)';
          ctx.fillRect(bx, by, bw, 4 * ws);
          ctx.fillStyle = tile.color;
          ctx.fillRect(bx, by, bw * tile.cuffBarPct, 4 * ws);
        }
      });
    }

    // Bottom Watch Footer Micro Status
    const footY = scrY + scrH - Math.round(28 * ws);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (vitals.highestAlarmLevel === 'HIGH') {
      ctx.fillStyle = '#f87171';
      ctx.font = `800 ${Math.round(18 * ws)}px ${theme.fontUi}`;
      ctx.fillText(
        isKo ? '긴급 SOS · 이상 심박 감지됨' : 'EMERGENCY SOS · CRITICAL ALERT',
        cx,
        footY
      );
    } else {
      ctx.fillStyle = theme.textMuted;
      ctx.font = `600 ${Math.round(16 * ws)}px ${theme.fontUi}`;
      ctx.fillText(
        `${settings.patientName || 'USER'}  ·  BAT 94%`,
        cx,
        footY
      );
    }

    ctx.restore(); // end square watch screen clip

    if (settings.showWatchBezel) {
      drawRoundedRect(ctx, scrX, scrY, scrW, scrH, scrR);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.lineWidth = 2 * s;
      ctx.stroke();
    }

    if (settings.crtEffect) {
      this.drawCrtOverlay(ctx, width, height);
    }
    ctx.restore();
  }
}
