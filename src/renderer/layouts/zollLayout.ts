import { RHYTHM_CATALOG } from '../../types/vital';
import {
  LayoutRenderArgs,
  WaveChannelKey,
  drawAlarmLamp,
  drawAudioPauseBadge,
  drawBatteryIcon,
  drawCrtOverlay,
  drawGrid,
  drawRoundedRect,
  drawWaveformTrace,
  formatClock,
  formatDateStamp,
  getActiveWaveChannels,
  getParameterAlarmLevel,
  getPatientModeLabel,
} from './shared';

/**
 * Authentic ZOLL X Series Monitor-Defibrillator Layout (calibrated from ZOLL_X_Series.JPG):
 * - Top status bar: Date + Clock + Bright Blue `Adult` pill + Bright Green Battery % pill + Elapsed Case Timer
 * - Left-edge VERTICAL ICON SIDEBAR (~7.5% width): 7 crisp high-contrast ZOLL icons
 *   (`I, II, III`, `12`, `CO2`, `+`, `SYNC`, `Print`, `↩`)
 * - Right-edge NARROW COLOR-RIBBON PARAMETER COLUMN (~24% width):
 *   Solid colored top header ribbons with BLACK bold titles (`HR` green, `NIBP` blue, `ABP` red,
 *   `Resp` pink, `SpO2` yellow, `EtCO2` cyan, `Temp` white) + crisp readings underneath
 * - Center Waveform Field (~68.5% width):
 *   - Top Cyan status bar (turns solid Red/Yellow on alarm!)
 *   - Live ECG (`Pads  1.0 cm/mV`) + active traces
 *   - AUTOMATIC LIVE ZOLL Real CPR Help® DASHBOARD whenever `vitals.artifacts.cprActive === true`:
 *     animated compression bar graph + light-blue `CPR | CPR Time` header + live Depth (cm),
 *     Rate (cpm), Release bar meter, and iconic ZOLL PPI diamond!
 *   - Clean compact `DEFIB 200 J · PADS · SYNC OFF` standby bar when CPR is not active
 */
