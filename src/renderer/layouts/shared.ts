import {
  AlarmLevel,
  DEFAULT_ALARM_LIMITS,
  EvaluatedVitals,
  MonitorSettings,
  PatientMode,
  RHYTHM_CATALOG,
  resolveEtco2Pattern,
} from '../../types/vital';
import { MonitorTheme } from '../themes';

export type WaveChannelKey = 'ecg' | 'abp' | 'spo2' | 'etco2' | 'resp';

export interface ChannelBuffer {
  data: Float32Array;
  /** First & second chronological extrema in each decimation bucket (min-max peak preservation) */
  v1: Float32Array;
  v2: Float32Array;
  /** Per-bucket marker flag (e.g. R-wave SYNC cardioversion sense triangle on ECG) */
  markers: Uint8Array;
  valid: Uint8Array;
  cursor: number;
}

export interface BufferBundle {
  ecg: ChannelBuffer;
  abp: ChannelBuffer;
  spo2: ChannelBuffer;
  etco2: ChannelBuffer;
  resp: ChannelBuffer;
}

export interface LayoutRenderArgs {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  vitals: EvaluatedVitals;
  settings: MonitorSettings;
  theme: MonitorTheme;
  isKo: boolean;
  buffers: BufferBundle;
  heartBeatFlash: number;
  audioPauseRemainingSec: number;
}

export function getPatientModeLabel(
  mode: PatientMode,
  isKo: boolean,
  style: 'full' | 'short' | 'upper' = 'full'
): string {
  if (isKo) {
    if (mode === 'pediatric') return '소아';
    if (mode === 'neonate') return '신생아';
    return '성인';
  }
  if (style === 'upper') {
    if (mode === 'pediatric') return 'PEDI';
    if (mode === 'neonate') return 'NEO';
    return 'ADULT';
  }
  if (style === 'short') {
    if (mode === 'pediatric') return 'Ped';
    if (mode === 'neonate') return 'Neo';
    return 'Adu';
  }
  if (mode === 'pediatric') return 'Pediatric';
  if (mode === 'neonate') return 'Neonate';
  return 'Adult';
}

export function formatPauseClock(remainingSec: number): string {
  const s = Math.max(0, Math.ceil(remainingSec));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export function drawAudioPauseBadge(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  h: number,
  remainingSec: number,
  isKo: boolean,
  scale: number,
  fontUi: string
): number {
  if (remainingSec <= 0) return 0;
  const clock = formatPauseClock(remainingSec);
  const text = isKo ? `알람 일시정지 ${clock}` : `AUDIO PAUSED ${clock}`;

  ctx.save();
  ctx.font = `800 ${Math.round(17 * scale)}px ${fontUi}`;
  const textW = ctx.measureText(text).width;
  const iconW = Math.round(22 * scale);
  const padX = Math.round(12 * scale);
  const w = padX + iconW + Math.round(6 * scale) + textW + padX;

  drawRoundedRect(ctx, x, y, w, h, Math.round(5 * scale));
  ctx.fillStyle = '#facc15';
  ctx.fill();
  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = Math.max(1, 1.4 * scale);
  ctx.stroke();

  // Crisp crossed-bell vector icon
  const icx = x + padX + iconW * 0.45;
  const icy = y + h * 0.5;
  const r = Math.min(h * 0.28, 8 * scale);
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = Math.max(1.4, 2 * scale);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(icx, icy - r * 0.15, r * 0.72, Math.PI, 0, false);
  ctx.lineTo(icx + r * 0.9, icy + r * 0.55);
  ctx.lineTo(icx - r * 0.9, icy + r * 0.55);
  ctx.closePath();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(icx - r * 1.05, icy - r * 0.95);
  ctx.lineTo(icx + r * 1.05, icy + r * 0.95);
  ctx.stroke();

  ctx.fillStyle = '#09090b';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + padX + iconW + Math.round(6 * scale), icy + Math.round(0.5 * scale));
  ctx.restore();
  return w;
}

export function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

