# 全览数学部署说明（DEPLOY.md）

本文档说明全览数学（quanlan）网站 `https://www.yanghat.cn` 的部署方法。

## 部署方式：Direct Upload（不用 wrangler）

- 走 `~/workspace/kaiqiao-study/deploy_yanghat_cn.py`（仿彩票站 `deploy_pages.py`），用 Cloudflare Pages Direct Upload 协议。
- **不用 wrangler**：wrangler 未装；仓库自带的 `deploy-site.mjs` 因缺 `CLOUDFLARE_API_TOKEN` 走不通，不要用它。
- 部署脚本默认是 CHECK-ONLY（只核对，不上传、不建部署）；加 `--deploy` 才真正部署。

## 部署流程

1. 系统连接器取 upload-token（JWT，只走管道、不落盘、不进聊天）。
2. `check-missing`：核对哪些文件哈希 Cloudflare 还没有。
3. `upload`：分批上传缺失的文件。
4. `upsert-hashes`：注册全部文件哈希。
5. 系统连接器 FormData 建部署（multipart manifest + 特殊文件 + `_worker.js`）。

## 先预览、再生产

- **先发预览分支验一遍**（静态页、`/e`、`/api/help`、`/练习` 301、安全头），再发 main。
- 预览用 `--deploy --branch <分支名>`；生产用 main。
- 部署会弹审批卡，等杨哥点卡；**卡超时不要擅自重跑**。
- 部署完逐条复核：首页、`/app/`、4 条 `/app/videos/` 都返回 200；「看讲解」能播；页面版本号是当前版本。

## 视频文件不进 Git

- 讲解视频（`public/videos/*.mp4` 与封面）**不提交进 Git**，只随 Cloudflare 部署走。
- 视频备份在云盘全览数学主文件夹（与 V5–V8 交接说明 Doc 同一文件夹），丢了从云盘取。
- 进 Git 的是视频清单 `src/lib/lesson/videos.ts`、播放逻辑与版本文件。

## 函数打包成单文件 `_worker.js`

- Pages Functions（`site/functions/`：`/e` 与 `/api/help`）不能走 `functions/` 目录部署。
- 部署前先用 esbuild 把 `workers/*` 打包成单文件 `_worker.js`（入口 `kaiqiao-worker-entry.js`，路由 `/e` 与 `/api/help`、其余 `env.ASSETS.fetch`），作 `_worker.js` part 发（Advanced Mode）。
- 特殊文件 `_headers`、`_redirects`、`_routes.json` 作部署文件 part 发（不哈希）。

## blake3 部署前先重装

- 文件哈希用 BLAKE3，依赖系统 pip 装的 `blake3` 包。
- **虚拟机换代会丢 blake3，部署前先重装**：`pip install --break-system-packages blake3==1.0.11`。

## 版本与发布

- 版本号五处对齐：`package.json`、CHANGELOG「未发布」节、`USAGE.md` 首行、README 当前版本、`public/使用说明.txt` 首行。
- 发版流程：合进 main → 打 tag（`vX.Y.Z`）→ 发 GitHub Release（发行说明取 CHANGELOG.md 对应版本的整段）。
- 合并到 main、部署上线前，须杨哥点头。
