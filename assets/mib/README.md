# MIB（ミブ）— サイトの案内役

トップページ（index.html）の3Dキャラクターは `mib3d.js` が Three.js の基本図形だけで組み立てています（モデルファイル・有料素材なし）。

3Dの形と色は `mib.png`（公式のMIB画像）を測って合わせています。

## 画像
| ファイル | 使われる場所 |
|---|---|
| `assets/mib/mib.png` | 公式画像（背景透過）。3D が使えないブラウザでの代わりにも使う |
| `assets/mib/mib-face.png` | 公式画像の顔部分。各セクションの吹き出し横の丸アイコン |


## 色を合わせる
index.html の `<div id="mib-stage" ...>` の属性を変えるだけで3Dの色が変わります。
- `data-body`：体の黄緑（標準 #C2ED75）
- `data-visor`：目元の黒い帯（標準 #2E2D2D）
- `data-eye`：目の色（標準 #F9F0E3）
- `data-feet`：足の色（標準 #2E2D2D）

頭の形・顔の位置・芽の曲がり方は `mib3d.js` の `headProfile` / `FACE` / `stemCurve` で調整します。
