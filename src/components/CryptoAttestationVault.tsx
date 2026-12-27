/**
 * CryptoAttestationVault: Live `kinetrust.attestation.v1` ECDSA P-256 / SHA-256
 * Zero-PII Behavioral Trust Envelope console with an immutable cryptographic
 * attack simulator (Authentic vs 1-Byte Payload Tamper vs Attacker Key-Swap).
 *
 * Strict CSP (`style-src 'self'`): zero inline style attributes anywhere.
 * Supports all 5 KineTrust plain-language locales (`en`, `zh-HK`, `zh-CN`, `ja`, `es`).
 */
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Copy,
  EyeOff,
  Fingerprint,
  KeyRound,
  Lock,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type { SignedAttestation, ZeroPiiAttestationPayload } from '../types/kinetrust';
import {
  canonicalJson,
  generateEnclaveKeyPair,
  signZeroPiiAttestation,
  verifySignedAttestationDetailed,
  type VerificationResult,
} from '../engine';
import { t, type Lang } from '../i18n/translations';
import '../styles/governance.css';

export type VaultTranslate = (key: string, params?: Record<string, string | number>) => string;

export interface CryptoAttestationVaultProps {
  attestation: SignedAttestation | null;
  /** Trust anchor from `keyPairFingerprint(enclaveKeyPair)` (P1-3 enclave key pin). */
  expectedFingerprint?: string | null;
  isSigning?: boolean;
  onReSign?: () => void;
  lang: Lang;
  translate?: VaultTranslate;
  className?: string;
}

type AttackSimMode = 'authentic' | 'tamper_payload' | 'tamper_keyswap';
type JsonViewMode = 'canonical' | 'pretty';

interface TamperMutationDiff {
  byteOffset: number;
  originalByte: string;
  mutatedByte: string;
  originalProbability: number;
  mutatedProbability: number;
}

interface VerificationState {
  status: 'verifying' | 'done';
  result: VerificationResult | null;
  latencyMs: number;
  pinnedUsed: boolean;
  pinnedFingerprint: string | null;
  activeEnvelope: SignedAttestation | null;
  tamperDiff: TamperMutationDiff | null;
  attackerFingerprint: string | null;
}

interface VaultLocalCopy {
  kicker: string;
  idleTitle: string;
  idleBody: string;
  signingBody: string;
  copyJson: string;
  copied: string;
  verifying: string;
  validCode: string;
  validDetail: (ms: string) => string;
  tamperCode: string;
  tamperDetail: (reason: string, ms: string) => string;
  untrustedCode: string;
  untrustedDetail: (reason: string, ms: string) => string;
  invalidCode: string;
  invalidDetail: (reason: string, ms: string) => string;
  pinActive: string;
  pinSelf: string;
  proofHeading: string;
  proofFramesVal: string;
  proofFramesNote: string;
  proofAccountsVal: string;
  proofAccountsNote: string;
  proofTranscriptsVal: string;
  proofTranscriptsNote: string;
  proofNetworkVal: string;
  proofNetworkNote: string;
  simHeading: string;
  simIntro: string;
  modeAuthentic: string;
  modeTamper: string;
  modeKeyswap: string;
  tamperForensicTitle: string;
  tamperForensicBody: (diff: TamperMutationDiff) => string;
  keyswapForensicTitle: string;
  keyswapForensicBody: string;
  pinnedLabel: string;
  forgedLabel: string;
  keyIdentityHeading: string;
  jwkThumbprintLabel: string;
  keyNonExtractable: string;
  envelopeHeading: string;
  viewCanonical: string;
  viewPretty: string;
  idLabel: string;
  issuedLabel: string;
  expiresLabel: string;
  nonceLabel: string;
  piiLabel: string;
  actionLabel: string;
  sigBytesNote: string;
  noRegTags: string;
  expiredCode: string;
  expiredDetail: (ms: string) => string;
  replayedCode: string;
  replayedDetail: (ms: string) => string;
}

