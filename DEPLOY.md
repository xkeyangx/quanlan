# 全览数学官网部署

本站使用 Cloudflare Pages 的 **Direct Upload（直接上传）**。生产项目是 `yanghat-cn`，正式入口是 [www.yanghat.cn](https://www.yanghat.cn/)，裸域 `yanghat.cn` 跳转到 www。GitHub 合并与发 Release 不会自动触发官网部署。本文不适用于小程序或私有核心仓。

**已验证的默认通道：**使用具备发布权限的 Cloudflare 控制台，进入该项目的部署页上传完整 ZIP。无需为了这一步另建 API 令牌或重走终端设备登录。参见 [Cloudflare 官方直传说明](https://developers.cloudflare.com/pages/get-started/direct-upload/)。

## 1. 从已验收的提交准备完整包

1. 核对候选提交、语义版本、构建号以及 GitHub Actions 的 `verify`、`smoke`、`site`。版本须在 `package.json`、`package-lock.json`、`CHANGELOG.md`、`README.md`、`USAGE.md`、`public/使用说明.txt` 一致；构建号按 YYYYMMDDNN 排。GitHub Release 对应同一提交，说明取 CHANGELOG 的本版条目。
2. 从同一 Git 提交构建。按 [README](README.md#本地开发) 安装 Node.js 和依赖，然后运行 `TOPUP_OPEN=false npm run release`。在干净提交上可用 `npm run deploy:site -- --check` 校验 Git 工作树与构建清单；这个命令只检查，不上传，不能代替完整包验收。
3. 用发布暂存目录组包，不要把临时文件提交回 Git。ZIP 根目录直接放 `site/www.yanghat.cn/` 的**内容**：`index.html`、`app/` 等，不要多包一层目录，也不要只传 `app/` 或 `docs/`。检查 `_headers`、`_redirects`、`_routes.json` 与纯 JavaScript 模块 `_worker.js` 在根目录。
4. 网页直传不会把 `site/functions/` 自动编译。先把 `/e` 与 `/api/help` 编译成单入口 `_worker.js`，余下的静态请求透传给 `env.ASSETS.fetch`；实际验证路由和兜底，**不能把 Wrangler 的 multipart 容器改名冒充 JavaScript**。
5. 从核验过的媒体原件补齐 `app/videos/` 的正片、封面和本版规定的旧链兼容件。用发布包完整摘要逐个对照，缺一件就不发布。v0.29.0 为 17 条课程、1 条首页宣传片、4 条旧链兼容片及各自封面。不要把兼容件当成新增课程。

### 两份清单

- **Git 构建清单** `site/build-manifest.json`：随仓库提交，不含视频和封面。供 CI 确认可重建。
- **完整生产包清单**：单独存放，不提交；含静态站点、媒体、Worker 和特殊配置文件的文件名与校验值。核对的必须是最终选中的 ZIP，而不是旧构建目录。

### 媒体和旧链

影片与封面不提交到公开仓，只随经过核验的官网包发布。查看本版媒体清单，下面四个摘要仅为旧发布记录，不代替当前清单，也不能只凭同名文件替换。

| 公开播放文件 | SHA-256 |
| --- | --- |
| `v5-manshijinyi.mp4` | `c7f829dee3241d5e3601ccbede6e95432817959c1fb8f83fd8fe0f1121919e98` |
| `v6-fenshizhitiao-v2.mp4` | `0f89dc1ed293aa4a275bf44f6017529902c0b8476a467f9b891ff07443ecdf7e` |
| `v7-jingguoshijian.mp4` | `9c6146ed78e2ecbd58aa214db624500d6884d1d702bd492c6b25f32bea4c1928` |
| `v8-jinweijiashushushi.mp4` | `fdac423ecf1aaaf45b966dfa3c886958c7b47b1e8f2995a38f1dcb70eb55208a` |

## 2. 在 Cloudflare 控制台上传部署

1. 从 Cloudflare 生产部署页读出当前成功部署号，确认两个正式域名所属项目，记下原部署作为回滚点。按本次授权执行预览或正式发布，不能把本次跳过真机或预览的决定沿用到后续版本。
2. 打开 `yanghat-cn` 的部署页，选正确的生产或预览方式，上传完整 ZIP。核对文件数和根目录 Worker、路由、头、重定向配置是否在场。出现平台要求的审批时按提示处理；审批超时先查是否已经部署，不重复提交。
3. **上传完成不等于上线。** 核对正确环境后只提交一次，再等部署成功并记录新部署号。不要改支付、数据库绑定、权限或项目配置来解决上传问题。
4. 控制台直传没有 Git 提交号输入项。以 GitHub 最终提交、构建清单与 Cloudflare 部署文件摘要证明内容一致，并记录部署号；不能把文件匹配误报为平台写入了 SHA。

## 3. 线上核对与回滚

- 读取 `www.yanghat.cn` 和裸域入口的 [使用说明](https://www.yanghat.cn/app/使用说明.txt)，确认版本与构建号；核对首页、练习、课堂、静态资源、充值关闭和裸域跳转。
- 检查 `/e` 与 `/api/help` 正常：在 www 发合法 FAQ 测试，可用只读或既定测试样例；对裸域直接 POST 后客户端若自动把 301 改成 GET，不能据此判断客服故障。核实视频范围请求和实际播放，注明哪些是真机、浏览器或只检字节。
- 记录 GitHub 提交与 Release、Actions、部署号、实测结果和回滚点。若出现影响使用的回归，按授权回退到本次记录的上一成功部署；确认域名和版本已恢复。不强制改写 Git 历史。

## 已知避坑

- 设备码网页显示授权成功，不代表云端终端收到回传。当前入口可用时不让用户重复扫码，也不在聊天、配置文件或仓库中放入凭证。
- 本次连接器请求单次约 4 MiB，而 Pages 资产接口要发送完整文件。不要用该通道重试超限原片、拆视频或省略 Worker。控制台 ZIP 上传已实测可用。
