# KineTrust (動信護盾) — 5 分鐘極速部署與 Devpost 提交清單 (`DEPLOY_GUIDE.md`)

> [!IMPORTANT]
> **ForgeHacks December 2026 截稿死線**：**`2026-12-28 01:00 HKT`**
> **參賽組別與獎項**：Primary Track **`AI + Cybersecurity`** + Sponsor Prize **`The Vixentio Multi-Agent Prize`**
> 請按以下 5 個步驟順序執行，全程約需 **5 分鐘**。

---

## 步驟 0：提交前 30 秒本地完整性檢查

在終端機確認 TypeScript 型別、Vitest 測試與正式版 `dist/` 建置全部零錯誤通過：

```bash
cd kinetrust
npm run typecheck && npm test && npm run build && npm audit
```

確認輸出：
- `tsc --noEmit`：`0` errors
- `vitest run`：**`227 / 227` 項測試全數通過（14 個測試套件，含永久第 1–18 輪紅隊防漂移 CI 門檻與 `Grade A 99.5/100` 100 組實機 Chromium E2E 驗證）**
- `vite build`：零警告成功輸出 `dist/`（且 `dist/_headers` 已由 `public/_headers` 自動複製）
- `npm audit`：**`0` vulnerabilities**

---

## 步驟 1（第 1 分鐘）：建立乾淨 Git Commit 並推送至全新公開 GitHub Repo

ForgeHacks 要求程式碼倉庫必須為 **Public（公開）**，且包含開源 `LICENSE`（MIT）、架構紀錄 `docs/SWARM_LOG.md` 與 `docs/screenshots/` 內 **10 張 2× Retina 實機截圖**（`.gitignore` 已排除本地大型影片資料夾 `demo-video/`，確保推送極速完成）。

> [!CAUTION]
> **Commit 前必做 Git 作者身分確認**：執行 `git commit` 前，請務必為本倉庫設定專屬的本地 Git 作者名稱與電郵（與你的個人 GitHub / Devpost 帳號一致），避免誤用系統全域預設設定：
> ```bash
> cd kinetrust
> git config --local user.name "<Your Name>"
> git config --local user.email "<Your Email>"
> git config --local --get-regexp '^user\.'
> ```

```bash
git status -s
git add -A
git commit -m "feat: KineTrust on-device neuro-inclusive payment coercion firewall"
```

### 方式 A：使用 GitHub CLI 一鍵建立公開 Repo 並推送（最快，推薦）

```bash
gh repo create kinetrust --public --description "KineTrust (動信護盾) — On-device neuro-inclusive financial coercion firewall: 60Hz kinematic DSP, 5-language plain-human UI, 4-agent consensus & replay-protected Web Crypto ECDSA P-256 Zero-PII attestation" --source=. --remote=origin --push
```

### 方式 B：若已在 GitHub 網頁手動建立空 Repo（請勿勾選自動產生 README）

```bash
git remote add origin https://github.com/<YOUR_GITHUB_USERNAME>/kinetrust.git
git branch -M main
git push -u origin main
```

---

## 步驟 2（第 2 分鐘）：一鍵部署至 Cloudflare Pages（自動啟用全部 8 項 `public/_headers` 安全標頭）

Cloudflare Pages 原生支援 `public/_headers`（建置後位於 `dist/_headers`），部署後會自動套用全部 **8 項嚴格 HTTP 安全標頭**（包括 `Content-Security-Policy: ... connect-src 'none'; frame-ancestors 'none'`、`HSTS`、`X-Frame-Options: DENY`、`Permissions-Policy: camera=(self), microphone=(), geolocation=(), payment=()` 等），並提供支援 Web Crypto `SubtleCrypto` 所需的 HTTPS 安全環境。

### 方式 A：終端機 `wrangler` 直接上傳 `dist/`（約 20 秒完成，免排隊等雲端編譯）

```bash
cd kinetrust
npm run build
npx wrangler pages project create kinetrust --production-branch=main
npx wrangler pages deploy dist --project-name=kinetrust --branch=main
```

部署完成後，終端機會直接印出正式網址（例如 `https://kinetrust.pages.dev`）。

