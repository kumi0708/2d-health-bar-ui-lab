# ♥ HPバー UI ラボ — 2D Health Bar UI Lab

**日本語** | [English](README.en.md)

ダメージトレイル・回復トレイル・シェイク＆フラッシュ・体力での色変化・低HP警告・「最後のひとかけら」までを **9 段階** で積み上げて比べられる、2D ゲーム向けヘルスバーの実験場です。
外部画像は使わず、絵はすべて Canvas 2D のコードで描いています。

### ▶ [ブラウザで遊ぶ（GitHub Pages）](https://kumi0708.github.io/2d-health-bar-ui-lab/)

![デモ：スライムに3回殴られてからポーションで回復](docs/images/demo.gif)

> 元ネタ: [“9 health bar tricks for a 2D game” — SpriteCook blog](https://www.spritecook.ai/blog/health-bar-ui-damage-trail-low-hp-warning)（Godot 4 の解説記事）。
> この記事の考え方とパラメータを、エンジン非依存の JavaScript で実装し直し、リッチな演出と可視化を加えたものです。

---

## 目次

- [できること](#できること)
- [操作方法](#操作方法)
- [9 段階の比較](#9-段階の比較)
- [技術解説](#技術解説)
  - [1. 状態は「3 つの長さ」だけ](#1-状態は3-つの長さだけ)
  - [2. 描画レイヤー](#2-描画レイヤー)
  - [3. Lv3 スムーズドレイン / Lv4 ダメージトレイル](#3-lv3-スムーズドレイン--lv4-ダメージトレイル)
  - [4. Lv5 シェイク & フラッシュ](#4-lv5-シェイク--フラッシュ)
  - [5. Lv6 回復トレイル](#5-lv6-回復トレイル)
  - [6. Lv7 体力で色変化](#6-lv7-体力で色変化)
  - [7. Lv8 低HP警告](#7-lv8-低hp警告)
  - [8. Lv9 最後のひとかけら（Sliver）](#8-lv9-最後のひとかけらsliver)
  - [9. タイムライングラフで全部を見る](#9-タイムライングラフで全部を見る)
  - [10. 絵をリッチにするための演出](#10-絵をリッチにするための演出)
- [ハマりどころ](#ハマりどころ)
- [ファイル構成](#ファイル構成)
- [テスト・画像の再生成](#テスト画像の再生成)

---

## できること

| | |
|---|---|
| 🎚 **Lv1〜Lv9 の切り替え** | 同じ戦闘で「テキストだけ」→「全部入り」までを並べて比較 |
| 🧩 **機能ごとのオン/オフ** | チェックボックスで任意の組み合わせを試せる |
| 🐢 **スロー ×0.25 / 一時停止 / コマ送り** | 0.07 秒のフラッシュや 0.2 秒のホールドも目で追える |
| 🧱 **レイヤー分解表示** | バーが「4 枚の長方形の重ね合わせ」であることを立体的に表示 |
| 📈 **タイムライングラフ** | `fill` / `trail` / `heal_to` / `target` / `pulse` を直近 4 秒ぶんリアルタイム描画 |
| 🔬 **内部状態パネル** | `since_hit` や `low_time` などの変数をそのまま表示 |
| 🔊 **合成サウンド** | 被弾音・回復音・心音を WebAudio で生成（音声ファイルなし） |
| 🌐 **日本語 / English** | UI はワンクリックで切り替え |

![画面全体：低HP状態](docs/images/low-hp.png)

## 操作方法

| キー | 動作 |
|---|---|
| `Space` / クリック | スライムの攻撃（ダメージ量はパネルで 10/30/50/99 から選択） |
| `H` | ポーションで回復（20/60/100） |
| `D` | デモ再生（記事と同じ「30 ダメージ × 3 回」→ 回復 60） |
| `R` | リセット |
| `1`〜`9` | レベル切り替え |
| `S` | スロー ×0.25 |
| `P` / `.` | 一時停止 / 1 フレーム進める |
| `L` | レイヤー分解表示 |

URL パラメータ: `?level=4`（開始レベル）, `?lang=en`, `?demo`（開いたらすぐデモ）

---

## 9 段階の比較

レベルは累積で、Lv N は Lv N-1 までの機能をすべて含みます。

| Lv | 名前 | 追加されるもの |
|---|---|---|
| 1 | テキストのみ | `HP: 70` |
| 2 | 素のバー | `fill = hp / max_hp` を即反映 |
| 3 | スムーズドレイン | 0.5 秒のイーズアウトで減る |
| 4 | ダメージトレイル | 本体は即スナップ、淡い残像が遅れて追従 |
| 5 | シェイク＆フラッシュ | 白フラッシュ 0.07 秒 + 減衰する揺れ 0.3 秒 |
| 6 | 回復トレイル | 白いチャンクが先行し、本体が追いかける |
| 7 | 体力で色変化 | 緑 → 黄 → 赤 |
| 8 | 低HP警告 | 25% 未満で 2.5Hz の脈動（画面・音・アイコンと同期） |
| 9 | 最後のひとかけら | HP 40 未満をバーの 10% に圧縮、数字は隠す |

**被弾（Lv2 / Lv3 / Lv4 / Lv5）** — 同じ 30 ダメージでも、どれだけ「何が起きたか」が伝わるかが違います。

![Lv2〜5 の比較](docs/images/compare.gif)

**回復（Lv5 / Lv6）** — HP 10 から 60 回復。Lv6 は白いチャンクが先に伸びて「どこまで戻るか」を先に見せます。

![Lv5〜6 の比較](docs/images/compare-heal.gif)

**低HP（Lv7 / Lv8 / Lv9）** — 100 から 30 ダメージを 2 回。Lv7・Lv8 は HP 40 = バー 40%（黄）で警告なし。Lv9 は同じ HP 40 がバー 10% になり、赤＋警告が始まります。

![Lv7〜9 の比較](docs/images/compare-low.gif)

---

## 技術解説

ロジックはすべて [`js/healthbar.js`](js/healthbar.js) の `HealthBar` クラスにあり、DOM や Canvas には一切依存しません（Node でそのままテストできます）。描画側は毎フレーム `bar.advance(dt)` を呼び、出てきた値を描くだけです。

### 1. 状態は「3 つの長さ」だけ

バーの見た目は、バー幅に対する 0〜1 の 3 つの値で決まります。

| 変数 | 意味 |
|---|---|
| `fill` | 現在のHP（一番手前に描く） |
| `trail` | 被弾後に残る淡い残像。少し遅れて `fill` に追いつく |
| `heal_to` | 回復時に先に伸びる白いチャンク |

それを動かすための補助変数:

| 変数 | 意味 |
|---|---|
| `hp`, `max_hp` | 本当の HP |
| `target` | `bar_fraction(hp)`。バーが最終的に向かう長さ |
| `from` | 直前のイベント（被弾/回復）が起きた瞬間の `fill` |
| `trail_from` | 被弾した瞬間の `trail`（連続ヒット時は高い位置を保持） |
| `since_hit`, `since_heal` | 最後の被弾/回復からの経過秒。初期値は「大昔」（1e9）にしてロード直後に演出が出ないようにする |
| `low_time` | 低HP状態に入ってからの秒数（非アクティブ時は -1） |
| `pulse` | 0〜1 の脈動値。ほかのシステムが読むために公開 |

```js
damage(amount) {
  this.hp = Math.max(this.hp - amount, 0);
  this.trailFrom = this.cfg.trail ? this.trail : this.fill; // 連続ヒットでも残像は高い方を保持
  this.from = this.fill;
  this.healTo = Math.min(this.healTo, this.target);         // 回復中の被弾は白チャンクを切り戻す
  this.sinceHit = 0;
}
heal(amount) {
  this.hp = Math.min(this.hp + amount, this.cfg.maxHp);
  this.from = this.fill;
  this.healTo = this.target;                                // 白チャンクは即座に新しいHPへ
  this.sinceHeal = 0;
}
```

イベントは「時刻をリセットするだけ」で、実際の動きはすべて `advance(dt)` の中で **経過時間の関数** として計算します。だからフレームレートが変わってもタイミングが崩れず、テストも書きやすくなっています。

### 2. 描画レイヤー

バーは「奥から順に 4 つの長方形を描く」だけです。`L` キーのレイヤー分解表示で実際に見られます。

![レイヤー分解表示](docs/images/layers.png)

1. **フレーム / 空の溝** — `frame_color`（低HPで赤く脈動）と空き部分
2. **トレイル** — `0 → trail` をクリーム色 `(255,236,186)` で
3. **回復チャンク** — `0 → heal_to` を白 `(250,250,246)` で（緑のストライプが流れる）
4. **フィル** — `0 → fill` を体力色で

手前のフィルが後ろのトレイル/チャンクを隠すので、見えるのは「差分」だけになります。Unity なら Image を 3 枚重ねて `fillAmount` を動かす、Godot なら `draw_rect` を 3 回、と同じ構造でどのエンジンにも移植できます。

### 3. Lv3 スムーズドレイン / Lv4 ダメージトレイル

![スナップ / ドレイン / トレイルのタイミング](docs/images/chart-trail.svg)

```js
// fill
if (healTrail && sinceHeal < sinceHit && target >= from) {
  fill = lerp(from, target, smoothstep((sinceHeal - healDelay) / healTime)); // 回復中
} else if (smoothDrain && !trail && target < fill) {
  const u = Math.min(sinceHit / 0.5, 1);
  fill = lerp(from, target, 1 - Math.pow(1 - u, 1.4));                    // Lv3: イーズアウトで減る
} else {
  fill = target;                                                            // スナップ
}
// trail
trail = trailOn
  ? Math.max(lerp(trailFrom, fill, smoothstep((sinceHit - 0.2) / 0.25)), fill)
  : fill;
```

- **ドレイン**: `1 - (1-u)^1.4` は弱めのイーズアウト。半分の 0.25 秒時点でバーは約 81%（減少量の 6 割強）。
- **トレイル**: フィルは即スナップし、残像だけが **0.2 秒ホールド → 0.25 秒で追従**。`max(..., fill)` で残像がフィルより下に潜らないようにしています。
- **重要**: トレイルを使うときはドレインを切ります。フィルがゆっくり減ると、その後ろの残像が隠れて見えなくなるためです。
- おまけ演出として、縮んでいく残像の右端から「残り火」のパーティクルを出しています。

![被弾直後：フィルはスナップ、残像はホールド中](docs/images/trail.png)

### 4. Lv5 シェイク & フラッシュ

![シェイクの x/y 変位とフラッシュ区間](docs/images/chart-shake.svg)

```js
if (sinceHit < 0.3) {
  const d = Math.pow(1 - sinceHit / 0.3, 1.5);              // 減衰
  shakeX = 28/1160 * d * Math.cos(t * 2π * 12);             // 横 12Hz
  shakeY = 28/1160/3 * d * Math.sin(t * 2π * 9);            // 縦 9Hz（横の 1/3）
}
flashing = sinceHit < 0.07;                                 // 約 4 フレームだけフィルを白く
```

- 揺れ幅は **バー幅に対する比率**（1160px のバーで 28px）で持っているので、バーのサイズを変えても同じ印象になります。
- 横と縦で周波数を変える（12Hz / 9Hz）と、単調な往復ではなくリサージュ的な「ブルッ」とした揺れになります。
- フラッシュ中はフィルだけでなく、ハートのアイコンも白くなります。

![フラッシュ中（被弾 0.04 秒後）](docs/images/flash.png)

このデモではさらに Lv5 以降で、失った区間からバーの **破片** が飛び散り、カメラ（背景）も軽く揺れます。

### 5. Lv6 回復トレイル

![回復チャンクとフィルのタイミング](docs/images/chart-heal.svg)

- `heal()` の瞬間に `heal_to` を新しい HP まで伸ばし、白いチャンクとして先に見せます。
- フィルは **0.15 秒待ってから 0.5 秒かけて smoothstep** で追いつきます（合計 0.65 秒）。
- 毎フレーム `heal_to = max(heal_to, fill)` とするので、追いつくとチャンクは自然に消えます。
- 回復中に被弾したら `heal_to = min(heal_to, target)` で白チャンクを切り戻します（嘘の回復量を見せない）。

![回復中：白いチャンクが先行](docs/images/heal.png)

### 6. Lv7 体力で色変化

![色のランプ](docs/images/chart-color.svg)

```js
const p = fill * 100;
if (p > 50) return GREEN;
if (p > 44) return mix(GREEN, YELLOW, smoothstep((50 - p) / 6));
if (p > 25) return YELLOW;
if (p > 19) return mix(YELLOW, RED, smoothstep((25 - p) / 6));
return RED;
```

- 色は **`fill`（表示中の長さ）** から決めます。HP からではないので、ドレイン中や回復中も見た目と色が一致します。
- 境界の 6% 幅だけでブレンドし、それ以外はベタ塗り。「今は黄色ゾーン」がはっきり読めます。
- 緑→赤を直接 lerp すると中間が濁った茶色になるので、必ず黄色を経由します（図の下段が NG 例）。

### 7. Lv8 低HP警告

![pulse の波形](docs/images/chart-pulse.svg)

```js
if (lowWarning && fill < 0.25 && hp > 0) {
  lowTime = lowTime < 0 ? 0 : lowTime + dt;
  pulse = smoothstep(lowTime / 0.15) * (0.5 - 0.5 * Math.cos(lowTime * 2π * 2.5));
} else {
  lowTime = -1; pulse = 0;                 // 死亡時も必ず止める
}
```

- `0.5 - 0.5·cos` は 0 から始まる 0〜1 の波。2.5Hz なので最初のピークが 0.2 秒、以降 0.4 秒（60fps で 24 フレーム）ごと。
- 先頭に 0.15 秒のフェードインを掛けて、警告がいきなり全開にならないようにしています。
- **`pulse` を 0〜1 の値として公開する** のがポイント。このデモでは 1 つの値から以下をすべて駆動しています:
  - バーのフレーム色: `lerp(frame, (255,64,72), pulse)`
  - フィル色: `lerp(fill, (255,150,150), 0.35·pulse)`
  - フレームの赤い発光（`shadowBlur`）、ハートの拡大
  - 画面端の赤いビネット、背景の彩度低下（`globalCompositeOperation = 'saturation'`）
  - ピークを跨いだフレームで `beat` フラグ → 心音（ドクン）を再生、ハートから波紋
- 心音とピークを同じ拍に揃えると、画面を見ていなくても危険が伝わります。

![低HP：画面端の赤・彩度低下・フレームの発光](docs/images/hero.png)

### 8. Lv9 最後のひとかけら（Sliver）

![HP → バーの長さの対応](docs/images/chart-sliver.svg)

```js
barFraction(hp) {
  if (hp < 40) return hp / 40 * 0.1;            // 0〜40 HP → 0〜10%
  return 0.1 + (hp - 40) / 60 * 0.9;            // 40〜100 HP → 10〜100%
}
```

- HP の下の方をバーの細い区間に圧縮して、「あと少しで死ぬ」状態を視覚的に長く・ドラマチックに見せる手法です。
- バーが少し **嘘をつく** ので、数字を出すとバグに見えます。このデモでも Lv9 では HP の数値を `???` にしています。
- 「HP 40 = バー 10%」のため、Lv9 では HP 40 で低HP警告が始まります（Lv8 では HP 40 = バー 40% で警告なし）。
- 圧縮区間の境目（10%）はバー上に点線で示しています。

### 9. タイムライングラフで全部を見る

デモ画面の下にあるグラフは、毎フレームの `fill`（その時の体力色で描画）・`trail`・`heal_to`・`target`・`pulse` を記録して描いています。各レベルの差は、ここで見るのが一番わかりやすいです。

![タイムライングラフ（Lv8, 30×3 → 回復 60）](docs/images/graph.gif)

![タイムライングラフ静止画](docs/images/graph-hit.png)

- フィルの線が白い区間: フラッシュ中のフレーム
- 点線: `target`（バーの最終的な行き先）、破線: `heal_to`
- 下段の赤い山: `pulse`（`low_hp_at` の点線を下回ると始まる）

### 10. 絵をリッチにするための演出

すべて Canvas 2D の API だけで描いています（画像アセットなし）。

| 演出 | 実装 |
|---|---|
| 金属フレーム | 縦方向の `createLinearGradient` を 3 層（ブロンズの縁 → `frame_color` の帯 → 空の溝）。リベットは `createRadialGradient` |
| フィルの質感 | 上が明るく下が暗いグラデーション + 上部のガラス反射 + 流れる斜めストライプ + 3.2 秒ごとに走る光の帯（クリップして描画） |
| 10% ごとの目盛り / `low_hp_at` マーカー | 25% の位置に赤い三角。低HP時は脈動 |
| ハートのエンブレム | ベジェ曲線のハート。体力色で塗り、`pulse` で拡大、死亡時はヒビ |
| ダンジョン背景 | レンガ・アーチ・パース付きの床を **起動時に 1 回だけオフスクリーン Canvas に描いて** 以後は `drawImage` するだけ |
| 松明の光 | `globalCompositeOperation = 'lighter'` で放射グラデーションを加算、sin を重ねてゆらぎ |
| スライム | ベジェで作った体 + 放射グラデーション + 内部の泡 + ハイライト。攻撃は「溜め（スクワッシュ）→ 飛びかかり（ストレッチ・拡大）→ 戻り（減衰振動）」のステートマシン |
| パーティクル | 火花（速度方向に伸ばす）、衝撃リング、スライムの飛沫、バーの破片（重力・回転）、残像の残り火、回復の十字、ダメージ数字（ポップしてフェード） |
| 低HP | 彩度を落とす `saturation` 合成 + 赤いビネット。死亡時は完全にモノクロ化 |
| サウンド | WebAudio のオシレーター + ノイズバッファで合成。心音は 62Hz→40Hz の「ドッ」と 52Hz の「クン」 |
| タイミングの安定 | 実フレームの dt を 1/120 秒以下のサブステップに分割して `advance()` するので、60Hz でも 144Hz でも同じタイミング |
| 決定論的キャプチャ | 乱数をシード付き（mulberry32）にして、README の画像は毎回同じ結果で生成 |

![やられた画面](docs/images/defeated.png)

---

## ハマりどころ

- **ドレインの上にトレイル** → 遅いドレインが残像を隠す。トレイル中はフィルをスナップさせる。
- **回復中の被弾** → 白チャンクを新しい HP まで切り戻さないと「回復したように見えるのに減っている」状態になる。
- **死亡後も警告が鳴り続ける** → `hp > 0` を条件に入れて、ゲームオーバー画面で脈動させない。
- **Sliver バーに数字** → 数字とバーの長さが合わないのでバグに見える。
- **緑→赤の直接ブレンド** → 茶色になる。黄色を経由する。
- **すべての機能に「オフ」の値を持たせる** → このデモの Lv2 のように、全部オフで素のバーに戻せると比較・デバッグが楽。

## ファイル構成

```
index.html            ページ本体（GitHub Pages でそのまま動く。ビルド不要）
style.css
js/
  healthbar.js        ★ ロジック本体（DOM 非依存）。HealthBar クラス・パラメータ・色
  barRenderer.js      バー / ハート / HP 数値の描画
  scene.js            背景・松明・スライム・パーティクル・ビネット
  app.js              ロジックと描画をつなぐ。演出のトリガー、タイムライングラフ、レイヤー分解表示
  main.js             UI（ボタン・キー・言語切り替え・内部状態表示）とメインループ
  audio.js            WebAudio の合成音
  i18n.js             日本語 / 英語の文言
  util.js             シード付き乱数・描画ヘルパー
tests/
  healthbar.test.mjs  記事のチェックリストを 60fps で再現するテスト
tools/
  serve.mjs           ローカル確認用の静的サーバー
  capture.html/.js    固定 60fps でシミュレーションしてフレームを書き出すキャプチャページ
  make-media.py       ヘッドレス Chrome + Pillow で README の PNG / GIF を生成
  make-charts.mjs     healthbar.js を実際に動かして README の SVG チャートを生成
docs/images/          README 用の画像
```

## テスト・画像の再生成

```bash
node --test tests/*.test.mjs
```

記事のチェックリスト（60fps）をそのままテストにしています。例:

- 全機能オフ: 30 ダメージで 1 フレーム目に 70%
- ドレインのみ: 15 フレーム目に約 81%、30 フレーム目に 70%
- トレイル: 1 フレーム目にフィル 70%・トレイル 100%、0.45 秒でトレイル 70%
- フラッシュは最初の 4 フレーム、シェイクは 0.3 秒
- HP10 から 60 回復: チャンクは即 70%、フィルは 0.65 秒で 70%
- 色: 70% 緑 / 40% 黄 / 10% 赤
- 警告: 70%・40% でオフ、10% で 24 フレームごとにピーク、死亡で停止
- Sliver: 100→100%, 70→55%, 40→10%, 10→2.5%

ローカルで動かす / 画像を作り直す:

```bash
node tools/serve.mjs 8765
```

```bash
node tools/make-charts.mjs && node tools/make-charts.mjs en
```

```bash
python3 tools/make-media.py
```

（`make-media.py` は Google Chrome と Pillow が必要で、上のサーバーが 8765 番で動いている前提です）

## 解説記事

このリポジトリの技術をまとめた記事の原稿: [note/article.md](note/article.md)

## クレジット・ライセンス

- 手法とパラメータ: [SpriteCook blog — 9 health bar tricks for a 2D game](https://www.spritecook.ai/blog/health-bar-ui-damage-trail-low-hp-warning)
- フォント: [DotGothic16](https://fonts.google.com/specimen/DotGothic16), [M PLUS 1p](https://fonts.google.com/specimen/M+PLUS+1p)（Google Fonts）
- コード: [MIT License](LICENSE)