export function formatClock(settings: MonitorSettings, elapsedSec: number): string {
  if (settings.clockMode === 'realtime') {
    const now = new Date();
    return now.toTimeString().slice(0, 8);
  }
  const parts = settings.customClockStart.split(':').map((n) => parseInt(n, 10));
  const h = Number.isFinite(parts[0]) ? parts[0] : 2;
  const m = Number.isFinite(parts[1]) ? parts[1] : 14;
  const s = Number.isFinite(parts[2]) ? parts[2] : 0;
  const total = Math.floor(h * 3600 + m * 60 + s + elapsedSec) % 86400;
  const hh = String(Math.floor(total / 3600)).padStart(2, '0');
  const mm = String(Math.floor((total % 3600) / 60)).padStart(2, '0');
  const ss = String(total % 60).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

export function formatDateStamp(style: 'nk' | 'siemens' | 'philips'): string {
  const d = new Date();
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const yyyy = d.getFullYear();
  if (style === 'nk') return `${mm}-${dd}-${yyyy}`;
  if (style === 'siemens') return `${dd}-${months[d.getMonth()]}-${yyyy}`;
  return `${dd} ${months[d.getMonth()]}`;
}

export function getActiveWaveChannels(
  settings: MonitorSettings,
  order: WaveChannelKey[] = ['ecg', 'abp', 'spo2', 'etco2', 'resp']
): WaveChannelKey[] {
  const list: WaveChannelKey[] = [];
  for (const ch of order) {
    if (settings.channels[ch]) list.push(ch);
  }
  if (list.length === 0) list.push('ecg');
  return list;
}

export function drawAlarmLamp(
  ctx: CanvasRenderingContext2D,
  width: number,
  lampH: number,
  vitals: EvaluatedVitals,
  theme: MonitorTheme
): void {
  const level = vitals.highestAlarmLevel;
  if (level === 'NONE') {
    ctx.fillStyle = '#0b1018';
    ctx.fillRect(0, 0, width, lampH);
    return;
  }

  const blinkHigh = Math.sin(vitals.timeSec * Math.PI * 4.5) > -0.15;
  const blinkMed = Math.sin(vitals.timeSec * Math.PI * 2.0) > -0.25;

  if (level === 'HIGH') {
    ctx.fillStyle = blinkHigh ? theme.colors.alarmHighBg : '#450a0a';
  } else if (level === 'MEDIUM') {
    ctx.fillStyle = blinkMed ? theme.colors.alarmMedBg : '#422006';
  } else {
    ctx.fillStyle = theme.colors.alarmLowBg;
  }
  ctx.fillRect(0, 0, width, lampH);
}

export function drawGrid(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  theme: MonitorTheme,
  scale: number
): void {
  const step = Math.round(40 * scale);
  ctx.save();
  ctx.strokeStyle = theme.gridColor;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let gx = x; gx <= x + w; gx += step) {
    ctx.moveTo(gx, y);
    ctx.lineTo(gx, y + h);
  }
  for (let gy = y; gy <= y + h; gy += step) {
    ctx.moveTo(x, gy);
    ctx.lineTo(x + w, gy);
  }
  ctx.stroke();
  ctx.restore();
}

export function drawCrtOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number
): void {
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
  for (let sy = 0; sy < height; sy += 4) {
    ctx.fillRect(0, sy, width, 1.5);
  }
  const grad = ctx.createRadialGradient(
    width / 2,
    height / 2,
    width * 0.35,
    width / 2,
    height / 2,
    width * 0.72
  );
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(0,0,0,0.34)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}

export interface TraceDrawOptions {
  color: string;
  lineWidth: number;
  glow?: number;
  fillEtco2Alpha?: number;
  showLeadingDot?: boolean;
  invertPleth?: boolean;
  gapRatio?: number;
}

export function mapChannelValueToY(
  channel: WaveChannelKey,
  val: number,
  top: number,
  height: number,
  invertPleth = false
): number {
  if (channel === 'ecg') {
    const norm = (val + 0.9) / 2.7;
    return top + height * (1 - Math.max(-0.12, Math.min(1.1, norm)));
  }
  if (channel === 'abp') {
    const norm = val / 170;
    return top + height * (1 - Math.max(0, Math.min(1.04, norm)));
  }
  if (channel === 'spo2') {
    const clamped = Math.max(0, Math.min(1, val));
    const v = invertPleth ? 1 - clamped : clamped;
    return top + height * (1 - v);
  }
  if (channel === 'etco2') {
    const norm = val / 55;
    return top + height * (1 - Math.max(0, Math.min(1.04, norm)));
  }
  // resp (-1..+1)
  const norm = (val + 1.1) / 2.2;
  return top + height * (1 - Math.max(0, Math.min(1, norm)));
}