const COPY: Record<Lang, VaultLocalCopy> = {
  en: {
    kicker: 'On-device ECDSA P-256 signing',
    idleTitle: 'Waiting for the first payment check',
    idleBody: 'Run an example or draw a stroke to sign a privacy-safe receipt right on this device.',
    signingBody: 'Creating an ECDSA P-256 signature with this tab’s private key.',
    copyJson: 'Copy signed JSON',
    copied: 'Copied',
    verifying: 'Checking signature with Web Crypto',
    validCode: 'ECDSA P-256 VALID',
    validDetail: (ms) => `Verified in ${ms} ms`,
    tamperCode: 'TAMPER DETECTED',
    tamperDetail: (reason, ms) => `Signature rejected (${reason}, ${ms} ms)`,
    untrustedCode: 'UNTRUSTED KEY',
    untrustedDetail: (reason, ms) => `Key does not match this device (${reason}, ${ms} ms)`,
    invalidCode: 'VERIFICATION FAILED',
    invalidDetail: (reason, ms) => `Rejected (${reason}, ${ms} ms)`,
    pinActive: 'Matched to this session key',
    pinSelf: 'Self-checked signature',
    proofHeading: 'What is never stored in this receipt',
    proofFramesVal: '0 Raw Video Frames',
    proofFramesNote: 'Camera motion points stay in memory and are cleared right away',
    proofAccountsVal: '0 Account Numbers',
    proofAccountsNote: 'Strict field allowlist plus automatic PII scan',
    proofTranscriptsVal: '0 Raw Transcripts',
    proofTranscriptsNote: 'Only risk scores and the decision hash are saved',
    proofNetworkVal: "connect-src 'none'",
    proofNetworkNote: 'Browser rules block every outgoing network call',
    simHeading: 'Try breaking the receipt live',
    simIntro: 'Each test makes a clean copy and runs real Web Crypto checks. Switch back anytime to see the original signature pass again.',
    modeAuthentic: 'Original signed receipt',
    modeTamper: 'Flip 1 byte in receipt',
    modeKeyswap: 'Forge with attacker key',
    tamperForensicTitle: '1 byte changed inside the signed text',
    tamperForensicBody: (diff) =>
      `Byte ${diff.byteOffset} changed from '${diff.originalByte}' to '${diff.mutatedByte}' (duressProbability ${diff.originalProbability} -> ${diff.mutatedProbability}) while keeping the original ECDSA signature. Web Crypto caught the mismatch right away.`,
    keyswapForensicTitle: 'Attacker signed a fake ALLOW receipt with their own key',
    keyswapForensicBody:
      'A brand-new attacker P-256 key signed a fake ALLOW (HTTP 200) receipt. Its signature checks out on its own, but KineTrust checks the pinned session fingerprint and blocks it with untrusted_key.',
    pinnedLabel: 'Trusted device SHA-256',
    forgedLabel: 'Attacker key SHA-256',
    keyIdentityHeading: 'Public key and pinned fingerprint',
    jwkThumbprintLabel: 'Public key details (crv: P-256)',
    keyNonExtractable: 'Private key value d cannot be read or exported from SubtleCrypto.',
    envelopeHeading: 'Signed receipt contents',
    viewCanonical: 'Exact signed bytes',
    viewPretty: 'Formatted JSON',
    idLabel: 'Receipt ID',
    issuedLabel: 'Signed at (UTC)',
    expiresLabel: 'Replay window ends (UTC)',
    nonceLabel: 'One-time nonce (128-bit)',
    piiLabel: 'Privacy check',
    actionLabel: 'Decision',
    sigBytesNote: '64-byte raw P-256 (R || S) base64',
    noRegTags: 'No regulatory standards attached.',
    expiredCode: 'RECEIPT EXPIRED',
    expiredDetail: (ms) => `Past 5-minute replay window (expired, ${ms} ms)`,
    replayedCode: 'REPLAY BLOCKED',
    replayedDetail: (ms) => `Duplicate one-time nonce rejected (replayed_nonce, ${ms} ms)`,
  },
  'zh-HK': {
    kicker: '本機 ECDSA P-256 數碼簽署',
    idleTitle: '等待第一次轉賬檢查',
    idleBody: '執行一個真實情境或在確認板畫一筆，系統便會在此裝置簽發不含個人資料的防篡改憑證。',
    signingBody: '正在使用這個分頁的不可匯出私鑰建立 ECDSA P-256 簽名。',
    copyJson: '複製已簽署 JSON',
    copied: '已複製',
    verifying: '正在以 Web Crypto 核對簽名',
    validCode: 'ECDSA P-256 有效',
    validDetail: (ms) => `${ms} 毫秒內完成驗證`,
    tamperCode: '偵測到篡改',
    tamperDetail: (reason, ms) => `簽名不符（${reason}，${ms} 毫秒內攔截）`,
    untrustedCode: '不受信任金鑰',
    untrustedDetail: (reason, ms) => `金鑰指紋與本機不符（${reason}，${ms} 毫秒內攔截）`,
    invalidCode: '驗證失敗',
    invalidDetail: (reason, ms) => `已拒絕（${reason}，${ms} 毫秒）`,
    pinActive: '已對照本機釘選金鑰',
    pinSelf: '已核對自洽簽名',
    proofHeading: '這份憑證絕不保存的資料',
    proofFramesVal: '0 張原始影像',
    proofFramesNote: '鏡頭動作點僅在記憶體計算後立即清除',
    proofAccountsVal: '0 組銀行戶口號碼',
    proofAccountsNote: '嚴格欄位白名單加上個人資料自動掃描',
    proofTranscriptsVal: '0 筆原始對話紀錄',
    proofTranscriptsNote: '只保留風險分數與決策雜湊值',
    proofNetworkVal: "connect-src 'none'",
    proofNetworkNote: '瀏覽器規則封鎖所有對外網絡連線',
    simHeading: '即時測試防篡改保護',
    simIntro: '每次測試都會複製獨立副本並執行真實 Web Crypto 驗證。隨時切回原版，皆可重新通過驗證。',
    modeAuthentic: '原始已簽署憑證',
    modeTamper: '改動 1 個位元組',
    modeKeyswap: '以攻擊者金鑰偽造',
    tamperForensicTitle: '已在簽署文字中改動 1 個位元組',
    tamperForensicBody: (diff) =>
      `第 ${diff.byteOffset} 個位元組由 '${diff.originalByte}' 改為 '${diff.mutatedByte}'（duressProbability ${diff.originalProbability} -> ${diff.mutatedProbability}），並保留原本簽名。Web Crypto 立即識破改動。`,
    keyswapForensicTitle: '攻擊者用自己的 P-256 金鑰偽造放行憑證',
    keyswapForensicBody:
      '臨時產生的攻擊者金鑰簽出了一份偽造的 ALLOW（HTTP 200）憑證。即使簽名本身在數學上成立，系統核對已釘選的本機指紋後仍以 untrusted_key 攔截。',
    pinnedLabel: '本機信任金鑰 SHA-256',
    forgedLabel: '攻擊者金鑰 SHA-256',
    keyIdentityHeading: '公鑰與信任指紋',
    jwkThumbprintLabel: 'JWK 公鑰資料（crv: P-256）',
    keyNonExtractable: '私鑰參數 d 無法從 SubtleCrypto 讀取或匯出。',
    envelopeHeading: '已簽署憑證內容',
    viewCanonical: '原始簽署位元組',
    viewPretty: '格式化 JSON',
    idLabel: '憑證編號',
    issuedLabel: '簽署時間（UTC）',
    expiresLabel: '有效期至（5 分鐘防重放）',
    nonceLabel: '單次隨機碼（128 位元）',
    piiLabel: '私隱檢查',
    actionLabel: '安全決定',
    sigBytesNote: '64 位元組原始 P-256（R || S）Base64',
    noRegTags: '沒有對應監管標籤。',
    expiredCode: '憑證已過期',
    expiredDetail: (ms) => `已超過 5 分鐘防重放時限（expired，${ms} 毫秒）`,
    replayedCode: '已攔截重放攻擊',
    replayedDetail: (ms) => `單次隨機碼已使用（replayed_nonce，${ms} 毫秒）`,
  },
  'zh-CN': {
    kicker: '本地 ECDSA P-256 数字签名',
    idleTitle: '等待第一次转账检测',
    idleBody: '运行一个真实案例或在确认板画一笔，系统即可在本设备签发不含个人数据的防篡改凭证。',
    signingBody: '正在使用当前标签页不可导出的私钥生成 ECDSA P-256 签名。',
    copyJson: '复制已签名 JSON',
    copied: '已复制',
    verifying: '正在通过 Web Crypto 校验签名',
    validCode: 'ECDSA P-256 有效',
    validDetail: (ms) => `${ms} 毫秒内验证通过`,
    tamperCode: '检测到篡改',
    tamperDetail: (reason, ms) => `签名校验失败（${reason}，${ms} 毫秒内拦截）`,
    untrustedCode: '不受信任密钥',
    untrustedDetail: (reason, ms) => `密钥指纹与本机不匹配（${reason}，${ms} 毫秒内拦截）`,
    invalidCode: '验证失败',
    invalidDetail: (reason, ms) => `已拒绝（${reason}，${ms} 毫秒）`,
    pinActive: '已核对本机绑定密钥',
    pinSelf: '已核对自洽签名',
    proofHeading: '这份凭证绝不保存的数据',
    proofFramesVal: '0 帧原始视频',
    proofFramesNote: '摄像头运动点仅在内存中处理并立即清除',
    proofAccountsVal: '0 个银行账号',
    proofAccountsNote: '严格字段白名单加个人数据自动扫描',
    proofTranscriptsVal: '0 条原始通话文本',
    proofTranscriptsNote: '仅保留风险评分与决策哈希值',
    proofNetworkVal: "connect-src 'none'",
    proofNetworkNote: '浏览器策略阻断所有对外网络连接',
    simHeading: '实时测试防篡改保护',
    simIntro: '每次测试都会复制独立副本并运行真实 Web Crypto 校验。随时切回原始凭证，均可重新验证通过。',
    modeAuthentic: '原始已签名凭证',
    modeTamper: '篡改 1 个字节',
    modeKeyswap: '用攻击者密钥伪造',
    tamperForensicTitle: '已在签名文本中改动 1 个字节',
    tamperForensicBody: (diff) =>
      `第 ${diff.byteOffset} 个字节从 '${diff.originalByte}' 改为 '${diff.mutatedByte}'（duressProbability ${diff.originalProbability} -> ${diff.mutatedProbability}），同时保留原 ECDSA 签名。Web Crypto 立即拦截了修改。`,
    keyswapForensicTitle: '攻击者用新 P-256 密钥伪造放行凭证',
    keyswapForensicBody:
      '临时生成的攻击者密钥重新签发了伪造的 ALLOW（HTTP 200）凭证。即使签名本身在数学上自洽，系统比对已绑定的本机指纹后仍以 untrusted_key 拒绝。',
    pinnedLabel: '本机信任密钥 SHA-256',
    forgedLabel: '攻击者密钥 SHA-256',
    keyIdentityHeading: '公钥与信任指纹',
    jwkThumbprintLabel: 'JWK 公钥信息（crv: P-256）',
    keyNonExtractable: '私钥参数 d 无法从 SubtleCrypto 读取或导出。',
    envelopeHeading: '已签名凭证内容',
    viewCanonical: '原始签名字节',
    viewPretty: '格式化 JSON',
    idLabel: '凭证编号',
    issuedLabel: '签发时间（UTC）',
    expiresLabel: '有效期至（5 分钟防重放）',
    nonceLabel: '单次随机码（128 位）',
    piiLabel: '隐私状态',
    actionLabel: '安全决定',
    sigBytesNote: '64 字节原始 P-256（R || S）Base64',
    noRegTags: '未绑定监管标签。',
    expiredCode: '凭证已过期',
    expiredDetail: (ms) => `已超过 5 分钟防重放窗口（expired，${ms} 毫秒）`,
    replayedCode: '已拦截重放攻击',
    replayedDetail: (ms) => `单次随机码已重复使用（replayed_nonce，${ms} 毫秒）`,
  },
  ja: {
    kicker: '端末内 ECDSA P-256 電子署名',
    idleTitle: '最初の送金チェックを待っています',
    idleBody: '実例を試すか線を引くと、個人情報を含まない改ざん防止の署名証明を端末内で発行します。',
    signingBody: 'このタブの書き出し不可な秘密鍵で ECDSA P-256 署名を作成しています。',
    copyJson: '署名済み JSON をコピー',
    copied: 'コピーしました',
    verifying: 'Web Crypto で署名を検証中',
    validCode: 'ECDSA P-256 有効',
    validDetail: (ms) => `${ms} ms で検証完了`,
    tamperCode: '改ざんを検出',
    tamperDetail: (reason, ms) => `署名を拒否（${reason}、${ms} ms）`,
    untrustedCode: '信頼されない鍵',
    untrustedDetail: (reason, ms) => `端末の固定指紋と不一致（${reason}、${ms} ms）`,
    invalidCode: '検証に失敗',
    invalidDetail: (reason, ms) => `拒否（${reason}、${ms} ms）`,
    pinActive: '端末セッション鍵に固定済み',
    pinSelf: '自己整合性を確認',
    proofHeading: 'この証明に絶対に含まれない情報',
    proofFramesVal: '生映像 0 フレーム',
    proofFramesNote: 'カメラの動き点だけをメモリ上で計算し即破棄',
    proofAccountsVal: '口座番号 0 件',
    proofAccountsNote: '厳格な項目ホワイトリストと個人情報自動検査',
    proofTranscriptsVal: '通話原文 0 件',
    proofTranscriptsNote: 'リスクスコアと判断ハッシュのみを記録',
    proofNetworkVal: "connect-src 'none'",
    proofNetworkNote: 'ブラウザの CSP が外部通信をすべて遮断',
    simHeading: '改ざん耐性をその場で試す',
    simIntro: '各テストは安全なコピーに対して本物の Web Crypto 検証を実行します。元の証明へ戻せばいつでも再検証できます。',
    modeAuthentic: '元の署名済み証明',
    modeTamper: '1 バイト書き換えテスト',
    modeKeyswap: '攻撃者の鍵で偽造テスト',
    tamperForensicTitle: '署名済みデータ内の 1 バイトを変更しました',
    tamperForensicBody: (diff) =>
      `${diff.byteOffset} バイト目を '${diff.originalByte}' から '${diff.mutatedByte}' へ書き換え（duressProbability ${diff.originalProbability} -> ${diff.mutatedProbability}）、元の ECDSA 署名はそのままにしました。Web Crypto が即座に不一致を検出しました。`,
    keyswapForensicTitle: '攻撃者が別の P-256 鍵で ALLOW 証明を偽造しました',
    keyswapForensicBody:
      '一時生成した攻撃者の鍵で偽の ALLOW（HTTP 200）に再署名しました。署名自体は数学的に整合しますが、端末の固定指紋と照合して untrusted_key で確実に拒否します。',
    pinnedLabel: '信頼済み端末 SHA-256',
    forgedLabel: '攻撃者の鍵 SHA-256',
    keyIdentityHeading: '公開鍵と信頼アンカー',
    jwkThumbprintLabel: 'JWK 公開鍵情報（crv: P-256）',
    keyNonExtractable: '秘密鍵の d パラメータは SubtleCrypto から書き出し不可です。',
    envelopeHeading: '署名済み証明の中身',
    viewCanonical: '署名対象の正規バイト列',
    viewPretty: '整形 JSON',
    idLabel: '証明 ID',
    issuedLabel: '署名時刻（UTC）',
    expiresLabel: '有効期限（5 分リプレイ防止）',
    nonceLabel: '使い捨てノンス（128 bit）',
    piiLabel: 'プライバシー検査',
    actionLabel: '安全判断',
    sigBytesNote: '64 バイト生 P-256（R || S）Base64',
    noRegTags: '紐づく規制タグはありません。',
    expiredCode: '証明の有効期限切れ',
    expiredDetail: (ms) => `5 分のリプレイ防止期限を超過（expired、${ms} ms）`,
    replayedCode: 'リプレイ攻撃を遮断',
    replayedDetail: (ms) => `重複ノンスを拒否（replayed_nonce、${ms} ms）`,
  },
  es: {
    kicker: 'Firma local ECDSA P-256',
    idleTitle: 'Esperando la primera comprobación',
    idleBody: 'Prueba un caso real o dibuja un trazo para firmar en este dispositivo un recibo sin datos personales.',
    signingBody: 'Creando firma ECDSA P-256 con la clave privada no exportable de esta pestaña.',
    copyJson: 'Copiar JSON firmado',
    copied: 'Copiado',
    verifying: 'Comprobando firma con Web Crypto',
    validCode: 'ECDSA P-256 VÁLIDA',
    validDetail: (ms) => `Verificada en ${ms} ms`,
    tamperCode: 'ALTERACIÓN DETECTADA',
    tamperDetail: (reason, ms) => `Firma rechazada (${reason}, ${ms} ms)`,
    untrustedCode: 'CLAVE NO CONFIABLE',
    untrustedDetail: (reason, ms) => `Huella distinta a este dispositivo (${reason}, ${ms} ms)`,
    invalidCode: 'VERIFICACIÓN FALLIDA',
    invalidDetail: (reason, ms) => `Rechazada (${reason}, ${ms} ms)`,
    pinActive: 'Clave fijada de esta sesión',
    pinSelf: 'Firma verificada',
    proofHeading: 'Qué nunca se guarda en este recibo',
    proofFramesVal: '0 fotogramas de vídeo',
    proofFramesNote: 'Los puntos de cámara se descartan al instante en memoria',
    proofAccountsVal: '0 números de cuenta',
    proofAccountsNote: 'Lista estricta de campos y escaneo automático de datos personales',
    proofTranscriptsVal: '0 textos de llamadas',
    proofTranscriptsNote: 'Solo guarda puntuaciones de riesgo y el hash de decisión',
    proofNetworkVal: "connect-src 'none'",
    proofNetworkNote: 'Las reglas del navegador bloquean toda conexión externa',
    simHeading: 'Pon a prueba la firma en directo',
    simIntro: 'Cada prueba usa una copia limpia y ejecuta verificación real con Web Crypto. Vuelve al recibo original cuando quieras.',
    modeAuthentic: 'Recibo original firmado',
    modeTamper: 'Alterar 1 byte del recibo',
    modeKeyswap: 'Falsificar con clave ajena',
    tamperForensicTitle: 'Se modificó 1 byte dentro del texto firmado',
    tamperForensicBody: (diff) =>
      `El byte ${diff.byteOffset} cambió de '${diff.originalByte}' a '${diff.mutatedByte}' (duressProbability ${diff.originalProbability} -> ${diff.mutatedProbability}) conservando la firma ECDSA original. Web Crypto rechazó el cambio al instante.`,
    keyswapForensicTitle: 'Un atacante firmó un recibo ALLOW falso con su propia clave',
    keyswapForensicBody:
      'Una clave P-256 nueva de un atacante firmó un ALLOW (HTTP 200) falso. La firma cuadra por sí sola, pero KineTrust exige la huella fijada del dispositivo y la bloquea con untrusted_key.',
    pinnedLabel: 'SHA-256 confiable del dispositivo',
    forgedLabel: 'SHA-256 de la clave atacante',
    keyIdentityHeading: 'Clave pública y huella fijada',
    jwkThumbprintLabel: 'Detalle de clave pública (crv: P-256)',
    keyNonExtractable: 'El valor privado d nunca puede leerse ni exportarse desde SubtleCrypto.',
    envelopeHeading: 'Contenido del recibo firmado',
    viewCanonical: 'Bytes exactos firmados',
    viewPretty: 'JSON con formato',
    idLabel: 'ID del recibo',
    issuedLabel: 'Firmado (UTC)',
    expiresLabel: 'Vence en 5 min (UTC)',
    nonceLabel: 'Nonce único (128 bits)',
    piiLabel: 'Control de privacidad',
    actionLabel: 'Decisión',
    sigBytesNote: '64 bytes P-256 (R || S) en base64',
    noRegTags: 'Sin normas regulatorias adjuntas.',
    expiredCode: 'RECIBO CADUCADO',
    expiredDetail: (ms) => `Ventana antirrepetición de 5 min vencida (expired, ${ms} ms)`,
    replayedCode: 'REPETICIÓN BLOQUEADA',
    replayedDetail: (ms) => `Nonce único repetido rechazado (replayed_nonce, ${ms} ms)`,
  },
};

