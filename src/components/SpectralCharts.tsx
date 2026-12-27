import { useMemo } from 'react';
import { Activity, AlertTriangle, BadgeCheck, ShieldAlert, ShieldCheck, Waves } from 'lucide-react';
import { t, type Lang } from '../i18n/translations';
import type { DuressAnalysis, MotorBaselineProfile, SpectralMetrics } from '../types/kinetrust';
import '../styles/telemetry.css';

export interface SpectralChartsProps {
  metrics: SpectralMetrics;
  duress: DuressAnalysis;
  baseline: MotorBaselineProfile;
  lang: Lang;
  /** Optional OT low-stimulus calm mode flag. */
  otCalmMode?: boolean;
  /** Optional custom translator override; falls back to built-in `t(lang, key, params)`. */
  translate?: (key: string, params?: Record<string, string | number>) => string;
  /** Optional compact vertical spacing for dense workbench layouts. */
  compact?: boolean;
}

interface CopyTable {
  equityProtectedTitle: string;
  equityProtectedDesc: string;
  dualSuperpositionTitle: string;
  dualSuperpositionDesc: string;
  acuteDuressTitle: string;
  acuteDuressDesc: string;
  coachingTitle: string;
  coachingDesc: string;
  chronicMatchTitle: string;
  chronicMatchDesc: string;
  calmTitle: string;
  calmDesc: string;
  legacyModelLabel: string;
  kinetrustLabel: string;
  fftTitle: string;
  fftSubtitle: string;
  fftAriaLabel: string;
  fftEmpty: string;
  bandCapVoluntary: string;
  bandCapParkinson: string;
  bandCapEssential: string;
  bandCapAdrenergic: string;
  waveTitle: string;
  waveSubtitle: string;
  waveAriaLabel: string;
  waveEmpty: string;
  rawLegend: string;
  filteredLegend: string;
  jitterSuppressed: string;
  jitterTransition: string;
  logJerk: string;
  hesitationPauses: string;
  pauseUnit: string;
  pathTortuosity: string;
  baselineMean: string;
  peakChip: string;
  entropyChip: string;
  zScoreChip: string;
}