export function drawWaveformTrace(
  ctx: CanvasRenderingContext2D,
  channel: WaveChannelKey,
  buf: ChannelBuffer,
  x: number,
  y: number,
  w: number,
  h: number,
  vitals: EvaluatedVitals,
  settings: MonitorSettings,
  isKo: boolean,
  scale: number,
  opts: TraceDrawOptions
): void {
  ctx.save();

  // ECG Lead Off technical dashed line
  if (channel === 'ecg' && vitals.artifacts.ecgLeadOff) {
    const midY = y + h * 0.55;
    ctx.strokeStyle = opts.color;
    ctx.lineWidth = Math.max(2, 2.4 * scale);
    ctx.setLineDash([12 * scale, 10 * scale]);
    ctx.beginPath();
    ctx.moveTo(x, midY);
    ctx.lineTo(x + w, midY);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#22d3ee';
    ctx.font = `800 ${Math.round(21 * scale)}px "Inter", "Noto Sans KR", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      isKo ? '--- ECG 전극 탈락 (LEADS OFF) ---' : '--- ECG LEADS OFF ---',
      x + w / 2,
      midY - 22 * scale
    );
    ctx.restore();
    return;
  }

  const len = buf.data.length;
  const gapRatio = opts.gapRatio ?? 0.032;
  const mapY = (v: number) => mapChannelValueToY(channel, v, y, h, opts.invertPleth);

  ctx.strokeStyle = opts.color;
  ctx.lineWidth = Math.max(1.2, opts.lineWidth);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  if (opts.glow && opts.glow > 0) {
    ctx.shadowColor = opts.color;
    ctx.shadowBlur = opts.glow;
  }

  if (settings.sweepMode === 'erase') {
    const gapSamples = Math.max(14, Math.round(len * gapRatio));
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

    if (opts.showLeadingDot !== false) {
      const prevIdx = (head - 1 + len) % len;
      if (buf.valid[prevIdx]) {
        const hx = x + (prevIdx / (len - 1)) * w;
        const hy = mapY(buf.data[prevIdx]);
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(hx, hy, Math.max(2.2, 3.2 * scale), 0, Math.PI * 2);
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

  // Synchronized Cardioversion (SYNC) R-wave sense markers (▼) + top-right SYNC badge on ECG
  if (channel === 'ecg' && vitals.artifacts.syncCardioversion && !vitals.artifacts.ecgLeadOff) {
    ctx.shadowBlur = 0;
    const gapSamples =
      settings.sweepMode === 'erase' ? Math.max(14, Math.round(len * gapRatio)) : 0;
    const head = buf.cursor;
    const triHalf = Math.max(4, 5.5 * scale);
    const triH = Math.max(6, 8.5 * scale);

    ctx.fillStyle = '#fde047';
    for (let i = 0; i < len; i++) {
      const idx = settings.sweepMode === 'erase' ? i : (head + i) % len;
      if (settings.sweepMode === 'erase' && (i - head + len) % len < gapSamples) {
        continue;
      }
      if (!buf.valid[idx] || !buf.markers[idx]) continue;
      const px = x + (i / (len - 1)) * w;
      const peakVal = Math.max(buf.v1[idx], buf.v2[idx]);
      const tipY = Math.max(y + triH + 3 * scale, mapY(peakVal) - 4 * scale);
      ctx.beginPath();
      ctx.moveTo(px, tipY);
      ctx.lineTo(px - triHalf, tipY - triH);
      ctx.lineTo(px + triHalf, tipY - triH);
      ctx.closePath();
      ctx.fill();
    }

    // Compact SYNC mode pill at top-right of ECG lane
    const pillW = Math.round(64 * scale);
    const pillH = Math.round(20 * scale);
    const pillX = x + w - pillW - Math.round(8 * scale);
    const pillY = y + Math.round(6 * scale);
    ctx.fillStyle = 'rgba(250, 204, 21, 0.22)';
    drawRoundedRect(ctx, pillX, pillY, pillW, pillH, Math.round(4 * scale));
    ctx.fill();
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = Math.max(1, 1.4 * scale);
    ctx.stroke();
    ctx.fillStyle = '#fef08a';
    ctx.font = `800 ${Math.round(12 * scale)}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SYNC', pillX + pillW / 2, pillY + pillH / 2 + 0.5);
  }

  // Optional EtCO2 fill under capnogram
  if (channel === 'etco2' && vitals.etco2 > 0 && (opts.fillEtco2Alpha ?? 0) > 0) {
    ctx.shadowBlur = 0;
    ctx.fillStyle = opts.color;
    ctx.globalAlpha = opts.fillEtco2Alpha ?? 0.14;
    const baseY = mapY(0);
    const gapSamples =
      settings.sweepMode === 'erase' ? Math.max(14, Math.round(len * gapRatio)) : 0;
    const head = buf.cursor;

    for (let i = 0; i < len - 1; i += 2) {
      const idx = settings.sweepMode === 'erase' ? i : (head + i) % len;
      if (settings.sweepMode === 'erase' && (i - head + len) % len < gapSamples) {
        continue;
      }
      if (!buf.valid[idx] || buf.data[idx] <= 0.5) continue;
      const px = x + (i / (len - 1)) * w;
      const py = mapY(buf.data[idx]);
      ctx.fillRect(px, py, Math.max(1.5, (w / len) * 2.2), baseY - py);
    }
  }

  ctx.restore();
}