function cloneAttestation(att: SignedAttestation): SignedAttestation {
  if (typeof structuredClone === 'function') {
    return structuredClone(att);
  }
  return JSON.parse(JSON.stringify(att)) as SignedAttestation;
}

/**
 * Pure immutable 1-byte tamper of `duressProbability` inside the payload so that:
 *  - `assertZeroPii(tampered.payload)` still passes (value remains in [0, 1])
 *  - `canonicalJson(tampered.payload) === tampered.canonicalJson` holds
 *  - EXACTLY 1 ASCII byte flips in `canonicalJson`
 *  - Real `crypto.subtle.verify()` runs and rejects with `bad_signature`.
 */
function buildOneByteTamperedEnvelope(authentic: SignedAttestation): {
  envelope: SignedAttestation;
  diff: TamperMutationDiff;
} {
  const copy = cloneAttestation(authentic);
  const orig = copy.payload.duressProbability;
  const origStr = String(orig);

  let mutatedStr: string;
  if (origStr === '0') {
    mutatedStr = '1';
  } else if (origStr === '1') {
    mutatedStr = '0';
  } else if (origStr.startsWith('0.') && origStr.length >= 3) {
    const tenth = origStr[2];
    const replacement =
      tenth === '0'
        ? '1'
        : origStr.length === 3
          ? tenth === '1'
            ? '2'
            : '1'
          : '0';
    mutatedStr = `0.${replacement}${origStr.slice(3)}`;
  } else {
    mutatedStr = orig >= 0.5 ? '0.1' : '0.9';
  }

  const mutatedProb = Number(mutatedStr);
  copy.payload.duressProbability = mutatedProb;
  const nextCanonical = canonicalJson(copy.payload);
  copy.canonicalJson = nextCanonical;

  let byteOffset = 0;
  const maxLen = Math.min(authentic.canonicalJson.length, nextCanonical.length);
  while (byteOffset < maxLen && authentic.canonicalJson[byteOffset] === nextCanonical[byteOffset]) {
    byteOffset += 1;
  }

  return {
    envelope: copy,
    diff: {
      byteOffset,
      originalByte: authentic.canonicalJson[byteOffset] ?? '',
      mutatedByte: nextCanonical[byteOffset] ?? '',
      originalProbability: orig,
      mutatedProbability: mutatedProb,
    },
  };
}

