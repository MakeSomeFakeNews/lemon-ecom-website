import { defineConfig, type DefaultTheme } from 'vitepress'
import fs from 'node:fs'
import path from 'node:path'
import { fileTree } from './fileTree'
import { withMermaid } from 'vitepress-plugin-mermaid'

const DOCS = path.resolve(__dirname, '..')
const BASE = '/lemon-ecom-website/'
const REPO = 'https://github.com/MakeSomeFakeNews/lemon-ecom'
const SITE = 'https://makesomefakenews.github.io/lemon-ecom-website/'

/** 用户手册各章节：目录 → 标题，顺序即侧边栏顺序 */
const MANUAL: [string, string][] = [
  ['guide', '入门'],
  ['product', '商品管理'],
  ['order', '订单管理'],
  ['ops', '运营管理'],
  ['logistics', '物流管理'],
  ['scm', '供应链'],
  ['wms', '仓库管理'],
  ['fin', '财务管理'],
  ['ai', '智能（AI）'],
  ['workflow', '流程中心'],
  ['miniapp', '微信小程序'],
  ['system', '系统管理'],
  ['monitor', '系统监控'],
  ['faq', '常见问题']
]

/** 开发文档各章节 */
const DEV: [string, string][] = [
  ['start', '开始'],
  ['architecture', '架构设计'],
  ['guide', '开发指南'],
  ['deploy', '部署运维']
]

