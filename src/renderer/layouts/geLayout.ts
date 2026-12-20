import { RHYTHM_CATALOG } from '../../types/vital';
import {
  LayoutRenderArgs,
  WaveChannelKey,
  drawAlarmLamp,
  drawAudioPauseBadge,
  drawCrtOverlay,
  drawGrid,
  drawWaveformTrace,
  formatClock,
  formatPauseClock,
  getActiveWaveChannels,
  getParameterAlarmLevel,
  getPatientModeLabel,
} from './shared';

/**
 * Authentic GE CARESCAPE B850 Layout (calibrated from GE_CARESCAPE_B850.jpg):
 * - Pure pitch-black waveform field (~71% width) with thin horizontal scale/baseline guide lines
 * - Iconic GE parameter colors: Green ECG, WARM YELLOW SpO2/Pleth, Red ABP, Crisp WHITE EtCO2
 * - Right continuous framed numeric column (~29% width) with crisp silver-white outer border and
 *   signature GE horizontal metallic silver-blue gradient header bars (#9cb7d6 -> #3a577c -> #0b131e)
 * - Compact multi-cell lower tiles inside the right column (T1/T2/RR row + EtCO2/NIBP/trend-bars row)
 * - Iconic bottom GE CARESCAPE glossy softkey bar:
 *   Mint-Green left home key + 9 Periwinkle-Blue glossy keys + Bright Yellow right alarm key!
 */