export function renderZollLayout(args: LayoutRenderArgs): void {
  const {
    ctx,
    width,
    height,
    vitals,
    settings,
    theme,
    isKo,
    buffers,
    heartBeatFlash,
    audioPauseRemainingSec,
  } = args;
  const scale = width / 1920;

  ctx.save();
  ctx.fillStyle = theme.bg;
  ctx.fillRect(0, 0, width, height);

  // 1. Top Alarm Lamp
  const lampH = Math.round(6 * scale);
  drawAlarmLamp(ctx, width, lampH, vitals, theme);

  // 2. Top Compact ZOLL Status Bar (Date, Clock, Blue "Adult" pill, Green Battery pill, Elapsed Timer)
  const topBarH = Math.round(48 * scale);
  const topY = lampH;
  ctx.fillStyle = theme.headerBg;
  ctx.fillRect(0, topY, width, topBarH);
  const topMidY = topY + topBarH / 2;

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#e2e8f0';
  ctx.font = `700 ${Math.round(18 * scale)}px "JetBrains Mono", monospace`;
  let hx = Math.round(16 * scale);
  const dateClock = `${formatDateStamp('nk')}   ${formatClock(settings, vitals.timeSec)}`;
  ctx.fillText(dateClock, hx, topMidY);
  hx += ctx.measureText(dateClock).width + Math.round(24 * scale);

  // Patient Mode Badge (Blue Adult / Teal Pedi / Pink-Violet Neo!)
  const adultW = Math.round(118 * scale);
  const adultH = Math.round(32 * scale);
  ctx.fillStyle =
    settings.patientMode === 'neonate'
      ? '#c026d3'
      : settings.patientMode === 'pediatric'
        ? '#0891b2'
        : '#2589e8';
  ctx.fillRect(hx, topMidY - adultH / 2, adultW, adultH);
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 ${Math.round(18 * scale)}px ${theme.fontUi}`;
  ctx.textAlign = 'center';
  ctx.fillText(
    getPatientModeLabel(settings.patientMode, isKo, 'full'),
    hx + adultW / 2,
    topMidY,
    adultW - Math.round(10 * scale)
  );
  hx += adultW + Math.round(20 * scale);

  if (settings.showBrandLogo) {
    const brand = settings.customBrandName.trim() || theme.defaultBrandText;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#94a3b8';
    ctx.font = `800 ${Math.round(18 * scale)}px ${theme.fontUi}`;
    ctx.fillText(brand, hx, topMidY);
    hx += ctx.measureText(brand).width + Math.round(20 * scale);
  }

  if (audioPauseRemainingSec > 0) {
    drawAudioPauseBadge(
      ctx,
      hx,
      topMidY - Math.round(16 * scale),
      Math.round(32 * scale),
      audioPauseRemainingSec,
      isKo,
      scale * 0.88,
      theme.fontUi
    );
  }

  // Top-Right: Green Battery Pill + Bold White Elapsed Case Timer ("00:05:07")
  const timerStr = formatElapsedTimer(vitals.timeSec);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 ${Math.round(26 * scale)}px "JetBrains Mono", monospace`;
  ctx.fillText(timerStr, width - Math.round(16 * scale), topMidY);

  const batX = width - Math.round(265 * scale);
  const batW = Math.round(88 * scale);
  const batH = Math.round(30 * scale);
  drawRoundedRect(ctx, batX, topMidY - batH / 2, batW, batH, Math.round(4 * scale));
  ctx.fillStyle = '#52c444';
  ctx.fill();
  drawBatteryIcon(
    ctx,
    batX + Math.round(8 * scale),
    topMidY - Math.round(8 * scale),
    Math.round(24 * scale),
    Math.round(16 * scale),
    0.94,
    '#052e0c',
    '#052e0c'
  );
  ctx.fillStyle = '#052e0c';
  ctx.font = `800 ${Math.round(15 * scale)}px "JetBrains Mono", monospace`;
  ctx.textAlign = 'right';
  ctx.fillText('94%', batX + batW - Math.round(8 * scale), topMidY);

  // 3. Main 3-Column ZOLL Architecture:
  //    Left Vertical Icon Bar (~7.6%) | Center Waveforms & CPR Help (~68.4%) | Right Color-Ribbon Numerics (~24%)
  const bodyY = topY + topBarH + Math.round(2 * scale);
  const bodyH = height - bodyY - Math.round(4 * scale);

  const leftBarW = Math.round(width * (settings.aspectRatio === '4:3' ? 0.088 : 0.072));
  const rightColW = Math.round(width * (settings.aspectRatio === '4:3' ? 0.27 : 0.235));
  const centerX = leftBarW + Math.round(6 * scale);
  const centerW = width - leftBarW - rightColW - Math.round(14 * scale);
  const rightColX = width - rightColW - Math.round(4 * scale);

  // Draw Left Vertical ZOLL Icon Strip
  drawZollLeftIconBar(
    ctx,
    Math.round(4 * scale),
    bodyY,
    leftBarW - Math.round(6 * scale),
    bodyH,
    isKo,
    scale,
    theme.fontUi,
    Boolean(vitals.artifacts.syncCardioversion)
  );

  // Draw Right Color-Ribbon Parameter Column
  drawZollRightColumn(
    ctx,
    rightColX,
    bodyY,
    rightColW,
    bodyH,
    vitals,
    settings,
    theme,
    isKo,
    scale,
    heartBeatFlash
  );

  // 4. Center Field: Top Cyan/Alarm Status Bar + Waveforms + Live Real CPR Help® (when CPR active) OR Defib Standby Strip
  const msgBarH = Math.round(38 * scale);
  const topAlarm = vitals.alarms[0];
  if (topAlarm) {
    const blink =
      topAlarm.level === 'HIGH'
        ? Math.sin(vitals.timeSec * Math.PI * 4.5) > -0.25
        : true;
    ctx.fillStyle =
      topAlarm.level === 'HIGH'
        ? blink
          ? theme.colors.alarmHighBg
          : '#6b1015'
        : topAlarm.level === 'MEDIUM'
          ? theme.colors.alarmMedBg
          : '#4dc8e8';
    ctx.fillRect(centerX, bodyY, centerW, msgBarH);
    ctx.fillStyle = topAlarm.level === 'HIGH' ? '#ffffff' : '#05080c';
    ctx.font = `800 ${Math.round(21 * scale)}px ${theme.fontUi}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      isKo ? topAlarm.messageKo : topAlarm.messageEn,
      centerX + Math.round(14 * scale),
      bodyY + msgBarH / 2,
      centerW - Math.round(28 * scale)
    );
  } else {
    // Calm signature ZOLL bright cyan status bar (exact ZOLL_X_Series.JPG!)
    ctx.fillStyle = '#4dc8e8';
    ctx.fillRect(centerX, bodyY, centerW, msgBarH);
    ctx.fillStyle = '#04121a';
    ctx.font = `800 ${Math.round(18 * scale)}px ${theme.fontUi}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      `${settings.patientName || 'EMS PATIENT'}  ·  ${RHYTHM_CATALOG[vitals.rhythm].shortLabel}  ·  ${
        isKo ? '패드 감시 중' : 'PADS MONITORING'
      }`,
      centerX + Math.round(14 * scale),
      bodyY + msgBarH / 2,
      centerW - Math.round(28 * scale)
    );
  }

  const centerContentY = bodyY + msgBarH + Math.round(6 * scale);
  const centerContentH = bodyH - msgBarH - Math.round(6 * scale);

  if (vitals.artifacts.cprActive) {
    // Authentic ZOLL Real CPR Help® Live Dashboard in lower ~47% of center field!
    const cprPanelH = Math.round(centerContentH * 0.47);
    const waveAreaH = centerContentH - cprPanelH - Math.round(8 * scale);

    if (settings.showGrid) {
      drawGrid(ctx, centerX, centerContentY, centerW, waveAreaH, theme, scale);
    }

    // Show top 2 primary traces cleanly above Real CPR Help (ECG + Pleth or ABP)
    const cprWaves = getActiveWaveChannels(settings, ['ecg', 'abp', 'spo2']).slice(0, 2);
    const wRowH = waveAreaH / cprWaves.length;
    cprWaves.forEach((ch, idx) => {
      drawZollWaveRow(
        ctx,
        ch,
        centerX,
        centerContentY + idx * wRowH,
        centerW,
        wRowH,
        vitals,
        settings,
        theme,
        buffers,
        isKo,
        scale
      );
    });

    drawZollRealCprHelpPanel(
      ctx,
      centerX,
      centerContentY + waveAreaH + Math.round(6 * scale),
      centerW,
      cprPanelH,
      vitals,
      theme,
      isKo,
      scale
    );
  } else {
    // Normal monitoring: full-height active waveforms + crisp compact bottom DEFIB standby strip
    const standbyH = Math.round(54 * scale);
    const waveAreaH = centerContentH - standbyH - Math.round(8 * scale);

    if (settings.showGrid) {
      drawGrid(ctx, centerX, centerContentY, centerW, waveAreaH, theme, scale);
    }

    const activeWaves = getActiveWaveChannels(settings, ['ecg', 'abp', 'spo2', 'etco2', 'resp']);
    const wRowH = waveAreaH / activeWaves.length;
    activeWaves.forEach((ch, idx) => {
      const ry = centerContentY + idx * wRowH;
      if (idx > 0) {
        ctx.strokeStyle = '#1e2734';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(centerX, ry);
        ctx.lineTo(centerX + centerW, ry);
        ctx.stroke();
      }
      drawZollWaveRow(ctx, ch, centerX, ry, centerW, wRowH, vitals, settings, theme, buffers, isKo, scale);
    });

    // Compact bottom ZOLL Defib / Pacer / Sync Standby Strip
    const sbY = centerContentY + waveAreaH + Math.round(6 * scale);
    ctx.fillStyle = '#0d141d';
    ctx.fillRect(centerX, sbY, centerW, standbyH);
    ctx.strokeStyle = '#3a4a60';
    ctx.lineWidth = Math.max(1.2, 1.8 * scale);
    ctx.strokeRect(centerX, sbY, centerW, standbyH);

    const isPacerActive = vitals.rhythm === 'PACED' || Boolean(vitals.artifacts.pacingNoCapture);
    const isSyncActive = Boolean(vitals.artifacts.syncCardioversion);
    const tagW = Math.round((isPacerActive ? 236 : 196) * scale);
    const accentColor = isPacerActive
      ? vitals.artifacts.pacingNoCapture
        ? '#f87171'
        : '#4ade80'
      : isSyncActive
        ? '#fde047'
        : '#f5dc28';

    ctx.fillStyle = isSyncActive && !isPacerActive ? '#3b330c' : '#1e293b';
    ctx.fillRect(centerX + Math.round(4 * scale), sbY + Math.round(4 * scale), tagW, standbyH - Math.round(8 * scale));
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = Math.max(1.5, 2 * scale);
    ctx.strokeRect(centerX + Math.round(4 * scale), sbY + Math.round(4 * scale), tagW, standbyH - Math.round(8 * scale));

    ctx.fillStyle = accentColor;
    ctx.font = `800 ${Math.round((isPacerActive ? 19 : 22) * scale)}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const tagLabel = isPacerActive
      ? `PACER ${vitals.rhythm === 'PACED' ? vitals.hr || 70 : 70} ppm · ${vitals.artifacts.pacingNoCapture ? '40 mA' : '70 mA'}`
      : isSyncActive
        ? 'SYNC 100 J'
        : 'DEFIB 200 J';
    ctx.fillText(tagLabel, centerX + Math.round(4 * scale) + tagW / 2, sbY + standbyH / 2);

    ctx.fillStyle = isPacerActive && vitals.artifacts.pacingNoCapture ? '#fca5a5' : isSyncActive ? '#fef08a' : '#cbd5e1';
    ctx.font = `700 ${Math.round(18 * scale)}px ${theme.fontUi}`;
    ctx.textAlign = 'left';
    const statusText = isPacerActive
      ? vitals.artifacts.pacingNoCapture
        ? isKo
          ? `경피 페이싱 중  ·  ⚠ 포착 실패 (출력 증량 필요)  ·  유도 ${settings.ecgLeadLabel}`
          : `TCP PACER ACTIVE  ·  ⚠ LOSS OF CAPTURE (INCREASE mA)  ·  LEAD ${settings.ecgLeadLabel}`
        : isKo
          ? `경피 페이싱 포착됨 (CAPTURE)  ·  유도 ${settings.ecgLeadLabel}`
          : `TCP PACER CAPTURE OK  ·  LEAD ${settings.ecgLeadLabel}`
      : isSyncActive
        ? isKo
          ? `PADS 연결됨  ·  SYNC ON (R파 동기화)  ·  유도 ${settings.ecgLeadLabel}`
          : `PADS CONNECTED  ·  SYNC ON (R-WAVE SENSE)  ·  LEAD ${settings.ecgLeadLabel}`
        : isKo
          ? `PADS 연결됨  ·  SYNC OFF  ·  유도 ${settings.ecgLeadLabel}`
          : `PADS CONNECTED  ·  SYNC OFF  ·  LEAD ${settings.ecgLeadLabel}`;
    ctx.fillText(
      statusText,
      centerX + tagW + Math.round(24 * scale),
      sbY + standbyH / 2,
      centerW - tagW - Math.round(36 * scale)
    );
  }

  if (settings.crtEffect) {
    drawCrtOverlay(ctx, width, height);
  }
  ctx.restore();
}

function drawZollLeftIconBar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  isKo: boolean,
  scale: number,
  fontUi: string,
  syncActive = false
): void {
  ctx.save();
  ctx.fillStyle = '#040608';
  ctx.fillRect(x, y, w, h);

  // Right vertical separator border
  ctx.strokeStyle = '#4a5a70';
  ctx.lineWidth = Math.max(1.2, 1.8 * scale);
  ctx.beginPath();
  ctx.moveTo(x + w, y);
  ctx.lineTo(x + w, y + h);
  ctx.stroke();

  const items: Array<{ top: string; bot?: string; kind: 'text' | 'lead12' | 'cross' | 'box' | 'return' }> = [
    { top: 'I, II,', bot: 'III...', kind: 'text' },
    { top: '12', kind: 'lead12' },
    { top: 'CO2', kind: 'text' },
    { top: '+', kind: 'cross' },
    { top: 'SYNC', kind: 'text' },
    { top: isKo ? '출력' : 'LOG', kind: 'box' },
    { top: '↩', kind: 'return' },
  ];

  const rowH = h / items.length;
  items.forEach((it, idx) => {
    const ry = y + idx * rowH;
    const cx = x + w / 2;
    const cy = ry + rowH / 2;

    if (idx > 0) {
      ctx.strokeStyle = '#253040';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x + Math.round(6 * scale), ry);
      ctx.lineTo(x + w - Math.round(6 * scale), ry);
      ctx.stroke();
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f1f5f9';

    if (it.kind === 'cross') {
      // Bold thick white EMS treatment cross (exact ZOLL_X_Series.JPG!)
      const armL = Math.round(44 * scale);
      const armT = Math.round(14 * scale);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(cx - armL / 2, cy - armT / 2, armL, armT);
      ctx.fillRect(cx - armT / 2, cy - armL / 2, armT, armL);
    } else if (it.kind === 'lead12') {
      const bw = Math.round(58 * scale);
      const bh = Math.round(48 * scale);
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = Math.max(2, 2.6 * scale);
      ctx.strokeRect(cx - bw / 2, cy - bh / 2, bw, bh);
      ctx.font = `900 ${Math.round(30 * scale)}px ${fontUi}`;
      ctx.fillText('12', cx, cy + Math.round(2 * scale));
    } else if (it.kind === 'box') {
      const bw = Math.round(62 * scale);
      const bh = Math.round(42 * scale);
      drawRoundedRect(ctx, cx - bw / 2, cy - bh / 2, bw, bh, Math.round(6 * scale));
      ctx.fillStyle = '#e2e8f0';
      ctx.fill();
      ctx.fillStyle = '#06090d';
      ctx.font = `800 ${Math.round(18 * scale)}px ${fontUi}`;
      ctx.fillText(it.top, cx, cy);
    } else if (it.kind === 'return') {
      ctx.font = `900 ${Math.round(44 * scale)}px ${fontUi}`;
      ctx.fillText('↩', cx, cy);
    } else if (it.bot) {
      ctx.font = `800 ${Math.round(21 * scale)}px ${fontUi}`;
      ctx.fillText(it.top, cx, cy - Math.round(12 * scale));
      ctx.fillText(it.bot, cx, cy + Math.round(14 * scale));
    } else {
      if (it.top === 'SYNC' && syncActive) {
        const bw = Math.round(64 * scale);
        const bh = Math.round(38 * scale);
        drawRoundedRect(ctx, cx - bw / 2, cy - bh / 2, bw, bh, Math.round(6 * scale));
        ctx.fillStyle = '#fde047';
        ctx.fill();
        ctx.fillStyle = '#06090d';
        ctx.font = `900 ${Math.round(20 * scale)}px ${fontUi}`;
        ctx.fillText(it.top, cx, cy);
      } else {
        ctx.font = `800 ${Math.round(22 * scale)}px ${fontUi}`;
        ctx.fillText(it.top, cx, cy);
      }
    }
  });
  ctx.restore();
}

function drawZollWaveRow(
  ctx: CanvasRenderingContext2D,
  ch: WaveChannelKey,
  x: number,
  y: number,
  w: number,
  h: number,
  vitals: LayoutRenderArgs['vitals'],
  settings: LayoutRenderArgs['settings'],
  theme: LayoutRenderArgs['theme'],
  buffers: LayoutRenderArgs['buffers'],
  isKo: boolean,
  scale: number
): void {
  const color = theme.colors[ch];
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = color;
  ctx.font = `800 ${Math.round(18 * scale)}px ${theme.fontUi}`;

  const lbl =
    ch === 'ecg'
      ? isKo
        ? `패드 ${settings.ecgLeadLabel}   1.0 cm/mV`
        : `Pads   1.0 cm/mV   ${RHYTHM_CATALOG[vitals.rhythm].shortLabel}`
      : ch === 'abp'
        ? 'ABP  160/0'
        : ch === 'spo2'
          ? 'Pleth'
          : ch === 'etco2'
            ? 'CO2  50/0'
            : 'Resp';
  ctx.fillText(lbl, x + Math.round(10 * scale), y + Math.round(6 * scale));

  const traceX = x + Math.round(10 * scale);
  const traceW = w - Math.round(20 * scale);
  const traceTop = y + Math.round(30 * scale);
  const traceH = Math.max(24, h - Math.round(38 * scale));

  drawWaveformTrace(
    ctx,
    ch,
    buffers[ch],
    traceX,
    traceTop,
    traceW,
    traceH,
    vitals,
    settings,
    isKo,
    scale,
    {
      color,
      lineWidth: theme.lineWidth * scale,
      glow: theme.waveformGlow * scale,
      fillEtco2Alpha: ch === 'etco2' ? 0.14 : 0,
      showLeadingDot: false,
    }
  );
  ctx.restore();
}

function drawZollRealCprHelpPanel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  vitals: LayoutRenderArgs['vitals'],
  theme: LayoutRenderArgs['theme'],
  isKo: boolean,
  scale: number
): void {
  ctx.save();

  // 1. Upper 46%: Animated ZOLL CPR Compression Depth Bar Histogram (matching ZOLL_X_Series.JPG!)
  const histH = Math.round(h * 0.44);
  ctx.fillStyle = '#04080e';
  ctx.fillRect(x, y, w, histH);

  // Target depth rails (5.0 cm - 6.0 cm)
  ctx.strokeStyle = 'rgba(180, 210, 240, 0.35)';
  ctx.setLineDash([4 * scale, 4 * scale]);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x + Math.round(60 * scale), y + histH * 0.25);
  ctx.lineTo(x + w - Math.round(8 * scale), y + histH * 0.25);
  ctx.moveTo(x + Math.round(60 * scale), y + histH * 0.82);
  ctx.lineTo(x + w - Math.round(8 * scale), y + histH * 0.82);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = '#9bb8d6';
  ctx.font = `700 ${Math.round(14 * scale)}px "JetBrains Mono", monospace`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('CPR', x + Math.round(8 * scale), y + Math.round(4 * scale));
  ctx.fillText('0.0', x + Math.round(8 * scale), y + Math.round(22 * scale));
  ctx.textBaseline = 'bottom';
  ctx.fillText('6.0', x + Math.round(8 * scale), y + histH - Math.round(4 * scale));

  // Animated vertical pale-blue compression bars marching across at cprRate!
  const rateCpm = vitals.artifacts.cprRate || 110;
  const barCount = 26;
  const plotX = x + Math.round(62 * scale);
  const plotW = w - Math.round(74 * scale);
  const slotW = plotW / barCount;
  const phase = vitals.timeSec * (rateCpm / 60);
  const latestIdx = Math.floor(phase) % barCount;

  for (let i = 0; i < barCount; i++) {
    const bx = plotX + i * slotW + Math.round(2 * scale);
    const bw = Math.max(4, slotW - Math.round(6 * scale));
    // Deterministic slight human depth variation (5.1 to 5.8 cm)
    const variation = 0.82 + 0.14 * Math.sin(i * 1.9 + Math.floor(phase / barCount) * 3.1);
    const barH = Math.round((histH - Math.round(12 * scale)) * variation);
    const isEraseGap = (i - latestIdx + barCount) % barCount === 1;
    if (isEraseGap) continue;
    ctx.fillStyle = '#b9d4ee';
    ctx.fillRect(bx, y + Math.round(6 * scale), bw, barH);
  }

  // 2. Middle Light Steel-Blue "CPR | CPR Time" Header Strip (exact ZOLL_X_Series.JPG!)
  const hdrY = y + histH + Math.round(2 * scale);
  const hdrH = Math.round(36 * scale);
  ctx.fillStyle = '#bdd2e8';
  ctx.fillRect(x, hdrY, w, hdrH);

  ctx.fillStyle = '#071426';
  ctx.font = `900 ${Math.round(22 * scale)}px ${theme.fontUi}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('CPR', x + Math.round(14 * scale), hdrY + hdrH / 2);

  const cprMin = Math.floor(vitals.stageElapsedSec / 60);
  const cprSec = Math.floor(vitals.stageElapsedSec % 60);
  const cprTimeStr = `${cprMin}:${String(cprSec).padStart(2, '0')}`;
  ctx.textAlign = 'right';
  ctx.font = `800 ${Math.round(19 * scale)}px "JetBrains Mono", monospace`;
  ctx.fillText(
    `${isKo ? 'CPR 경과' : 'CPR Time'}   ${cprTimeStr}`,
    x + w - Math.round(16 * scale),
    hdrY + hdrH / 2
  );

  // 3. Bottom Framed ZOLL Real CPR Help® Metrics Box (Depth | Rate | Release | PPI Diamond!)
  const boxY = hdrY + hdrH;
  const boxH = h - histH - hdrH - Math.round(2 * scale);
  ctx.fillStyle = '#03060a';
  ctx.fillRect(x, boxY, w, boxH);
  ctx.strokeStyle = '#bdd2e8';
  ctx.lineWidth = Math.max(2, 2.5 * scale);
  ctx.strokeRect(x, boxY, w, boxH);

  const liveDepth = (5.4 + 0.3 * Math.sin(phase * 1.3)).toFixed(1);
  const liveRate = Math.round(rateCpm + 2 * Math.sin(phase * 0.7));

  // Column 1: Depth (cm)
  const c1X = x + Math.round(22 * scale);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#e2e8f0';
  ctx.font = `700 ${Math.round(17 * scale)}px ${theme.fontUi}`;
  ctx.fillText(isKo ? '깊이 (cm)' : 'Depth (cm)', c1X, boxY + Math.round(10 * scale));

  ctx.fillStyle = '#5ce848';
  ctx.font = `900 ${Math.round(Math.min(boxH * 0.62, 82 * scale))}px ${theme.fontNumeric}`;
  ctx.textBaseline = 'bottom';
  ctx.fillText(liveDepth, c1X, boxY + boxH - Math.round(8 * scale));

  // Column 2: Rate (cpm)
  const c2X = x + Math.round(w * 0.28);
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#e2e8f0';
  ctx.font = `700 ${Math.round(17 * scale)}px ${theme.fontUi}`;
  ctx.fillText(isKo ? '속도 (회/분)' : 'Rate (cpm)', c2X, boxY + Math.round(10 * scale));

  ctx.fillStyle = '#5ce848';
  ctx.font = `900 ${Math.round(Math.min(boxH * 0.62, 82 * scale))}px ${theme.fontNumeric}`;
  ctx.textBaseline = 'bottom';
  ctx.fillText(String(liveRate), c2X, boxY + boxH - Math.round(8 * scale));

  // Column 3: Release Bar Meter (animates smoothly with chest recoil!)
  const c3X = x + Math.round(w * 0.57);
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#e2e8f0';
  ctx.font = `700 ${Math.round(17 * scale)}px ${theme.fontUi}`;
  ctx.fillText(isKo ? '이완 Release' : 'Release', c3X, boxY + Math.round(10 * scale));

  const relX = c3X + Math.round(106 * scale);
  const relW = Math.round(28 * scale);
  const relH = boxH - Math.round(24 * scale);
  const relY = boxY + Math.round(12 * scale);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = Math.max(1.5, 2 * scale);
  ctx.strokeRect(relX, relY, relW, relH);
  const recoilPct = 0.55 + 0.45 * Math.abs(Math.sin(phase * Math.PI));
  const fillH = relH * recoilPct;
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(relX + 2, relY + relH - fillH, relW - 4, fillH - 2);

  // Column 4: Iconic ZOLL PPI (Perfusion Performance Indicator) Diamond!
  const c4X = x + Math.round(w * 0.77);
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#e2e8f0';
  ctx.font = `700 ${Math.round(17 * scale)}px ${theme.fontUi}`;
  ctx.fillText('PPI', c4X, boxY + Math.round(10 * scale));

  const dCx = c4X + Math.round(92 * scale);
  const dCy = boxY + boxH * 0.54;
  const dR = Math.min(Math.round(boxH * 0.4), Math.round(52 * scale));
  ctx.beginPath();
  ctx.moveTo(dCx, dCy - dR);
  ctx.lineTo(dCx + dR, dCy);
  ctx.lineTo(dCx, dCy + dR);
  ctx.lineTo(dCx - dR, dCy);
  ctx.closePath();
  ctx.fillStyle = '#f8fafc';
  ctx.fill();
  ctx.strokeStyle = '#5ce848';
  ctx.lineWidth = Math.max(2, 3 * scale);
  ctx.stroke();

  ctx.restore();
}

