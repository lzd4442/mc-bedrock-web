# MinecraftBedrock Edition · 源码备份仓库

这是 **MinecraftBedrock Edition** 单文件网页游戏的**可维护源码树**，由原始 artifact 自动拆解而来。

> 原始产物只有一个 10.7 MB 的 `.html`（所有 CSS / JS / 贴图 / 音频全部 base64 内嵌），
> 一旦那份带签名的临时链接过期，代码就找不回来了。本仓库把源码抢救出来，
> 并且提供**逐字节可复现**的构建脚本。

---

## 快速开始

```bash
# 1. 从原始单文件拆出源码树
python3 tools/extract.py original.html

# 2. 重建单文件
python3 tools/build.py .

# 3. 校验重建结果与原始文件逐字节一致
python3 tools/build.py . --verify
#   ✓ 与 original.html 逐字节一致
#   dist/index.html  10,727,042 bytes  sha256=da772d0d1c283eb7…
```

`dist/index.html` 是可直接双击打开的离线单文件（无需服务器、无需联网）。

---

## 目录结构

```
mc-bedrock-web/
├── original.html            # 原始单文件 artifact（10.7 MB，未改动，作为校验基准）
├── template.html            # HTML 骨架 + 占位符（<!-- @include --> / {{asset:...}}）
├── manifest.json            # 每个被抽走块的元信息（路径、大小、sha256）
├── src/
│   ├── css/
│   │   ├── style-613.css            # 主样式（1258 行）
│   │   ├── style-905373.css         # 制作人员列表皮肤
│   │   └── style-10718260.css       # 设置界面 Ore UI 样式
│   ├── js/
│   │   ├── vendor/three.js          # three.js r160 UMD（内嵌，离线可跑）
│   │   ├── ui/ui.js                 # 制作人员名单 / 提示卡
│   │   ├── ui/player-model.js       # TOKEN:PLAYER_MODEL 3D 人物模型
│   │   ├── app.js                   # 启动计时
│   │   ├── app-1.js                 # ★ 游戏主体：地形 / 区块 / 渲染 / 交互 / 物理（2044 行）
│   │   ├── app-1-2.js               # Mojang Studios 启动画面
│   │   ├── app-1-2-3.js             # BGM 轮播 + 音效
│   │   ├── app-1-2-3-4.js           # 8-bit 中文点阵渲染
│   │   └── app-1-2-3-4-5.js         # 设置界面
│   └── assets/
│       ├── ui/      # 182 个贴图/图标（PNG / JPG）
│       ├── fonts/   # 4 个字体（OTF / WOFF2）
│       └── audio/   # 7 个音频：*.mp3（可直接播放）+ *.b64（原始文本，逐字节还原用）
├── dist/index.html         # 构建产物
└── tools/
    ├── extract.py          # 拆解脚本
    └── build.py            # 重建 + 校验脚本
```

---

## 构建是怎么做到「逐字节一致」的

原始文件里有三类东西需要从 HTML 里抽出来：

| 类别 | 原始形态 | 抽到哪 | 怎么还原 |
|---|---|---|---|
| CSS / JS | `<style>…</style>` `<script>…</script>` | `src/css` `src/js` | **保留原标签**，只把标签内部替换成占位符 `<!-- @include … -->` |
| 图片 / 图标 / 字体 | `data:image/png;base64,…` | `src/assets/ui` `src/assets/fonts` | `{{asset:path}}` → 重新编码回 data URI |
| 裸 base64（JS 字符串拼接） | `const SKIN_0 = D + 'iVBORw0…'` | `src/assets/ui/*.png` + `*.b64` | `{{rawb64:path}}` → 原样取回 base64 文本（**不带前缀**） |
| 音频 | `<script type="text/plain" id="bgm-data-0">…base64…</script>` | `src/assets/audio/*.b64` + `*.mp3` | `<!-- @audio id -->` → 原样取回 base64 文本（**含原始换行**） |

关键点：

- 音频的 base64 在原文件里是**带换行**的，拆解时保存为 `.b64` 纯文本（`newline=""`，不改动换行符），
  重建时原样贴回，所以逐字节一致。
- 三个 `.b64` 音频同时解出真实 `.mp3`，方便直接试听、也方便将来换成外部音频文件。
- JS 里还有 68 处**裸 base64 字面量**（更衣室皮肤、`SKIN_0` 之类），不是 data URI，
  单独处理成 `{{rawb64:...}}`。

---

## 游戏技术盘点

| 项目 | 实现 |
|---|---|
| 渲染 | three.js r160（UMD 内嵌） |
| 区块 | 16 × 16 × 215，海平面 y=76，渲染半径 R=3（49 chunk），每帧最多构建 2 个 chunk |
| 地形 | 柏林噪声（梯度噪声 + fBm）× 3 组固定种子 + 多生物群系；纯局部生成，不查邻块，避免递归 |
| 网格 | 手写 `BufferGeometry`（position / normal / uv / color）+ `MeshLambertMaterial{vertexColors, alphaTest:.5}` |
| 光照 | AmbientLight 0.86 + DirectionalLight 0.52，固定于 (35, 80, 20)；**阴影关闭** |
| 拾取 | 自写**体素 DDA** 射线（未使用 `THREE.Raycaster`） |
| 碰撞 | 自写 AABB 碰撞 + 重力积分 |
| 音频 | 5 首 BGM 等概率轮播 + 破坏音效 + **官方脚步声**（双 audio 轮换，连续行走不掐断） |
| 粒子 | 破坏碎屑 9 粒，取方块贴图占比最多的主色染色，重力 14、寿命 0.55 s |
| 中文 | 任意汉字按 14×14 点阵二值化后最近邻放大（8-bit 风格，不依赖字体子集） |
| 移动端 | 触屏摇杆 + 竖屏强制横屏 + 字体缩放补偿 |

---

## 尚未实现（招募中的四项）

1. **前端性能优化**：区块 LOD、视锥剔除 —— 目前是固定 R=3 全量构建，无视锥判断
2. **多人联机**：WebSocket 架构、房间同步 —— 源码中无任何网络层
3. **音效系统**：环境音、放置/拾取反馈音 —— 目前只有破坏音和脚步音
4. **移动端适配**：真机测试、触控优化 —— 只做了 UI 层适配

存档持久化同样为零：没有 `localStorage` / `indexedDB` / 存档文件，改动不落盘。

---

## 致谢与来源

- 版权来源：Mojang Studios
- 制作人员（见游戏内「制作人员名单」）：模型 HY4、模型 Cloud、李梓豆
- 本仓库的拆解、重建脚本与文档由 Claude 协助完成

Minecraft 相关商标与素材版权归 Mojang / Microsoft 所有，本项目为学习与创作用途的仿作演示。

## License

见 [LICENSE](LICENSE)。
