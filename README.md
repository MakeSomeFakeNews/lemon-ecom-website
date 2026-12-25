# 柠檬跨境ERP 官网

柠檬跨境ERP（Lemon Ecom ERP）的官方网站，包含产品介绍、用户手册和开发文档，基于 [VitePress](https://vitepress.dev) 构建。

- 在线访问：https://makesomefakenews.github.io/lemon-ecom-website/
- 在线演示：https://ecom.dqq.me
- 柠檬跨境ERP 源码：https://github.com/MakeSomeFakeNews/lemon-ecom

## 本地预览

```bash
npm install
npm run dev       # http://localhost:5173/lemon-ecom-website/
npm run build     # 输出到 docs/.vitepress/dist
```

## 目录

```
docs
├── index.md              首页（页面主体在 .vitepress/theme/components/HomeShowcase.vue）
├── manual/<章节>/*.md     用户手册（按顶部导航的模块分章节）
├── dev/<章节>/*.md        开发文档（开始、架构设计、开发指南、部署运维）
└── public/images         截图（home 首页、manual 用户手册、dev 开发文档）
```

- 侧边栏按目录自动生成：章节目录下的 `index.md` 为章节概览，其他页面按 frontmatter 中的 `order` 排序；章节清单和顺序在 `docs/.vitepress/config.mts` 的 `MANUAL`、`DEV` 中。
- 架构图、流程图用 ```` ```mermaid ```` 代码块编写，构建时渲染；以 `├──` 开头的代码块渲染为目录树。
- 截图统一为 1440 × 900、2 倍清晰度，首页截图为 JPG，文档截图为 PNG，文档中用 `![说明](/images/...)` 引用。

推送到 `main` 分支后，GitHub Actions（`.github/workflows/deploy.yml`）自动构建并发布到 GitHub Pages。

## 许可证

文档内容与柠檬跨境ERP 一样基于 [GPL-3.0](https://github.com/MakeSomeFakeNews/lemon-ecom/blob/main/LICENSE) 协议发布。
