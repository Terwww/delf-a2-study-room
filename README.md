# DELF A2 法語學習室｜365 日完整課程

一個可部署到 GitHub Pages 的繁體中文法語自學網站。由零開始，按 365 日課程循序學習，目標是建立 DELF A2 所需的日常溝通能力和四項應試技能。

> 本網站是個人自學工具及自編教材，並非 France Éducation international、DELF 或任何官方考試機構的產品；課堂、題目及示範答案都不是官方真題。

## 內容和功能

- **365 日課程**：Day 1–365，每日約 30 分鐘；第 365 日為年度綜合模擬練習。
- **螺旋式學習安排**：每個每週主題分成核心詞彙、詞彙擴展、文法句型、聆聽對話、閱讀理解、寫作／口語輸出、週測和錯題回顧。詞彙會刻意在同一週內重現，方便間隔記憶。
- **四技能訓練**：聆聽理解、閱讀理解、寫作草稿、口語任務和每週測驗。
- **逐段固定語音**：365 條 MP3，每日音軌內包含獨立詞彙、對話每句、聆聽稿、閱讀、寫作提示、口語提示、示範答案，以及法文測驗題目／選項的時間段。播放某一段時只定位播放該段，不會由頭播放整條音軌。
- **生字間隔重溫**：完成課堂後自動把詞彙加入重溫卡片，可選「唔記得／記得／好熟」。
- **學習進度**：已完成課堂、小測成績、寫作草稿、年度路線及分數記錄。
- **DELF A2 應試工具**：四部分計時器、四項 25 分分數輸入、50/100 合格線及每部分 5/25 最低分提示，另設 80+ 訓練目標。
- **個人資料保留**：寫作草稿和進度儲存在目前裝置的瀏覽器 `localStorage`，可匯出／匯入 JSON 備份。
- **手機優先及 PWA**：桌面及手機均可使用；首次載入後可快取網站介面和課程資料。音檔按需從網上載入，不會在安裝時預先下載全部 MP3。

## 法語語音說明

固定音檔以 **eSpeak 1.48.15 的法國法語（`fr-fr`）合成聲線**預先生成。365 日語音不依賴瀏覽器即時 TTS，因此不同手機播放的是同一批音檔；播放速度可在網站內調整。

語音是機器合成聲線，不是真人錄音，亦不是 DELF 官方錄音或官方認證聲線。它適合逐句跟讀、熟悉法語句型和建立聽覺記憶；但不應取代法國母語者錄音或正式 DELF 聆聽樣本。詞彙旁的 IPA 是機器生成的學習參考，個別轉寫可能與專業語音詞典有差異。

- eSpeak 專案來源：<https://espeak.sourceforge.net/>；本次建置環境實際使用 eSpeak 1.48.15（`espeak --version`），而非 eSpeak NG。Debian 套件頁列出此版本及其來源資料：<https://packages.debian.org/en/source/bookworm/espeak>。
- eSpeak 引擎按 GPLv3 或更新版本等上游條款分發。本專案沒有把 eSpeak 引擎二進位檔放入網站，MP3 是在建置時預先生成的輸出。再分發或商業使用音檔前，請自行核對上游授權及所在地法律要求。

## GitHub Pages 部署

### 方法一：GitHub Desktop（建議，適合整個音檔資料夾）

1. 下載並解壓縮本 ZIP。
2. 到 GitHub 建立一個新的 **Public repository**，例如 `delf-a2-study-room`。
3. 安裝 GitHub Desktop，選擇 **File → Add Local Repository**，指定解壓縮後的 `delf-a2-study-site` 資料夾；若尚未建立 Git repository，按提示建立。
4. 在 GitHub Desktop 輸入 commit 訊息，例如 `Add DELF A2 365-day course`，按 **Commit to main**，再按 **Publish repository** 或 **Push origin**。
5. 在 GitHub repository 開啟 **Settings → Pages**。
6. 在 **Build and deployment** 選擇 **Deploy from a branch**；Branch 選 `main`，資料夾選 `/(root)`，按 **Save**。
7. 等 GitHub Pages 完成部署，頁面會顯示網址，格式通常是 `https://你的帳號.github.io/delf-a2-study-room/`。

### 方法二：Git 指令

在解壓縮後的專案資料夾執行：

```bash
git init
git add .
git commit -m "Add DELF A2 365-day course"
git branch -M main
git remote add origin https://github.com/你的帳號/delf-a2-study-room.git
git push -u origin main
```

然後依照上面步驟到 Settings → Pages 啟用 `main` / `/(root)`。

## 專案大小與載入方式

- 365 條 MP3 合共約 135 MB；每條音檔各自小於 1 MB。
- `course.json` 儲存全部 365 日課堂文字、IPA、測驗及音檔時間索引。
- 網站不會一次下載 365 條音檔，只會在使用者按播放時讀取該日 MP3。
- GitHub Pages 官方文件目前列明已發布網站最大 1 GB、來源 repository 建議不超過 1 GB；GitHub 單一 Git 物件硬限制為 100 MB。本專案音檔單檔遠低於該限制。請不要把壓縮後的 ZIP 再放進 repository，應先解壓縮後上載專案內容。
- GitHub 官方限制說明：<https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits> 及 <https://docs.github.com/en/repositories/creating-and-managing-repositories/repository-limits>。

## 本機測試

需要透過本機 HTTP 伺服器開啟（不要直接雙擊 `index.html`，因為瀏覽器可能阻止讀取 `course.json`）：

```bash
python -m http.server 8000
```

然後開啟 <http://localhost:8000>。

## 主要檔案

```text
index.html              網站頁面
styles.css              手機優先版面
app.js                  課程互動、播放、測驗和進度紀錄
course.json             365 日教材及逐段音檔時間索引
audio/day-001.mp3       Day 1 固定法語音軌
...
audio/day-365.mp3      Day 365 固定法語音軌
service-worker.js       網站介面與教材快取
manifest.webmanifest    PWA 設定
assets/icon.svg         網站圖示
LICENSE                 專案程式碼授權
```

## 開源設計參考

- [Anki](https://github.com/ankitects/anki)：參考間隔重溫概念；本網站使用簡化的個人詞卡間隔安排，沒有複製 Anki 程式碼。
- [Readium Speech](https://github.com/readium/readium-speech)：參考分段朗讀及閱讀播放控制的設計概念；本網站以自製 MP3 時間索引實作。
- [eSpeak](https://espeak.sourceforge.net/)：用作固定法國法語合成語音來源。

## 考試資料

DELF A2 考試時間、題型和評分要求以 France Éducation international 官方考生資料為準。報名前請到官方網站或考試中心確認當期安排：

- <https://www.france-education-international.fr/diplome/delf-tout-public/niveau-a2>
- <https://www.france-education-international.fr/centres-examen/liste>

## 私隱及限制

- 不需要登入、API key、伺服器或資料庫。
- 寫作草稿、測驗紀錄、進度和重溫卡只存在使用者本機瀏覽器；不會同步到其他手機或電腦，請定期匯出備份。
- 網站介面和課程資料首次開啟後可由 Service Worker 快取；MP3 音檔按需載入，離線時未必可播放。
- 口語錄音只在目前瀏覽器工作階段播放，不會上載或自動保存；離開頁面後請先自行下載／保存需要的錄音。
- 本教材是自學輔助工具，不保證考試成績。建議定期使用官方樣卷、真實法國法語音源及教師回饋校正發音和寫作。