function drawZollRightColumn(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  vitals: LayoutRenderArgs['vitals'],
  settings: LayoutRenderArgs['settings'],
  theme: LayoutRenderArgs['theme'],
  isKo: boolean,
  scale: number,
  heartBeatFlash: number
): void {
  type ZollParam = 'ecg' | 'nibp' | 'abp' | 'resp' | 'spo2' | 'etco2' | 'temp';
  // Exact ZOLL_X_Series.JPG vertical stack order: HR (green), NIBP (blue), ABP (red), Resp (pink), SpO2 (yellow), EtCO2 (cyan), Temp (white)
  const items: ZollParam[] = [];
  if (settings.channels.ecg) items.push('ecg');
  if (settings.channels.nibp) items.push('nibp');
  if (settings.channels.abp) items.push('abp');
  if (settings.channels.resp) items.push('resp');
  if (settings.channels.spo2) items.push('spo2');
  if (settings.channels.etco2) items.push('etco2');
  if (settings.channels.temp) items.push('temp');
  if (items.length === 0) items.push('ecg');

  const slotH = h / items.length;
  const ribbonH = Math.min(Math.round(32 * scale), Math.round(slotH * 0.28));

  ctx.save();
  // Left border separating center waveforms from right parameter stack
  ctx.strokeStyle = '#4a5a70';
  ctx.lineWidth = Math.max(1.2, 1.8 * scale);
  ctx.beginPath();
  ctx.moveTo(x - Math.round(2 * scale), y);
  ctx.lineTo(x - Math.round(2 * scale), y + h);
  ctx.stroke();

  items.forEach((p, idx) => {
    const sy = y + idx * slotH;
    const color = theme.colors[p];
    const alarmLvl = getParameterAlarmLevel(p, vitals, settings);

    // Solid color top ribbon with BLACK bold title & unit (exact ZOLL_X_Series.JPG!)
    const isHighBlink =
      alarmLvl === 'HIGH' && Math.sin(vitals.timeSec * Math.PI * 4.5) > -0.25;
    ctx.fillStyle = isHighBlink ? '#dc2626' : color;
    ctx.fillRect(x, sy, w, ribbonH);

    let title = '';
    let unit = '';
    let mainVal = '---';
    let subVal = '';

    if (p === 'ecg') {
      title = isKo ? '심박 HR' : 'HR';
      unit = 'bpm';
      mainVal = vitals.displayHr !== null ? String(vitals.displayHr) : '---';
      subVal = RHYTHM_CATALOG[vitals.rhythm].shortLabel;
    } else if (p === 'nibp') {
      title = 'NIBP';
      unit = vitals.nibpMeasuring ? `CUFF ${vitals.nibpCuffPressure}` : 'mmHg';
      mainVal = vitals.nibpSys > 0 ? `${vitals.nibpSys}/${vitals.nibpDia}` : '---/---';
      subVal = vitals.nibpMap > 0 ? `(${vitals.nibpMap})` : '';
    } else if (p === 'abp') {
      title = 'ABP';
      unit = 'mmHg';
      mainVal = vitals.displayAbp ? `${vitals.abpSys}/${vitals.abpDia}` : '---/---';
      subVal = vitals.displayAbp ? `(${vitals.abpMap})` : '';
    } else if (p === 'resp') {
      title = isKo ? '호흡 Resp' : 'Resp';
      unit = '/min';
      mainVal = vitals.displayRr !== null ? String(vitals.displayRr) : '---';
      subVal = vitals.rr === 0 ? 'APNEA' : '';
    } else if (p === 'spo2') {
      title = 'SpO2';
      unit = '%';
      mainVal = vitals.displaySpo2 !== null ? String(vitals.displaySpo2) : '---';
      subVal =
        vitals.displaySpo2 !== null && !vitals.pulseless ? `PR ${vitals.hr}` : '';
    } else if (p === 'etco2') {
      title = 'EtCO2';
      unit = 'mmHg';
      mainVal = vitals.displayEtco2 !== null ? String(vitals.displayEtco2) : '---';
      subVal = `RR ${vitals.displayRr ?? '---'}`;
    } else {
      title = isKo ? '체온 Temp' : 'Temp';
      unit = '°C';
      mainVal = vitals.temp.toFixed(1);
      subVal = 'T1';
    }

    ctx.fillStyle = isHighBlink ? '#ffffff' : '#05080c';
    ctx.font = `900 ${Math.round(17 * scale)}px ${theme.fontUi}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, x + Math.round(10 * scale), sy + ribbonH / 2);

    ctx.textAlign = 'right';
    ctx.font = `800 ${Math.round(14 * scale)}px "JetBrains Mono", monospace`;
    ctx.fillText(unit, x + w - Math.round(10 * scale), sy + ribbonH / 2);

    // Numeric reading underneath ribbon on pure black
    const bodyTop = sy + ribbonH;
    const bodyH = Math.max(24, slotH - ribbonH);
    const isPair = mainVal.includes('/');
    const fSz = Math.min(
      Math.round(bodyH * (isPair ? 0.56 : 0.78)),
      isPair ? Math.round(64 * scale) : Math.round(108 * scale)
    );

    ctx.fillStyle = color;
    ctx.font = `900 ${fSz}px ${theme.fontNumeric}`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(mainVal, x + w - Math.round(12 * scale), bodyTop + bodyH * 0.48, w - Math.round(28 * scale));

    if (p === 'ecg' && !vitals.artifacts.ecgLeadOff) {
      ctx.fillStyle = `rgba(92, 232, 72, ${(0.25 + heartBeatFlash * 0.75).toFixed(2)})`;
      ctx.font = `700 ${Math.round(24 * scale)}px ${theme.fontUi}`;
      ctx.textAlign = 'left';
      ctx.fillText('♥', x + Math.round(12 * scale), bodyTop + bodyH * 0.36);
    }

    if (subVal) {
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      ctx.fillStyle = '#cbd5e1';
      ctx.font = `700 ${Math.round(16 * scale)}px "JetBrains Mono", monospace`;
      ctx.fillText(subVal, x + Math.round(12 * scale), sy + slotH - Math.round(6 * scale));
    }
  });
  ctx.restore();
}

function formatElapsedTimer(sec: number): string {
  const total = Math.max(0, Math.floor(sec));
  const hh = String(Math.floor(total / 3600)).padStart(2, '0');
  const mm = String(Math.floor((total % 3600) / 60)).padStart(2, '0');
  const ss = String(total % 60).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}
