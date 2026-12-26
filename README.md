# 台灣釣蝦場

免費的 3D 釣蝦遊戲，手機直拿單手就能玩，電腦也可以。

**▶ <https://pp771007.github.io/taiwan-shrimp-fishing/>**

![標題、挑造型、釣蝦、黃金公蝦、回蝦](docs/screens.webp)

買時間、挑位子、把餌丟進水裡，然後盯著浮標：那一下是蝦子在試，還是真的吃了？
釣到的蝦拿去櫃台回蝦換金幣，續時間、換餌、換竿，一路釣到蝦王榜第一名。

進場前先報名：取名字、捏臉、換髮型和衣服。偶爾會釣到黃金的蝦，隔壁的人也會找你比一場。

## 怎麼玩

| | 手機 | 電腦 |
|---|---|---|
| 下竿 | 拖著找位置，放開 | 拖曳；或方向鍵移動、空白鍵 |
| 逗蝦 | 點一下 | 點一下；空白鍵 |
| 揚竿 | 沉下去停住了，往上滑 | 往上甩；`↑` |
| 拉上來 | 按住拉，牠一彈就放手 | 按住；空白鍵 |
| 收單、暫停 | 點左上角的時間 | `Esc` |

進度存在瀏覽器裡，換裝置用「設定 → 帶走存檔」。第一次開過之後，沒有網路也能玩。

## 開發

```sh
npm install
npm run dev      # http://localhost:5210
npm test
npm run build    # 檢查型別並打包到 dist/
npm run sim      # 收支模擬：各種裝備與手感，一小時賺多少
npm run font     # 畫面用到新的字時，重建 public/fonts
```

three.js ＋ Vue ＋ TypeScript。模型、貼圖、圖示都是程式做出來的；三首音樂用 [Suno](https://suno.com) 做；按鈕、水聲、銅板、煎蝦這類音效是 [Kenney](https://kenney.nl) 與 [BigSoundBank](https://bigsoundbank.com)（Joseph SARDIN）的 CC0 錄音，其餘音效即時合成。

- [docs/design.md](docs/design.md)：玩法與數字為什麼這樣定
- [docs/research.md](docs/research.md)：真實蝦場的研究與出處

## 授權

Copyright (c) 2026 Peter. All rights reserved. 可以玩、可以看程式怎麼寫；未經同意不可以修改、重新發布，或叫 AI 改作、重做、訓練。詳見 [LICENSE](LICENSE)；字型依 [SIL OFL 1.1](public/fonts/LICENSE.txt)。
