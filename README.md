# 知行检验 · Web 体验版

**固定网址：<https://yeto0620.github.io/zhixing-check/>**

看懂，不等于会用。点击链接，打开即用，无需安装、无需后端、无需 API Key。

![知行检验 Web 体验版预览](preview-home.png)

## 这个网页是什么

这是“知行检验”的浏览器体验版，把完整 Android 产品的**离线迁移闭环**搬到了网页：

- 4 个学科、8 个离线任务（每科主任务 + 复测）；
- 知识确认 → 任务路径 → 先预测/选依据 → 锁定揭示受力图/函数图/阶跃响应/供需曲线 → 独立检查 → 诊断 → 针对性修复 → 复测 → 条件级地图 → 本机记录；
- 任务数据与判断逻辑复用 `fixtures/offline_pack.json` 和 Android 本地确定性检查器；
- 纯静态 HTML/CSS/JS，打开不需要后端；首次打开后可安装为 PWA，并支持浏览器离线访问。

**边界说明：** 本网页不调用 AI 模型、不连接后端、不包含 OCR/PDF、编程隐藏测试、实时新材料或 Android 实时模式。完整版本是 Android 客户端 0.9.0 Beta；网页不是完整产品的替代，而是免安装的分享入口。

Android Beta 是 debug 签名的测试包，当前没有真实学生试用数据，商业模型 API 也未配置；它可以下载安装，但不应被宣传为“已证明学习有效”的产品。

- [Android Beta 0.9.0 下载（GitHub Releases）](https://github.com/yeto0620/zhixing-check/releases/latest)
- [飞书分享文案](飞书分享文案.md)

## 立即体验

1. 手机或电脑打开 <https://yeto0620.github.io/zhixing-check/>；
2. 点“开始一次知识检验”，选择“把‘光滑’改成‘有摩擦’”；
3. 确认知识卡 → 开始第一道挑战；
4. 预测填 `1.57`，依据选“合外力是拉力与摩擦力的矢量和”，锁定后提交，应看到“当前情境已验证”；
5. 想体验错误路径，可以预测填 `5.0`，依据选“合外力仍然等于拉力”，提交后查看诊断、修复和复测。

“设置”页提供本机记录清除、分享按钮、扫码打开和 Android Beta 下载入口。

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

浏览器端到端测试由 Python Playwright 运行，覆盖 8 个任务、错误路径、地图、记录、设置、离线重载和桌面渲染：

```powershell
python tests/web_e2e.py
```

最近一次结果：

- Node 引擎：8/8 任务 `secure`，8/8 错误依据、8/8 计算偏差、8/8 误区分支通过；
- Playwright：全流程、8 个任务、误区→诊断→修复→复测、地图、记录、设置、PWA 离线重载、桌面渲染通过；浏览器控制台 0 错误。

测试输出见 [tests/web_e2e_output.txt](tests/web_e2e_output.txt)。

## 文件

| 路径 | 说明 |
| --- | --- |
| `index.html` | 页面入口 |
| `styles.css` | 移动优先样式 |
| `js/app.js` | 路由、页面、持久化、交互与分享 |
| `js/engine.js` | 离线确定性验证、诊断与修复 |
| `js/solvers.js` | 物理/数学/控制/经济本地检查器 |
| `js/charts.js` | SVG 受力图、运动、函数、阶跃、供需图 |
| `data/offline_pack.json` | 4 学科 8 任务的离线数据 |
| `manifest.webmanifest` / `sw.js` | PWA 与离线缓存 |
| `icons/` | 图标、社交预览和站点二维码 |
| `tests/` | 节点引擎测试与 Playwright 端到端测试 |

## 部署

仓库根目录就是静态站点，已启用 GitHub Pages（`main` 分支根目录）。更新后通常一到两分钟生效。若浏览器曾安装过旧版 Service Worker，页面仍可离线打开；需要刷新到新版时可在浏览器中清除该站点数据，或等待下次在线加载。

## 许可

本项目代码采用 Apache License 2.0，见 [LICENSE](LICENSE)。