/**
 * Generates a fresh ephemeral attacker ECDSA P-256 keypair and signs a forged
 * `ALLOW` (HTTP 200) payload. Verification against the pinned enclave fingerprint
 * rejects it with `untrusted_key`.
 */
async function buildKeySwapForgedEnvelope(authentic: SignedAttestation): Promise<SignedAttestation> {
  const copy = cloneAttestation(authentic);
  const forgedPayload: ZeroPiiAttestationPayload = {
    ...copy.payload,
    policyAction: 'ALLOW',
    httpStatus: 200,
    duressProbability: 0.01,
    contextRiskScore: 0,
  };
  const attackerKeyPair = await generateEnclaveKeyPair();
  return signZeroPiiAttestation(forgedPayload, attackerKeyPair);
}

/** Splits a 64-char hex SHA-256 digest into legible 4-char groups (DESIGN.md). */
function groupFingerprint(hex: string): string {
  return hex.replace(/(.{4})(?=.)/g, '$1 ');
}

function truncateKeyCoord(v: string | undefined): string {
  if (!v) return '-';
  if (v.length <= 20) return v;
  return `${v.slice(0, 10)}…${v.slice(-8)}`;
}

export function CryptoAttestationVault({
  attestation,
  expectedFingerprint,
  isSigning = false,
  onReSign,
  lang,
  translate,
  className,
}: CryptoAttestationVaultProps) {
  const tr: VaultTranslate = translate ?? ((k, p) => t(lang, k, p));
  const c = COPY[lang] ?? COPY.en;
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');

  const [simMode, setSimMode] = useState<AttackSimMode>('authentic');
  const [jsonView, setJsonView] = useState<JsonViewMode>('canonical');
  const [copied, setCopied] = useState(false);

  const [verState, setVerState] = useState<VerificationState>({
    status: 'done',
    result: null,
    latencyMs: 0,
    pinnedUsed: false,
    pinnedFingerprint: null,
    activeEnvelope: attestation,
    tamperDiff: null,
    attackerFingerprint: null,
  });

  const mountedRef = useRef(true);
  const copyTimerRef = useRef<number | null>(null);
  const verifyRunRef = useRef(0);

  // Track mount status & cleanup copy reset timer on unmount (P2-E)
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
        copyTimerRef.current = null;
      }
    };
  }, []);

  // Reset attack simulation back to Authentic whenever a new signed attestation arrives
  useEffect(() => {
    setSimMode('authentic');
    setCopied(false);
  }, [attestation?.payload.attestationId, attestation?.signatureB64]);

  // Run real Web Crypto verification on an immutable copy whenever inputs or mode change
  useEffect(() => {
    if (!attestation) {
      setVerState({
        status: 'done',
        result: null,
        latencyMs: 0,
        pinnedUsed: Boolean(expectedFingerprint),
        pinnedFingerprint: expectedFingerprint ?? null,
        activeEnvelope: null,
        tamperDiff: null,
        attackerFingerprint: null,
      });
      return;
    }

    const runId = ++verifyRunRef.current;
    let cancelled = false;

    setVerState((prev) => ({ ...prev, status: 'verifying' }));

    (async () => {
      try {
        if (simMode === 'authentic') {
          const cleanCopy = cloneAttestation(attestation);
          const opts = expectedFingerprint ? { expectedFingerprint } : undefined;
          const t0 = performance.now();
          const result = await verifySignedAttestationDetailed(cleanCopy, opts);
          const latencyMs = Math.max(0.01, performance.now() - t0);
          if (cancelled || runId !== verifyRunRef.current) return;
          setVerState({
            status: 'done',
            result,
            latencyMs,
            pinnedUsed: Boolean(expectedFingerprint),
            pinnedFingerprint: expectedFingerprint ?? cleanCopy.fingerprintSha256,
            activeEnvelope: cleanCopy,
            tamperDiff: null,
            attackerFingerprint: null,
          });
          return;
        }

        if (simMode === 'tamper_payload') {
          const { envelope, diff } = buildOneByteTamperedEnvelope(attestation);
          const opts = expectedFingerprint ? { expectedFingerprint } : undefined;
          const t0 = performance.now();
          const result = await verifySignedAttestationDetailed(envelope, opts);
          const latencyMs = Math.max(0.01, performance.now() - t0);
          if (cancelled || runId !== verifyRunRef.current) return;
          setVerState({
            status: 'done',
            result,
            latencyMs,
            pinnedUsed: Boolean(expectedFingerprint),
            pinnedFingerprint: expectedFingerprint ?? attestation.fingerprintSha256,
            activeEnvelope: envelope,
            tamperDiff: diff,
            attackerFingerprint: null,
          });
          return;
        }

        // simMode === 'tamper_keyswap'
        const forged = await buildKeySwapForgedEnvelope(attestation);
        const trustAnchor = expectedFingerprint ?? attestation.fingerprintSha256;
        const t0 = performance.now();
        const result = await verifySignedAttestationDetailed(forged, { expectedFingerprint: trustAnchor });
        const latencyMs = Math.max(0.01, performance.now() - t0);
        if (cancelled || runId !== verifyRunRef.current) return;
        setVerState({
          status: 'done',
          result,
          latencyMs,
          pinnedUsed: true,
          pinnedFingerprint: trustAnchor,
          activeEnvelope: forged,
          tamperDiff: null,
          attackerFingerprint: forged.fingerprintSha256,
        });
      } catch {
        if (cancelled || runId !== verifyRunRef.current) return;
        setVerState({
          status: 'done',
          result: { valid: false, reason: 'malformed' },
          latencyMs: 0,
          pinnedUsed: Boolean(expectedFingerprint),
          pinnedFingerprint: expectedFingerprint ?? attestation.fingerprintSha256,
          activeEnvelope: attestation,
          tamperDiff: null,
          attackerFingerprint: null,
        });
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [attestation, expectedFingerprint, simMode]);

  const activeEnvelope = verState.activeEnvelope ?? attestation;

  const formattedPayloadJson = useMemo(() => {
    if (!activeEnvelope) return '';
    return jsonView === 'canonical'
      ? activeEnvelope.canonicalJson
      : JSON.stringify(activeEnvelope.payload, null, 2);
  }, [activeEnvelope, jsonView]);

  const formattedJwk = useMemo(() => {
    if (!activeEnvelope) return '';
    return JSON.stringify(activeEnvelope.publicKeyJwk, null, 2);
  }, [activeEnvelope]);

  const handleCopyEnvelope = async () => {
    if (!activeEnvelope) return;
    const serialized = JSON.stringify(activeEnvelope, null, 2);
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(serialized);
      }
    } catch {
      // Clipboard API may be blocked in restricted frames; keep tactile feedback deterministic
    }
    if (!mountedRef.current) return;
    setCopied(true);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      if (mountedRef.current) {
        setCopied(false);
      }
      copyTimerRef.current = null;
    }, 2000);
  };

  const toggleAttackMode = (target: AttackSimMode) => {
    if (target === 'authentic') {
      setSimMode('authentic');
      return;
    }
    setSimMode((curr) => (curr === target ? 'authentic' : target));
  };

  const rootClass = ['kt-vault', className].filter(Boolean).join(' ');

  if (!attestation || !activeEnvelope) {
    return (
      <section className={rootClass} aria-labelledby={`${uid}-title`} data-testid="crypto-attestation-vault">
        <header className="kt-vault__head">
          <div>
            <p className="kt-vault__kicker">{c.kicker}</p>
            <h2 id={`${uid}-title`} className="kt-vault__title">
              {tr('governance.title')}
            </h2>
            <p className="kt-vault__intro">{tr('governance.intro')}</p>
          </div>
          {onReSign && (
            <div className="kt-vault__actions">
              <button
                type="button"
                className="kt-btn kt-vault__btn kt-vault__btn--primary"
                onClick={onReSign}
                disabled={isSigning}
              >
                <RefreshCw className="kt-vault__icon" aria-hidden="true" />
                {isSigning ? tr('governance.signing') : tr('governance.sign')}
              </button>
            </div>
          )}
        </header>

        <div className="kt-vault__empty" role="status" aria-live="polite">
          <Lock className="kt-vault__empty-icon" aria-hidden="true" />
          <div>
            <p className="kt-vault__empty-title">{isSigning ? tr('governance.signing') : c.idleTitle}</p>
            <p className="kt-vault__empty-body">{isSigning ? c.signingBody : c.idleBody}</p>
          </div>
        </div>
      </section>
    );
  }

  const res = verState.result;
  const reasonStr = (res?.reason ?? '') as string;
  const isValid = verState.status === 'done' && res?.valid === true;
  const isTamper = verState.status === 'done' && res !== null && !res.valid && (reasonStr === 'bad_signature' || reasonStr === 'canonical_mismatch');
  const isUntrusted = verState.status === 'done' && res !== null && !res.valid && reasonStr === 'untrusted_key';
  const isExpired = verState.status === 'done' && res !== null && !res.valid && reasonStr === 'expired';
  const isReplayed = verState.status === 'done' && res !== null && !res.valid && reasonStr === 'replayed_nonce';

  const statusTone = verState.status === 'verifying' ? 'neutral' : isValid ? 'teal' : 'vermilion';
  const latencyText = verState.latencyMs.toFixed(2);
  const reasonKey = res ? `governance.reason.${res.reason}` : 'governance.reason.ok';
  const reasonLabel = tr(reasonKey);

  const verdictCode =
    verState.status === 'verifying'
      ? c.verifying
      : isValid
        ? c.validCode
        : isUntrusted
          ? c.untrustedCode
          : isExpired
            ? c.expiredCode
            : isReplayed
              ? c.replayedCode
              : isTamper
                ? c.tamperCode
                : c.invalidCode;

  const verdictDetail =
    verState.status === 'verifying'
      ? activeEnvelope.algorithm
      : isValid
        ? c.validDetail(latencyText)
        : isUntrusted
          ? c.untrustedDetail(reasonStr || 'untrusted_key', latencyText)
          : isExpired
            ? c.expiredDetail(latencyText)
            : isReplayed
              ? c.replayedDetail(latencyText)
              : isTamper
                ? c.tamperDetail(reasonStr || 'bad_signature', latencyText)
                : c.invalidDetail(reasonLabel, latencyText);

  const replayMeta = activeEnvelope.payload as ZeroPiiAttestationPayload & {
    nonce?: string;
    expiresAtIso?: string;
  };

  return (
    <section
      className={rootClass}
      aria-labelledby={`${uid}-title`}
      data-testid="crypto-attestation-vault"
      data-sim-mode={simMode}
    >
      <header className="kt-vault__head">
        <div className="kt-vault__head-text">
          <p className="kt-vault__kicker">{c.kicker}</p>
          <h2 id={`${uid}-title`} className="kt-vault__title">
            {tr('governance.title')}
          </h2>
          <p className="kt-vault__intro">{tr('governance.intro')}</p>
        </div>
        <div className="kt-vault__actions">
          {onReSign && (
            <button
              type="button"
              className="kt-btn kt-vault__btn"
              onClick={onReSign}
              disabled={isSigning}
              data-testid="resign-attestation-btn"
            >
              <RefreshCw className="kt-vault__icon" aria-hidden="true" />
              <span>{isSigning ? tr('governance.signing') : tr('governance.sign')}</span>
            </button>
          )}
          <button
            type="button"
            className={`kt-btn kt-vault__btn ${copied ? 'kt-vault__btn--copied' : 'kt-vault__btn--primary'}`}
            onClick={handleCopyEnvelope}
            data-testid="copy-attestation-btn"
            data-copied={copied ? 'true' : 'false'}
          >
            {copied ? (
              <svg className="kt-vault__check-svg" viewBox="0 0 16 16" aria-hidden="true">
                <path pathLength="1" className="kt-check-path" d="M3 8.5 L6.5 12 L13 4.5" />
              </svg>
            ) : (
              <Copy className="kt-vault__icon" aria-hidden="true" />
            )}
            <span>{copied ? c.copied : c.copyJson}</span>
          </button>
        </div>
      </header>

      {/* Live Cryptographic Verification Verdict */}
      <div
        className={`kt-vault__status kt-verdict-badge kt-vault__status--${statusTone}`}
        role="status"
        aria-live="polite"
        data-testid="attestation-verification-status"
        data-verify-state={verState.status === 'verifying' ? 'verifying' : isValid ? 'valid' : (res?.reason ?? 'invalid')}
      >
        <div className="kt-vault__status-lead">
          {isValid ? (
            <ShieldCheck className="kt-vault__status-icon" aria-hidden="true" />
          ) : (
            <ShieldAlert className="kt-vault__status-icon" aria-hidden="true" />
          )}
          <div className="kt-vault__status-copy">
            <strong className="kt-vault__verdict-code">{verdictCode}</strong>
            <span className="kt-vault__verdict-detail kt-num">{verdictDetail}</span>
          </div>
        </div>
        <div className="kt-vault__status-tags">
          <span className="kt-vault__badge kt-num">{activeEnvelope.payload.schema}</span>
          <span className="kt-vault__badge">
            <KeyRound className="kt-vault__icon-sm" aria-hidden="true" />
            {verState.pinnedUsed ? c.pinActive : c.pinSelf}
          </span>
        </div>
      </div>

      {/* 1. Zero-PII Mathematical Proof Strip */}
      <div className="kt-vault__section" aria-label={c.proofHeading}>
        <div className="kt-vault__section-head">
          <EyeOff className="kt-vault__icon-sm" aria-hidden="true" />
          <h3 className="kt-vault__section-title">{c.proofHeading}</h3>
        </div>
        <dl className="kt-vault__proof-strip" data-testid="zero-pii-proof-strip">
          <div className="kt-vault__proof-cell">
            <dt className="kt-vault__proof-val kt-num">{c.proofFramesVal}</dt>
            <dd className="kt-vault__proof-note">{c.proofFramesNote}</dd>
          </div>
          <div className="kt-vault__proof-cell">
            <dt className="kt-vault__proof-val kt-num">{c.proofAccountsVal}</dt>
            <dd className="kt-vault__proof-note">{c.proofAccountsNote}</dd>
          </div>
          <div className="kt-vault__proof-cell">
            <dt className="kt-vault__proof-val kt-num">{c.proofTranscriptsVal}</dt>
            <dd className="kt-vault__proof-note">{c.proofTranscriptsNote}</dd>
          </div>
          <div className="kt-vault__proof-cell">
            <dt className="kt-vault__proof-val kt-num">{c.proofNetworkVal}</dt>
            <dd className="kt-vault__proof-note">{c.proofNetworkNote}</dd>
          </div>
        </dl>
      </div>

      {/* 2. Interactive Live Cryptographic Attack Simulator */}
      <div className="kt-vault__sim" aria-labelledby={`${uid}-sim-title`}>
        <div className="kt-vault__sim-head">
          <h3 id={`${uid}-sim-title`} className="kt-vault__section-title">
            {c.simHeading}
          </h3>
          <p className="kt-vault__sim-intro">{c.simIntro}</p>
        </div>
        <div className="kt-vault__sim-controls" role="group" aria-label={c.simHeading}>
          <button
            type="button"
            className={`kt-btn kt-vault__mode-btn ${simMode === 'authentic' ? 'kt-vault__mode-btn--teal' : ''}`}
            aria-pressed={simMode === 'authentic'}
            onClick={() => toggleAttackMode('authentic')}
            data-testid="verify-authentic-btn"
          >
            <ShieldCheck className="kt-vault__icon-sm" aria-hidden="true" />
            <span>{c.modeAuthentic}</span>
          </button>
          <button
            type="button"
            className={`kt-btn kt-vault__mode-btn ${simMode === 'tamper_payload' ? 'kt-vault__mode-btn--vermilion' : ''}`}
            aria-pressed={simMode === 'tamper_payload'}
            onClick={() => toggleAttackMode('tamper_payload')}
            data-testid="tamper-payload-btn"
          >
            <AlertTriangle className="kt-vault__icon-sm" aria-hidden="true" />
            <span>{c.modeTamper}</span>
          </button>
          <button
            type="button"
            className={`kt-btn kt-vault__mode-btn ${simMode === 'tamper_keyswap' ? 'kt-vault__mode-btn--vermilion' : ''}`}
            aria-pressed={simMode === 'tamper_keyswap'}
            onClick={() => toggleAttackMode('tamper_keyswap')}
            data-testid="tamper-keyswap-btn"
          >
            <KeyRound className="kt-vault__icon-sm" aria-hidden="true" />
            <span>{c.modeKeyswap}</span>
          </button>
        </div>

        {simMode === 'tamper_payload' && verState.tamperDiff && (
          <aside className="kt-vault__forensic" data-testid="tamper-payload-forensic">
            <p className="kt-vault__forensic-title">{c.tamperForensicTitle}</p>
            <p className="kt-vault__forensic-body kt-num">{c.tamperForensicBody(verState.tamperDiff)}</p>
          </aside>
        )}

        {simMode === 'tamper_keyswap' && verState.attackerFingerprint && verState.pinnedFingerprint && (
          <aside className="kt-vault__forensic" data-testid="tamper-keyswap-forensic">
            <p className="kt-vault__forensic-title">{c.keyswapForensicTitle}</p>
            <p className="kt-vault__forensic-body">{c.keyswapForensicBody}</p>
            <dl className="kt-vault__pin-compare">
              <div>
                <dt>{c.pinnedLabel}</dt>
                <dd className="kt-num">{groupFingerprint(verState.pinnedFingerprint)}</dd>
              </div>
              <div>
                <dt>{c.forgedLabel}</dt>
                <dd className="kt-num kt-vault__pin-mismatch">{groupFingerprint(verState.attackerFingerprint)}</dd>
              </div>
            </dl>
          </aside>
        )}
      </div>

      {/* 3. Public Key Fingerprint & JWK Identity */}
      <div className="kt-vault__keys" aria-label={c.keyIdentityHeading}>
        <div className="kt-vault__key-box">
          <div className="kt-vault__key-label">
            <Fingerprint className="kt-vault__icon-sm" aria-hidden="true" />
            <span>{tr('governance.fingerprint')}</span>
          </div>
          <p className="kt-vault__fingerprint kt-num" title={activeEnvelope.fingerprintSha256}>
            {groupFingerprint(activeEnvelope.fingerprintSha256)}
          </p>
          <p className="kt-vault__key-note">{tr('governance.keyNote')}</p>
        </div>

        <div className="kt-vault__key-box">
          <div className="kt-vault__key-label">
            <KeyRound className="kt-vault__icon-sm" aria-hidden="true" />
            <span>{c.jwkThumbprintLabel}</span>
          </div>
          <dl className="kt-vault__jwk-summary">
            <div>
              <dt>kty / crv</dt>
              <dd className="kt-num">
                {activeEnvelope.publicKeyJwk.kty ?? 'EC'} / {activeEnvelope.publicKeyJwk.crv ?? 'P-256'}
              </dd>
            </div>
            <div>
              <dt>x</dt>
              <dd className="kt-num" title={activeEnvelope.publicKeyJwk.x}>
                {truncateKeyCoord(activeEnvelope.publicKeyJwk.x)}
              </dd>
            </div>
            <div>
              <dt>y</dt>
              <dd className="kt-num" title={activeEnvelope.publicKeyJwk.y}>
                {truncateKeyCoord(activeEnvelope.publicKeyJwk.y)}
              </dd>
            </div>
          </dl>
          <p className="kt-vault__key-note">{c.keyNonExtractable}</p>
        </div>
      </div>

      {/* 4. Signed Envelope Metadata & Canonical JSON Well */}
      <div className="kt-vault__envelope">
        <div className="kt-vault__envelope-head">
          <h3 className="kt-vault__section-title">{c.envelopeHeading}</h3>
          <div className="kt-vault__view-switch" role="group" aria-label={c.envelopeHeading}>
            <button
              type="button"
              className="kt-vault__view-btn"
              aria-pressed={jsonView === 'canonical'}
              onClick={() => setJsonView('canonical')}
            >
              {c.viewCanonical}
            </button>
            <button
              type="button"
              className="kt-vault__view-btn"
              aria-pressed={jsonView === 'pretty'}
              onClick={() => setJsonView('pretty')}
            >
              {c.viewPretty}
            </button>
          </div>
        </div>

        <dl className="kt-vault__meta-grid">
          <div>
            <dt>{c.idLabel}</dt>
            <dd className="kt-num">{activeEnvelope.payload.attestationId}</dd>
          </div>
          <div>
            <dt>{c.actionLabel}</dt>
            <dd className="kt-num">
              {tr(`action.${activeEnvelope.payload.policyAction}`)} (HTTP {activeEnvelope.payload.httpStatus})
            </dd>
          </div>
          <div>
            <dt>{c.issuedLabel}</dt>
            <dd className="kt-num">{activeEnvelope.payload.issuedAtIso}</dd>
          </div>
          <div>
            <dt>{c.piiLabel}</dt>
            <dd className="kt-num kt-vault__pii-ok">{tr('governance.piiStatus')}</dd>
          </div>
          {typeof replayMeta.nonce === 'string' && replayMeta.nonce.length > 0 && (
            <div>
              <dt>{c.nonceLabel}</dt>
              <dd className="kt-num" title={replayMeta.nonce} data-testid="attestation-nonce">
                {replayMeta.nonce.length > 16 ? `${replayMeta.nonce.slice(0, 12)}…` : replayMeta.nonce}
              </dd>
            </div>
          )}
          {typeof replayMeta.expiresAtIso === 'string' && replayMeta.expiresAtIso.length > 0 && (
            <div>
              <dt>{c.expiresLabel}</dt>
              <dd className="kt-num" data-testid="attestation-expires">
                {replayMeta.expiresAtIso}
              </dd>
            </div>
          )}
        </dl>

        <pre className="kt-vault__code" data-testid="attestation-json-code">
          <code>{formattedPayloadJson}</code>
        </pre>

        <div className="kt-vault__crypto-artifacts">
          <div className="kt-vault__artifact-well">
            <div className="kt-vault__artifact-head">
              <span className="kt-vault__artifact-label">{tr('governance.signature')}</span>
              <span className="kt-vault__artifact-hint">{c.sigBytesNote}</span>
            </div>
            <p className="kt-vault__sig-b64 kt-num">{activeEnvelope.signatureB64}</p>
          </div>

          <div className="kt-vault__artifact-well">
            <div className="kt-vault__artifact-head">
              <span className="kt-vault__artifact-label">{tr('governance.publicKey')}</span>
              <span className="kt-vault__artifact-hint">{activeEnvelope.algorithm}</span>
            </div>
            <pre className="kt-vault__jwk-code">
              <code>{formattedJwk}</code>
            </pre>
          </div>
        </div>

        <div className="kt-vault__reg">
          <h4 className="kt-vault__reg-title">{tr('governance.regulatory')}</h4>
          {activeEnvelope.payload.regulatoryBindings.length === 0 ? (
            <p className="kt-vault__key-note">{c.noRegTags}</p>
          ) : (
            <ul className="kt-vault__reg-list">
              {activeEnvelope.payload.regulatoryBindings.map((tag) => (
                <li key={tag} className="kt-vault__reg-item">
                  <code className="kt-vault__reg-code kt-num">{tag}</code>
                  <span className="kt-vault__reg-desc">{tr(`reg.${tag}`)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}

export default CryptoAttestationVault;