const LOCAL_COPY: Record<Lang, CopyTable> = {
  en: {
    equityProtectedTitle: 'Steady hand tremor, not a scam',
    equityProtectedDesc:
      'Your usual 4–6 Hz resting tremor stays in its expected range with no sudden 9–14 Hz panic shake. Regular apps flag this as fraud, while KineTrust lets it through.',
    dualSuperpositionTitle: 'Usual tremor seen, plus sudden panic shake',
    dualSuperpositionDesc:
      'Even with a saved tremor baseline, sudden 9–14 Hz panic shaking and stop-and-go pauses still trigger safety protection. Tremor fairness never hides real coercion.',
    acuteDuressTitle: 'Sudden panic shake detected',
    acuteDuressDesc:
      'Fast 9–14 Hz stress shaking and abrupt hand movement stand far outside your normal baseline.',
    coachingTitle: 'Stop-and-go coaching pauses detected',
    coachingDesc:
      'Repeated mid-stroke stops match someone guiding you step by step on a call, rather than a steady signature.',
    chronicMatchTitle: 'Matches your usual steady hand tremor',
    chronicMatchDesc:
      'Your hand rhythm matches your saved baseline, with no signs of sudden stress or coercion.',
    calmTitle: 'Calm and steady hand movement',
    calmDesc:
      'Deliberate 0.5–3 Hz movement leads your stroke with low shake and a smooth path.',
    legacyModelLabel: 'Why regular apps get this wrong (false alarm risk)',
    kinetrustLabel: 'KineTrust score against your own baseline',
    fftTitle: 'Hand shake by speed (0–15 Hz FFT)',
    fftSubtitle: 'Separates a steady 4–6 Hz tremor from a sudden 9–14 Hz panic shake',
    fftAriaLabel:
      'Hand shake spectrum from 0 to 15 Hz showing normal motion (0.5 to 3 Hz), steady Parkinsonian tremor safe zone (4 to 6 Hz), action tremor (6 to 9 Hz), and panic shake zone (9 to 14 Hz).',
    fftEmpty: 'Draw across the pad or pick an example to view the 0–15 Hz hand-shake breakdown.',
    bandCapVoluntary: '0.5–3 Hz Normal',
    bandCapParkinson: '4–6 Hz Safe',
    bandCapEssential: '6–9 Hz Action',
    bandCapAdrenergic: '9–14 Hz Panic',
    waveTitle: 'Raw vs smoothed hand line (One-Euro filter)',
    waveSubtitle: 'Removes steady tremor jitter in real time while keeping normal movement crisp',
    waveAriaLabel:
      'Hand-line waveform comparing raw shaky motion in dashed amber with the smoothed One-Euro line in solid teal.',
    waveEmpty: 'Draw across the pad or pick an example to compare the raw and smoothed lines.',
    rawLegend: 'Raw hand line (dashed)',
    filteredLegend: 'Smoothed line (solid)',
    jitterSuppressed: 'Shake smoothed out',
    jitterTransition: '{raw} to {filtered} px',
    logJerk: 'Stroke jumpiness',
    hesitationPauses: 'Mid-stroke stops',
    pauseUnit: 'stops of 100+ ms',
    pathTortuosity: 'Line straightness',
    baselineMean: 'normal avg',
    peakChip: 'Top speed',
    entropyChip: 'Steadiness',
    zScoreChip: 'Shift (Z)',
  },
  'zh-HK': {
    equityProtectedTitle: '穩定的手震，並不是騙案',
    equityProtectedDesc:
      '你平常 4–6 Hz 的手震留在個人保護範圍內，沒有 9–14 Hz 突發慌張抖動。一般應用程式會誤當詐騙拒絕，KineTrust 會準確放行。',
    dualSuperpositionTitle: '認得平常手震，但同時偵測到突發慌張',
    dualSuperpositionDesc:
      '即使系統已記住你的手震基線，突發 9–14 Hz 壓力抖動與中途停頓仍會啟動保護。照顧手震絕不會掩蓋真實脅迫。',
    acuteDuressTitle: '偵測到突發慌張抖動',
    acuteDuressDesc:
      '高頻 9–14 Hz 壓力震顫及急促筆劃明顯超出你的個人正常範圍。',
    coachingTitle: '偵測到邊聽電話邊停頓的模式',
    coachingDesc:
      '筆劃中段多次短暫停頓，似是跟著通話逐步操作，而非自然簽署。',
    chronicMatchTitle: '符合你平常的手震模式',
    chronicMatchDesc: '手部節奏與你保存的個人基線一致，沒有突發受壓跡象。',
    calmTitle: '動作平穩自然',
    calmDesc: '以 0.5–3 Hz 自主移動為主，抖動極低，線條流暢。',
    legacyModelLabel: '一般防騙系統（誤報拒絕風險）',
    kinetrustLabel: 'KineTrust 對照你自己的基線',
    fftTitle: '手部抖動速度分佈（0–15 Hz FFT）',
    fftSubtitle: '分辨 4–6 Hz 平常手震與 9–14 Hz 突發慌張抖動',
    fftAriaLabel:
      '0 至 15 Hz 手部抖動頻譜，標示自主移動、4 至 6 Hz 柏金遜手震保護區、6 至 9 Hz 動作性震顫及 9 至 14 Hz 突發慌張區。',
    fftEmpty: '請在確認板畫線或選擇範例，查看 0–15 Hz 抖動分佈。',
    bandCapVoluntary: '0.5–3 Hz 正常',
    bandCapParkinson: '4–6 Hz 保護區',
    bandCapEssential: '6–9 Hz 動作震',
    bandCapAdrenergic: '9–14 Hz 慌張波',
    waveTitle: '原始與平滑手部線條（One-Euro 濾波）',
    waveSubtitle: '即時濾走平常手震，同時保持正常操作靈敏清晰',
    waveAriaLabel:
      '手部軌跡波形圖：琥珀色虛線為原始手部抖動，青色實線為 One-Euro 平滑濾波線條。',
    waveEmpty: '請在確認板畫線或選擇範例，對比原始與平滑線條。',
    rawLegend: '原始手部抖動（虛線）',
    filteredLegend: '平滑濾波線（實線）',
    jitterSuppressed: '已平滑手震',
    jitterTransition: '{raw} 降至 {filtered} px',
    logJerk: '筆劃急促度',
    hesitationPauses: '中途停頓次數',
    pauseUnit: '100 毫秒以上停頓',
    pathTortuosity: '線條直順度',
    baselineMean: '平常均值',
    peakChip: '主頻率',
    entropyChip: '節奏紊亂度',
    zScoreChip: '偏離值 (Z)',
  },
  'zh-CN': {
    equityProtectedTitle: '稳定的日常手抖，不是诈骗',
    equityProtectedDesc:
      '您平时 4–6 Hz 的日常手抖处于个人保护范围内，没有出现 9–14 Hz 突发慌张抖动。常规系统容易误判拒绝，KineTrust 会准确放行。',
    dualSuperpositionTitle: '识别出日常手抖，同时检测到突发慌张',
    dualSuperpositionDesc:
      '即使已保存您的日常手抖基线，突发 9–14 Hz 压力抖动和中途停顿仍会触发安全保护。包容手抖绝不会掩盖真实胁迫。',
    acuteDuressTitle: '检测到突发慌张抖动',
    acuteDuressDesc:
      '高频 9–14 Hz 紧张抖动和急促操作明显偏离您的个人正常范围。',
    coachingTitle: '检测到边听指令边停顿的模式',
    coachingDesc:
      '笔画中段多次短暂卡顿，更像是在电话指挥下逐步操作，而非自然确认。',
    chronicMatchTitle: '符合您的日常手抖模式',
    chronicMatchDesc: '手部节律与已保存的个人基线一致，没有突发受压迹象。',
    calmTitle: '动作平稳自然',
    calmDesc: '以 0.5–3 Hz 自主移动为主，抖动很低，轨迹顺滑。',
    legacyModelLabel: '常规风控系统（误报拦截风险）',
    kinetrustLabel: 'KineTrust 对照您自己的基线',
    fftTitle: '手部抖动频率分布（0–15 Hz FFT）',
    fftSubtitle: '区分 4–6 Hz 日常手抖与 9–14 Hz 突发慌张抖动',
    fftAriaLabel:
      '0 至 15 Hz 手部抖动频谱图，标示正常移动、4 至 6 Hz 帕金森手抖保护区、6 至 9 Hz 动作性震颤及 9 至 14 Hz 突发慌张区。',
    fftEmpty: '请在确认板划线或选择示例，查看 0–15 Hz 抖动分布。',
    bandCapVoluntary: '0.5–3 Hz 正常',
    bandCapParkinson: '4–6 Hz 保护区',
    bandCapEssential: '6–9 Hz 动作震',
    bandCapAdrenergic: '9–14 Hz 慌张波',
    waveTitle: '原始与平滑手部轨迹（One-Euro 滤波）',
    waveSubtitle: '实时滤除日常手抖杂波，同时保留正常移动的灵敏度',
    waveAriaLabel:
      '手部轨迹波形图：琥珀色虚线为原始手部抖动，青色实线为 One-Euro 平滑滤波轨迹。',
    waveEmpty: '请在确认板划线或选择示例，对比原始与平滑轨迹。',
    rawLegend: '原始抖动轨迹（虚线）',
    filteredLegend: '平滑滤波轨迹（实线）',
    jitterSuppressed: '手抖平滑率',
    jitterTransition: '{raw} 降至 {filtered} px',
    logJerk: '笔画急促度',
    hesitationPauses: '中途停顿次数',
    pauseUnit: '100 毫秒以上停顿',
    pathTortuosity: '轨迹平直度',
    baselineMean: '平时均值',
    peakChip: '主频率',
    entropyChip: '节律分散度',
    zScoreChip: '偏离值 (Z)',
  },
  ja: {
    equityProtectedTitle: 'いつもの手の震えであり、詐欺ではありません',
    equityProtectedDesc:
      'ご自身の 4–6 Hz の持病による震えの範囲内であり、9–14 Hz の急なパニック震えはありません。従来のアプリは誤ってブロックしますが、KineTrust はそのまま承認します。',
    dualSuperpositionTitle: 'いつもの震えに加え、急なパニック震えを検出',
    dualSuperpositionDesc:
      '登録済みの震え基準があっても、9–14 Hz の強い緊張震えや途中停止が重なれば保護が働きます。配慮機能が実際の脅迫を見逃すことはありません。',
    acuteDuressTitle: '急なパニック震えを検出しました',
    acuteDuressDesc:
      '9–14 Hz の細かい緊張震えと急激な動きが、ご自身の普段の基準から大きく外れています。',
    coachingTitle: '指示を聞きながらの途中停止を検出',
    coachingDesc:
      '操作途中の繰り返される停止は、自然な確認動作ではなく電話で手順を指示されている動きに一致します。',
    chronicMatchTitle: 'ご自身のいつもの手の震えに一致',
    chronicMatchDesc: '登録された普段のリズムと一致しており、急なストレスの兆候はありません。',
    calmTitle: '落ち着いた自然な手の動き',
    calmDesc: '0.5–3 Hz の意図的な動きが中心で、余分なブレが少なく滑らかです。',
    legacyModelLabel: '従来の不正検知（誤ブロックのリスク）',
    kinetrustLabel: 'ご自身の基準に対する KineTrust 判定',
    fftTitle: '手の震えの周波数分布（0–15 Hz FFT）',
    fftSubtitle: '4–6 Hz のいつもの震えと 9–14 Hz の急なパニック震えを見分けます',
    fftAriaLabel:
      '0 から 15 Hz の周波数スペクトル。通常動作、4 から 6 Hz のパーキンソン震え保護帯、6 から 9 Hz の本態性震え、9 から 14 Hz の急な緊張帯を表示します。',
    fftEmpty: '確認パッドをなぞるか例を選ぶと、0–15 Hz の分析が表示されます。',
    bandCapVoluntary: '0.5–3 Hz 通常',
    bandCapParkinson: '4–6 Hz 保護帯',
    bandCapEssential: '6–9 Hz 動作振',
    bandCapAdrenergic: '9–14 Hz 緊張帯',
    waveTitle: '生の軌跡と補正後の波形（One-Euro フィルタ）',
    waveSubtitle: '普段の震えのブレを滑らかに抑え、意図した動きを保ちます',
    waveAriaLabel:
      '生の震え軌跡（琥珀色の破線）と One-Euro 補正後の軌跡（ティール色の実線）を比較する波形図。',
    waveEmpty: '確認パッドをなぞるか例を選ぶと、生の線と補正後の線を比較できます。',
    rawLegend: '生の震え軌跡（破線）',
    filteredLegend: 'One-Euro 補正後（実線）',
    jitterSuppressed: 'ブレ軽減率',
    jitterTransition: '{raw} → {filtered} px',
    logJerk: '動きの急激さ',
    hesitationPauses: '操作途中の停止',
    pauseUnit: '100 ms 以上の停止',
    pathTortuosity: '線のまっすぐさ',
    baselineMean: '普段の平均',
    peakChip: '主ピーク',
    entropyChip: 'リズム乱れ',
    zScoreChip: '基準差 (Z)',
  },
  es: {
    equityProtectedTitle: 'Temblor habitual de mano, no una estafa',
    equityProtectedDesc:
      'Su temblor habitual de 4–6 Hz se mantiene dentro de su rango personal, sin sacudidas bruscas de pánico de 9–14 Hz. Otras apps bloquean esto por error; KineTrust lo aprueba.',
    dualSuperpositionTitle: 'Temblor habitual detectado, con pánico repentino encima',
    dualSuperpositionDesc:
      'Incluso con un perfil de temblor guardado, un pico de estrés de 9–14 Hz y pausas guiadas activan la protección. Proteger el temblor nunca oculta una coacción real.',
    acuteDuressTitle: 'Temblor repentino de pánico detectado',
    acuteDuressDesc:
      'Un temblor rápido de 9–14 Hz y movimientos bruscos se alejan claramente de su patrón normal.',
    coachingTitle: 'Pausas de dictado paso a paso detectadas',
    coachingDesc:
      'Las detenciones repetidas a mitad del trazo coinciden con seguir instrucciones por teléfono, no con una firma natural.',
    chronicMatchTitle: 'Coincide con su temblor habitual',
    chronicMatchDesc:
      'El ritmo de su mano coincide con su perfil personal y no muestra signos de estrés repentino.',
    calmTitle: 'Movimiento de mano tranquilo y estable',
    calmDesc:
      'Predomina el movimiento voluntario de 0.5–3 Hz, con poca vibración y un trazo fluido.',
    legacyModelLabel: 'Apps tradicionales (riesgo de falso bloqueo)',
    kinetrustLabel: 'Puntaje de KineTrust frente a su propio patrón',
    fftTitle: 'Velocidad del temblor de mano (FFT 0–15 Hz)',
    fftSubtitle: 'Distingue el temblor constante de 4–6 Hz del pánico repentino de 9–14 Hz',
    fftAriaLabel:
      'Espectro de 0 a 15 Hz con movimiento normal (0.5 a 3 Hz), zona protegida de temblor de Parkinson (4 a 6 Hz), temblor esencial (6 a 9 Hz) y zona de pánico (9 a 14 Hz).',
    fftEmpty: 'Trace una línea en el panel o elija un ejemplo para ver el espectro de 0–15 Hz.',
    bandCapVoluntary: '0.5–3 Hz Normal',
    bandCapParkinson: '4–6 Hz Seguro',
    bandCapEssential: '6–9 Hz Acción',
    bandCapAdrenergic: '9–14 Hz Pánico',
    waveTitle: 'Trazo real frente a trazo suavizado (filtro One-Euro)',
    waveSubtitle: 'Reduce la vibración del temblor en tiempo real sin frenar su movimiento normal',
    waveAriaLabel:
      'Comparación del movimiento real en línea discontinua ámbar frente al trazo suavizado One-Euro en línea sólida verde azulado.',
    waveEmpty: 'Trace una línea o elija un ejemplo para comparar el trazo real y el suavizado.',
    rawLegend: 'Trazo real con temblor (discontinua)',
    filteredLegend: 'Trazo suavizado (sólida)',
    jitterSuppressed: 'Vibración reducida',
    jitterTransition: '{raw} a {filtered} px',
    logJerk: 'Brusquedad del trazo',
    hesitationPauses: 'Pausas a mitad del trazo',
    pauseUnit: 'pausas de 100+ ms',
    pathTortuosity: 'Rectitud del trazo',
    baselineMean: 'media normal',
    peakChip: 'Pico',
    entropyChip: 'Estabilidad',
    zScoreChip: 'Desvío (Z)',
  },
};