/** 读取页面 frontmatter 的 order / title（没有 title 时取一级标题） */
function pageMeta(file: string) {
  const src = fs.readFileSync(file, 'utf-8')
  const fm = src.match(/^---\n([\s\S]*?)\n---/)
  const get = (k: string) => fm?.[1].match(new RegExp(`^${k}:\\s*(.+)$`, 'm'))?.[1].trim().replace(/^['"]|['"]$/g, '')
  const h1 = src.match(/^#\s+(.+)$/m)?.[1].trim()
  return { order: Number(get('order') ?? 999), title: get('title') ?? h1 ?? path.basename(file, '.md') }
}

/** 按目录生成一个侧边栏分组：index.md 排第一，其余按 frontmatter order 排序 */
function group(root: string, dir: string, text: string, collapsed: boolean): DefaultTheme.SidebarItem | null {
  const abs = path.join(DOCS, root, dir)
  if (!fs.existsSync(abs)) return null
  const items = fs.readdirSync(abs)
    .filter((f) => f.endsWith('.md'))
    .map((f) => ({ f, ...pageMeta(path.join(abs, f)) }))
    .sort((a, b) => (a.f === 'index.md' ? -1 : b.f === 'index.md' ? 1 : a.order - b.order))
    .map(({ f, title }) => ({ text: f === 'index.md' && title === text ? '概述' : title, link: `/${root}/${dir}/${f === 'index.md' ? '' : f.replace(/\.md$/, '')}` }))
  return { text, items, collapsed }
}

const sidebarOf = (root: string, sections: [string, string][]) =>
  sections.map(([dir, text], i) => group(root, dir, text, i > 0)).filter((g): g is DefaultTheme.SidebarItem => !!g)

// withMermaid：文档中的 ```mermaid 代码块渲染为流程图（只在用到的页面加载 mermaid）
export default withMermaid(defineConfig({
  lang: 'zh-CN',
  title: '柠檬跨境ERP',
  description: '柠檬跨境ERP（Lemon Ecom ERP）面向跨境电商卖家的开源 ERP：亚马逊、速卖通、虾皮、Lazada、TikTok Shop、Temu、eBay、Shopify、沃尔玛、Ozon、美客多、野莓多平台多店铺，订单、刊登定价、FBA 与海外仓、头程物流、广告、平台结算与利润分析，和采购、仓库、财务一体化，Spring Boot + Vue 3，GPL-3.0 开源',
  base: BASE,
  cleanUrls: true,
  sitemap: { hostname: SITE },
  lastUpdated: true,
  head: [
    ['link', { rel: 'icon', href: `${BASE}logo.svg` }],
    ['meta', { name: 'keywords', content: '柠檬跨境ERP,Lemon Ecom ERP,跨境电商ERP,开源跨境ERP,电商ERP,亚马逊ERP,Amazon ERP,FBA,海外仓,头程物流,虾皮,Shopee,Lazada,TikTok Shop,Temu,速卖通,eBay,Shopify,沃尔玛,Walmart,Ozon,美客多,Mercado Libre,野莓,Wildberries,刊登,自动调价,广告管理,利润分析,平台结算,多店铺,订单管理,1688采购,Spring Boot,Vue3,open source ecommerce ERP' }],
    ['meta', { property: 'og:type', content: 'website' }],
    ['meta', { property: 'og:site_name', content: '柠檬跨境ERP' }],
    ['meta', { property: 'og:title', content: '柠檬跨境ERP - 面向跨境电商卖家的开源 ERP' }],
    ['meta', { property: 'og:description', content: '12 个平台多店铺的订单、刊登定价、FBA 与海外仓、头程物流、广告、平台结算与利润分析，和采购、仓库、财务放在一套系统里。全部源码开放，GPL-3.0 协议。' }],
    ['meta', { property: 'og:image', content: `${SITE}images/home/dashboard.jpg` }]
  ],
  markdown: { image: { lazyLoading: true }, config: (md) => fileTree(md) },
  themeConfig: {
    logo: '/logo.svg',
    nav: [
      { text: '首页', link: '/' },
      { text: '在线演示', link: 'https://ecom.dqq.me' },
      { text: '用户手册', link: '/manual/guide/', activeMatch: '^/manual/' },
      { text: '开发文档', link: '/dev/start/', activeMatch: '^/dev/' },
      { text: '源码', link: REPO },
      { text: '联系我们', link: '/#contact' }
    ],
    sidebar: {
      '/manual/': sidebarOf('manual', MANUAL),
      '/dev/': sidebarOf('dev', DEV)
    },
    socialLinks: [{ icon: 'github', link: REPO }],
    outline: { level: [2, 3], label: '本页目录' },
    search: {
      provider: 'local',
      options: {
        translations: {
          button: { buttonText: '搜索', buttonAriaLabel: '搜索' },
          modal: {
            noResultsText: '没有找到相关结果',
            resetButtonTitle: '清除查询',
            footer: { selectText: '选择', navigateText: '切换', closeText: '关闭' }
          }
        }
      }
    },
    editLink: { pattern: 'https://github.com/MakeSomeFakeNews/lemon-ecom-website/edit/main/docs/:path', text: '在 GitHub 上编辑此页' },
    lastUpdated: { text: '最后更新' },
    docFooter: { prev: '上一页', next: '下一页' },
    darkModeSwitchLabel: '外观',
    lightModeSwitchTitle: '切换到浅色模式',
    darkModeSwitchTitle: '切换到深色模式',
    sidebarMenuLabel: '菜单',
    returnToTopLabel: '回到顶部',
    notFound: { title: '页面不存在', quote: '你访问的页面不存在或已被移动。', linkText: '返回首页' },
    footer: {
      message: '面向跨境电商卖家的开源 ERP · 基于 GPL-3.0 协议<br />联系我们：电话 17701123202 · 微信 ZHZYM23 · 邮箱 <a href="mailto:zmissu@163.com">zmissu@163.com</a>',
      copyright: 'Copyright © 2026 柠檬跨境ERP'
    }
  },
  // 字体与页面一致，否则测量的文字宽度与实际不符，节点中的文字会被截掉；换行在图中用 <br/> 控制
  mermaid: {
    fontFamily: '-apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif',
    flowchart: { htmlLabels: true, curve: 'basis', wrappingWidth: 480, padding: 12, nodeSpacing: 36, rankSpacing: 48 }
  }
}))
