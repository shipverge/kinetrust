import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import {
  Activity,
  AlertTriangle,
  Camera,
  CameraOff,
  Crosshair,
  Eraser,
  PenTool,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react';
import type {
  KinematicSample,
  MotorBaselineProfile,
  MotorCondition,
  MotorVerdict,
  SpectralMetrics,
} from '../types/kinetrust';
import {
  CameraMotionTracker,
  FLOW_HEIGHT,
  FLOW_WIDTH,
  MOTOR_CONDITIONS,
  OneEuroFilter,
  calibrateCustomBaseline,
  oneEuroSeries,
  resampleUniform,
} from '../engine';
import { t, type Lang } from '../i18n/translations';
import '../styles/motorpad.css';

export interface LiveMotorPadProps {
  lang: Lang;
  samples: KinematicSample[];
  metrics: SpectralMetrics;
  baseline: MotorBaselineProfile;
  customBaseline: MotorBaselineProfile | null;
  verdict: MotorVerdict;
  onStrokeComplete: (samples: KinematicSample[]) => void;
  onSelectConditionBaseline: (condition: MotorCondition) => void;
  onCustomBaselineCalibrated: (profile: MotorBaselineProfile) => void;
  /** Optional reset hook when returning from a personal baseline to a built-in clinical preset. */
  onResetCustomBaseline?: () => void;
  /** Optional flags; the component also observes documentElement calm/contrast attributes directly. */
  otCalmMode?: boolean;
  highContrast?: boolean;
}

type CaptureMode = 'pointer' | 'camera';
type CameraStatus = 'idle' | 'starting' | 'active' | 'denied' | 'unavailable' | 'error';

interface Point2D {
  x: number;
  y: number;
}

interface GuidanceBanner {
  tone: 'neutral' | 'warn' | 'teal' | 'error';
  message: string;
}

interface CentroidDisplay {
  x: number;
  y: number;
  energy: number;
}

const LOGICAL_W = 600;
const LOGICAL_H = 280;
const MIN_RAW_SAMPLES = 16;
const MIN_EVAL_SAMPLES = 60; // >= 60 resampled 60Hz samples (~1.0s) avoids short-stroke hemiparesis false positives
const MIN_SPAN_PX = 20;
const MAX_CAPTURE_SAMPLES = 512;
const CALIBRATION_STROKE_GOAL = 3;
const CAMERA_SCALE = 5;
const CAMERA_EMIT_INTERVAL_MS = 450;

const START_ANCHOR: Point2D = { x: 78, y: 158 };
const END_ANCHOR: Point2D = { x: 522, y: 122 };

const LOCAL_COPY: Record<
  Lang,
  {
    cardTitle: string;
    cardSubtitle: string;
    modePointer: string;
    modeCamera: string;
    experimentalTag: string;
    startAnchor: string;
    confirmAnchor: string;
    baselineZone: string;
    legendRaw: string;
    legendFiltered: string;
    legendBaseline: string;
    legendPause: string;
    calibrateBtn: string;
    cancelCalibrateBtn: string;
    resetPresetBtn: string;
    enableCameraBtn: string;
    stopCameraBtn: string;
    evaluateFlowBtn: string;
    cameraPanelTitle: string;
    cameraStandby: string;
    cameraUnavailable: string;
    cameraError: string;
    cameraLiveNotice: string;
    cameraEnclaveTag: string;
    centroidLabel: string;
    energyLabel: string;
    shortStrokeHint: string;
    calibrationInstruction: string;
    calibrationSuccess: string;
    resetDone: string;
    clearedNotice: string;
    clinicalPresetTag: string;
    customBaselineTag: string;
    customProfileName: string;
    chronicPeakSuffix: string;
    videoAriaLabel: string;
    canvasLiveHint: string;
    secUnit: string;
  }
> = {
  en: {
    cardTitle: 'Hand confirmation pad',
    cardSubtitle: 'Drag smoothly from Start to Confirm, or try on-device camera motion.',
    modePointer: 'Mouse or touch',
    modeCamera: 'Local optical flow',
    experimentalTag: 'Experimental',
    startAnchor: 'Start',
    confirmAnchor: 'Confirm',
    baselineZone: 'Normal zone',
    legendRaw: 'Raw hand points',
    legendFiltered: 'Smoothed line (One-Euro)',
    legendBaseline: 'Normal hand zone',
    legendPause: 'Mid-stroke pause',
    calibrateBtn: 'Learn my normal stroke',
    cancelCalibrateBtn: 'Cancel learning',
    resetPresetBtn: 'Use default profile',
    enableCameraBtn: 'Turn on local camera',
    stopCameraBtn: 'Turn off camera',
    evaluateFlowBtn: 'Check motion now',
    cameraPanelTitle: 'Local camera motion (stays on this device)',
    cameraStandby: 'Camera stays off until you turn it on',
    cameraUnavailable: 'This browser does not expose a local camera. You can keep drawing on the pad.',
    cameraError: 'Could not open the camera. Check your camera permissions or keep using the pad.',
    cameraLiveNotice: 'Tracking a single motion point on this device. Move your hand gently to check.',
    cameraEnclaveTag: 'On-device only (pixels discarded)',
    centroidLabel: 'Motion point',
    energyLabel: 'Movement',
    shortStrokeHint: 'Captured {count} of {min} points ({sec} s of 1.0 s). Drag steadily for about one second from Start to Confirm.',
    calibrationInstruction: 'Draw {remaining} relaxed strokes from Start to Confirm at your usual pace.',
    calibrationSuccess: 'Saved your normal hand pattern from {count} strokes ({condition}).',
    resetDone: 'Switched back to the default profile ({condition}).',
    clearedNotice: 'Line cleared. Drag across the pad to run a fresh check.',
    clinicalPresetTag: 'Default profile',
    customBaselineTag: 'Your saved pattern',
    customProfileName: 'Your saved hand pattern',
    chronicPeakSuffix: 'steady tremor',
    videoAriaLabel: 'Mirrored local camera view used only on this device for motion tracking',
    canvasLiveHint: 'Confirmation pad that reads 60 Hz hand movement on this device.',
    secUnit: 's',
  },
  'zh-HK': {
    cardTitle: '手部確認板',
    cardSubtitle: '由起點平穩拖動到確認點，或試用本機鏡頭動作偵測。',
    modePointer: '滑鼠或觸控',
    modeCamera: '本機光流鏡頭',
    experimentalTag: '實驗性',
    startAnchor: '起點',
    confirmAnchor: '確認',
    baselineZone: '平常範圍',
    legendRaw: '原始手部採樣點',
    legendFiltered: '平滑軌跡（One-Euro）',
    legendBaseline: '平常動作範圍',
    legendPause: '中途停頓',
    calibrateBtn: '記低我的平常筆劃',
    cancelCalibrateBtn: '取消學習',
    resetPresetBtn: '還原預設檔案',
    enableCameraBtn: '開啟本機鏡頭',
    stopCameraBtn: '關閉鏡頭',
    evaluateFlowBtn: '立即檢查動作',
    cameraPanelTitle: '本機鏡頭動作（只留在本機）',
    cameraStandby: '鏡頭預設關閉，需由你手動開啟',
    cameraUnavailable: '這個瀏覽器未能使用鏡頭，你仍可直接用滑鼠或手指畫線。',
    cameraError: '未能開啟本機鏡頭。請檢查權限設定，或直接用確認板畫線。',
    cameraLiveNotice: '正在本機追蹤單一動作座標。輕輕移動手部即可檢查。',
    cameraEnclaveTag: '全本機處理（畫面即時棄掉）',
    centroidLabel: '動作點',
    energyLabel: '移動量',
    shortStrokeHint: '已記錄 {count}／{min} 個採樣點（{sec} 秒，需約 1.0 秒）。請平穩由起點拖動到確認點約一秒。',
    calibrationInstruction: '請以平常放鬆的速度，由起點拖動到確認點再畫 {remaining} 筆。',
    calibrationSuccess: '已用 {count} 筆記住你的平常手部習慣（{condition}）。',
    resetDone: '已還原預設檔案（{condition}）。',
    clearedNotice: '已清除畫線。請重新在確認板上拖動以進行檢查。',
    clinicalPresetTag: '預設檔案',
    customBaselineTag: '已記住你的習慣',
    customProfileName: '已記住的個人手部習慣',
    chronicPeakSuffix: '固定手震',
    videoAriaLabel: '只在本機作動作追蹤使用的鏡像鏡頭畫面',
    canvasLiveHint: '手部確認畫布，在本機讀取 60 Hz 移動軌跡。',
    secUnit: '秒',
  },
  'zh-CN': {
    cardTitle: '手部确认板',
    cardSubtitle: '从起点平稳拖动到确认点，或试用本机摄像头动作检测。',
    modePointer: '鼠标或触屏',
    modeCamera: '本机光流镜头',
    experimentalTag: '实验性',
    startAnchor: '起点',
    confirmAnchor: '确认',
    baselineZone: '平时范围',
    legendRaw: '原始采样点',
    legendFiltered: '平滑轨迹（One-Euro）',
    legendBaseline: '平时动作范围',
    legendPause: '中途停顿',
    calibrateBtn: '记录我的平时笔迹',
    cancelCalibrateBtn: '取消记录',
    resetPresetBtn: '恢复默认档案',
    enableCameraBtn: '开启本机摄像头',
    stopCameraBtn: '关闭摄像头',
    evaluateFlowBtn: '立即检测动作',
    cameraPanelTitle: '本机摄像头动作（仅留在本机）',
    cameraStandby: '摄像头默认关闭，需由你手动开启',
    cameraUnavailable: '当前浏览器未提供摄像头接口，你仍可直接用鼠标或手指画线。',
    cameraError: '无法打开本机摄像头。请检查权限设置，或直接使用确认板画线。',
    cameraLiveNotice: '正在本机追踪单个动作点。轻轻移动手部即可检测。',
    cameraEnclaveTag: '全本机处理（画面立刻丢弃）',
    centroidLabel: '动作点',
    energyLabel: '移动量',
    shortStrokeHint: '已记录 {count}/{min} 个采样点（{sec} 秒，需约 1.0 秒）。请平稳从起点拖动到确认点约一秒。',
    calibrationInstruction: '请以平时放松的节奏，从起点拖动到确认点再画 {remaining} 笔。',
    calibrationSuccess: '已用 {count} 笔记住你平时的手部习惯（{condition}）。',
    resetDone: '已恢复默认档案（{condition}）。',
    clearedNotice: '已清除轨迹。请在确认板上重新拖动以进行检测。',
    clinicalPresetTag: '默认档案',
    customBaselineTag: '已记住你的习惯',
    customProfileName: '已记住的个人手部习惯',
    chronicPeakSuffix: '固定手抖',
    videoAriaLabel: '仅在本机用于动作追踪的镜像摄像头画面',
    canvasLiveHint: '手部确认画布，在本机读取 60 Hz 移动轨迹。',
    secUnit: '秒',
  },
  ja: {
    cardTitle: '手の動き確認パッド',
    cardSubtitle: '開始から確認までゆっくりなぞるか、端末内カメラ検出をお試しください。',
    modePointer: 'マウス・タッチ',
    modeCamera: 'ローカル光流カメラ',
    experimentalTag: '試験機能',
    startAnchor: '開始',
    confirmAnchor: '確認',
    baselineZone: 'ふだんの範囲',
    legendRaw: '元の動きの点',
    legendFiltered: '補正後の線（One-Euro）',
    legendBaseline: 'ふだんの基準範囲',
    legendPause: '途中の止まり',
    calibrateBtn: '自分の書き方を登録する',
    cancelCalibrateBtn: '登録をやめる',
    resetPresetBtn: '標準設定に戻す',
    enableCameraBtn: 'ローカルカメラをオンにする',
    stopCameraBtn: 'カメラを止める',
    evaluateFlowBtn: '今の動きをチェック',
    cameraPanelTitle: '端末内カメラ動き検出（外部送信なし）',
    cameraStandby: 'オンにするまでカメラは動きません',
    cameraUnavailable: 'このブラウザではカメラが使えません。マウスや指でそのままなぞれます。',
    cameraError: 'カメラを開けませんでした。権限を確認するか、パッドをなぞって続けてください。',
    cameraLiveNotice: '端末内で動きの中心点だけを追跡しています。手をゆっくり動かして確認してください。',
    cameraEnclaveTag: '端末内のみで処理（映像は即破棄）',
    centroidLabel: '動きの点',
    energyLabel: '動きの大きさ',
    shortStrokeHint: '{count}/{min} 点を記録しました（{sec} 秒、目安 1.0 秒）。開始から確認まで 1 秒ほどゆっくりなぞってください。',
    calibrationInstruction: 'いつものペースで、開始から確認まであと {remaining} 回なぞってください。',
    calibrationSuccess: '{count} 回の動きからご本人の基準を保存しました（{condition}）。',
    resetDone: '標準プロフィールに戻しました（{condition}）。',
    clearedNotice: '線を消しました。パッドをなぞると新しくチェックします。',
    clinicalPresetTag: '標準プロフィール',
    customBaselineTag: '登録済みの基準',
    customProfileName: 'ご本人の登録基準',
    chronicPeakSuffix: '一定の震え',
    videoAriaLabel: '端末内の動き検出のみに使う鏡像カメラ映像',
    canvasLiveHint: '60 Hz の手の動きを端末内で読み取る確認パッドです。',
    secUnit: '秒',
  },
  es: {
    cardTitle: 'Panel de confirmación manual',
    cardSubtitle: 'Arrastra con calma de Inicio a Confirmar o prueba la cámara local.',
    modePointer: 'Ratón o pantalla táctil',
    modeCamera: 'Flujo óptico local',
    experimentalTag: 'Experimental',
    startAnchor: 'Inicio',
    confirmAnchor: 'Confirmar',
    baselineZone: 'Zona habitual',
    legendRaw: 'Puntos sin filtro',
    legendFiltered: 'Línea suavizada (One-Euro)',
    legendBaseline: 'Zona normal de tu mano',
    legendPause: 'Pausa intermedia',
    calibrateBtn: 'Aprender mi trazo habitual',
    cancelCalibrateBtn: 'Cancelar aprendizaje',
    resetPresetBtn: 'Usar perfil estándar',
    enableCameraBtn: 'Activar cámara local',
    stopCameraBtn: 'Apagar cámara',
    evaluateFlowBtn: 'Revisar movimiento',
    cameraPanelTitle: 'Movimiento por cámara local (solo en tu dispositivo)',
    cameraStandby: 'La cámara sigue apagada hasta que la actives',
    cameraUnavailable: 'Este navegador no ofrece acceso a cámara local. Puedes seguir dibujando en el panel.',
    cameraError: 'No se pudo abrir la cámara. Revisa los permisos o sigue usando el panel.',
    cameraLiveNotice: 'Siguiendo un único punto de movimiento en este dispositivo. Mueve la mano con calma para revisar.',
    cameraEnclaveTag: 'Solo en tu dispositivo (imágenes descartadas)',
    centroidLabel: 'Punto',
    energyLabel: 'Movimiento',
    shortStrokeHint: 'Se registraron {count} de {min} puntos ({sec} s de 1.0 s). Arrastra de forma continua durante un segundo de Inicio a Confirmar.',
    calibrationInstruction: 'Haz {remaining} trazos relajados de Inicio a Confirmar a tu ritmo normal.',
    calibrationSuccess: 'Guardamos tu patrón habitual con {count} trazos ({condition}).',
    resetDone: 'Volvimos al perfil estándar ({condition}).',
    clearedNotice: 'Trazo borrado. Dibuja otra vez en el panel para revisar.',
    clinicalPresetTag: 'Perfil estándar',
    customBaselineTag: 'Tu patrón guardado',
    customProfileName: 'Tu patrón manual guardado',
    chronicPeakSuffix: 'temblor constante',
    videoAriaLabel: 'Vista local en espejo de la cámara usada solo en este dispositivo',
    canvasLiveHint: 'Panel interactivo que lee el movimiento de la mano a 60 Hz en este dispositivo.',
    secUnit: 's',
  },
};

function interpolate(template: string, params: Record<string, string | number>): string {
  let out = template;
  for (const [key, value] of Object.entries(params)) {
    out = out.split(`{${key}}`).join(String(value));
  }
  return out;
}

function readThemePalette() {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return {
      canvas: '#f6f7f9',
      surface: '#ffffff',
      border: '#dce2ea',
      cobalt: '#0f3d8c',
      teal: '#0b6e69',
      amber: '#a85300',
      vermilion: '#b42318',
      text: '#111827',
      textSecondary: '#4b5563',
      highContrast: false,
      calm: false,
    };
  }
  const root = document.documentElement;
  const cs = window.getComputedStyle(root);
  const pick = (name: string, fallback: string) => cs.getPropertyValue(name).trim() || fallback;
  return {
    canvas: pick('--kt-canvas', '#f6f7f9'),
    surface: pick('--kt-surface', '#ffffff'),
    border: pick('--kt-border', '#dce2ea'),
    cobalt: pick('--kt-cobalt', '#0f3d8c'),
    teal: pick('--kt-teal', '#0b6e69'),
    amber: pick('--kt-amber', '#a85300'),
    vermilion: pick('--kt-vermilion', '#b42318'),
    text: pick('--kt-text', '#111827'),
    textSecondary: pick('--kt-text-secondary', '#4b5563'),
    highContrast: root.getAttribute('data-high-contrast') === 'true',
    calm: root.getAttribute('data-calm') === 'true' || root.getAttribute('data-ot-calm') === 'true',
  };
}