const SPEC_VB_W = 640;
const SPEC_VB_H = 248;
const SPEC_PAD_L = 44;
const SPEC_PAD_R = 24;
const SPEC_PAD_T = 30;
const SPEC_PAD_B = 34;
const SPEC_PLOT_W = SPEC_VB_W - SPEC_PAD_L - SPEC_PAD_R;
const SPEC_PLOT_H = SPEC_VB_H - SPEC_PAD_T - SPEC_PAD_B;
const MAX_FREQ_HZ = 15;

const WAVE_VB_W = 640;
const WAVE_VB_H = 216;
const WAVE_PAD_L = 44;
const WAVE_PAD_R = 16;
const WAVE_PAD_T = 18;
const WAVE_PAD_B = 30;
const WAVE_PLOT_W = WAVE_VB_W - WAVE_PAD_L - WAVE_PAD_R;
const WAVE_PLOT_H = WAVE_VB_H - WAVE_PAD_T - WAVE_PAD_B;

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.min(max, Math.max(min, v));
}

function safeNum(v: number, fallback = 0): number {
  return Number.isFinite(v) ? v : fallback;
}

function xForHz(hz: number): number {
  return SPEC_PAD_L + (clamp(hz, 0, MAX_FREQ_HZ) / MAX_FREQ_HZ) * SPEC_PLOT_W;
}

