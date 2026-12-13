# 全览数学 · Quanlan Math

**小学一至六年级数学练习与互动课堂。** 孩子可以直接开始练习，答错后看解析或再做同考点题；家长可以打印题卡、备份学习记录和导出学情。基础练习免费，无需注册。

[**开始练习**](https://www.yanghat.cn/?practice=1) · [官网](https://www.yanghat.cn/) · [使用指南](USAGE.md) · [更新记录](CHANGELOG.md)

当前版本：**v0.29.0**（构建 2026121304）。[查看正式发行版](https://github.com/zzqlwh/quanlan/releases/tag/v0.29.0)

## 能做什么

- **练一练**：按年级和知识点练习，使用错题本、巩固练习或自选组卷。导航共 5 个标签：首页、课堂、题库、错题本、学情。
- **看一课**：课堂有分步演示和动手操作，也可看无旁白讲解动画。有些课程附随堂练习；「AI 科学小实验」入口包含科学课、科学拓展和用模拟数据做的 AI 小实验。
- **家长工具**：打印题卡、调整设置、备份和恢复学习记录。记录默认留在当前浏览器，不会跨设备自动同步。
- **内容规模**：428 个原创知识点、1,712 道固定题，另有 52 个出题模块、18 个三年级原创知识单元。互动课堂现有 55 个数学演示、11 个科学实验。

### 教材对应范围

内容按人教版教材单元组织，但不等于所有题目都与新版课页逐一对应。四、五、六年级下册暂沿用 2012 版目录，并明确标注。没有核实到新版课页的知识点不挂入新版目录，仍可去图谱题库的「其他知识点」练习。课堂和题库使用原创题目，不以练习结果代替考试成绩。

[看首页动画演示](https://www.yanghat.cn/#video)：从凑十法到海龟搜寻，理解分类的提醒门槛和误报。画面是概念动画，不是实拍或录屏。旧宣传片仅留作历史材料，见 [许可与例外](CONTENT-LICENSE.md)。

## 离线使用与备份

- [正式发行版](https://github.com/zzqlwh/quanlan/releases/tag/v0.29.0)的源码归档带公开静态产物，不含线上讲解视频和封面。可直接打开 `site/www.yanghat.cn/app/offline.html` 单文件版。若用本地 HTTP 服务，站点根目录为 `site/www.yanghat.cn/`，练习入口为 `/?practice=1`。
- 换浏览器、设备或网址前，在「学情」里导出备份。恢复会替换本机记录，先预览再确认，不自动合并；保留手头的原始备份。参见[使用指南](USAGE.md)。

## English overview

Quanlan Math is a free, no-signup web app for elementary-school math practice in grades 1–6. It features interactive lessons, practice and review, printable worksheets, and local learning records. Materials are organized around the People's Education Press curriculum, with some older-edition units retained and not every topic mapped to a newer textbook page. [Live site](https://www.yanghat.cn/) · [Start practising](https://www.yanghat.cn/?practice=1)

## 本地开发

使用 Node.js 24 或更高版本。

```bash
npm ci
npm run dev
```

```bash
npm run check       # 类型检查 + 回归测试 + 生产构建
npm run release     # 生成 docs/ 网站目录（本地产物，不入库）与 offline.html 单文件版（单文件版另做一次构建，课堂静态内嵌；网站版课堂按需加载并进 SW 预缓存）
npm run test:smoke  # 原有冒烟 + 状态回归（先 npm run build；需要 Playwright Chromium）
npm run test:state  # 单独运行题目生命周期与 AI 竞态回归（同样先构建）
```

- `src/lib/math/`：题目、判分、存档校验和回归测试。
- `src/lib/lesson/`：互动课的计算、讲解脚本、随堂练习；`reference.ts` 是只给测试用的独立数学参考实现。
- `scripts/smoke.mjs`：浏览器冒烟测试，CI 每次运行；包含 `scripts/state-regression.mjs` 的状态回归。
- `src/store/math.ts`：练习状态、年级和结算。
- `src/components/math/`：首页、练习、错题、学情及电脑/手机自适应界面。
- `docs/`：`npm run release` 在本地生成的应用文件，已加入 `.gitignore`。提交的 `site/www.yanghat.cn/app/` 另外保留旧版带哈希的资源，用于继续响应这些资源的旧链接。
- `reports/`：验收报告。截图（`*.png`）不入库，作为 PR 附件上传。

## 测试与发布

PR 和推送到 `main` 时运行 GitHub Actions 的 `verify`、`smoke`、`site` 三项检查。GitHub 的合并、标签和发行版都**不会自动更新官网**。已验证的生产上传方式、媒体清单、函数打包、线上核对和回滚步骤统一见 [部署说明](DEPLOY.md)。

## 许可 / License

代码采用 [MIT License](LICENSE)。自2026-10-29起新发布、且作者有权授权的原创课程文字、讲解、题干模板、教学插图及宣传内容采用 [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/deed.zh-hans)，允许非商业分享和改编，须署名 yangge / 开窍、附许可链接并注明修改。收费培训、补习班、付费课程等商业使用内容需联系 hello@yanghat.cn 单独授权。具体路径、混合文件和第三方例外见 [CONTENT-LICENSE.md](CONTENT-LICENSE.md)。

产品对外名称现为「全览数学」。「全览数学」「开窍」「养习」名称、logo 和 yanghat.cn 域名不在本次许可范围内。「开窍」为历史名称，许可边界不变。以 main@17a25022（17a25022bf02997f99564820c0b9f92a25bf8bca）为界，该提交及以前按 MIT 发布的内容继续适用 MIT；之后新发布的可授权原创内容适用 CC BY-NC 4.0，继承的历史 MIT 内容不撤销原许可；第三方作品保留原许可。宣传片照片段与音轨、宣传片海报图、OG 分享图为 AI 辅助生成或来源待核实，不纳入 CC BY-NC 授权；自录产品录屏段可归原创内容。logo、favicon、灯笼均为品牌标识，不授权品牌使用。

Code is MIT-licensed. New original educational and promotional content that the author may license is CC BY-NC 4.0 from 2026-10-29; noncommercial sharing and adaptation require attribution, a license link and notice of changes. Commercial content use, including paid tutoring and courses, requires permission: hello@yanghat.cn. See CONTENT-LICENSE.md for scope and exceptions. The current product name is 全览数学. The names 全览数学, 开窍 and 养习, logos and the yanghat.cn domain are reserved. The boundary is main@17a25022 (17a25022bf02997f99564820c0b9f92a25bf8bca): that commit and earlier MIT-licensed material retain MIT permissions; new licensable original content after it is CC BY-NC 4.0. Unchanged historical content retains MIT permissions. Third-party licenses remain applicable; AI-assisted or unverified video photographs/audio, promotional posters and OG imagery are excluded. Logos, favicons and the lantern mascot are reserved brand identifiers.