/**
 * Per-parameter alarm priority (used heavily by Siemens SC 7000 full-box inversion
 * and Philips/GE/Nihon Kohden parameter-level visual cues).
 */
export function getParameterAlarmLevel(
  param: 'ecg' | 'abp' | 'spo2' | 'etco2' | 'resp' | 'nibp' | 'temp',
  vitals: EvaluatedVitals,
  settings?: MonitorSettings
): AlarmLevel {
  const rInfo = RHYTHM_CATALOG[vitals.rhythm];
  const mode = settings?.patientMode ?? 'adult';
  const lim = settings?.alarmLimits ?? DEFAULT_ALARM_LIMITS[mode];
  const spo2Desat = Math.min(lim.spo2Low - 7, mode === 'neonate' ? 80 : 85);
  const hrExtremeHigh = Math.max(
    lim.hrHigh + (mode === 'neonate' ? 30 : mode === 'pediatric' ? 35 : 45),
    mode === 'neonate' ? 210 : mode === 'pediatric' ? 195 : 165
  );
  const hrExtremeLow = Math.max(
    20,
    Math.min(
      lim.hrLow - (mode === 'neonate' ? 20 : mode === 'pediatric' ? 15 : 10),
      mode === 'neonate' ? 80 : mode === 'pediatric' ? 55 : 40
    )
  );
  const abpCritLow = Math.max(
    20,
    Math.min(
      lim.abpSysLow - 15,
      mode === 'neonate' ? 38 : mode === 'pediatric' ? 65 : 75
    )
  );
  const abpCritHigh = lim.abpSysHigh + 30;

  if (param === 'ecg') {
    if (vitals.artifacts.ecgLeadOff) return 'LOW';
    if (
      vitals.rhythm === 'ASYSTOLE' ||
      vitals.rhythm === 'AGONAL' ||
      vitals.rhythm === 'VFIB' ||
      vitals.rhythm === 'FINE_VFIB' ||
      vitals.rhythm === 'TORSADES' ||
      vitals.rhythm === 'PEA' ||
      vitals.rhythm === 'VTACH' ||
      vitals.artifacts.pacingNoCapture ||
      vitals.pulseless
    ) {
      return 'HIGH';
    }
    if (
      vitals.displayHr !== null &&
      (vitals.displayHr >= hrExtremeHigh || vitals.displayHr <= hrExtremeLow)
    ) {
      return 'HIGH';
    }
    if (
      vitals.displayHr !== null &&
      (vitals.displayHr > lim.hrHigh || vitals.displayHr < lim.hrLow)
    ) {
      return 'MEDIUM';
    }
    if (
      vitals.rhythm === 'STEMI' ||
      vitals.rhythm === 'SVT' ||
      vitals.rhythm === 'AFIB' ||
      vitals.rhythm === 'AFLUTTER' ||
      vitals.rhythm === 'HYPERKALEMIA' ||
      vitals.rhythm === 'PVC' ||
      vitals.rhythm === 'AV_BLOCK_2_M1' ||
      vitals.rhythm === 'AV_BLOCK_2_M2' ||
      vitals.rhythm === 'ELECTRICAL_ALTERNANS'
    ) {
      return 'MEDIUM';
    }
    return 'NONE';
  }
  if (param === 'spo2') {
    if (vitals.artifacts.spo2SensorOff) return 'LOW';
    if (vitals.displaySpo2 === null) return vitals.pulseless ? 'HIGH' : 'LOW';
    if (vitals.displaySpo2 < spo2Desat) return 'HIGH';
    if (
      vitals.displaySpo2 < lim.spo2Low ||
      (lim.spo2High < 100 && vitals.displaySpo2 > lim.spo2High)
    ) {
      return 'MEDIUM';
    }
    return 'NONE';
  }
  if (param === 'abp') {
    if (!vitals.displayAbp) return vitals.pulseless ? 'HIGH' : 'NONE';
    if (vitals.abpSys < abpCritLow || vitals.abpSys > abpCritHigh) return 'HIGH';
    if (vitals.abpSys < lim.abpSysLow || vitals.abpSys > lim.abpSysHigh) {
      return 'MEDIUM';
    }
    return 'NONE';
  }
  if (param === 'nibp') {
    if (vitals.nibpSys <= 0) return 'NONE';
    if (vitals.nibpSys < abpCritLow || vitals.nibpSys > abpCritHigh) return 'HIGH';
    if (vitals.nibpSys < lim.abpSysLow || vitals.nibpSys > lim.abpSysHigh) {
      return 'MEDIUM';
    }
    return 'NONE';
  }
  if (param === 'resp') {
    if (vitals.displayRr === null) return 'NONE';
    if (vitals.displayRr === 0) return 'HIGH';
    if (vitals.displayRr < lim.rrLow || vitals.displayRr > lim.rrHigh) {
      return 'MEDIUM';
    }
    return 'NONE';
  }
  if (param === 'etco2') {
    if (
      resolveEtco2Pattern(vitals.artifacts) === 'esophageal' &&
      vitals.stageElapsedSec >= 3.5
    ) {
      return 'HIGH';
    }
    if (vitals.displayEtco2 === null) return 'NONE';
    if (
      vitals.displayEtco2 < Math.max(10, lim.etco2Low - 15) ||
      vitals.displayEtco2 > lim.etco2High + 12
    ) {
      return 'HIGH';
    }
    if (
      vitals.displayEtco2 < lim.etco2Low ||
      vitals.displayEtco2 > lim.etco2High
    ) {
      return 'MEDIUM';
    }
    return 'NONE';
  }
  if (param === 'temp') {
    if (vitals.temp >= 39.0 || vitals.temp <= 34.5) return 'MEDIUM';
    return 'NONE';
  }
  void rInfo;
  return 'NONE';
}