function bandClassForHz(hz: number): 'voluntary' | 'parkinson' | 'essential' | 'adrenergic' | 'neutral' {
  if (hz >= 0.5 && hz <= 3) return 'voluntary';
  if (hz >= 4 && hz < 6) return 'parkinson';
  if (hz >= 6 && hz < 9) return 'essential';
  if (hz >= 9 && hz <= 14) return 'adrenergic';
  return 'neutral';
}

function polylinePath(values: number[], maxAbs: number): string {
  const n = values.length;
  if (n < 2) return '';
  const denom = Math.max(1, n - 1);
  const parts: string[] = new Array(n);
  for (let i = 0; i < n; i++) {
    const x = WAVE_PAD_L + (i / denom) * WAVE_PLOT_W;
    const norm = clamp(safeNum(values[i]) / maxAbs, -1, 1);
    const y = WAVE_PAD_T + WAVE_PLOT_H * 0.5 - norm * (WAVE_PLOT_H * 0.44);
    parts[i] = `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
  }
  return parts.join(' ');
}

function residualAreaPath(raw: number[], filtered: number[], maxAbs: number): string {
  const n = Math.min(raw.length, filtered.length);
  if (n < 2) return '';
  const denom = Math.max(1, n - 1);
  const upper: string[] = new Array(n);
  const lower: string[] = new Array(n);
  for (let i = 0; i < n; i++) {
    const x = WAVE_PAD_L + (i / denom) * WAVE_PLOT_W;
    const yr = WAVE_PAD_T + WAVE_PLOT_H * 0.5 - clamp(safeNum(raw[i]) / maxAbs, -1, 1) * (WAVE_PLOT_H * 0.44);
    const yf = WAVE_PAD_T + WAVE_PLOT_H * 0.5 - clamp(safeNum(filtered[i]) / maxAbs, -1, 1) * (WAVE_PLOT_H * 0.44);
    upper[i] = `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${yr.toFixed(1)}`;
    lower[n - 1 - i] = `L${x.toFixed(1)},${yf.toFixed(1)}`;
  }
  return `${upper.join(' ')} ${lower.join(' ')} Z`;
}

export function SpectralCharts({
  metrics,
  duress,
  baseline,
  lang,
  otCalmMode = false,
  translate,
  compact = false,
}: SpectralChartsProps) {
  const tr = (key: string, params?: Record<string, string | number>) =>
    translate ? translate(key, params) : t(lang, key, params);
  const copy = LOCAL_COPY[lang] ?? LOCAL_COPY.en;

  const hasSpectrum = metrics.fftBins.length > 0 && metrics.sampleCount >= 8;
  const hasWave = metrics.rawSeries.length >= 2 && metrics.filteredSeries.length >= 2;

  const visibleBins = useMemo(
    () => metrics.fftBins.filter((b) => Number.isFinite(b.freqHz) && b.freqHz >= 0 && b.freqHz <= MAX_FREQ_HZ),
    [metrics.fftBins],
  );

  const peakInfo = useMemo(() => {
    if (!visibleBins.length) return null;
    const targetHz =
      safeNum(metrics.tremorPeakHz) >= 3.5 &&
      metrics.parkinsonBand4to6Hz + metrics.essentialBand6to9Hz + metrics.adrenergicBand9to14Hz >= 0.2
        ? safeNum(metrics.tremorPeakHz)
        : safeNum(metrics.dominantFreqHz);
    if (targetHz <= 0.4) return null;
    let nearest = visibleBins[0];
    let bestDist = Infinity;
    for (const bin of visibleBins) {
      const dist = Math.abs(bin.freqHz - targetHz);
      if (dist < bestDist) {
        bestDist = dist;
        nearest = bin;
      }
    }
    const mag = clamp(safeNum(nearest.magnitude), 0, 1);
    const px = xForHz(targetHz);
    const py = SPEC_PAD_T + SPEC_PLOT_H - mag * SPEC_PLOT_H;
    const band = bandClassForHz(targetHz);
    const labelX = clamp(px, SPEC_PAD_L + 36, SPEC_PAD_L + SPEC_PLOT_W - 36);
    const labelY = Math.max(SPEC_PAD_T + 14, py - 14);
    return { hz: targetHz, px, py, band, labelX, labelY };
  }, [
    visibleBins,
    metrics.tremorPeakHz,
    metrics.dominantFreqHz,
    metrics.parkinsonBand4to6Hz,
    metrics.essentialBand6to9Hz,
    metrics.adrenergicBand9to14Hz,
  ]);

  const waveGeom = useMemo(() => {
    if (!hasWave) {
      return { maxAbs: 4, rawPath: '', filteredPath: '', residualPath: '', durationSec: 0 };
    }
    let peak = 2;
    for (const v of metrics.rawSeries) peak = Math.max(peak, Math.abs(safeNum(v)));
    for (const v of metrics.filteredSeries) peak = Math.max(peak, Math.abs(safeNum(v)));
    const maxAbs = Math.ceil(peak * 1.15 * 10) / 10;
    const fs = Math.max(1, safeNum(metrics.sampleRateHz, 60));
    const durationSec = (metrics.rawSeries.length - 1) / fs;
    return {
      maxAbs,
      rawPath: polylinePath(metrics.rawSeries, maxAbs),
      filteredPath: polylinePath(metrics.filteredSeries, maxAbs),
      residualPath: residualAreaPath(metrics.rawSeries, metrics.filteredSeries, maxAbs),
      durationSec,
    };
  }, [hasWave, metrics.rawSeries, metrics.filteredSeries, metrics.sampleRateHz]);

  const isDualSuperposition = duress.motorVerdict === 'ACUTE_DURESS' && baseline.condition !== 'neurotypical';
  const bannerState = duress.equityProtected
    ? 'protected'
    : duress.motorVerdict === 'ACUTE_DURESS'
      ? 'duress'
      : duress.motorVerdict === 'COACHING_HESITATION'
        ? 'coaching'
        : 'calm';

  const bannerTitle = duress.equityProtected
    ? copy.equityProtectedTitle
    : isDualSuperposition
      ? copy.dualSuperpositionTitle
      : duress.motorVerdict === 'ACUTE_DURESS'
        ? copy.acuteDuressTitle
        : duress.motorVerdict === 'COACHING_HESITATION'
          ? copy.coachingTitle
          : duress.chronicBaselineMatch
            ? copy.chronicMatchTitle
            : copy.calmTitle;

  const bannerDesc = duress.equityProtected
    ? copy.equityProtectedDesc
    : isDualSuperposition
      ? copy.dualSuperpositionDesc
      : duress.motorVerdict === 'ACUTE_DURESS'
        ? copy.acuteDuressDesc
        : duress.motorVerdict === 'COACHING_HESITATION'
          ? copy.coachingDesc
          : duress.chronicBaselineMatch
            ? copy.chronicMatchDesc
            : copy.calmDesc;

  const BannerIcon = duress.equityProtected
    ? ShieldCheck
    : duress.motorVerdict === 'ACUTE_DURESS'
      ? ShieldAlert
      : duress.motorVerdict === 'COACHING_HESITATION'
        ? AlertTriangle
        : BadgeCheck;

  const legacyPct = clamp(safeNum(duress.legacyPopulationProbability), 0, 1) * 100;
  const personalPct = clamp(safeNum(duress.duressProbability), 0, 1) * 100;
  const personalFillClass =
    duress.motorVerdict === 'ACUTE_DURESS'
      ? 'kt-equity-bar__fill--duress'
      : duress.motorVerdict === 'COACHING_HESITATION'
        ? 'kt-equity-bar__fill--caution'
        : 'kt-equity-bar__fill--kinetrust';

  const bandCards = [
    {
      id: 'voluntary',
      label: tr('band.voluntary'),
      tip: tr('metric.voluntaryPower05to3Hz.tip'),
      value: clamp(safeNum(metrics.voluntaryPower05to3Hz), 0, 1),
      highlight: '',
    },
    {
      id: 'parkinson',
      label: tr('band.parkinson'),
      tip: tr('metric.parkinsonBand4to6Hz.tip'),
      value: clamp(safeNum(metrics.parkinsonBand4to6Hz), 0, 1),
      highlight: duress.equityProtected || duress.chronicBaselineMatch ? 'kt-band-cell--active-teal' : '',
    },
    {
      id: 'essential',
      label: tr('band.essential'),
      tip: tr('metric.essentialBand6to9Hz.tip'),
      value: clamp(safeNum(metrics.essentialBand6to9Hz), 0, 1),
      highlight: '',
    },
    {
      id: 'adrenergic',
      label: tr('band.adrenergic'),
      tip: tr('metric.adrenergicBand9to14Hz.tip'),
      value: clamp(safeNum(metrics.adrenergicBand9to14Hz), 0, 1),
      highlight: duress.motorVerdict === 'ACUTE_DURESS' ? 'kt-band-cell--active-vermilion' : '',
    },
  ] as const;

  const barStepPx = visibleBins.length > 1 ? SPEC_PLOT_W / Math.max(visibleBins.length, 24) : 10;
  const barWidthPx = clamp(barStepPx * 0.68, 4, 14);

  const zScoreSign = duress.duressZScore >= 0 ? '+' : '';
  const zChipTone =
    duress.motorVerdict === 'ACUTE_DURESS'
      ? 'kt-readout-chip--vermilion'
      : duress.motorVerdict === 'COACHING_HESITATION'
        ? 'kt-readout-chip--amber'
        : duress.equityProtected
          ? 'kt-readout-chip--teal'
          : '';

  const fftAriaSummary = `${copy.fftAriaLabel} ${copy.peakChip}: ${safeNum(metrics.tremorPeakHz || metrics.dominantFreqHz).toFixed(1)} Hz. ${tr('band.parkinson')}: ${(safeNum(metrics.parkinsonBand4to6Hz) * 100).toFixed(0)}%. ${tr('band.adrenergic')}: ${(safeNum(metrics.adrenergicBand9to14Hz) * 100).toFixed(0)}%. ${copy.zScoreChip}: ${zScoreSign}${safeNum(duress.duressZScore).toFixed(2)}.`;

  const waveAriaSummary = `${copy.waveAriaLabel} ${copy.jitterSuppressed}: ${safeNum(metrics.jitterSuppressionPct).toFixed(1)}%. ${copy.logJerk}: ${safeNum(metrics.logJerkIndex).toFixed(2)}. ${copy.hesitationPauses}: ${metrics.hesitationPauses}. ${copy.pathTortuosity}: ${safeNum(metrics.pathTortuosity).toFixed(2)}.`;

  const xTicks = [0, 3, 6, 9, 12, 15];
  const yTicks = [1, 0.5, 0];

  const chronicRefX =
    baseline.chronicTremorHz !== null && baseline.chronicTremorHz >= 0.5 && baseline.chronicTremorHz <= MAX_FREQ_HZ
      ? xForHz(baseline.chronicTremorHz)
      : null;

  const jitterDetailText = copy.jitterTransition
    .replace('{raw}', safeNum(metrics.rawJitter).toFixed(2))
    .replace('{filtered}', safeNum(metrics.filteredJitter).toFixed(2));

  return (
    <section
      className={compact ? 'kt-telemetry kt-telemetry--compact' : 'kt-telemetry'}
      data-testid="spectral-charts"
      data-calm={otCalmMode ? 'true' : 'false'}
      aria-label={copy.fftTitle}
    >
      {/* Equity Protection & Neuro-Equity Differential Bar */}
      <div className={`kt-equity-banner kt-equity-banner--${bannerState}`} role="status" aria-live="polite">
        <div className="kt-equity-banner__row">
          <div className="kt-equity-banner__lead">
            <BannerIcon className="kt-equity-banner__icon" aria-hidden="true" />
            <div>
              <div className="kt-equity-banner__title-row">
                <h3 className="kt-equity-banner__title">{bannerTitle}</h3>
                <span className="kt-condition-pill">{tr(`condition.${baseline.condition}`)}</span>
              </div>
              <p className="kt-equity-banner__desc">{bannerDesc}</p>
            </div>
          </div>
        </div>

        {/* SVG Neuro-Equity Differential Bar (Regular Apps vs KineTrust Personal Baseline) */}
        <div className="kt-equity-diff">
          <div
            className={
              legacyPct >= 50 ? 'kt-equity-track kt-equity-track--legacy' : 'kt-equity-track'
            }
            title={tr('metric.legacyProbability.tip')}
          >
            <div className="kt-equity-track__head">
              <span className="kt-equity-track__label">{copy.legacyModelLabel}</span>
              <span className="kt-equity-track__val">{legacyPct.toFixed(1)}%</span>
            </div>
            <svg className="kt-equity-bar-svg" viewBox="0 0 100 7" aria-hidden="true" preserveAspectRatio="none">
              <rect className="kt-equity-bar__bg" x={0} y={0} width={100} height={7} rx={3.5} />
              <rect
                className={legacyPct >= 50 ? 'kt-equity-bar__fill--legacy' : 'kt-equity-bar__fill--kinetrust'}
                x={0}
                y={0}
                width={Number(Math.max(1, legacyPct).toFixed(1))}
                height={7}
                rx={3.5}
              />
            </svg>
          </div>

          <div
            className={
              duress.motorVerdict === 'ACUTE_DURESS'
                ? 'kt-equity-track kt-equity-track--duress'
                : 'kt-equity-track kt-equity-track--kinetrust'
            }
            title={tr('metric.duressProbability.tip')}
          >
            <div className="kt-equity-track__head">
              <span className="kt-equity-track__label">{copy.kinetrustLabel}</span>
              <span className="kt-equity-track__val">{personalPct.toFixed(1)}%</span>
            </div>
            <svg className="kt-equity-bar-svg" viewBox="0 0 100 7" aria-hidden="true" preserveAspectRatio="none">
              <rect className="kt-equity-bar__bg" x={0} y={0} width={100} height={7} rx={3.5} />
              <rect
                className={personalFillClass}
                x={0}
                y={0}
                width={Number(Math.max(1, personalPct).toFixed(1))}
                height={7}
                rx={3.5}
              />
            </svg>
          </div>
        </div>
      </div>

      {/* Dual Chart Workbench Grid */}
      <div className="kt-charts-grid">
        {/* Chart 1: Real-Time FFT Frequency Band Spectrum (0-15 Hz) */}
        <article className="kt-chart-card">
          <header className="kt-chart-card__header">
            <div className="kt-chart-card__title-group">
              <h3 className="kt-chart-card__title">
                <Activity className="kt-chart-card__icon" aria-hidden="true" />
                <span>{copy.fftTitle}</span>
              </h3>
              <p className="kt-chart-card__subtitle">{copy.fftSubtitle}</p>
            </div>

            <div className="kt-chart-readouts">
              <span className="kt-readout-chip" title={tr('metric.tremorPeakHz.tip')}>
                <span>{copy.peakChip}</span>
                <span className="kt-readout-chip__value">
                  {safeNum(metrics.tremorPeakHz > 0 ? metrics.tremorPeakHz : metrics.dominantFreqHz).toFixed(1)} Hz
                </span>
              </span>
              <span className="kt-readout-chip" title={tr('metric.spectralEntropy.tip')}>
                <span>{copy.entropyChip}</span>
                <span className="kt-readout-chip__value">{safeNum(metrics.spectralEntropy).toFixed(2)}</span>
              </span>
              <span className={`kt-readout-chip ${zChipTone}`} title={tr('metric.zScore')}>
                <span>{copy.zScoreChip}</span>
                <span className="kt-readout-chip__value">
                  {zScoreSign}
                  {safeNum(duress.duressZScore).toFixed(2)}σ
                </span>
              </span>
            </div>
          </header>

          <div className="kt-svg-frame">
            <svg
              className="kt-svg-chart"
              viewBox={`0 0 ${SPEC_VB_W} ${SPEC_VB_H}`}
              role="img"
              aria-label={fftAriaSummary}
            >
              <title>{fftAriaSummary}</title>

              {/* Shaded Clinical Frequency Bands */}
              <rect
                className="kt-spec__band--voluntary"
                x={xForHz(0.5)}
                y={SPEC_PAD_T}
                width={xForHz(3) - xForHz(0.5)}
                height={SPEC_PLOT_H}
              />
              <rect
                className="kt-spec__band-cap--voluntary"
                x={xForHz(0.5)}
                y={SPEC_PAD_T}
                width={xForHz(3) - xForHz(0.5)}
                height={3}
              />

              <rect
                className="kt-spec__band--parkinson"
                x={xForHz(4)}
                y={SPEC_PAD_T}
                width={xForHz(6) - xForHz(4)}
                height={SPEC_PLOT_H}
              />
              <rect
                className="kt-spec__band-cap--parkinson"
                x={xForHz(4)}
                y={SPEC_PAD_T}
                width={xForHz(6) - xForHz(4)}
                height={3}
              />

              <rect
                className="kt-spec__band--essential"
                x={xForHz(6)}
                y={SPEC_PAD_T}
                width={xForHz(9) - xForHz(6)}
                height={SPEC_PLOT_H}
              />
              <rect
                className="kt-spec__band-cap--essential"
                x={xForHz(6)}
                y={SPEC_PAD_T}
                width={xForHz(9) - xForHz(6)}
                height={3}
              />

              <rect
                className="kt-spec__band--adrenergic"
                x={xForHz(9)}
                y={SPEC_PAD_T}
                width={xForHz(14) - xForHz(9)}
                height={SPEC_PLOT_H}
              />
              <rect
                className="kt-spec__band-cap--adrenergic"
                x={xForHz(9)}
                y={SPEC_PAD_T}
                width={xForHz(14) - xForHz(9)}
                height={3}
              />

              {/* Non-overlapping Top Clinical Band Captions */}
              <text
                className="kt-spec__band-label"
                x={(xForHz(0.5) + xForHz(3)) / 2}
                y={SPEC_PAD_T - 10}
                textAnchor="middle"
              >
                {copy.bandCapVoluntary}
              </text>
              <text
                className="kt-spec__band-label kt-spec__band-label--parkinson"
                x={(xForHz(4) + xForHz(6)) / 2}
                y={SPEC_PAD_T - 10}
                textAnchor="middle"
              >
                {copy.bandCapParkinson}
              </text>
              <text
                className="kt-spec__band-label"
                x={(xForHz(6) + xForHz(9)) / 2}
                y={SPEC_PAD_T - 10}
                textAnchor="middle"
              >
                {copy.bandCapEssential}
              </text>
              <text
                className="kt-spec__band-label kt-spec__band-label--adrenergic"
                x={(xForHz(9) + xForHz(14)) / 2}
                y={SPEC_PAD_T - 10}
                textAnchor="middle"
              >
                {copy.bandCapAdrenergic}
              </text>

              {/* Horizontal Gridlines & Y-Axis Ticks */}
              {yTicks.map((tick) => {
                const y = SPEC_PAD_T + SPEC_PLOT_H - tick * SPEC_PLOT_H;
                return (
                  <g key={tick}>
                    <line
                      className="kt-spec__grid"
                      x1={SPEC_PAD_L}
                      y1={y}
                      x2={SPEC_PAD_L + SPEC_PLOT_W}
                      y2={y}
                    />
                    <text className="kt-spec__axis-label" x={SPEC_PAD_L - 8} y={y + 3.5} textAnchor="end">
                      {tick.toFixed(1)}
                    </text>
                  </g>
                );
              })}

              {/* Axes */}
              <line
                className="kt-spec__axis"
                x1={SPEC_PAD_L}
                y1={SPEC_PAD_T}
                x2={SPEC_PAD_L}
                y2={SPEC_PAD_T + SPEC_PLOT_H}
              />
              <line
                className="kt-spec__axis"
                x1={SPEC_PAD_L}
                y1={SPEC_PAD_T + SPEC_PLOT_H}
                x2={SPEC_PAD_L + SPEC_PLOT_W}
                y2={SPEC_PAD_T + SPEC_PLOT_H}
              />

              {/* X-Axis Frequency Ticks */}
              {xTicks.map((hz) => {
                const x = xForHz(hz);
                return (
                  <g key={hz}>
                    <line
                      className="kt-spec__axis"
                      x1={x}
                      y1={SPEC_PAD_T + SPEC_PLOT_H}
                      x2={x}
                      y2={SPEC_PAD_T + SPEC_PLOT_H + 5}
                    />
                    <text
                      className="kt-spec__axis-label"
                      x={x}
                      y={SPEC_PAD_T + SPEC_PLOT_H + 19}
                      textAnchor={hz === MAX_FREQ_HZ ? 'end' : 'middle'}
                    >
                      {hz} Hz
                    </text>
                  </g>
                );
              })}

              {/* Calibrated Personal Chronic Tremor Reference Line */}
              {chronicRefX !== null && (
                <g>
                  <line
                    className="kt-spec__baseline-line"
                    x1={chronicRefX}
                    y1={SPEC_PAD_T + 3}
                    x2={chronicRefX}
                    y2={SPEC_PAD_T + SPEC_PLOT_H}
                  />
                  <polygon
                    className="kt-spec__baseline-marker"
                    points={`${chronicRefX},${SPEC_PAD_T + 3} ${chronicRefX - 4.5},${SPEC_PAD_T + 10} ${chronicRefX + 4.5},${SPEC_PAD_T + 10}`}
                  />
                </g>
              )}

              {/* FFT Spectrum Columns */}
              {hasSpectrum ? (
                visibleBins.map((bin) => {
                  const mag = clamp(safeNum(bin.magnitude), 0, 1);
                  const h = Math.max(2, mag * SPEC_PLOT_H);
                  const cx = xForHz(bin.freqHz);
                  const bx = clamp(cx - barWidthPx / 2, SPEC_PAD_L + 1, SPEC_PAD_L + SPEC_PLOT_W - barWidthPx);
                  const by = SPEC_PAD_T + SPEC_PLOT_H - h;
                  const band = bandClassForHz(bin.freqHz);
                  return (
                    <rect
                      key={bin.freqHz}
                      className={`kt-fft-bar kt-fft-bar--${band}`}
                      x={Number(bx.toFixed(1))}
                      y={Number(by.toFixed(1))}
                      width={Number(barWidthPx.toFixed(1))}
                      height={Number(h.toFixed(1))}
                      rx={2}
                    />
                  );
                })
              ) : (
                <text
                  className="kt-spec__empty-text"
                  x={SPEC_PAD_L + SPEC_PLOT_W / 2}
                  y={SPEC_PAD_T + SPEC_PLOT_H / 2}
                  textAnchor="middle"
                >
                  {copy.fftEmpty}
                </text>
              )}

              {/* Peak Frequency Marker */}
              {hasSpectrum && peakInfo && (
                <g>
                  <circle
                    className={`kt-spec__peak-dot kt-spec__peak-dot--${peakInfo.band}`}
                    cx={Number(peakInfo.px.toFixed(1))}
                    cy={Number(peakInfo.py.toFixed(1))}
                    r={4.5}
                  />
                  <rect
                    className="kt-spec__peak-bg"
                    x={Number((peakInfo.labelX - 30).toFixed(1))}
                    y={Number((peakInfo.labelY - 12).toFixed(1))}
                    width={60}
                    height={18}
                    rx={4}
                  />
                  <text
                    className="kt-spec__peak-text"
                    x={Number(peakInfo.labelX.toFixed(1))}
                    y={Number((peakInfo.labelY + 1).toFixed(1))}
                    textAnchor="middle"
                  >
                    {peakInfo.hz.toFixed(1)} Hz
                  </text>
                </g>
              )}
            </svg>
          </div>

          {/* 4 Clinical Band Relative Power Breakdown (2x2 SVG Proportional Bars) */}
          <div className="kt-band-strip">
            {bandCards.map((band) => {
              const barFillW = Math.round(band.value * 100);
              return (
                <div key={band.id} className={`kt-band-cell ${band.highlight}`} title={band.tip}>
                  <div className="kt-band-cell__head">
                    <span className="kt-band-cell__name">
                      <span className={`kt-band-dot kt-band-dot--${band.id}`} aria-hidden="true" />
                      <span>{band.label}</span>
                    </span>
                  </div>
                  <span className="kt-band-cell__pct">{(band.value * 100).toFixed(1)}%</span>
                  <svg className="kt-mini-bar-svg" viewBox="0 0 100 5" aria-hidden="true" preserveAspectRatio="none">
                    <rect className="kt-mini-bar__track" x={0} y={0} width={100} height={5} rx={2.5} />
                    <rect
                      className={`kt-mini-bar__fill--${band.id}`}
                      x={0}
                      y={0}
                      width={barFillW}
                      height={5}
                      rx={2.5}
                    />
                  </svg>
                </div>
              );
            })}
          </div>
        </article>

        {/* Chart 2: One-Euro Dual-Track Kinematic Waveform */}
        <article className="kt-chart-card">
          <header className="kt-chart-card__header">
            <div className="kt-chart-card__title-group">
              <h3 className="kt-chart-card__title">
                <Waves className="kt-chart-card__icon" aria-hidden="true" />
                <span>{copy.waveTitle}</span>
              </h3>
              <p className="kt-chart-card__subtitle">{copy.waveSubtitle}</p>
            </div>

            <div className="kt-wave__legend" aria-hidden="true">
              <span className="kt-wave__legend-item">
                <svg className="kt-wave__swatch-svg" viewBox="0 0 24 10">
                  <line className="kt-wave-raw" x1={0} y1={5} x2={24} y2={5} />
                </svg>
                <span>{copy.rawLegend}</span>
              </span>
              <span className="kt-wave__legend-item">
                <svg className="kt-wave__swatch-svg" viewBox="0 0 24 10">
                  <line className="kt-wave-filtered" x1={0} y1={5} x2={24} y2={5} />
                </svg>
                <span>{copy.filteredLegend}</span>
              </span>
            </div>
          </header>

          <div className="kt-svg-frame">
            <svg
              className="kt-svg-chart"
              viewBox={`0 0 ${WAVE_VB_W} ${WAVE_VB_H}`}
              role="img"
              aria-label={waveAriaSummary}
            >
              <title>{waveAriaSummary}</title>

              {/* Y Grid & Symmetric Axis Labels */}
              {[
                { label: `+${waveGeom.maxAbs.toFixed(0)}`, y: WAVE_PAD_T + WAVE_PLOT_H * 0.06 },
                { label: '0 px', y: WAVE_PAD_T + WAVE_PLOT_H * 0.5 },
                { label: `-${waveGeom.maxAbs.toFixed(0)}`, y: WAVE_PAD_T + WAVE_PLOT_H * 0.94 },
              ].map((row) => (
                <g key={row.label}>
                  <line
                    className={row.label === '0 px' ? 'kt-wave__zero' : 'kt-spec__grid'}
                    x1={WAVE_PAD_L}
                    y1={row.y}
                    x2={WAVE_PAD_L + WAVE_PLOT_W}
                    y2={row.y}
                  />
                  <text className="kt-spec__axis-label" x={WAVE_PAD_L - 8} y={row.y + 3.5} textAnchor="end">
                    {row.label}
                  </text>
                </g>
              ))}

              {/* Axes */}
              <line
                className="kt-spec__axis"
                x1={WAVE_PAD_L}
                y1={WAVE_PAD_T}
                x2={WAVE_PAD_L}
                y2={WAVE_PAD_T + WAVE_PLOT_H}
              />
              <line
                className="kt-spec__axis"
                x1={WAVE_PAD_L}
                y1={WAVE_PAD_T + WAVE_PLOT_H}
                x2={WAVE_PAD_L + WAVE_PLOT_W}
                y2={WAVE_PAD_T + WAVE_PLOT_H}
              />

              {/* X-Axis Elapsed Time Ticks */}
              {[0, 0.5, 1].map((frac) => {
                const x = WAVE_PAD_L + frac * WAVE_PLOT_W;
                const sec = waveGeom.durationSec * frac;
                return (
                  <g key={frac}>
                    <line
                      className="kt-spec__axis"
                      x1={x}
                      y1={WAVE_PAD_T + WAVE_PLOT_H}
                      x2={x}
                      y2={WAVE_PAD_T + WAVE_PLOT_H + 5}
                    />
                    <text
                      className="kt-spec__axis-label"
                      x={x}
                      y={WAVE_PAD_T + WAVE_PLOT_H + 19}
                      textAnchor={frac === 0 ? 'start' : frac === 1 ? 'end' : 'middle'}
                    >
                      {sec.toFixed(2)}s
                    </text>
                  </g>
                );
              })}

              {/* Waveform Series */}
              {hasWave ? (
                <g>
                  <path className="kt-wave__residual" d={waveGeom.residualPath} />
                  <path className="kt-wave-raw" d={waveGeom.rawPath} />
                  <path className="kt-wave-filtered" d={waveGeom.filteredPath} />
                </g>
              ) : (
                <text
                  className="kt-spec__empty-text"
                  x={WAVE_PAD_L + WAVE_PLOT_W / 2}
                  y={WAVE_PAD_T + WAVE_PLOT_H / 2}
                  textAnchor="middle"
                >
                  {copy.waveEmpty}
                </text>
              )}
            </svg>
          </div>

          {/* Tabular Kinematic Telemetry Readout Strip (2x2 symmetrical grid) */}
          <div className="kt-kinematic-strip">
            <div
              className="kt-kinematic-cell"
              data-testid="jitter-suppression-badge"
              title={tr('metric.jitterSuppressionPct.tip')}
            >
              <span className="kt-kinematic-cell__label">{copy.jitterSuppressed}</span>
              <span className="kt-kinematic-cell__value kt-kinematic-cell__value--teal">
                {clamp(safeNum(metrics.jitterSuppressionPct), 0, 100).toFixed(1)}%
              </span>
              <span className="kt-kinematic-cell__meta">{jitterDetailText}</span>
            </div>

            <div className="kt-kinematic-cell" title={tr('metric.logJerkIndex.tip')}>
              <span className="kt-kinematic-cell__label">{copy.logJerk}</span>
              <span
                className={`kt-kinematic-cell__value ${
                  duress.drivers.includes('jerk_spike') ? 'kt-kinematic-cell__value--vermilion' : ''
                }`}
              >
                {safeNum(metrics.logJerkIndex).toFixed(2)}
              </span>
              <span className="kt-kinematic-cell__meta">
                {copy.baselineMean} {safeNum(baseline.logJerk.mean).toFixed(1)}
              </span>
            </div>

            <div className="kt-kinematic-cell" title={tr('metric.hesitationPauses.tip')}>
              <span className="kt-kinematic-cell__label">{copy.hesitationPauses}</span>
              <span
                className={`kt-kinematic-cell__value ${
                  metrics.hesitationPauses >= 2
                    ? 'kt-kinematic-cell__value--vermilion'
                    : metrics.hesitationPauses === 1
                      ? 'kt-kinematic-cell__value--amber'
                      : ''
                }`}
              >
                {metrics.hesitationPauses}
              </span>
              <span className="kt-kinematic-cell__meta">{copy.pauseUnit}</span>
            </div>

            <div className="kt-kinematic-cell" title={tr('metric.pathTortuosity.tip')}>
              <span className="kt-kinematic-cell__label">{copy.pathTortuosity}</span>
              <span
                className={`kt-kinematic-cell__value ${
                  duress.drivers.includes('path_tortuosity') ? 'kt-kinematic-cell__value--amber' : ''
                }`}
              >
                {safeNum(metrics.pathTortuosity, 1).toFixed(2)}×
              </span>
              <span className="kt-kinematic-cell__meta">
                {copy.baselineMean} {safeNum(baseline.pathTortuosity.mean, 1).toFixed(2)}×
              </span>
            </div>
          </div>

          {/* Active Clinical Drivers */}
          {duress.drivers.length > 0 && (
            <div className="kt-drivers-row">
              {duress.drivers.map((driverKey) => {
                const isProtected = driverKey === 'equity_protected' || driverKey === 'chronic_signature_matched';
                const isAlert = driverKey === 'adrenergic_burst' || driverKey === 'jerk_spike';
                const isCaution =
                  driverKey === 'coaching_pauses' ||
                  driverKey === 'spectral_disorder' ||
                  driverKey === 'path_tortuosity';
                const cls = isProtected
                  ? 'kt-driver-tag kt-driver-tag--protected'
                  : isAlert
                    ? 'kt-driver-tag kt-driver-tag--alert'
                    : isCaution
                      ? 'kt-driver-tag kt-driver-tag--caution'
                      : 'kt-driver-tag';
                return (
                  <span key={driverKey} className={cls}>
                    {tr(`driver.${driverKey}`)}
                  </span>
                );
              })}
            </div>
          )}
        </article>
      </div>
    </section>
  );
}