### 方式 B：Cloudflare Dashboard 網頁綁定 GitHub（零指令備選）

1. 登入 [Cloudflare Dashboard](https://dash.cloudflare.com/) → 左側選單 **Workers & Pages** → **Create** → **Pages** → **Connect to Git**。
2. 選取剛推送的 `kinetrust` 公開倉庫。
3. 設定建置參數：
   - **Production branch**: `main`
   - **Framework preset**: `Vite`
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
4. 點擊 **Save and Deploy**。

### 驗證全部 8 項安全標頭已生效（選做，5 秒確認）

```bash
curl -sI https://<YOUR_PROJECT>.pages.dev | grep -iE 'content-security-policy|strict-transport-security|x-frame-options|x-content-type-options|referrer-policy|cross-origin-opener-policy|cross-origin-resource-policy|permissions-policy'
```

*(註：專案根目錄亦已預置相同 8 項標頭的 `vercel.json`，如需同時部署至 Vercel 作為額外鏡像，執行 `npx vercel --prod` 即可開箱即用。)*

---

## 步驟 3（第 3 分鐘）：建立 GitHub Pages 備援靜態網址（Backup Mirror）

為防止單一 CDN 節點偶發連線問題，建議同步推送一份 GitHub Pages 備援網址。由於 GitHub Pages 專案網址位於子路徑 `https://<YOUR_GITHUB_USERNAME>.github.io/kinetrust/`，需加上 `--base=./` 建置相對資源路徑（`index.html` 內的 `<meta http-equiv="Content-Security-Policy" ... connect-src 'none'>` 仍會維持零外連保護）：

```bash
cd kinetrust
npx vite build --base=./
npx gh-pages -d dist -m "chore: deploy GitHub Pages backup mirror"

# 推送備援後，立即還原標準根路徑 dist/ 以保持本地與 Cloudflare 一致
npm run build
```

接著在 GitHub Repo 網頁確認：
- **Settings** → **Pages** → **Build and deployment** → Source 設為 **Deploy from a branch**，Branch 選 **`gh-pages` / `(root)`**。
- 備援網址：`https://<YOUR_GITHUB_USERNAME>.github.io/kinetrust/`（請以 **Cloudflare Pages** 作為 Devpost 第一主網址，GitHub Pages 作為第二備援網址）。

---

## 步驟 4（第 4 分鐘）：上傳已錄製好的 `2:44` 1080p MP4 Demo Video 至 YouTube 或 Vimeo

ForgeHacks 規定影片上限為 **`3:00 (180 秒)`**；本專案已輸出 1080p 電影級真人神經語音旁白、原創配樂與字幕示範影片（片長 **`2m 44s / 164.45 秒`**，安全低於上限逾 15 秒），檔案位於專案目錄下 `./demo-video/kinetrust-forgehacks-demo-1080p.mp4`。

1. **上傳前快速確認片長與音軌（必須 `< 180.0` 秒、`1920x1080`、H.264 + AAC）**：
   ```bash
   ffprobe -v error -show_entries format=duration -show_entries stream=codec_name,width,height -of default=noprint_wrappers=1 ./demo-video/kinetrust-forgehacks-demo-1080p.mp4
   ```
2. **上傳至 YouTube（推薦）或 Vimeo**：
   - 前往 [YouTube Studio](https://studio.youtube.com/) → 右上角 **Create（建立）** → **Upload videos（上傳影片）**。
   - **Title（標題）**：`KineTrust (動信護盾) — On-Device Neuro-Inclusive Financial Coercion Firewall | ForgeHacks Dec 2026`
   - **Audience（觀眾）**：勾選 **`No, it's not made for kids`（否，這不是為兒童打造的影片）**。
   - **Visibility（公開狀態）**：務必選擇 **`Public`（公開）** 或 **`Unlisted`（不公開列出 — 任何擁有連結者皆可觀看）**。

> [!WARNING]
> **切勿選擇 `Private`（私人）**！若設為私人影片，評審在 Devpost 嵌入播放器中會看到黑畫面並直接喪失演示分數。上傳後請複製 `https://youtu.be/...` 或 `https://vimeo.com/...` 連結。

---

## 步驟 5（第 5 分鐘）：將 `DEVPOST_SUBMISSION.md` 貼上至 Devpost 並完成提交

開啟競賽提交頁面：**`https://forgehacks-december-2026.devpost.com`** → 點擊 **Start / Edit Submission**，按以下對照表貼上內容：

| Devpost 表單欄位 | 填寫內容與來源 |
| :--- | :--- |
| **Project Name** | `KineTrust (動信護盾)` |
| **Elevator Pitch** | 從根目錄 `DEVPOST_SUBMISSION.md` 頂部複製一句話簡介（嚴格控制在字數上限內）。 |
| **Primary Track** | 選取 **`AI + Cybersecurity`** |
| **Sponsor / Special Prizes** | 勾選 **`The Vixentio Multi-Agent Prize`**（提交內文與 `docs/SWARM_LOG.md` 已完整附上建置期 `/swarm` 多代理協作審計與執行期 4-Agent 共識引擎雙重證據）。 |
| **Built With (Tags)** | `typescript`, `react`, `vite`, `web-crypto-api`, `digital-signal-processing`, `multi-agent-systems`, `accessibility`, `cybersecurity`, `cloudflare-pages`, `vitest` |
| **"Try it out" Links** | 1. `https://kinetrust.pages.dev`（Cloudflare Pages 主站，含 8 項安全標頭）<br>2. `https://github.com/<YOUR_GITHUB_USERNAME>/kinetrust`（公開 GitHub 原始碼倉庫）<br>3. `https://<YOUR_GITHUB_USERNAME>.github.io/kinetrust/`（GitHub Pages 備援網址） |
| **Video Demo Link** | 貼上步驟 4 的 YouTube / Vimeo `Public` 或 `Unlisted` 網址（確認預覽播放器可正常載入）。 |
| **Image Gallery** | 上傳 `docs/screenshots/` 內的 **10 張 2× Retina 高解析度介面截圖**（`01-desktop-workbench-parkinsons-equity.png` 至 `10-desktop-enterprise-roi-chart.png`；建議首張放 `01` 或 `09` 展示 `95.3% vs 3.6%` 柏金遜零誤拒對比）。 |
| **Project Story (Markdown)** | 打開根目錄 **`DEVPOST_SUBMISSION.md`**，全選複製並完整貼入 Project Story 欄位。 |

---

## 提交前最後 30 秒「無痕視窗」終極檢查清單

按下 **Submit Project** 前，請開一個全新的瀏覽器 **無痕視窗（Incognito / Private Window）** 逐項勾選：

- [ ] **GitHub 連結可免登入開啟**：看得到完整原始碼、`LICENSE`、`README.md`、`docs/ARCHITECTURE.md`、`docs/CLINICAL_OT_ETHICS.md`、`docs/SWARM_LOG.md` 與 `docs/screenshots/`（10 張截圖），且 `git log -1` 作者名稱與個人帳號一致。
- [ ] **Cloudflare Pages 線上網址秒開且零外連**：切換 `Parkinson's 5.2 Hz`（顯示傳統模型 `95.3%` 誤報 vs KineTrust `3.6%` `HTTP 200 ALLOW` 零誤拒）、`Deepfake Coercion`（顯示 `HTTP 202 SILENT_GUARDIAN_HOLD` 雙視角防通風報信安全畫面）、`1-Byte ECDSA Tamper`（`bad_signature`）與 `Attacker Key-Swap`（`untrusted_key`，含 `nonce` 與 5 分鐘 `expiresAtIso` 防重放欄位）、`OT Calm Mode` 與 **5 種語言（`English` / `繁體中文` / `简体中文` / `日本語` / `Español`）** 切換均正常運作。
- [ ] **Demo Video 在無痕視窗有畫面且有旁白聲音**：片長確認為 `2:44`（`164.45 秒`，嚴格低於 `3:00` 上限）。
- [ ] **Track 與 Vixentio 獎項已勾選**：確認在 **`01:00 HKT`** 前點擊 **Submit Project** 並看到綠色提交成功頁面。