export function drawPerfusionBars(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string,
  perfusionIndex: number,
  sensorOff: boolean,
  scale: number,
  count = 5
): void {
  const active = sensorOff ? 0 : Math.round(perfusionIndex * count);
  ctx.save();
  for (let b = 0; b < count; b++) {
    const bh = Math.round((7 + b * 4) * scale);
    ctx.fillStyle = b < active ? color : 'rgba(255,255,255,0.14)';
    ctx.fillRect(
      x + b * Math.round(8 * scale),
      y - bh,
      Math.round(5.5 * scale),
      bh
    );
  }
  ctx.restore();
}

export function drawBatteryIcon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  pct: number,
  strokeColor: string,
  fillColor: string
): void {
  ctx.save();
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = Math.max(1.2, h * 0.1);
  ctx.strokeRect(x, y, w - h * 0.18, h);
  ctx.fillStyle = strokeColor;
  ctx.fillRect(x + w - h * 0.18, y + h * 0.28, h * 0.18, h * 0.44);
  const innerW = (w - h * 0.18 - h * 0.24) * Math.max(0, Math.min(1, pct));
  ctx.fillStyle = fillColor;
  ctx.fillRect(x + h * 0.12, y + h * 0.14, innerW, h - h * 0.28);
  ctx.restore();
}
