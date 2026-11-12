---
layout: home

hero:
  name: 柠檬跨境ERP
  text: 面向跨境卖家的开源 ERP
  tagline: 亚马逊、速卖通、虾皮、Lazada、TikTok Shop、Temu、eBay、Shopify、沃尔玛、Ozon、美客多，多平台多店铺的订单、刊登定价、FBA 与海外仓、头程物流、广告、平台结算与利润，和采购、仓库、财务放在一套系统里。全部源码开放，GPL-3.0 协议。
  image:
    src: /logo.svg
    alt: 柠檬跨境ERP
  actions:
    - theme: brand
      text: 快速体验
      link: /#quick-start
    - theme: alt
      text: 用户手册
      link: /manual/guide/
    - theme: alt
      text: 开发文档
      link: /dev/start/
    - theme: alt
      text: GitHub
      link: https://github.com/MakeSomeFakeNews/lemon-ecom

features:
  - title: 多平台多店铺
    details: 11 个平台的连接器统一授权、拉单、回传发货、回传库存、同步在线商品；没有接口的店铺用 Excel 导入，订单处理流程完全一致。
  - title: 订单到发货一条线
    details: 审单规则自动分仓、选物流、打标签、挂起风险订单；合并拆分包裹、批量取号打面单、扫描发货，部分发货按包裹回传平台。
  - title: FBA 与海外仓
    details: 平台仓、海外仓都是系统仓库；头程货件在途调拨、单件头程成本分摊；谷仓、万邑通、4PX 海外仓的入库、一件代发、退件、调拨与费用。
  - title: 利润算得清
    details: 结算报告回写实际佣金和配送费，仓储费按销量分摊到 SKU，拆出 VAT，广告按店铺 / SKU 扣减；订单口径与结算口径的多维利润报表。
  - title: 业财一体
    details: 平台订单出库即销售出库，库存、成本、应收、凭证自动生成；平台结算生成收款单核销店铺应收，回款到账对账并处理汇兑差额。
  - title: 开源可二次开发
    details: Spring Boot 4 + Vue 3，Gradle 多模块单向依赖；连接器 SPI、演示数据、审批流、数据权限都有公共组件和开发文档，GPL-3.0 开源。
---

<HomeShowcase />
