@AGENTS.md

# 台灣釣蝦場

3D 釣蝦網頁遊戲（three.js ＋ Vue ＋ TypeScript）。玩法與取捨看 `docs/design.md`，真實蝦場的依據看 `docs/research.md`。

## 分層

| 資料夾 | 管什麼 | 不可以 |
|---|---|---|
| `src/engine` | 規則、數字（`balance.ts`）、亂數 | 碰 DOM、three、vue、`Math.random`、`Date.now`（eslint 會擋） |
| `src/world` | 3D 場景。模型與貼圖全部用程式做 | 改規則 |
| `src/audio` | 音樂（`songs/` 三首 mp3）、錄音音效（`clips/`，出處寫在 `CREDITS.txt`）與即時合成的音效 | |
| `src/app` | 把上面三層接起來：流程、手勢、存檔、台詞 | |
| `src/ui` | 疊在上面的介面 | 直接改 `game.save`，一律叫 `session` 的動作 |

## 規矩

- 會改變結果的規則，玩家一定要在畫面上看得到或聽得到；做不到就整條刪掉。加一條規則的時候，同一次就把它的樣子做出來。
- 改了價錢、機率、時間 → 跑 `npm run sim`，對照 `docs/design.md`「錢」那張表；改了吃餌或拉扯 → 看 `choice` 與 `temper` 兩段。
- 畫面多了新的字 → 跑 `npm run font`（測試會擋）。
- 存檔格式改了 → `src/app/save.ts` 的 `cleanSave` 要認得舊的；玩家的進度不可以不見。
- 介面的字：讀完不會讓玩家做不同的事，就不寫。能用圖、顏色、位置講的不用字。
- 每張跳出來的紙最多一顆紅鈕。價錢寫在鈕上：`−` 扣、`+` 拿到。買不起就在鈕下面寫差多少。
- 字不小於 14px，按得到的東西不小於 44px。螢幕 360×620 配系統大字也要按得到。
- `AGENTS.md` 是給 AI 看的聲明，打包時整份放進首頁與程式檔開頭（`vite.config.ts` 的 `postNotice`）。工作規矩寫在這份，不要寫進那份。
- 不放真實品牌、酒、真錢。飲料與人名都是自創的。
- 第一次畫到的東西會頓一下，所以都在鐵門後面先畫過（`world.warmUp`、`session.prepare`）。加了新的材質、貼圖、特效，就要跟著進去。
- 不反光的東西用 `kit.ts` 的 `matte()`。每一格都在動的字和光寫在著色器裡，不要每一格重畫貼圖。
- 送出之前：`npm run lint && npm test && npm run build && npm run perf`。推上 `main` 就會自動上線。`perf` 要在沒有別的東西在跑的時候量。
