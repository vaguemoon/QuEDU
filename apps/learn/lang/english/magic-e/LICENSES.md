# 魔法 e 配音劇場：授權與出處

| 內容 | 檔案 | 出處 | 授權 |
|------|------|------|------|
| 單字與句子 | `units.js` | 教育部國民及學前教育署《國民小學六年級英語學生學習扶助教材》Unit 1 | CC BY-NC-SA（姓名標示－非商業性－相同方式分享） |
| 插圖 | `scenes.js` | 依教材內容重新繪製的原創 SVG | 隨教材，CC BY-NC-SA |
| 示範音 | `data/clips.json` | 電腦合成語音 | 隨教材，CC BY-NC-SA |
| 語音辨識模型 | `data/model.onnx.gz`、`data/meta.json` | icefall zipformer（k2-fsa） | Apache License 2.0 |
| ONNX Runtime Web 1.17.3 | `vendor/ort.js`、`data/ort-wasm.wasm.gz` | Microsoft | MIT License |
| fflate | `vendor/fflate.js` | 101arrowz | MIT License |
| Fredoka 字型 | `fredoka.woff2` | Google Fonts | SIL Open Font License 1.1 |

相同方式分享：教材衍生的內容（`units.js`、`scenes.js`、`data/clips.json`）若再改作散布，須沿用 CC BY-NC-SA，且不得用於商業用途。

頁面下方（`index.html` 的 `.note`）保留給學生看的出處說明，修改頁面時不要拿掉。

錄音只在學生的裝置上處理（`dsp.js`），不會上傳，也不會存進資料庫。