/**
 * Pure display projection into logical 600×280 canvas space.
 * Never mutates the original KinematicSample[] passed to the DSP engine.
 */
function projectForCanvas(samples: KinematicSample[]): { raw: Point2D[]; filtered: Point2D[]; pauses: Point2D[] } {
  const valid = samples.filter(
    (s) => Number.isFinite(s.t) && Number.isFinite(s.x) && Number.isFinite(s.y),
  );
  if (valid.length === 0) return { raw: [], filtered: [], pauses: [] };

  const source = valid[0].source;
  let pts: Point2D[];

  if (source === 'pointer') {
    pts = valid.map((s) => ({ x: s.x, y: s.y }));
  } else if (source === 'simulation') {
    // Physics simulation uses [80..520, ~160..255]; shift vertically by -60 to align with Start/Confirm anchors
    pts = valid.map((s) => ({ x: s.x, y: s.y - 60 }));
  } else {
    // Camera optical flow maps 96×72 scaled by 5 → 480×360; fit cleanly with horizontal mirror
    const padX = 60;
    const padY = 24;
    const scaleX = (LOGICAL_W - padX * 2) / (FLOW_WIDTH * CAMERA_SCALE);
    const scaleY = (LOGICAL_H - padY * 2) / (FLOW_HEIGHT * CAMERA_SCALE);
    pts = valid.map((s) => ({
      x: LOGICAL_W - (padX + s.x * scaleX),
      y: padY + s.y * scaleY,
    }));
  }

  // Guard extreme chaos coordinates (e.g., 1e9) by uniformly fitting into padded canvas bounds
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of pts) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }

  const outOfBounds = minX < 12 || maxX > LOGICAL_W - 12 || minY < 12 || maxY > LOGICAL_H - 12;
  if (outOfBounds) {
    const pad = 32;
    const spanX = Math.max(1e-6, maxX - minX);
    const spanY = Math.max(1e-6, maxY - minY);
    const scale = Math.min((LOGICAL_W - pad * 2) / spanX, (LOGICAL_H - pad * 2) / spanY);
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    pts = pts.map((p) => ({
      x: LOGICAL_W / 2 + (p.x - cx) * scale,
      y: LOGICAL_H / 2 + (p.y - cy) * scale,
    }));
  }

  // Compute One-Euro filtered path on uniform-resampled points for clean comparison
  const projectedSamples: KinematicSample[] = valid.map((s, idx) => ({
    ...s,
    x: pts[idx].x,
    y: pts[idx].y,
  }));

  const traj = resampleUniform(projectedSamples);
  let filtered: Point2D[] = [];
  const pauses: Point2D[] = [];

  if (traj.x.length >= 4) {
    const fx = oneEuroSeries(traj.x, traj.fs);
    const fy = oneEuroSeries(traj.y, traj.fs);
    filtered = fx.map((x, idx) => ({ x, y: fy[idx] }));

    // Highlight mid-stroke hesitation pauses matching DSP speed floor
    const n = traj.x.length;
    const edge = Math.floor(n * 0.12);
    if (n - edge * 2 >= 8) {
      const speeds: number[] = [0];
      for (let i = 1; i < n; i++) {
        speeds.push(Math.hypot(fx[i] - fx[i - 1], fy[i] - fy[i - 1]) * traj.fs);
      }
      const mid = speeds.slice(edge, n - edge);
      const sortedMid = [...mid].sort((a, b) => a - b);
      const p75 = sortedMid[Math.min(sortedMid.length - 1, Math.round(0.75 * (sortedMid.length - 1)))] ?? 0;
      const threshold = Math.max(15, 0.25 * p75);
      const minRun = Math.ceil(0.1 * traj.fs);
      let run = 0;
      let runStart = 0;
      for (let i = 0; i < mid.length; i++) {
        if (mid[i] < threshold) {
          if (run === 0) runStart = i;
          run++;
        } else {
          if (run >= minRun && runStart > 0) {
            const centerIdx = edge + runStart + Math.floor(run / 2);
            if (filtered[centerIdx]) pauses.push(filtered[centerIdx]);
          }
          run = 0;
        }
      }
    }
  } else {
    filtered = pts;
  }

  return { raw: pts, filtered, pauses };
}