export function renderGeLayout(args: LayoutRenderArgs): void {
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

  // 1. Subtle top bezel alarm lamp
  const lampH = Math.round(5 * scale);
  drawAlarmLamp(ctx, width, lampH, vitals, theme);

  // 2. Bottom Iconic GE Glossy Softkey Strip (Mint-Green | 9 Periwinkle-Blue | Yellow)
  const softkeyH = Math.round(58 * scale);
  const softkeyY = height - softkeyH;
  drawGeBottomSoftkeys(
    ctx,
    0,
    softkeyY,
    width,
    softkeyH,
    isKo,
    scale,
    theme.fontUi,
    audioPauseRemainingSec
  );

  // 3. Top Black Status Strip (Left: Brand/Patient + Alarm Banner | Right: Mode + Crisp Clock)
  const topH = Math.round(54 * scale);
  const topY = lampH;
  const padX = Math.round(16 * scale);
  const rightColW = Math.round(width * (settings.aspectRatio === '4:3' ? 0.32 : 0.285));
  const rightColX = width - rightColW - Math.round(6 * scale);
  const waveColW = rightColX - Math.round(8 * scale);

  // Left top strip: Brand + Patient + Alarm Banner
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  let hx = padX;
  const topMidY = topY + topH / 2;

  if (settings.showBrandLogo) {
    const brand = settings.customBrandName.trim() || theme.defaultBrandText;
    ctx.fillStyle = '#c4d6ea';
    ctx.font = `800 ${Math.round(18 * scale)}px ${theme.fontUi}`;
    ctx.fillText(brand, hx, topMidY);
    hx += ctx.measureText(brand).width + Math.round(20 * scale);
  }

  ctx.fillStyle = '#f4f7fb';
  ctx.font = `700 ${Math.round(20 * scale)}px ${theme.fontUi}`;
  const patStr = `${settings.patientName || 'PATIENT'}  ${settings.patientMeta || 'ADULT'}`;
  ctx.fillText(patStr, hx, topMidY, waveColW * 0.42);

  // Active Alarm Banner inside upper-center of waveform side (plus Audio Pause pill if active)
  const topAlarm = vitals.alarms[0];
  if (audioPauseRemainingSec > 0) {
    const pauseX = topAlarm
      ? Math.round(waveColW * 0.34)
      : waveColW - Math.round(280 * scale);
    drawAudioPauseBadge(
      ctx,
      pauseX,
      topY + Math.round(9 * scale),
      topH - Math.round(18 * scale),
      audioPauseRemainingSec,
      isKo,
      scale * 0.88,
      theme.fontUi
    );
  }
  if (topAlarm) {
    const blink =
      topAlarm.level === 'HIGH'
        ? Math.sin(vitals.timeSec * Math.PI * 4.5) > -0.25
        : topAlarm.level === 'MEDIUM'
          ? Math.sin(vitals.timeSec * Math.PI * 2.0) > -0.35
          : true;
    const bw = Math.round(waveColW * 0.42);
    const bx = waveColW - bw - Math.round(8 * scale);
    const by = topY + Math.round(7 * scale);
    const bh = topH - Math.round(14 * scale);
    ctx.fillStyle =
      topAlarm.level === 'HIGH'
        ? blink
          ? theme.colors.alarmHighBg
          : '#6b1015'
        : topAlarm.level === 'MEDIUM'
          ? blink
            ? theme.colors.alarmMedBg
            : '#6f5c08'
          : theme.colors.alarmLowBg;
    ctx.fillRect(bx, by, bw, bh);
    ctx.fillStyle =
      topAlarm.level === 'HIGH'
        ? '#ffffff'
        : topAlarm.level === 'MEDIUM'
          ? blink
            ? '#080a0c'
            : '#fef08a'
          : '#04121a';
    ctx.font = `800 ${Math.round(21 * scale)}px ${theme.fontUi}`;
    ctx.textAlign = 'center';
    ctx.fillText(isKo ? topAlarm.messageKo : topAlarm.messageEn, bx + bw / 2, topMidY, bw - 16 * scale);
  }

  // Top-right mini status above right numeric column (matching GE_CARESCAPE_B850.jpg "Adult / 12:46")
  ctx.textAlign = 'left';
  ctx.fillStyle = '#dbe6f4';
  ctx.font = `700 ${Math.round(15 * scale)}px ${theme.fontUi}`;
  const geModeTxt = isKo
    ? `${getPatientModeLabel(settings.patientMode, true, 'full')} 감시`
    : getPatientModeLabel(settings.patientMode, false, 'full');
  ctx.fillText(geModeTxt, rightColX + Math.round(6 * scale), topY + Math.round(16 * scale));
  ctx.fillStyle = '#8fa4bc';
  ctx.font = `600 ${Math.round(14 * scale)}px "JetBrains Mono", monospace`;
  ctx.fillText(
    `${RHYTHM_CATALOG[vitals.rhythm].shortLabel} · ${settings.sweepSpeed}`,
    rightColX + Math.round(6 * scale),
    topY + Math.round(38 * scale)
  );

  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 ${Math.round(25 * scale)}px "JetBrains Mono", monospace`;
  ctx.fillText(formatClock(settings, vitals.timeSec), rightColX + rightColW - Math.round(8 * scale), topY + Math.round(22 * scale));

  // 4. Main Body Area
  const bodyY = topY + topH + Math.round(2 * scale);
  const bodyH = softkeyY - bodyY - Math.round(4 * scale);

  // Left Waveform Field (Order matching GE_CARESCAPE_B850.jpg: ECG Green, Pleth Yellow, ABP Red, CO2 White, RESP)
  if (settings.showGrid) {
    drawGrid(ctx, 0, bodyY, waveColW, bodyH, theme, scale);
  }

  const activeWaves = getActiveWaveChannels(settings, ['ecg', 'spo2', 'abp', 'etco2', 'resp']);
  const waveRowH = bodyH / activeWaves.length;

  activeWaves.forEach((ch, idx) => {
    const ry = bodyY + idx * waveRowH;
    drawGeWaveLane(
      ctx,
      ch,
      Math.round(10 * scale),
      ry,
      waveColW - Math.round(18 * scale),
      waveRowH,
      vitals,
      settings,
      theme,
      buffers,
      isKo,
      scale
    );
  });

  // 5. Right Continuous Silver-White Framed Numeric Column
  drawGeRightColumn(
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

  if (settings.crtEffect) {
    drawCrtOverlay(ctx, width, height);
  }
  ctx.restore();
}

function drawGeWaveLane(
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

  // Subtle classic GE horizontal baseline/grid rails across the waveform lane
  ctx.strokeStyle = 'rgba(130, 160, 192, 0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x, y + Math.round(6 * scale));
  ctx.lineTo(x + w, y + Math.round(6 * scale));
  ctx.moveTo(x, y + h - Math.round(6 * scale));
  ctx.lineTo(x + w, y + h - Math.round(6 * scale));
  ctx.stroke();

  // Compact channel label at top-left
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = color;
  ctx.font = `700 ${Math.round(16 * scale)}px ${theme.fontUi}`;
  const lbl =
    ch === 'ecg'
      ? isKo
        ? `심전도 ${settings.ecgLeadLabel}`
        : `II  ×1`
      : ch === 'spo2'
        ? isKo
          ? '맥파 Pleth'
          : 'Pleth'
        : ch === 'abp'
          ? isKo
            ? '동맥압 Art'
            : 'Art  160/0'
          : ch === 'etco2'
            ? 'CO2  50/0'
            : isKo
              ? '호흡 Resp'
              : 'Resp';
  ctx.fillText(lbl, x + Math.round(6 * scale), y + Math.round(10 * scale));

  const traceX = x + Math.round(36 * scale);
  const traceW = w - Math.round(42 * scale);
  const traceTop = y + Math.round(30 * scale);
  const traceH = Math.max(24, h - Math.round(40 * scale));

  if (ch === 'ecg') {
    const calX = x + Math.round(14 * scale);
    const midY = traceTop + traceH * 0.54;
    const calH = traceH * 0.36;
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1.4, 2 * scale);
    ctx.beginPath();
    ctx.moveTo(calX, midY - calH / 2);
    ctx.lineTo(calX, midY + calH / 2);
    ctx.stroke();
  } else if (ch === 'abp' || ch === 'etco2') {
    ctx.fillStyle = theme.textMuted;
    ctx.font = `600 ${Math.round(12 * scale)}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'right';
    ctx.fillText(ch === 'abp' ? '160' : '50', traceX - Math.round(6 * scale), traceTop);
    ctx.fillText('0', traceX - Math.round(6 * scale), traceTop + traceH - Math.round(10 * scale));
  }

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
      fillEtco2Alpha: 0,
      showLeadingDot: false,
    }
  );
  ctx.restore();
}

