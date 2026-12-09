# MIB（ミブ）— サイトの案内役

## 3Dモデルファイルに差し替える（.glb / .gltf）
1. モデルファイルをこのフォルダに置く（例：`assets/mib/mib.glb`）。
   - .gltf の場合は、一緒に出てくる .bin や画像も同じフォルダへ。
2. `index.html` の `<div id="mib-stage" ... data-model="">` を
   `data-model="assets/mib/mib.glb"` に変える。

それだけで、Three.jsで作った仮のMIBの代わりにそのファイルが表示されます。
- 大きさは自動でそろえ、地面に立たせます。
- アニメーションが入っていれば、`idle` という名前のもの（なければ最初の1つ）が再生されます。
- 読み込めなかった場合は、仮のMIBがそのまま表示されます。

## 今の仮モデル
`mib3d.js` が Three.js の基本図形だけで組み立てています（費用なし）。形と色は `mib.png`（公式のMIB画像）を測って合わせています。

| ファイル | 使われる場所 |
|---|---|
| `mib.png` | 公式画像（背景透過）。3Dが表示できないブラウザでの代わり |
| `mib-head.png` | 公式画像の頭部分。吹き出しの横の小さいアイコン |
| `mib3d.js` | 3D表示とモデル差し替えの処理 |

色の調整は `index.html` の `mib-stage` の属性で：
`data-body`（黄緑 #C2ED75）、`data-visor`（目元の黒 #2E2D2D）、`data-eye`（目 #F9F0E3）、`data-feet`（足 #2E2D2D）。

使っているライブラリ：Three.js r170（MIT、`assets/vendor/`）。
