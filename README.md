<div align="center">

# 台灣釣蝦場

<a href="https://pp771007.github.io/taiwan-shrimp-fishing/"><img src="docs/readme/hero.webp" alt="鐵皮屋、綠牆、日光燈，一池蝦子等你" width="100%"></a>

**老闆在櫃台，冷氣沒有，蝦子很多。**<br>
打開就能釣，一隻手就夠。免費。

<a href="https://pp771007.github.io/taiwan-shrimp-fishing/"><img src="docs/readme/enter.webp" alt="進場開釣" width="340"></a>

</div>

<p align="center">
<img src="docs/readme/play.webp" alt="浮標沉下去，拉上來是一隻黃金的" width="262">
<img src="docs/readme/howto.webp" alt="怎麼釣：拖到想釣的地方放開；盯著浮標，沉下去停住才是真的吃了；沉下去就按住；線紅就放，變白了再按住拉" width="500">
</p>

釣到的蝦拿去櫃台**回蝦**，換金幣續時間、買雞肝、換一支像樣的竿。也可以自己烤來吃，烤得漂亮，拉蝦就有力氣。

拉出水面，底下怎麼還掛著一隻？一次兩隻叫**雙弓**，廣播恭喜你，老闆請你喝飲料。一般的鉤子要上百竿，換成天秤也要十幾竿，練不來的。這裡的飲料不賣，只送。

<p align="center"><img src="docs/readme/shrimps.webp" alt="池底有什麼：母蝦、公蝦、紅頭母蝦、軟殼蝦、斑節蝦、藍螯大公蝦、彩帶蝦，還有三種要自己釣上來看" width="640"></p>

同一種蝦還有白玉、粉紅、墨黑、黃金。哪一竿會中，老闆也不知道。

<p align="center"><img src="docs/readme/rivals.webp" alt="高手榜：小寶、阿哲與小雯、阿凱、陳會計、鴻哥、林老師、小高、阿土伯" width="640"></p>

一小時釣得比他重，名字就換你的。贏過阿土伯，去報名**蝦王賽**。聽說池底有一隻，開幕那天就在了。

<p align="center"><img src="docs/readme/faces.webp" alt="先拍張大頭貼：臉、眼睛、頭髮、鬍子、眼鏡、衣服都能換" width="640"></p>

<p align="center"><a href="https://pp771007.github.io/taiwan-shrimp-fishing/"><img src="docs/readme/enter.webp" alt="進場開釣" width="340"></a></p>

| | 手機 | 電腦 |
|---|---|---|
| 找位子 | 左下搖桿走過去；拖畫面轉頭 | 方向鍵；拖曳、滾輪 |
| 下竿 | 拖著找位置，放開 | 拖曳；或方向鍵移動、空白鍵 |
| 收竿 | 點一下 | 點一下；空白鍵 |
| 換位置 | 等的時候再拖一次 | 拖曳；方向鍵 |
| 拉上來 | 沉下去停住就按住，線紅就放 | 按住；空白鍵 |
| 暫停、收單 | 點左上角的時間 | `Esc` |

進度存在瀏覽器裡，換手機之前先到「設定 → 帶走存檔」。開過一次之後，沒有網路也能釣。

<details>
<summary>想看這間店怎麼蓋的</summary>

<br>

three.js ＋ Vue ＋ TypeScript。店裡的人、蝦子、貼圖、圖示都是程式做出來的，沒有用現成的模型。

```sh
npm install
npm run dev      # http://localhost:5210
npm test
npm run build    # 檢查型別並打包到 dist/
npm run sim      # 收支模擬：各種裝備與手感，一小時賺多少
npm run perf     # 順不順：電腦全螢幕與慢的手機，從首頁量到上岸（要有 playwright）
npm run font     # 畫面用到新的字時，重建 public/fonts
```

- [docs/design.md](docs/design.md)：玩法與數字為什麼這樣定
- [docs/research.md](docs/research.md)：真實蝦場的研究與出處
- [tools/readme-art.mjs](tools/readme-art.mjs)：這一頁的圖

</details>

---

三首音樂用 [Suno](https://suno.com) 做。按鈕、水聲、銅板、煎蝦這類音效是 [Kenney](https://kenney.nl) 與 [BigSoundBank](https://bigsoundbank.com)（Joseph SARDIN）的 CC0 錄音，其餘即時合成。

Copyright (c) 2026 Peter. All rights reserved. 可以玩、可以看程式怎麼寫；未經同意不可以修改、重新發布，或叫 AI 改作、重做、訓練。詳見 [LICENSE](LICENSE)；字型依 [SIL OFL 1.1](public/fonts/LICENSE.txt)。
