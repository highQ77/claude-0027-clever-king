# 機靈王

**繁體中文** | [English](README.en.md)

![機靈王主選單畫面](screenshot.png)

3D 五子棋。直接用瀏覽器開啟 `index.html` 即可遊玩，不需伺服器；單人模式不需網路。分享或上傳時，`index.html` 要和 `assets/` 放在一起（背景音樂在裡面）。

- 規則：15×15，連成五子（含以上）獲勝，無禁手。
- `src/engine.js`：AI 與評析；`core.js` 鏡頭與渲染；`world.js` 場景與角色；`stones.js` 棋子與粒子系統；`events.js` 各種棋型的專屬特效；`logo.js` 鑄金字（中英標誌共用）；`cursors.js` 游標；`i18n.js` 中英對照；`post.js` AO 與電影感後製；`main.js` 頁面流程。
- 修改後執行 `npm install && npm run build` 重新產生 `index.html`。
- `npm test` 執行引擎測試與難度對弈；可加 `[局數] [high-mid]` 分開跑。
- 新增介面文字若用到標題字型缺少的字，需重新製作 `assets/lubri-subset.woff2`（WD XL Lubrifont TC，OFL 授權）。
- 後製強度：`src/core.js` 的 `cinema.u.ca`（色差），`src/post.js` 的 `vg`（暗角）、`gr`（顆粒）、`s/12.*12.`（AO）。

## 開場與動態

載入頁與每次過場各約 2 秒（`src/main.js` 的 `until(2000)` 與 `go()` 裡的 `hold`），載入時點一下可跳過。介面動畫集中在 `src/style.css` 的「動態」段落，系統設定「減少動態效果」時會自動關閉。

## 語系

文字以中文原文為鍵，英文對照在 `src/i18n.js`。預設依瀏覽器語言，也可在選單右上角切換。

## 新手教學

題目在 `src/lessons.js`，`npm test` 會驗證每題正解。

## 雙人對戰

- 選單按「雙人對戰」，一方開房間、另一方輸入 5 碼房號。小黑先手，小白後手，再戰時換邊。
- `src/net.js` 用 PeerJS 連線：官方公用伺服器只負責配對，落子由兩台裝置直接傳送，因此雙方會知道彼此的 IP。
- 斷線或重新整理後，60 秒內會自動回到同一局並對帳。
- 放到網站上時，「複製邀請連結」會產生 `#r=房號` 的網址。
- 背景音樂是 `assets/Cutie-Patootie.mp3`（Music by Eric Matyas，www.soundimage.org；授權要求標示作者，已寫在「關於」面板，請勿移除）。換曲時改 `src/audio.js` 裡的檔名再重新建置；`VOL` 可調各頁音量。
