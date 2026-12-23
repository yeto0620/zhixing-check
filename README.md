# 知行检验 · Web 体验版

**固定网址：<https://yeto0620.github.io/zhixing-check/>**

点开就能做一道题：先猜，再看答案。

![知行检验 Web 体验版预览](preview-home.png)

## 这个网页是什么

“知行检验”的浏览器体验版，把 Android 产品里的离线练习放到网页上：

- 4 个主题、8 道离线题，每题都可以直接开始、看答案、再练一题；
- 保留受力图、函数图、阶跃响应、供需曲线、运动回放和错误解释；
- 保留“题目来源 / 学习路径 / 详细解释 / 补一下”等页面，需要时点开即可；
- 保留条件地图、本机记录和设置；支持安装为 PWA，首次打开后可离线访问；
- 纯静态 HTML/CSS/JS，打开不需要后端、不需要 API Key。

**边界说明：** 网页版不调用 AI 模型、不连接后端，也不包含 OCR/PDF/语音输入或编程隐藏测试。完整功能在 Android 版里；网页是免安装的分享入口，不是完整产品替代。

Android 1.0.0 是竞赛预览版，真实学生试用和真实手机验证尚未完成；当前没有商业模型 API 配置，本地 Qwen 只在电脑端验证过。

- [Android 下载（GitHub Releases）](https://github.com/yeto0620/zhixing-check/releases/latest)
- [飞书分享文案](飞书分享文案.md)

## 立即体验

1. 手机或电脑打开 <https://yeto0620.github.io/zhixing-check/>；
2. 点“开始练习”，或者点“把‘光滑’改成‘有摩擦’”；
3. 先猜一个加速度，选“为什么这么想”，点“看答案”；
4. 答对会看到“答对了”；答错会看到“差一点”和一句简短解释；
5. 想继续追问，点“看详细解释”，再点“看怎么补”。

“设置”页提供本机记录清除、分享按钮、扫码打开和 Android 下载入口。

## 本地预览

```powershell
python -m http.server 8090 --bind 127.0.0.1
# 打开 http://127.0.0.1:8090/
```

请通过 HTTP 访问，不要直接双击 `file://`；页面会请求 `data/offline_pack.json` 并注册 Service Worker。

## 测试

引擎逻辑（8 个任务的正向/错误依据/计算偏差/误区分支）：

```powershell
node tests/engine.test.mjs
```

浏览器端到端测试由 Python Playwright 运行，覆盖简单作答流程、8 个任务、错误路径、题目来源、学习路径、地图、记录、设置、PWA 离线重载和桌面渲染：

```powershell
python tests/web_e2e.py
```

最近一次结果：

- Node 引擎：8/8 任务 `secure`，8/8 错误依据、8/8 计算偏差、8/8 误区分支通过；
- Playwright：8 个任务、错误路径、可选页面、地图、记录、设置、PWA 离线重载、桌面渲染全部通过，浏览器控制台 0 错误。

测试输出见 [tests/web_e2e_output.txt](tests/web_e2e_output.txt)。

## 文件

| 路径 | 说明 |
| --- | --- |
| `index.html` | 页面入口 |
| `styles.css` | 移动优先的 Apple 风格样式 |
| `js/app.js` | 路由、页面、持久化、交互与分享 |
| `js/engine.js` | 离线确定性答案、解释与下一步 |
| `js/solvers.js` | 物理/数学/控制/经济本地检查器 |
| `js/charts.js` | SVG 受力图、运动、函数、阶跃、供需图 |
| `data/offline_pack.json` | 4 学科 8 题的离线数据 |
| `manifest.webmanifest` / `sw.js` | PWA 与离线缓存（v4） |
| `icons/` | 图标、社交预览和站点二维码 |
| `tests/` | 节点引擎测试与 Playwright 端到端测试 |

## 部署

仓库根目录就是静态站点，已启用 GitHub Pages（`main` 分支根目录）。更新后通常一到两分钟生效。若浏览器曾安装过旧版 Service Worker，页面会在下次在线加载后更新缓存。

## 许可

本项目代码采用 Apache License 2.0，见 [LICENSE](LICENSE)。