function drawGeGradientHeader(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  title: string,
  rightMeta: string,
  accentColor: string,
  alarmLevel: 'NONE' | 'LOW' | 'MEDIUM' | 'HIGH',
  timeSec: number,
  fontUi: string,
  scale: number
): void {
  ctx.save();
  // Iconic GE CARESCAPE B850 metallic silver-blue horizontal fade gradient bar!
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  if (alarmLevel === 'HIGH' && Math.sin(timeSec * Math.PI * 4.5) > -0.25) {
    grad.addColorStop(0, '#ef4444');
    grad.addColorStop(0.65, '#991b1b');
    grad.addColorStop(1, '#3b0909');
  } else if (alarmLevel === 'MEDIUM' && Math.sin(timeSec * Math.PI * 2.0) > -0.35) {
    grad.addColorStop(0, '#facc15');
    grad.addColorStop(0.65, '#854d0e');
    grad.addColorStop(1, '#291b04');
  } else {
    grad.addColorStop(0, '#a3bddb');
    grad.addColorStop(0.28, '#53739c');
    grad.addColorStop(0.7, '#1d2d42');
    grad.addColorStop(1, '#090e16');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);

  // Thin bright silver top hairline
  ctx.fillStyle = 'rgba(220, 234, 250, 0.55)';
  ctx.fillRect(x, y, w, Math.max(1, Math.round(1.2 * scale)));

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle =
    alarmLevel === 'MEDIUM'
      ? '#09090b'
      : alarmLevel === 'HIGH'
        ? '#ffffff'
        : '#08111c';
  ctx.font = `800 ${Math.round(17 * scale)}px ${fontUi}`;
  ctx.fillText(title, x + Math.round(10 * scale), y + h / 2);

  if (rightMeta) {
    ctx.textAlign = 'right';
    ctx.fillStyle = alarmLevel === 'HIGH' ? '#ffffff' : accentColor;
    ctx.font = `700 ${Math.round(14 * scale)}px "JetBrains Mono", monospace`;
    ctx.fillText(rightMeta, x + w - Math.round(10 * scale), y + h / 2);
  }
  ctx.restore();
}

