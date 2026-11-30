# JUFA HOKKAIDO Visual Identity System v2.0（new/brand/）

| ファイル | 中身 |
| --- | --- |
| `brand.css` | デザイントークン（色・文字・余白・角度）と共通の部品（見出し・背景・大学のグラデーション・数字・試合カード・順位表） |
| `brand.js` | `JUFA_BRAND`：色の計算、大学カラー（チーム紹介から）、グラフィック G01〜G04 の SVG、PNG の書き出し |
| `index.html` | ブランドガイドライン（1〜13章）。検索には出さない |
| `lab.html` | Graphic Lab（大学・形・背景・質感・強さ・色・大きさ・対戦相手 → SVG・PNG） |

## 色の管理
- 連盟の色：`brand.css` の `--jb-*` と `brand.js` の `JUFA_BRAND.colors`（この2か所だけ。値は同じ）
- 大学の色：ホームページのチーム紹介（チームマスター）の「チームカラー」「サブカラー」を使う（`results/data/<年>-L1〜L3-roster.json` の `profile.color` / `color2`）
  - 白に近いチームカラーの大学 → サブカラー → 暫定色の順
  - 色がない大学 → `JUFA_BRAND.PROVISIONAL`（指示書の暫定色）
  - 濃色（Shade） → 暫定色の表にあればそれ、なければ計算（`JUFA_BRAND.shade`）
  - 大学名・チームIDはデザインに書きこまない

## グラフィックの管理
- 形は `JUFA_BRAND.SHAPES`（1920×1080 の座標・左上 tl／右下 br のグループ）。斜線は60°
- `JUFA_BRAND.svg({variant, theme, team, opponent, texture, intensity, width, height, position, text, parts})` が SVG を返す
  - 大きさが変わると、四隅に寄せて縮尺を変える（引き伸ばさない）。文字の場所は `JUFA_BRAND.layout(w,h)`
  - 質感 GRUNGE は SVG のフィルター（画像を使わない）
- これまでの背景（`../img/bg/`・`../brand-bg.js`・`../brand-bg.css`）は旧素材として残す

## 広げ方
- 新しい形：`SHAPES` に tl・br のパスを足し、`VARIANTS` に名前を足す
- SNS 画像・配信：同じ `JUFA_BRAND.svg()` を、その画面の大きさで呼ぶ（Node でも文字列として使える）
- 大学の色の正式値が決まったら、チーム紹介の色を直す（ここは直さなくてよい）
