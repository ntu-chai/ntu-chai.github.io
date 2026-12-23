# 維護說明 / Maintenance

本目錄為 CHAI 開放教材「AI 與人文社會知識生產」v0.2 的 GitHub Pages 版本，直接移植自 2026-12-23 已發布的網站原始碼（source commit `45aa80a95e8add722d70f0664596c78dcf50520f`）。原始網站保留；日後建議以本目錄為主要教材來源。

- 公開入口：<https://ntu-chai.github.io/ai-knowledge-production/>
- `index.html`：首頁及導覽；四個 `AI_*.html` 為課程單元；`Instructor_Guide.html` 為講師手冊。
- `assets/`：共用與個別單元 CSS、JavaScript。保留相對路徑，無須編譯、不依賴 API 金鑰或伺服器。
- `CHAI_Common_Corpus_v0.1.txt`：實作共同語料；`README.txt` 為使用說明。
- `QA.md`：原 v0.2 網站互動驗收與限制紀錄。
- 中英文 CHAI 工作坊入口分別在 `content/zh/workshops.md` 與 `content/en/workshops.md`。

修改教材後，請檢查內部連結、互動、研究 JSON 交接及離線下載。若更新版本，請同步修改首頁、各單元、README 及下載連結，重新製作 ZIP（包含 HTML、assets、語料及使用說明，不包含 ZIP 自身、QA 或維護文件）；倉庫忽略 ZIP 檔，須對指定教材 ZIP 使用 `git add -f`。勿將學員資料或 API 金鑰加入公開倉庫。

依 CHAI 主站的既有流程，將修改推送至 `main`，GitHub Pages 自動發布；無需新增 Actions workflow。參考倉庫根目錄 `AGENTS.md` 與 `CONTENT_GUIDE.md`。

教材以開放閱讀為原則，未另行授予轉載權；原始資料及文獻遵守各自授權。