function strokeSpatialSpan(samples: KinematicSample[]): number {
  if (samples.length < 2) return 0;
  let total = 0;
  for (let i = 1; i < samples.length; i++) {
    total += Math.hypot(samples[i].x - samples[i - 1].x, samples[i].y - samples[i - 1].y);
  }
  return total;
}

function resampledSampleCount(samples: KinematicSample[]): number {
  if (samples.length < 2) return samples.length;
  const spanMs = samples[samples.length - 1].t - samples[0].t;
  if (!Number.isFinite(spanMs) || spanMs <= 0) return 0;
  return Math.floor((spanMs / 1000) * 60) + 1;
}

function strokeEffectiveRateHz(samples: KinematicSample[], fallbackRate: number): number {
  if (samples.length < 2) return fallbackRate;
  const spanMs = samples[samples.length - 1].t - samples[0].t;
  if (!Number.isFinite(spanMs) || spanMs <= 0) return fallbackRate;
  const rate = ((samples.length - 1) * 1000) / spanMs;
  return Number.isFinite(rate) && rate > 0 ? Math.min(240, Math.round(rate)) : fallbackRate;
}

export function LiveMotorPad({
  lang,
  samples,
  metrics,
  baseline,
  customBaseline,
  verdict,
  onStrokeComplete,
  onSelectConditionBaseline,
  onCustomBaselineCalibrated,
  onResetCustomBaseline,
  otCalmMode,
  highContrast,
}: LiveMotorPadProps) {
  const copy = LOCAL_COPY[lang];

  const [captureMode, setCaptureMode] = useState<CaptureMode>('pointer');
  const [isDrawing, setIsDrawing] = useState(false);
  const [localCleared, setLocalCleared] = useState(false);
  const [isCalibrating, setIsCalibrating] = useState(false);
  const [calibrationStrokes, setCalibrationStrokes] = useState<KinematicSample[][]>([]);
  const [guidance, setGuidance] = useState<GuidanceBanner | null>(null);
  const [cameraStatus, setCameraStatus] = useState<CameraStatus>('idle');
  const [centroid, setCentroid] = useState<CentroidDisplay | null>(null);
  const [cameraSampleCount, setCameraSampleCount] = useState(0);
  const [themeRevision, setThemeRevision] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const trackerRef = useRef<CameraMotionTracker | null>(null);
  const mountedRef = useRef(true);
  const cameraSessionRef = useRef(0);

  const drawingActiveRef = useRef(false);
  const activePointerIdRef = useRef<number | null>(null);
  const liveSamplesRef = useRef<KinematicSample[]>([]);
  const liveFilteredRef = useRef<Point2D[]>([]);
  const filterXRef = useRef<OneEuroFilter>(new OneEuroFilter(1.0, 0.004, 1.0));
  const filterYRef = useRef<OneEuroFilter>(new OneEuroFilter(1.0, 0.004, 1.0));
  const lastTimestampRef = useRef<number | null>(null);
  const strokeStartTsRef = useRef<number>(0);
  const rafDrawRef = useRef<number>(0);

  const cameraBufferRef = useRef<KinematicSample[]>([]);
  const lastCameraTsRef = useRef<number | null>(null);
  const lastCameraEmitRef = useRef<number>(0);
  const lastClinicalConditionRef = useRef<MotorCondition>(baseline.condition);
  const prevPropsSamplesRef = useRef<KinematicSample[]>(samples);

  // Track last built-in condition so "Reset to Clinical Preset" restores cleanly
  useEffect(() => {
    if (!baseline.id.startsWith('custom-')) {
      lastClinicalConditionRef.current = baseline.condition;
    }
  }, [baseline]);

  // If parent supplies a fresh scenario stroke, exit local cleared state
  useEffect(() => {
    if (prevPropsSamplesRef.current !== samples) {
      prevPropsSamplesRef.current = samples;
      setLocalCleared(false);
    }
  }, [samples]);

  // Observe calm / high-contrast root attributes so canvas repaints immediately
  useEffect(() => {
    if (typeof MutationObserver === 'undefined' || typeof document === 'undefined') return;
    const observer = new MutationObserver(() => {
      setThemeRevision((r) => r + 1);
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-calm', 'data-ot-calm', 'data-high-contrast'],
    });
    return () => observer.disconnect();
  }, []);

  const displayedSamples = useMemo(() => {
    if (localCleared) return [];
    if (captureMode === 'camera' && cameraBufferRef.current.length > 0) {
      return cameraBufferRef.current;
    }
    return samples;
  }, [localCleared, captureMode, samples, cameraSampleCount]);

  const projectedDisplay = useMemo(() => projectForCanvas(displayedSamples), [displayedSamples]);

  const drawPad = useCallback(
    (overrideRaw?: Point2D[], overrideFiltered?: Point2D[], overridePauses?: Point2D[]) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const palette = readThemePalette();
      const useHighContrast = highContrast ?? palette.highContrast;
      const useCalm = otCalmMode ?? palette.calm;

      const dpr = typeof window !== 'undefined' ? Math.min(2, window.devicePixelRatio || 1) : 1;
      const targetW = Math.round(LOGICAL_W * dpr);
      const targetH = Math.round(LOGICAL_H * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // 1. Matte clinical pad surface
      ctx.fillStyle = palette.canvas;
      ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

      // 2. Subtle engineering grid (24px minor / 96px major)
      ctx.save();
      ctx.lineWidth = 1;
      ctx.strokeStyle = useHighContrast ? 'rgba(17, 24, 39, 0.14)' : 'rgba(15, 61, 140, 0.05)';
      ctx.beginPath();
      for (let x = 24; x < LOGICAL_W; x += 24) {
        ctx.moveTo(x + 0.5, 0);
        ctx.lineTo(x + 0.5, LOGICAL_H);
      }
      for (let y = 24; y < LOGICAL_H; y += 24) {
        ctx.moveTo(0, y + 0.5);
        ctx.lineTo(LOGICAL_W, y + 0.5);
      }
      ctx.stroke();

      ctx.strokeStyle = useHighContrast ? 'rgba(17, 24, 39, 0.24)' : 'rgba(15, 61, 140, 0.1)';
      ctx.beginPath();
      for (let x = 96; x < LOGICAL_W; x += 96) {
        ctx.moveTo(x + 0.5, 0);
        ctx.lineTo(x + 0.5, LOGICAL_H);
      }
      for (let y = 96; y < LOGICAL_H; y += 96) {
        ctx.moveTo(0, y + 0.5);
        ctx.lineTo(LOGICAL_W, y + 0.5);
      }
      ctx.stroke();
      ctx.restore();

      // 3. Teal OT Baseline Corridor connecting Start -> Confirm
      const dx = END_ANCHOR.x - START_ANCHOR.x;
      const dy = END_ANCHOR.y - START_ANCHOR.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      const bandHalf = useCalm ? 34 : 28;

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(START_ANCHOR.x + nx * bandHalf, START_ANCHOR.y + ny * bandHalf);
      ctx.lineTo(END_ANCHOR.x + nx * bandHalf, END_ANCHOR.y + ny * bandHalf);
      ctx.lineTo(END_ANCHOR.x - nx * bandHalf, END_ANCHOR.y - ny * bandHalf);
      ctx.lineTo(START_ANCHOR.x - nx * bandHalf, START_ANCHOR.y - ny * bandHalf);
      ctx.closePath();
      ctx.fillStyle = isCalibrating
        ? 'rgba(11, 110, 105, 0.13)'
        : useHighContrast
          ? 'rgba(6, 78, 74, 0.1)'
          : 'rgba(11, 110, 105, 0.065)';
      ctx.fill();

      ctx.setLineDash([5, 5]);
      ctx.lineWidth = useHighContrast ? 1.5 : 1;
      ctx.strokeStyle = useHighContrast ? palette.teal : 'rgba(11, 110, 105, 0.42)';
      ctx.beginPath();
      ctx.moveTo(START_ANCHOR.x + nx * bandHalf, START_ANCHOR.y + ny * bandHalf);
      ctx.lineTo(END_ANCHOR.x + nx * bandHalf, END_ANCHOR.y + ny * bandHalf);
      ctx.moveTo(START_ANCHOR.x - nx * bandHalf, START_ANCHOR.y - ny * bandHalf);
      ctx.lineTo(END_ANCHOR.x - nx * bandHalf, END_ANCHOR.y - ny * bandHalf);
      ctx.stroke();

      // Center guide rail
      ctx.setLineDash([3, 6]);
      ctx.strokeStyle = useHighContrast ? 'rgba(17, 24, 39, 0.35)' : 'rgba(75, 85, 99, 0.28)';
      ctx.beginPath();
      ctx.moveTo(START_ANCHOR.x, START_ANCHOR.y);
      ctx.lineTo(END_ANCHOR.x, END_ANCHOR.y);
      ctx.stroke();
      ctx.restore();

      // Subtle zone label
      ctx.save();
      ctx.font = `500 ${useCalm ? 13 : 11}px 'IBM Plex Sans', 'PingFang HK', 'PingFang SC', 'Hiragino Sans', system-ui, sans-serif`;
      ctx.fillStyle = palette.teal;
      ctx.textAlign = 'center';
      ctx.fillText(copy.baselineZone, (START_ANCHOR.x + END_ANCHOR.x) / 2, END_ANCHOR.y - bandHalf - 8);
      ctx.restore();

      // 4. Start & Confirm target markers
      const markerR = useCalm ? 14 : 11;
      ctx.save();
      // Start marker (Cobalt)
      ctx.fillStyle = palette.surface;
      ctx.strokeStyle = palette.cobalt;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(START_ANCHOR.x, START_ANCHOR.y, markerR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = palette.cobalt;
      ctx.beginPath();
      ctx.arc(START_ANCHOR.x, START_ANCHOR.y, 4, 0, Math.PI * 2);
      ctx.fill();

      // Confirm target marker (Teal double ring)
      ctx.fillStyle = palette.surface;
      ctx.strokeStyle = palette.teal;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(END_ANCHOR.x, END_ANCHOR.y, markerR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(END_ANCHOR.x, END_ANCHOR.y, markerR * 0.45, 0, Math.PI * 2);
      ctx.stroke();

      // Anchor labels
      ctx.font = `600 ${useCalm ? 14 : 12}px 'IBM Plex Sans', 'PingFang HK', 'PingFang SC', 'Hiragino Sans', system-ui, sans-serif`;
      ctx.fillStyle = palette.text;
      ctx.textAlign = 'center';
      ctx.fillText(copy.startAnchor, START_ANCHOR.x, START_ANCHOR.y + markerR + 18);
      ctx.fillText(copy.confirmAnchor, END_ANCHOR.x, END_ANCHOR.y + markerR + 18);
      ctx.restore();

      // 5. Previous calibration strokes in subtle Teal ghosts while calibrating
      if (isCalibrating && calibrationStrokes.length > 0) {
        ctx.save();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = 'rgba(11, 110, 105, 0.42)';
        for (const st of calibrationStrokes) {
          if (st.length < 2) continue;
          ctx.beginPath();
          ctx.moveTo(st[0].x, st[0].y);
          for (let i = 1; i < st.length; i++) ctx.lineTo(st[i].x, st[i].y);
          ctx.stroke();
        }
        ctx.restore();
      }

      const rawPts = overrideRaw ?? projectedDisplay.raw;
      const smoothPts = overrideFiltered ?? projectedDisplay.filtered;
      const pausePts = overridePauses ?? projectedDisplay.pauses;

      // 6. Empty prompt when pad has no stroke
      if (rawPts.length === 0) {
        ctx.save();
        ctx.font = `500 ${useCalm ? 16 : 14}px 'IBM Plex Sans', 'PingFang HK', 'PingFang SC', 'Hiragino Sans', system-ui, sans-serif`;
        ctx.fillStyle = palette.textSecondary;
        ctx.textAlign = 'center';
        ctx.fillText(t(lang, 'workbench.pad.empty'), LOGICAL_W / 2, LOGICAL_H - 28);
        ctx.restore();
        return;
      }

      // 7. Raw jitter polyline + sample points
      ctx.save();
      if (rawPts.length >= 2) {
        ctx.strokeStyle = useHighContrast ? 'rgba(31, 41, 55, 0.55)' : 'rgba(100, 116, 139, 0.5)';
        ctx.lineWidth = 1.25;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(rawPts[0].x, rawPts[0].y);
        for (let i = 1; i < rawPts.length; i++) ctx.lineTo(rawPts[i].x, rawPts[i].y);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.fillStyle = useHighContrast ? 'rgba(17, 24, 39, 0.72)' : 'rgba(100, 116, 139, 0.65)';
      const step = rawPts.length > 160 ? 2 : 1;
      for (let i = 0; i < rawPts.length; i += step) {
        ctx.beginPath();
        ctx.arc(rawPts[i].x, rawPts[i].y, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // 8. Smooth One-Euro filtered stroke
      let activeStrokeColor = palette.cobalt;
      if (drawingActiveRef.current) {
        activeStrokeColor = isCalibrating ? palette.teal : palette.cobalt;
      } else if (isCalibrating) {
        activeStrokeColor = palette.teal;
      } else if (verdict === 'CHRONIC_BASELINE_SAFE') {
        activeStrokeColor = palette.teal;
      } else if (verdict === 'COACHING_HESITATION') {
        activeStrokeColor = palette.amber;
      } else if (verdict === 'ACUTE_DURESS') {
        activeStrokeColor = palette.vermilion;
      }

      if (smoothPts.length >= 2) {
        ctx.save();
        ctx.strokeStyle = activeStrokeColor;
        ctx.lineWidth = useHighContrast || useCalm ? 3.25 : 2.6;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(smoothPts[0].x, smoothPts[0].y);
        for (let i = 1; i < smoothPts.length; i++) ctx.lineTo(smoothPts[i].x, smoothPts[i].y);
        ctx.stroke();

        // Active pen tip dot
        const tip = smoothPts[smoothPts.length - 1];
        ctx.fillStyle = activeStrokeColor;
        ctx.beginPath();
        ctx.arc(tip.x, tip.y, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 9. Mid-stroke hesitation pause markers
      if (!drawingActiveRef.current && pausePts.length > 0) {
        ctx.save();
        ctx.strokeStyle = palette.amber;
        ctx.fillStyle = 'rgba(168, 83, 0, 0.14)';
        ctx.lineWidth = 1.75;
        ctx.setLineDash([3, 2]);
        for (const p of pausePts) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, 11, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      }

      // Live capture sample readout on canvas during active stroke (zero React re-renders)
      if (drawingActiveRef.current) {
        const liveResampled = resampledSampleCount(liveSamplesRef.current);
        const liveSec =
          liveSamplesRef.current.length >= 2
            ? Math.max(0, (liveSamplesRef.current[liveSamplesRef.current.length - 1].t - liveSamplesRef.current[0].t) / 1000)
            : 0;
        const ready = liveSamplesRef.current.length >= MIN_RAW_SAMPLES && liveResampled >= MIN_EVAL_SAMPLES;
        ctx.save();
        ctx.font = `500 ${useCalm ? 13 : 11}px 'IBM Plex Mono', ui-monospace, monospace`;
        ctx.fillStyle = ready ? palette.teal : isCalibrating ? palette.teal : palette.cobalt;
        ctx.textAlign = 'right';
        ctx.fillText(
          `${Math.min(liveResampled, MAX_CAPTURE_SAMPLES)}/${MIN_EVAL_SAMPLES} (${liveSec.toFixed(1)}${copy.secUnit})`,
          LOGICAL_W - 14,
          22,
        );
        ctx.restore();
      }

      // 10. Live optical-flow centroid reticle on canvas when camera is running
      if (captureMode === 'camera' && cameraStatus === 'active' && centroid) {
        const padX = 60;
        const padY = 24;
        const cx = LOGICAL_W - (padX + (centroid.x / FLOW_WIDTH) * (LOGICAL_W - padX * 2));
        const cy = padY + (centroid.y / FLOW_HEIGHT) * (LOGICAL_H - padY * 2);
        ctx.save();
        ctx.strokeStyle = palette.teal;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(cx - 14, cy);
        ctx.lineTo(cx + 14, cy);
        ctx.moveTo(cx, cy - 14);
        ctx.lineTo(cx, cy + 14);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx, cy, 8, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    },
    [
      projectedDisplay,
      isCalibrating,
      calibrationStrokes,
      verdict,
      lang,
      copy,
      captureMode,
      cameraStatus,
      centroid,
      highContrast,
      otCalmMode,
    ],
  );

  // Redraw whenever display state or theme tokens change
  useEffect(() => {
    if (!drawingActiveRef.current) {
      drawPad();
    }
  }, [drawPad, themeRevision]);

  const scheduleLiveDraw = useCallback(() => {
    if (rafDrawRef.current) return;
    rafDrawRef.current = window.requestAnimationFrame(() => {
      rafDrawRef.current = 0;
      const rawPts = liveSamplesRef.current.map((s) => ({ x: s.x, y: s.y }));
      drawPad(rawPts, liveFilteredRef.current, []);
    });
  }, [drawPad]);

  const stopCamera = useCallback(
    (emitFinalBatch = false) => {
      cameraSessionRef.current += 1;
      if (trackerRef.current) {
        trackerRef.current.stop();
        trackerRef.current = null;
      }
      if (!mountedRef.current) return;
      setCameraStatus('idle');
      setCentroid(null);
      if (
        emitFinalBatch &&
        cameraBufferRef.current.length >= MIN_RAW_SAMPLES &&
        resampledSampleCount(cameraBufferRef.current) >= MIN_EVAL_SAMPLES
      ) {
        onStrokeComplete([...cameraBufferRef.current]);
      }
    },
    [onStrokeComplete],
  );

  // Track mount status & clean up camera stream + pending RAF on unmount
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      cameraSessionRef.current += 1;
      if (rafDrawRef.current) {
        window.cancelAnimationFrame(rafDrawRef.current);
        rafDrawRef.current = 0;
      }
      if (trackerRef.current) {
        trackerRef.current.stop();
        trackerRef.current = null;
      }
    };
  }, []);

  const clientToLogicalPoint = (clientX: number, clientY: number): Point2D | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const x = ((clientX - rect.left) / rect.width) * LOGICAL_W;
    const y = ((clientY - rect.top) / rect.height) * LOGICAL_H;
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
    return {
      x: Math.min(LOGICAL_W, Math.max(0, x)),
      y: Math.min(LOGICAL_H, Math.max(0, y)),
    };
  };

  const eventTimestamp = (ts: number): number => {
    return Number.isFinite(ts) && ts > 0 ? ts : performance.now();
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (captureMode !== 'pointer') return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    const pt = clientToLogicalPoint(e.clientX, e.clientY);
    if (!pt) return;

    const canvas = canvasRef.current;
    if (canvas && typeof canvas.setPointerCapture === 'function') {
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // Synthetic pointer events in tests may omit active pointer registration
      }
    }

    const now = eventTimestamp(e.timeStamp);
    const pressure =
      Number.isFinite(e.pressure) && e.pressure > 0 ? Math.min(1, Math.max(0, e.pressure)) : 0.5;

    filterXRef.current.reset();
    filterYRef.current.reset();
    const fx = filterXRef.current.filter(pt.x, 0);
    const fy = filterYRef.current.filter(pt.y, 0);

    drawingActiveRef.current = true;
    activePointerIdRef.current = e.pointerId;
    strokeStartTsRef.current = now;
    lastTimestampRef.current = now;
    liveSamplesRef.current = [{ t: now, x: pt.x, y: pt.y, pressure, source: 'pointer' }];
    liveFilteredRef.current = [{ x: fx, y: fy }];

    setLocalCleared(false);
    setIsDrawing(true);
    if (!isCalibrating) setGuidance(null);
    scheduleLiveDraw();
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!drawingActiveRef.current || captureMode !== 'pointer') return;
    if (activePointerIdRef.current !== null && e.pointerId !== activePointerIdRef.current) return;

    const native = e.nativeEvent;
    const rawEvents: Array<{ clientX: number; clientY: number; pressure: number; timeStamp: number }> =
      typeof native.getCoalescedEvents === 'function' && native.getCoalescedEvents().length > 0
        ? native.getCoalescedEvents()
        : [native];

    let appended = false;
    for (const ev of rawEvents) {
      const pt = clientToLogicalPoint(ev.clientX, ev.clientY);
      if (!pt) continue;

      const ts = eventTimestamp(ev.timeStamp);
      const last = lastTimestampRef.current;
      // Strict guard against dt <= 0 and duplicate timestamps
      if (last !== null && ts <= last) continue;

      const pressure =
        Number.isFinite(ev.pressure) && ev.pressure > 0 ? Math.min(1, Math.max(0, ev.pressure)) : 0.5;
      const tSec = (ts - strokeStartTsRef.current) / 1000;
      const fx = filterXRef.current.filter(pt.x, tSec);
      const fy = filterYRef.current.filter(pt.y, tSec);

      if (liveSamplesRef.current.length >= MAX_CAPTURE_SAMPLES) {
        liveSamplesRef.current.shift();
        liveFilteredRef.current.shift();
      }

      lastTimestampRef.current = ts;
      liveSamplesRef.current.push({ t: ts, x: pt.x, y: pt.y, pressure, source: 'pointer' });
      liveFilteredRef.current.push({ x: fx, y: fy });
      appended = true;
    }

    if (appended) scheduleLiveDraw();
  };

  const finalizePointerStroke = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!drawingActiveRef.current) return;
    if (activePointerIdRef.current !== null && e.pointerId !== activePointerIdRef.current) return;

    const canvas = canvasRef.current;
    if (canvas && typeof canvas.releasePointerCapture === 'function') {
      try {
        if (canvas.hasPointerCapture?.(e.pointerId)) {
          canvas.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore release errors for synthetic pointer lifecycles
      }
    }

    drawingActiveRef.current = false;
    activePointerIdRef.current = null;
    setIsDrawing(false);

    const collected = [...liveSamplesRef.current];
    const span = strokeSpatialSpan(collected);
    const durationMs = collected.length >= 2 ? collected[collected.length - 1].t - collected[0].t : 0;
    const uniformCount = resampledSampleCount(collected);

    // Enforce >= 16 raw points & >= 60 uniform 60Hz samples (~1.0s) before evaluation (zero NaN + hemiparesis equity guard)
    if (
      collected.length < MIN_RAW_SAMPLES ||
      uniformCount < MIN_EVAL_SAMPLES ||
      span < MIN_SPAN_PX ||
      durationMs <= 0
    ) {
      setGuidance({
        tone: 'warn',
        message: interpolate(copy.shortStrokeHint, {
          count: Math.min(collected.length, uniformCount),
          min: MIN_EVAL_SAMPLES,
          sec: Math.max(0, durationMs / 1000).toFixed(2),
        }),
      });
      drawPad();
      return;
    }

    if (isCalibrating) {
      const nextStrokes = [...calibrationStrokes, collected];
      if (nextStrokes.length < CALIBRATION_STROKE_GOAL) {
        setCalibrationStrokes(nextStrokes);
        const remaining = CALIBRATION_STROKE_GOAL - nextStrokes.length;
        setGuidance({
          tone: 'teal',
          message: interpolate(copy.calibrationInstruction, { remaining }),
        });
      } else {
        try {
          const profile = calibrateCustomBaseline(nextStrokes, {
            id: 'custom-ot-personal',
            label: copy.customProfileName,
          });
          setIsCalibrating(false);
          setCalibrationStrokes([]);
          onCustomBaselineCalibrated(profile);
          onStrokeComplete(collected);
          setGuidance({
            tone: 'teal',
            message: interpolate(copy.calibrationSuccess, {
              count: profile.strokeCount,
              condition: t(lang, `condition.${profile.condition}`),
            }),
          });
        } catch {
          setGuidance({
            tone: 'warn',
            message: t(lang, 'workbench.pad.tooShort'),
          });
        }
      }
      return;
    }

    setGuidance(null);
    onStrokeComplete(collected);
  };

  const handleClearStroke = () => {
    liveSamplesRef.current = [];
    liveFilteredRef.current = [];
    cameraBufferRef.current = [];
    lastTimestampRef.current = null;
    lastCameraTsRef.current = null;
    setCameraSampleCount(0);
    setLocalCleared(true);
    if (!isCalibrating) {
      setGuidance({ tone: 'neutral', message: copy.clearedNotice });
    }
  };

  const handleToggleCalibrate = () => {
    if (captureMode === 'camera') {
      stopCamera(false);
      setCaptureMode('pointer');
    }
    if (isCalibrating) {
      setIsCalibrating(false);
      setCalibrationStrokes([]);
      setGuidance(null);
      return;
    }
    setLocalCleared(true);
    setCalibrationStrokes([]);
    setIsCalibrating(true);
    setGuidance({
      tone: 'teal',
      message: interpolate(copy.calibrationInstruction, { remaining: CALIBRATION_STROKE_GOAL }),
    });
  };

  const handleResetToPreset = () => {
    const restoreCondition = lastClinicalConditionRef.current;
    setIsCalibrating(false);
    setCalibrationStrokes([]);
    onResetCustomBaseline?.();
    onSelectConditionBaseline(restoreCondition);
    setGuidance({
      tone: 'neutral',
      message: interpolate(copy.resetDone, {
        condition: t(lang, `condition.${restoreCondition}`),
      }),
    });
  };

  const handleBaselineSelectChange = (value: string) => {
    if (value === 'custom' && customBaseline) {
      onCustomBaselineCalibrated(customBaseline);
      return;
    }
    const cond = MOTOR_CONDITIONS.find((c) => c === value);
    if (cond) {
      lastClinicalConditionRef.current = cond;
      onSelectConditionBaseline(cond);
    }
  };

  const handleModeSwitch = (nextMode: CaptureMode) => {
    if (nextMode === captureMode) return;
    if (nextMode === 'pointer') {
      stopCamera(false);
    } else if (isCalibrating) {
      setIsCalibrating(false);
      setCalibrationStrokes([]);
    }
    setGuidance(null);
    setCaptureMode(nextMode);
  };

  const handleToggleCamera = async () => {
    if (cameraStatus === 'active' || cameraStatus === 'starting') {
      stopCamera(cameraStatus === 'active');
      setGuidance(null);
      return;
    }

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setCameraStatus('unavailable');
      setGuidance({ tone: 'warn', message: copy.cameraUnavailable });
      return;
    }

    const videoEl = videoRef.current;
    if (!videoEl) {
      setCameraStatus('error');
      setGuidance({ tone: 'error', message: copy.cameraError });
      return;
    }

    const sessionId = ++cameraSessionRef.current;
    if (trackerRef.current) {
      trackerRef.current.stop();
      trackerRef.current = null;
    }

    setCameraStatus('starting');
    setGuidance(null);
    cameraBufferRef.current = [];
    lastCameraTsRef.current = null;
    lastCameraEmitRef.current = 0;
    setCameraSampleCount(0);
    setLocalCleared(false);

    const tracker = new CameraMotionTracker({
      scale: CAMERA_SCALE,
      threshold: 18,
      onSample: (sample) => {
        if (!mountedRef.current || cameraSessionRef.current !== sessionId) return;
        if (!Number.isFinite(sample.t) || !Number.isFinite(sample.x) || !Number.isFinite(sample.y)) {
          return;
        }
        const prevTs = lastCameraTsRef.current;
        if (prevTs !== null && sample.t <= prevTs) return;
        lastCameraTsRef.current = sample.t;

        const buf = cameraBufferRef.current;
        buf.push(sample);
        if (buf.length > 160) buf.shift();

        setCentroid({
          x: Math.min(FLOW_WIDTH, Math.max(0, sample.x / CAMERA_SCALE)),
          y: Math.min(FLOW_HEIGHT, Math.max(0, sample.y / CAMERA_SCALE)),
          energy: sample.pressure,
        });
        setCameraSampleCount(buf.length);

        const now = performance.now();
        if (
          buf.length >= MIN_RAW_SAMPLES &&
          resampledSampleCount(buf) >= MIN_EVAL_SAMPLES &&
          now - lastCameraEmitRef.current >= CAMERA_EMIT_INTERVAL_MS
        ) {
          lastCameraEmitRef.current = now;
          onStrokeComplete([...buf]);
        }
      },
      onError: () => {
        if (!mountedRef.current || cameraSessionRef.current !== sessionId) return;
        setCameraStatus('error');
        setGuidance({ tone: 'error', message: copy.cameraError });
      },
    });

    // Assign before await so unmount or mode switch mid-start cancels tracks immediately
    trackerRef.current = tracker;

    try {
      await tracker.start(videoEl);
      if (!mountedRef.current || cameraSessionRef.current !== sessionId) {
        tracker.stop();
        if (trackerRef.current === tracker) trackerRef.current = null;
        return;
      }
      setCameraStatus('active');
      setGuidance({ tone: 'teal', message: copy.cameraLiveNotice });
    } catch (err) {
      tracker.stop();
      if (trackerRef.current === tracker) trackerRef.current = null;
      if (!mountedRef.current || cameraSessionRef.current !== sessionId) return;
      const name = err instanceof DOMException || err instanceof Error ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setCameraStatus('denied');
        setGuidance({ tone: 'warn', message: t(lang, 'workbench.camera.denied') });
      } else if (name === 'NotFoundError' || name === 'OverconstrainedError') {
        setCameraStatus('unavailable');
        setGuidance({ tone: 'warn', message: copy.cameraUnavailable });
      } else {
        setCameraStatus('error');
        setGuidance({ tone: 'error', message: copy.cameraError });
      }
    }
  };

  const handleEvaluateCameraNow = () => {
    const buf = cameraBufferRef.current;
    const uniformCount = resampledSampleCount(buf);
    const durationMs = buf.length >= 2 ? buf[buf.length - 1].t - buf[0].t : 0;
    if (buf.length < MIN_RAW_SAMPLES || uniformCount < MIN_EVAL_SAMPLES) {
      setGuidance({
        tone: 'warn',
        message: interpolate(copy.shortStrokeHint, {
          count: Math.min(buf.length, uniformCount),
          min: MIN_EVAL_SAMPLES,
          sec: Math.max(0, durationMs / 1000).toFixed(2),
        }),
      });
      return;
    }
    onStrokeComplete([...buf]);
  };

  const activeSource = displayedSamples[0]?.source ?? (captureMode === 'camera' ? 'camera_flow' : 'pointer');
  const effectiveSampleCount = isDrawing ? liveSamplesRef.current.length : displayedSamples.length;
  const effectiveRate = strokeEffectiveRateHz(displayedSamples, metrics.sampleRateHz || 60);
  const isCustomActive = baseline.id.startsWith('custom-');
  const selectValue = isCustomActive && customBaseline ? 'custom' : baseline.condition;
  const canResetPreset = isCustomActive || customBaseline !== null || isCalibrating;
  const calibrationPctWidth = Math.round((calibrationStrokes.length / CALIBRATION_STROKE_GOAL) * 144);

  // Mirrored SVG reticle coords aligned with scaleX(-1) video
  const reticleX = centroid ? Math.min(FLOW_WIDTH - 4, Math.max(4, FLOW_WIDTH - centroid.x)) : FLOW_WIDTH / 2;
  const reticleY = centroid ? Math.min(FLOW_HEIGHT - 4, Math.max(4, centroid.y)) : FLOW_HEIGHT / 2;
  const reticleRadius = centroid ? Math.min(14, Math.max(5, 5 + centroid.energy * 9)) : 7;

  return (
    <section
      className="kt-motorpad"
      aria-labelledby="kt-motorpad-title"
      data-testid="live-motor-pad"
      data-mode={captureMode}
    >
      <div className="kt-motorpad__header">
        <div className="kt-motorpad__heading-group">
          <h2 id="kt-motorpad-title" className="kt-motorpad__title">
            <PenTool className="kt-motorpad__title-icon" strokeWidth={1.75} aria-hidden="true" />
            <span>{copy.cardTitle}</span>
          </h2>
          <p className="kt-motorpad__subtitle">{copy.cardSubtitle}</p>
        </div>

        <div className="kt-motorpad__mode-switch" role="group" aria-label={copy.cardTitle}>
          <button
            type="button"
            className="kt-motorpad__mode-btn"
            aria-pressed={captureMode === 'pointer'}
            data-testid="mode-pointer-btn"
            onClick={() => handleModeSwitch('pointer')}
          >
            <PenTool className="kt-motorpad__btn-icon" strokeWidth={1.75} aria-hidden="true" />
            <span>{copy.modePointer}</span>
          </button>
          <button
            type="button"
            className="kt-motorpad__mode-btn"
            aria-pressed={captureMode === 'camera'}
            data-testid="mode-camera-btn"
            onClick={() => handleModeSwitch('camera')}
          >
            <Camera className="kt-motorpad__btn-icon" strokeWidth={1.75} aria-hidden="true" />
            <span className="kt-motorpad__exp-tag">{copy.experimentalTag}</span>
            <span>{copy.modeCamera}</span>
          </button>
        </div>
      </div>

      <div
        className={
          captureMode === 'camera'
            ? 'kt-motorpad__camera-well'
            : 'kt-motorpad__camera-well kt-motorpad__camera-well--hidden'
        }
        aria-hidden={captureMode !== 'camera'}
      >
        <div className="kt-motorpad__video-frame">
          <video
            ref={videoRef}
            className={
              cameraStatus === 'active'
                ? 'kt-motorpad__video'
                : 'kt-motorpad__video kt-motorpad__video--idle'
            }
            muted
            playsInline
            aria-label={copy.videoAriaLabel}
          />
          {cameraStatus !== 'active' && (
            <div className="kt-motorpad__video-placeholder">
              <CameraOff className="kt-motorpad__btn-icon" strokeWidth={1.75} aria-hidden="true" />
              <span>{copy.cameraStandby}</span>
            </div>
          )}
          <svg
            className="kt-motorpad__reticle"
            viewBox={`0 0 ${FLOW_WIDTH} ${FLOW_HEIGHT}`}
            aria-hidden="true"
            data-testid="camera-centroid-overlay"
          >
            <line x1={FLOW_WIDTH / 2} y1={0} x2={FLOW_WIDTH / 2} y2={FLOW_HEIGHT} className="kt-motorpad__reticle-grid" />
            <line x1={0} y1={FLOW_HEIGHT / 2} x2={FLOW_WIDTH} y2={FLOW_HEIGHT / 2} className="kt-motorpad__reticle-grid" />
            {cameraStatus === 'active' && (
              <g>
                <line x1={reticleX - 10} y1={reticleY} x2={reticleX + 10} y2={reticleY} className="kt-motorpad__reticle-axis" />
                <line x1={reticleX} y1={reticleY - 10} x2={reticleX} y2={reticleY + 10} className="kt-motorpad__reticle-axis" />
                <circle cx={reticleX} cy={reticleY} r={reticleRadius} className="kt-motorpad__reticle-ring" />
                <circle cx={reticleX} cy={reticleY} r={1.8} className="kt-motorpad__reticle-dot" />
              </g>
            )}
          </svg>
        </div>

        <div className="kt-motorpad__camera-info">
          <h3 className="kt-motorpad__camera-title">
            <span className="kt-motorpad__exp-tag">{copy.experimentalTag}</span>{' '}
            <span>{copy.cameraPanelTitle}</span>
          </h3>
          <p className="kt-motorpad__camera-note">{t(lang, 'workbench.camera.note')}</p>
          <div className="kt-motorpad__camera-readout kt-num">
            <span>{copy.cameraEnclaveTag}</span>
            {centroid && (
              <span>
                {copy.centroidLabel}: ({Math.round(centroid.x)}, {Math.round(centroid.y)})
              </span>
            )}
            {centroid && (
              <span>
                {copy.energyLabel}: {Math.round(centroid.energy * 100)}%
              </span>
            )}
            <span>{t(lang, 'workbench.pad.samples', { count: cameraSampleCount, rate: 30 })}</span>
          </div>
          <div className="kt-motorpad__camera-actions">
            <button
              type="button"
              className={
                cameraStatus === 'active'
                  ? 'kt-motorpad__btn kt-motorpad__btn--danger'
                  : 'kt-motorpad__btn kt-motorpad__btn--primary'
              }
              data-testid="camera-toggle-btn"
              disabled={cameraStatus === 'starting'}
              onClick={() => void handleToggleCamera()}
            >
              {cameraStatus === 'active' ? (
                <CameraOff className="kt-motorpad__btn-icon" strokeWidth={1.75} aria-hidden="true" />
              ) : (
                <Camera className="kt-motorpad__btn-icon" strokeWidth={1.75} aria-hidden="true" />
              )}
              <span>{cameraStatus === 'active' ? copy.stopCameraBtn : copy.enableCameraBtn}</span>
            </button>
            {cameraStatus === 'active' && (
              <button
                type="button"
                className="kt-motorpad__btn"
                data-testid="camera-evaluate-btn"
                onClick={handleEvaluateCameraNow}
              >
                <Crosshair className="kt-motorpad__btn-icon" strokeWidth={1.75} aria-hidden="true" />
                <span>{copy.evaluateFlowBtn}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      <div
        className={`kt-motorpad__stage${isCalibrating ? ' kt-motorpad__stage--calibrating' : ''}${isDrawing ? ' kt-motorpad__stage--drawing' : ''}`}
      >
        <canvas
          ref={canvasRef}
          className={`kt-motorpad__canvas${captureMode === 'camera' ? ' kt-motorpad__canvas--camera' : ''}`}
          role="application"
          tabIndex={0}
          aria-label={t(lang, 'workbench.pad.label')}
          aria-describedby="kt-motorpad-live-status"
          data-testid="motor-pad-canvas"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finalizePointerStroke}
          onPointerCancel={finalizePointerStroke}
        />

        <div className="kt-motorpad__meta-row">
          <div className="kt-motorpad__legend" aria-hidden="true">
            <span className="kt-motorpad__legend-item">
              <svg className="kt-motorpad__legend-swatch" viewBox="0 0 16 10">
                <line x1="1" y1="5" x2="15" y2="5" className="kt-motorpad__swatch-filtered" />
              </svg>
              <span>{copy.legendFiltered}</span>
            </span>
            <span className="kt-motorpad__legend-item">
              <svg className="kt-motorpad__legend-swatch" viewBox="0 0 16 10">
                <line x1="1" y1="5" x2="15" y2="5" className="kt-motorpad__swatch-raw-line" />
                <circle cx="8" cy="5" r="1.8" className="kt-motorpad__swatch-raw-dot" />
              </svg>
              <span>{copy.legendRaw}</span>
            </span>
            <span className="kt-motorpad__legend-item">
              <svg className="kt-motorpad__legend-swatch" viewBox="0 0 16 10">
                <rect x="1" y="2" width="14" height="6" className="kt-motorpad__swatch-baseline" />
              </svg>
              <span>{copy.legendBaseline}</span>
            </span>
            <span className="kt-motorpad__legend-item">
              <svg className="kt-motorpad__legend-swatch" viewBox="0 0 16 10">
                <circle cx="8" cy="5" r="3.5" className="kt-motorpad__swatch-pause" />
              </svg>
              <span>{copy.legendPause}</span>
            </span>
          </div>

          <div className="kt-motorpad__telemetry">
            <span className="kt-num">
              {t(lang, 'workbench.pad.samples', { count: effectiveSampleCount, rate: effectiveRate })}
            </span>
            <span>{t(lang, `workbench.source.${activeSource}`)}</span>
            <span className={`kt-motorpad__verdict-pill kt-motorpad__verdict-pill--${verdict}`}>
              <Activity className="kt-motorpad__btn-icon" strokeWidth={1.75} aria-hidden="true" />
              <span>{t(lang, `verdict.${verdict}`)}</span>
            </span>
          </div>
        </div>
      </div>

      <div
        id="kt-motorpad-live-status"
        role="status"
        aria-live="polite"
        data-testid="pad-guidance"
        className={
          guidance
            ? `kt-motorpad__guidance${guidance.tone !== 'neutral' ? ` kt-motorpad__guidance--${guidance.tone}` : ''}`
            : 'kt-visually-hidden'
        }
      >
        {guidance ? (
          <>
            <span className="kt-motorpad__guidance-lead">
              {guidance.tone === 'warn' || guidance.tone === 'error' ? (
                <AlertTriangle className="kt-motorpad__guidance-icon" strokeWidth={1.75} aria-hidden="true" />
              ) : (
                <svg className="kt-motorpad__guidance-icon" viewBox="0 0 18 18" aria-hidden="true">
                  <path
                    d="M3.5 9.5L7.2 13.2L14.5 5.2"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              )}
              <span>{guidance.message}</span>
            </span>
            {isCalibrating && (
              <svg
                className="kt-motorpad__progress-svg"
                viewBox="0 0 148 12"
                role="img"
                aria-label={`${calibrationStrokes.length} / ${CALIBRATION_STROKE_GOAL}`}
              >
                <rect x="2" y="2" width="144" height="8" rx="4" className="kt-motorpad__progress-track" />
                <rect x="2" y="2" width={calibrationPctWidth} height="8" rx="4" className="kt-motorpad__progress-fill" />
              </svg>
            )}
          </>
        ) : (
          copy.canvasLiveHint
        )}
      </div>

      <hr className="kt-motorpad__divider" />

      <div className="kt-motorpad__baseline-section">
        <div className="kt-motorpad__baseline-top">
          <label htmlFor="kt-baseline-select" className="kt-motorpad__label">
            {t(lang, 'workbench.baseline.label')}
          </label>
          <span
            className={`kt-motorpad__baseline-tag${isCustomActive ? ' kt-motorpad__baseline-tag--custom' : ''}`}
          >
            <span>{isCustomActive ? copy.customBaselineTag : copy.clinicalPresetTag}</span>
            {baseline.chronicTremorHz !== null && (
              <span className="kt-num">
                {baseline.chronicTremorHz.toFixed(1)} Hz {copy.chronicPeakSuffix}
              </span>
            )}
          </span>
        </div>

        <div className="kt-motorpad__controls-row">
          <select
            id="kt-baseline-select"
            className="kt-motorpad__select"
            data-testid="baseline-select"
            value={selectValue}
            onChange={(e) => handleBaselineSelectChange(e.target.value)}
          >
            {MOTOR_CONDITIONS.map((cond) => (
              <option key={cond} value={cond}>
                {t(lang, `condition.${cond}`)}
              </option>
            ))}
            {customBaseline && (
              <option value="custom">
                {t(lang, 'workbench.baseline.custom', { count: customBaseline.strokeCount })}
              </option>
            )}
          </select>

          <button
            type="button"
            className="kt-motorpad__btn kt-motorpad__btn--ghost"
            data-testid="clear-stroke-btn"
            onClick={handleClearStroke}
          >
            <Eraser className="kt-motorpad__btn-icon" strokeWidth={1.75} aria-hidden="true" />
            <span>{t(lang, 'workbench.pad.clear')}</span>
          </button>
        </div>

        <div className="kt-motorpad__actions-row">
          <button
            type="button"
            className={
              isCalibrating
                ? 'kt-motorpad__btn kt-motorpad__btn--teal'
                : captureMode === 'pointer'
                  ? 'kt-motorpad__btn kt-motorpad__btn--primary'
                  : 'kt-motorpad__btn'
            }
            data-testid="calibrate-baseline-btn"
            aria-pressed={isCalibrating}
            onClick={handleToggleCalibrate}
          >
            <SlidersHorizontal className="kt-motorpad__btn-icon" strokeWidth={1.75} aria-hidden="true" />
            <span>{isCalibrating ? copy.cancelCalibrateBtn : copy.calibrateBtn}</span>
          </button>

          <button
            type="button"
            className="kt-motorpad__btn"
            data-testid="reset-baseline-btn"
            disabled={!canResetPreset}
            onClick={handleResetToPreset}
          >
            <RotateCcw className="kt-motorpad__btn-icon" strokeWidth={1.75} aria-hidden="true" />
            <span>{copy.resetPresetBtn}</span>
          </button>
        </div>
      </div>
    </section>
  );
}