function drawGeRightColumn(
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
  type GeBlock = 'hr' | 'spo2' | 'abp' | 'temp_resp' | 'co2_nibp';
  const blocks: Array<{ kind: GeBlock; weight: number }> = [];
  if (settings.channels.ecg) blocks.push({ kind: 'hr', weight: 1.25 });
  if (settings.channels.spo2) blocks.push({ kind: 'spo2', weight: 1.2 });
  if (settings.channels.abp) blocks.push({ kind: 'abp', weight: 1.25 });
  if (settings.channels.temp || settings.channels.resp) {
    blocks.push({ kind: 'temp_resp', weight: 0.72 });
  }
  if (settings.channels.etco2 || settings.channels.nibp) {
    blocks.push({ kind: 'co2_nibp', weight: 0.85 });
  }
  if (blocks.length === 0) blocks.push({ kind: 'hr', weight: 1 });

  const totalWt = blocks.reduce((s, b) => s + b.weight, 0);
  const hdrH = Math.round(28 * scale);

  ctx.save();
  ctx.fillStyle = theme.panelBg;
  ctx.fillRect(x, y, w, h);

  let curY = y;
  blocks.forEach((blk) => {
    const bh = (h * blk.weight) / totalWt;
    const bodyTop = curY + hdrH;
    const bodyH = Math.max(24, bh - hdrH);

    if (blk.kind === 'hr') {
      const col = theme.colors.ecg;
      drawGeGradientHeader(
        ctx,
        x,
        curY,
        w,
        hdrH,
        isKo ? '심박 HR' : 'HR',
        `${settings.alarmLimits.hrHigh} / ${settings.alarmLimits.hrLow}`,
        col,
        getParameterAlarmLevel('ecg', vitals, settings),
        vitals.timeSec,
        theme.fontUi,
        scale
      );

      // Left subtle beat & ST info
      if (!vitals.artifacts.ecgLeadOff) {
        ctx.fillStyle = `rgba(68, 230, 90, ${(0.25 + heartBeatFlash * 0.75).toFixed(2)})`;
        ctx.font = `700 ${Math.round(24 * scale)}px ${theme.fontUi}`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText('♥', x + Math.round(14 * scale), bodyTop + Math.round(14 * scale));
      }
      ctx.fillStyle = col;
      ctx.font = `700 ${Math.round(14 * scale)}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      ctx.fillText(
        vitals.stElevation >= 0.2
          ? `ST +${vitals.stElevation.toFixed(2)}`
          : RHYTHM_CATALOG[vitals.rhythm].shortLabel,
        x + Math.round(14 * scale),
        curY + bh - Math.round(10 * scale)
      );

      // Giant Centered Bold Green HR (matching GE_CARESCAPE_B850.jpg "60"!)
      const val = vitals.displayHr !== null ? String(vitals.displayHr) : '---';
      ctx.fillStyle = col;
      ctx.font = `800 ${Math.round(Math.min(bodyH * 0.84, 134 * scale))}px ${theme.fontNumeric}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(val, x + w * 0.56, bodyTop + bodyH * 0.52, w * 0.72);
    } else if (blk.kind === 'spo2') {
      const col = theme.colors.spo2; // Signature GE Warm Yellow!
      drawGeGradientHeader(
        ctx,
        x,
        curY,
        w,
        hdrH,
        isKo ? '산소 SpO₂' : 'SpO2',
        `${settings.alarmLimits.spo2High} / ${settings.alarmLimits.spo2Low}`,
        col,
        getParameterAlarmLevel('spo2', vitals, settings),
        vitals.timeSec,
        theme.fontUi,
        scale
      );

      ctx.fillStyle = col;
      ctx.font = `700 ${Math.round(14 * scale)}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      ctx.fillText(
        vitals.displaySpo2 !== null && !vitals.pulseless ? `PR ${vitals.hr}` : 'NO PULSE',
        x + Math.round(14 * scale),
        curY + bh - Math.round(10 * scale)
      );

      // Giant Centered Bold Yellow SpO2 (matching GE_CARESCAPE_B850.jpg "99"!)
      const val = vitals.displaySpo2 !== null ? String(vitals.displaySpo2) : '---';
      ctx.fillStyle = col;
      ctx.font = `800 ${Math.round(Math.min(bodyH * 0.84, 134 * scale))}px ${theme.fontNumeric}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(val, x + w * 0.56, bodyTop + bodyH * 0.52, w * 0.72);
    } else if (blk.kind === 'abp') {
      const col = theme.colors.abp;
      drawGeGradientHeader(
        ctx,
        x,
        curY,
        w,
        hdrH,
        isKo ? '동맥압 Art' : 'Art',
        `${settings.alarmLimits.abpSysHigh} / ${settings.alarmLimits.abpSysLow}`,
        col,
        getParameterAlarmLevel('abp', vitals, settings),
        vitals.timeSec,
        theme.fontUi,
        scale
      );

      // Bold Red Systolic/Diastolic + centered (MAP) directly below (exact GE_CARESCAPE_B850.jpg "121/81 / (93)"!)
      const bpVal = vitals.displayAbp ? `${vitals.abpSys}/${vitals.abpDia}` : '---/---';
      const mapVal = vitals.displayAbp ? `(${vitals.abpMap})` : '(---)';
      ctx.fillStyle = col;
      ctx.font = `800 ${Math.round(Math.min(bodyH * 0.46, 78 * scale))}px ${theme.fontNumeric}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(bpVal, x + w * 0.5, bodyTop + bodyH * 0.37, w - Math.round(24 * scale));

      ctx.font = `800 ${Math.round(Math.min(bodyH * 0.3, 48 * scale))}px ${theme.fontNumeric}`;
      ctx.fillText(mapVal, x + w * 0.5, bodyTop + bodyH * 0.78);
    } else if (blk.kind === 'temp_resp') {
      // Compact 3-cell white row (exact GE_CARESCAPE_B850.jpg "T1 36.5 | T2 36.2 | RR 16"!)
      drawGeGradientHeader(
        ctx,
        x,
        curY,
        w,
        Math.round(24 * scale),
        isKo ? '체온 · 호흡' : 'TEMP / RESP',
        '°C · /min',
        '#ffffff',
        getParameterAlarmLevel('resp', vitals, settings),
        vitals.timeSec,
        theme.fontUi,
        scale
      );
      const subTop = curY + Math.round(24 * scale);
      const subH = Math.max(20, bh - Math.round(24 * scale));
      const cells: Array<{ k: string; v: string }> = [];
      if (settings.channels.temp) {
        cells.push({ k: 'T1', v: vitals.temp.toFixed(1) });
        cells.push({ k: 'T2', v: (vitals.temp - 0.3).toFixed(1) });
      }
      if (settings.channels.resp) {
        cells.push({
          k: 'RR',
          v: vitals.displayRr !== null ? String(vitals.displayRr) : '---',
        });
      }
      const cw = w / Math.max(1, cells.length);
      cells.forEach((c, ci) => {
        const cx = x + ci * cw;
        ctx.fillStyle = '#9eb2c8';
        ctx.font = `700 ${Math.round(14 * scale)}px ${theme.fontUi}`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(c.k, cx + Math.round(10 * scale), subTop + Math.round(6 * scale));

        ctx.fillStyle = '#ffffff';
        ctx.font = `800 ${Math.round(Math.min(subH * 0.58, 46 * scale))}px ${theme.fontNumeric}`;
        ctx.textBaseline = 'bottom';
        ctx.fillText(c.v, cx + Math.round(10 * scale), curY + bh - Math.round(8 * scale), cw - Math.round(16 * scale));
      });
    } else if (blk.kind === 'co2_nibp') {
      // Compact bottom row (EtCO2 + NIBP + GE miniature white vertical trend bar graph!)
      drawGeGradientHeader(
        ctx,
        x,
        curY,
        w,
        Math.round(24 * scale),
        settings.channels.etco2 && settings.channels.nibp
          ? isKo
            ? 'CO₂ · NIBP'
            : 'CO2 / NIBP'
          : settings.channels.nibp
            ? 'NIBP'
            : 'EtCO2',
        vitals.nibpMeasuring ? `CUFF ${vitals.nibpCuffPressure}` : 'mmHg',
        '#ffffff',
        settings.channels.nibp
          ? getParameterAlarmLevel('nibp', vitals, settings)
          : getParameterAlarmLevel('etco2', vitals, settings),
        vitals.timeSec,
        theme.fontUi,
        scale
      );
      const subTop = curY + Math.round(24 * scale);
      const subH = Math.max(20, bh - Math.round(24 * scale));

      if (settings.channels.etco2 && settings.channels.nibp) {
        // Left: EtCO2, Center: NIBP, Right: Mini ascending white bars (just like GE_CARESCAPE_B850.jpg bottom-right!)
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillStyle = '#9eb2c8';
        ctx.font = `700 ${Math.round(14 * scale)}px ${theme.fontUi}`;
        ctx.fillText('EtCO2', x + Math.round(10 * scale), subTop + Math.round(6 * scale));
        ctx.fillText('NIBP', x + Math.round(w * 0.34), subTop + Math.round(6 * scale));

        ctx.fillStyle = '#ffffff';
        ctx.font = `800 ${Math.round(Math.min(subH * 0.54, 48 * scale))}px ${theme.fontNumeric}`;
        ctx.textBaseline = 'bottom';
        ctx.fillText(
          vitals.displayEtco2 !== null ? String(vitals.displayEtco2) : '---',
          x + Math.round(10 * scale),
          curY + bh - Math.round(10 * scale)
        );

        const nStr = vitals.nibpSys > 0 ? `${vitals.nibpSys}/${vitals.nibpDia}` : '---/---';
        ctx.font = `800 ${Math.round(Math.min(subH * 0.44, 38 * scale))}px ${theme.fontNumeric}`;
        ctx.fillText(nStr, x + Math.round(w * 0.34), curY + bh - Math.round(14 * scale), w * 0.44);

        // Iconic tiny white vertical signal/trend bars at bottom-right corner
        const barBaseY = curY + bh - Math.round(12 * scale);
        const barStartX = x + w - Math.round(78 * scale);
        const heights = [0.25, 0.45, 0.85, 0.62, 0.38];
        heights.forEach((hf, hi) => {
          const bH = Math.round(subH * 0.52 * hf);
          ctx.fillStyle = '#f4f7fb';
          ctx.fillRect(
            barStartX + hi * Math.round(13 * scale),
            barBaseY - bH,
            Math.round(8 * scale),
            bH
          );
        });
      } else if (settings.channels.nibp) {
        const nStr = vitals.nibpSys > 0 ? `${vitals.nibpSys}/${vitals.nibpDia}` : '---/---';
        const mStr = vitals.nibpMap > 0 ? `(${vitals.nibpMap})` : '(---)';
        ctx.fillStyle = '#ffffff';
        ctx.font = `800 ${Math.round(Math.min(subH * 0.48, 66 * scale))}px ${theme.fontNumeric}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(nStr, x + w * 0.5, subTop + subH * 0.38, w - Math.round(24 * scale));
        ctx.fillStyle = '#cbd5e1';
        ctx.font = `700 ${Math.round(Math.min(subH * 0.28, 38 * scale))}px ${theme.fontNumeric}`;
        ctx.fillText(mStr, x + w * 0.5, subTop + subH * 0.78);
      } else {
        ctx.fillStyle = '#ffffff';
        ctx.font = `800 ${Math.round(Math.min(subH * 0.64, 74 * scale))}px ${theme.fontNumeric}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(
          vitals.displayEtco2 !== null ? String(vitals.displayEtco2) : '---',
          x + w * 0.5,
          subTop + subH * 0.54
        );
      }
    }

    curY += bh;
  });

  // Crisp bright silver-white outer border framing the continuous right numeric column (GE B850 signature!)
  ctx.strokeStyle = theme.borderColor;
  ctx.lineWidth = Math.max(1.5, 2.2 * scale);
  ctx.strokeRect(x, y, w, h);
  ctx.restore();
}

function drawGeBottomSoftkeys(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  isKo: boolean,
  scale: number,
  fontUi: string,
  audioPauseRemainingSec: number
): void {
  ctx.save();
  ctx.fillStyle = '#070b12';
  ctx.fillRect(x, y, w, h);

  interface GeKey {
    label: string;
    sub?: string;
    kind: 'mint' | 'blue' | 'yellow';
    weight: number;
  }

  const pauseKey: GeKey =
    audioPauseRemainingSec > 0
      ? {
          label: isKo ? '일시정지' : 'Paused',
          sub: formatPauseClock(audioPauseRemainingSec),
          kind: 'yellow',
          weight: 0.96,
        }
      : {
          label: isKo ? '음소거' : 'Silence',
          kind: 'yellow',
          weight: 0.85,
        };

  const keys: GeKey[] = isKo
    ? [
        { label: '홈', kind: 'mint', weight: 0.78 },
        { label: '모니터', sub: '설정', kind: 'blue', weight: 1 },
        { label: '알람', sub: '설정', kind: 'blue', weight: 1 },
        { label: 'NIBP', sub: '측정', kind: 'blue', weight: 1 },
        { label: '파형', sub: '정지', kind: 'blue', weight: 1 },
        { label: '트렌드', kind: 'blue', weight: 1 },
        { label: '12유도', sub: 'ECG', kind: 'blue', weight: 1 },
        { label: '처치', sub: '기록', kind: 'blue', weight: 1 },
        { label: '출력', kind: 'blue', weight: 1 },
        { label: '표준', sub: '화면', kind: 'blue', weight: 1 },
        pauseKey,
      ]
    : [
        { label: 'Home', kind: 'mint', weight: 0.78 },
        { label: 'Monitor', sub: 'Setup', kind: 'blue', weight: 1 },
        { label: 'Alarm', sub: 'Setup', kind: 'blue', weight: 1 },
        { label: 'Start', sub: 'NIBP', kind: 'blue', weight: 1 },
        { label: 'Freeze', kind: 'blue', weight: 1 },
        { label: 'Trends', kind: 'blue', weight: 1 },
        { label: '12-Lead', kind: 'blue', weight: 1 },
        { label: 'Proce-', sub: 'dures', kind: 'blue', weight: 1 },
        { label: 'Print', kind: 'blue', weight: 1 },
        { label: 'Normal', sub: 'Screen', kind: 'blue', weight: 1 },
        pauseKey,
      ];

  const pad = Math.round(5 * scale);
  const gap = Math.round(5 * scale);
  const totalW = keys.reduce((s, k) => s + k.weight, 0);
  const availW = w - pad * 2 - gap * (keys.length - 1);
  const btnH = h - pad * 2;
  const btnY = y + pad;

  let kx = x + pad;
  keys.forEach((k) => {
    const kw = (availW * k.weight) / totalW;
    const grad = ctx.createLinearGradient(kx, btnY, kx, btnY + btnH);
    if (k.kind === 'mint') {
      grad.addColorStop(0, '#72eba6');
      grad.addColorStop(0.5, '#48cc82');
      grad.addColorStop(1, '#2d9e60');
    } else if (k.kind === 'yellow') {
      grad.addColorStop(0, '#fbf572');
      grad.addColorStop(0.5, '#ebe034');
      grad.addColorStop(1, '#bfb418');
    } else {
      grad.addColorStop(0, '#a4bfe8');
      grad.addColorStop(0.5, '#7294cf');
      grad.addColorStop(1, '#4c6eb0');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(kx, btnY, kw, btnH);

    // Classic GE glossy border
    ctx.strokeStyle = k.kind === 'blue' ? '#c8daf5' : '#ffffff';
    ctx.lineWidth = Math.max(1, 1.4 * scale);
    ctx.strokeRect(kx, btnY, kw, btnH);

    ctx.fillStyle = '#08101c';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (k.sub) {
      ctx.font = `800 ${Math.round(14 * scale)}px ${fontUi}`;
      ctx.fillText(k.label, kx + kw / 2, btnY + btnH * 0.34, kw - 8 * scale);
      ctx.fillText(k.sub, kx + kw / 2, btnY + btnH * 0.68, kw - 8 * scale);
    } else {
      ctx.font = `800 ${Math.round(15 * scale)}px ${fontUi}`;
      ctx.fillText(k.label, kx + kw / 2, btnY + btnH / 2, kw - 8 * scale);
    }
    kx += kw + gap;
  });
  ctx.restore();
}
