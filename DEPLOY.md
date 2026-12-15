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

### 目录回归与完整媒体旅程

- `npm run test:site` 末尾调用现有目录检查 `npm run test:course-directory`。默认不读取私有视频，覆盖两档手机模拟视口、12 册目录、练习入口、错答后进入下一题、练习折叠恢复和旧记录保留；公共仓检查不冒充媒体解码验收。
- 完整成品包另执行 `SITE_DIR=<本地完整成品目录> SHOT_DIR=<本次证据目录> npm run test:course-media`。该入口先以 `WITH_MEDIA=1` 核媒体摘要和实际播放，再运行完整学习旅程（含同题订正不增加首答计数）；任一步报错即退出失败。复用 `scripts/check-course-directory.mjs` 与 `scripts/check-course-journey.mjs`，不另外复制检查器。
- 完整媒体旅程必须使用与拟发布包相同的目录，保留实际命令、退出码、原始日志、截图、源码提交、成品包摘要及完整文件清单。缺媒体、缺必检或缺报告不得标记验收通过；没有完整成品包时明确保留待验。
- 当前媒体范围以 `src/lib/lesson/videos.ts`、`scripts/film-integrity.json` 和拟发布包清单为准；下方 V5–V8 表为历史兼容条目，不是当前全部视频清单。正式生产与实体设备验收仍分别记录，发布批准条件不变。

- 讲解视频（`public/videos/*.mp4` 与封面）**不提交进 Git**，只随 Cloudflare 部署走。
- 视频备份在云盘全览数学主文件夹（与 V5–V8 交接说明 Doc 同一文件夹），丢了从云盘取。
- 进 Git 的是视频清单 `src/lib/lesson/videos.ts`、播放逻辑与版本文件。

| 公开播放文件 | SHA-256 |
| --- | --- |
| `v5-manshijinyi.mp4` | `c7f829dee3241d5e3601ccbede6e95432817959c1fb8f83fd8fe0f1121919e98` |
| `v6-fenshizhitiao-v2.mp4` | `0f89dc1ed293aa4a275bf44f6017529902c0b8476a467f9b891ff07443ecdf7e` |
| `v7-jingguoshijian.mp4` | `9c6146ed78e2ecbd58aa214db624500d6884d1d702bd492c6b25f32bea4c1928` |
| `v8-jinweijiashushushi.mp4` | `fdac423ecf1aaaf45b966dfa3c886958c7b47b1e8f2995a38f1dcb70eb55208a` |

## 两份构建清单（不要混用）

- **提交的干净清单 `site/build-manifest.json`**：由 `scripts/build-manifest.mjs` 在 `npm run release` 结束时生成，**不含视频**（源码统计走 `git ls-files` 且视频已进 `.gitignore`；产物统计排除 `app/videos/` 下的 mp4/jpg）。供 CI 核对「构建可复现」：CI 在无视频环境重建，清单必须与提交的一致，否则失败。
- **生产完整清单 `site/production-manifest.json`**：由部署脚本 `deploy_yanghat_cn.py` 在收集生产包文件时生成，**含视频**（全部文件哈希、视频文件列表、总文件数与视频数、包摘要）。只放本地（已进 `.gitignore`），**绝不提交**。供部署前核对「生产包完整」：确认 4 条视频（mp4 + 封面 jpg）都在包里、哈希与云盘备份一致，再决定是否 `--deploy`。
- 部署前核对顺序：先看提交的干净清单（CI 已绿说明构建可复现），再看生产完整清单（确认视频在包里），两者都对才部署。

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
