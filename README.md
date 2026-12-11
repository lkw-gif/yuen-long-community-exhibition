# 元朗社區設計｜2D 虛擬展覽

[GitHub Pages 中文版](https://lkw-gif.github.io/yuen-long-community-exhibition/) · [English version](https://lkw-gif.github.io/yuen-long-community-exhibition/en/)

獨立嘅 Three.js 網站。四組作品喺同一展館展出，每組展枱同街景都由同一份布局資料生成。重建參考學生作品相，位置、尺寸、立面同街道物料均為示意。

## 本機預覽

```sh
npm ci
npm test
npm run build
npm run preview
```

開啟 `http://127.0.0.1:4187/` 睇中文版，或 `http://127.0.0.1:4187/en/` 睇英文版。`dist/` 可部署到靜態網站主機，輸出自帶固定版本嘅 Three.js 同授權檔案。

GitHub 嘅 `main` 分支更新後，GitHub Actions 會測試、建置同發佈兩個語言版本。

## 加入作品

1. 喺 `public/src/exhibits.js` 加入班別、組號、展示名同布局。地圖座標由左上開始，`x` 同 `y` 採用幅面百分比。大廈高度同道路闊度用示意米數。用俯視相對齊道路同基座，再用側相核對高度比例同顏色。
2. 喺 `public/photos/` 放入相同 ID 嘅 `-model.webp`、`-thumb.webp` 同 `-plan.webp`。其他角度依次加 `-model-2.webp`、`-model-3.webp`，再更新 `photoCount`。公開相片去掉 EXIF 同 XMP，平面布局使用原比例俯視相。`scripts/prepare-photos.py` 接收附件資料夾同按組號排列嘅 Drive 下載資料夾，可重製已挑選嘅圖檔。
3. 執行檢查同建置，再用展館兩種視角核對新展枱。每個社區由近地面視角確認起點暢通，再返展枱檢查作品相同平面布局。

作品名按可見設計特徵編寫。公開版本只包括經裁切嘅模型相同俯視相。相片原檔可繼續放喺老師嘅 Google Drive。

## 街道動態

每組沿布局內現有嘅道路生成小巴、私家車同街旁行人。離開社區時會釋放該組材質同模型。參觀者可以切換步行、第三人稱跟隨、俯瞰及駕車。啟用系統減少動態偏好時，街景預設暫停市民同車輛動態。

## 展館展板同燈光

地理展板展示第 4 組布局。土地用途圖例沿用課堂講義嘅八種配色。當一塊地皮喺作品相嘅用途未明，`plotUses` 用 `null` 保留原相顏色並加斜線。展枱有獨立射燈，「夜間模式」會轉暗窗外，加強射燈同模型陰影。
