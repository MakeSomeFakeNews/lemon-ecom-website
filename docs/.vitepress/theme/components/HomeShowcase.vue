<script setup lang="ts">
import { ref, computed } from 'vue'
import { withBase } from 'vitepress'

const REPO = 'https://github.com/MakeSomeFakeNews/lemon-ecom'

const STATS = [
  { value: '11', label: '个电商平台连接器' },
  { value: '3 + 3', label: '海外仓 / 物流商对接' },
  { value: '19 × 12', label: '自动化触发事件 × 动作' },
  { value: '0 元', label: '不限店铺、账号与订单量' }
]

const PAINS = [
  ['店铺开了十几个，每天在各平台后台来回切换？', '12 个平台统一授权、自动拉单、回传发货和库存；审单规则自动分仓、选物流、打标签、挂起风险订单，批量打单、扫描发货'],
  ['流水在涨，却不知道到底赚没赚钱？', '结算报告回写真实佣金和配送费，仓储费、广告费、头程、VAT 分摊到订单和 SKU；订单口径与结算口径两套利润报表'],
  ['FBA 一断货排名就掉，一压货仓储费就涨？', '按加权日均销量与在途库存算补货建议；FBA 库存健康展示超龄、冗余库存和预估仓储费，头程到货自动入平台仓'],
  ['广告越投越多，ACoS 一直降不下来？', 'Amazon Ads 按活动、搜索词、SKU 拆到 TACOS；广告规则自动调竞价、预算、否词，分时策略按时段调价'],
  ['月底对账要一周，回款和应收对不上？', '订单出库即生成成本和应收，结算生成收款单核销应收，PingPong、连连、Payoneer 到账流水自动匹配并处理汇兑差额'],
  ['重复工作太多，人一直盯着后台？', '自动化规则中心内置差评建工单、断货生成采购计划、亏损订单挂起、ACOS 过高暂停活动等模板；AI 运营日报每天推送']
]

const MODULES = [
  {
    key: 'listing', name: '商品', image: 'listing', link: '/manual/product/',
    title: '平台 SKU 与本地商品解耦',
    points: ['在线商品按「店铺 + 平台 SKU」管理，映射本地物料与多件装数量，支持组合商品与 SPU / 变体视图', 'SKU 配对：未配对的平台 SKU 按编码、前后缀、标题推荐物料，一键确认，或 Excel 批量导入', '订单只记平台 SKU，出库时才换成物料，映射改错可重新匹配异常订单', 'FNSKU 标签打印；亚马逊透明计划：导入透明码、按数量分配打印、余量预警']
  },
  {
    key: 'publish', name: '刊登定价', image: 'publish', link: '/manual/product/',
    title: '一次刊登到多个店铺，价格自动跟上',
    points: ['刊登中心：一份草稿按店铺拆成可单独修改的刊登内容，接口选类目、加载属性，后台队列发布并显示平台返回的错误', '刊登模板、价格模板（落地成本、佣金、目标利润率推算售价，尾数取整）', '批量改价 / 改库存先预览利润率再推送，全部写入改价记录', '自动调价：跟随最低价、购物车价、目标利润率、按库存与销量，底价与最高价保护；竞品价格快照', '亚马逊 A+ 页面：编辑模块、上传图片、校验、关联 ASIN 并提交审核']
  },
  {
    key: 'order', name: '订单', image: 'order', link: '/manual/order/',
    title: '多平台订单统一处理',
    points: ['定时从平台拉单或 Excel 导入，按状态分页签：待审核、缺货、待打单、待发货、已发货、异常 / 挂起', '订单规则按店铺、国家、SKU、金额、重量、利润率自动指定发货仓、物流渠道、标签，或挂起人工审核', '合并 / 拆分包裹、批量申请运单号、合并打印面单与拣货单、扫描发货，发货后自动回传平台', '地址校验、偏远地区、买家黑名单、手工单与补发单、物流轨迹与超时预警；退货退款、售后工单、买家消息与评价']
  },
  {
    key: 'ad', name: '广告', image: 'ad', link: '/manual/ops/',
    title: '广告数据、结构与自动优化',
    points: ['Amazon Ads（SP / SB / SD）OAuth 授权，同步活动、广告组、投放与报告；其他平台导入广告报告', '概览、活动层级报表、搜索词、SKU 维度 ACOS 与 TACOS，环比与同比', '广告规则：按花费、ACOS、ROAS、CTR 等条件调整竞价、预算、暂停启用或只提醒', '分时调价按店铺时区的星期 × 小时系数调整竞价；零转化搜索词一键否定']
  },
  {
    key: 'profit', name: '数据分析', image: 'profit', link: '/manual/ops/',
    title: '每个订单、每个 SKU 的利润都算得出来',
    points: ['电商看板：今日 / 昨日 / 本月指标与环比同比、实时销量、待办与预警、店铺排行与平台占比', '多维利润报表：按店铺、平台、站点、SKU、SPU、物料、负责人、国家、月份，订单口径与结算口径', '销量统计、销量预测（多种方法回测择优、排除断货日、促销节假日系数）', '商品分析：ABC、动销与滞销、库龄；流量转化：访客、转化率、购买按钮赢得率', 'ASIN 监控、促销管理、运营目标与运营绩效']
  },
  {
    key: 'fba', name: '头程与 FBA', image: 'fba', link: '/manual/logistics/',
    title: '头程在途、平台仓库存不是黑盒',
    points: ['FBA 入库计划：不用去卖家后台，按向导完成建计划、装箱、分仓、运输，生成头程货件', '头程货件就是一张在途调拨单，费用按数量、重量、体积或货值分摊，按先进先出的批次计入 FBA 订单成本', '货代询价：发链接给货代在线报价，比价选定后写回运费；报关单据、商业发票、出口退税测算', '多渠道配送：其他平台的订单用 FBA 库存发货，取到运单号后自动回传', 'FBA 库存健康（超龄、冗余、仓储费预估）、移除订单、FBA 索赔、FBA 费用核查，平台仓库存与系统库存比对']
  },
  {
    key: 'owh', name: '海外仓', image: 'owh', link: '/manual/logistics/',
    title: '对接第三方海外仓，库存和费用都入账',
    points: ['谷仓、万邑通、4PX 海外仓：账号授权、仓库映射、SKU 映射', '头程到海外仓的入库单（ASN 按箱推送），按实收收货并记录收货差异', '一件代发：订单指定海外仓发货后推送出库，拿到运单号自动发货并回传平台', '退件质检、海外仓之间调拨、库存同步与差异调整；操作费、尾程运费计入订单，仓租分摊到 SKU']
  },
  {
    key: 'replenish', name: '采购补货', image: 'replenish', link: '/manual/scm/',
    title: '按销量算补货，一键生成采购',
    points: ['补货建议分平台仓补货与本地仓采购：7 / 14 / 30 / 60 天加权日均、可售天数、紧急 / 预警', '采购计划按供应商拆单生成采购订单，采购入库、退货自动更新库存并生成应付', '1688 采购：关联货源、同步价格库存与调价提醒、从采购订单一键下单、跟踪物流', '批发销售、往来单位（供应商与物流公司、客户、资料合并）与进销存报表']
  },
  {
    key: 'devboard', name: '产品开发', image: 'devboard', link: '/manual/product/',
    title: '从选品调研到生成商品',
    points: ['开发项目记录竞品、目标售价、预估采购价、样品与评估结论', '开发看板按状态拖拽流转，提交审批（可接入流程中心），通过后自动生成本地商品', '利润试算：佣金、FBA 配送费估算、头程、VAT、广告与退货损失，正算利润与反算售价', '多平台、多站点方案对比，内置常见平台佣金费率']
  },
  {
    key: 'stock', name: '仓库', image: 'stock', link: '/manual/wms/',
    title: '本地仓、平台仓、海外仓一套库存',
    points: ['入库、出库、调拨（含在途）、盘点、组装拆卸，确认后实时更新库存与移动加权成本', '批次与序列号追踪、库存冻结、收发存汇总、库存流水、经营历史', '多规格物料、辅助单位与条码、库位与上架推荐', '手机 / PDA 与微信小程序扫码收货、上架、盘点']
  },
  {
    key: 'settlement', name: '财务', image: 'settlement', link: '/manual/fin/',
    title: '平台结算、回款与总账打通',
    points: ['亚马逊结算报告自动拉取，其他平台导入；费用映射识别平台原始类型，实际佣金、配送费、退款回写订单并重算利润', '生成收款单核销店铺应收，平台费用按类型记入对应科目；回款对账匹配 PingPong、连连、Payoneer 等到账流水', '税务：VAT / GST / 销售税税率、订单税额拆分、VAT 汇总；VAT 发票按订单开具，亚马逊欧洲站可直接上传', '凭证、账簿、三大报表、应收应付、资金费用、固定资产、成本核算、预算与期末调汇']
  },
  {
    key: 'channel', name: '渠道接入', image: 'channel', link: '/manual/ops/',
    title: '店铺授权与同步状态一目了然',
    points: ['平台店铺按连接器声明动态生成授权表单，OAuth 平台一键跳转授权，授权信息加密保存且只写不读', '拉取订单、回传发货、回传库存、同步在线商品、令牌维护都有定时任务与同步日志，发货回传失败自动重试', '亚马逊消息通知：订单、报价、库存、报告变化每分钟收取，不必等定时同步', '渠道接入页按平台列出各店铺的授权状态、各能力最近一次结果与 24 小时失败次数', '店铺授权：运营只看到自己负责和被授权的店铺']
  },
  {
    key: 'ai', name: 'AI 与自动化', image: 'ai', link: '/manual/ai/',
    title: '接入国产大模型的智能助手',
    points: ['AI 问数：「上个月哪个店铺利润最高」「哪些 SKU 需要紧急补货」，内置利润下滑归因、广告、退货差评、断货风险等电商数据工具，在提问人的权限范围内回答', 'AI 运营日报每天自动生成，推送到钉钉、企业微信、飞书；AI 写 Listing 并检查违禁词，买家消息与评价回复的草拟与翻译', '自动化规则中心：19 种触发事件 + 条件 + 12 种动作（通知、Webhook、挂起订单、改价、生成采购计划或工单、暂停广告等），试运行、执行日志与规则模板', '支持 DeepSeek、通义千问、智谱 GLM、Kimi、豆包等 OpenAI 兼容服务，按租户配置与限额']
  },
  {
    key: 'workflow', name: '审批流', image: 'workflow', link: '/manual/workflow/',
    title: '仿钉钉的可视化流程设计器',
    points: ['审批人、抄送、条件分支、并行分支，依次审批、会签、或签', '采购订单、出入库、凭证、付款、报销、头程货件、开发项目等一键接入审批', '同意、拒绝、转交、撤回，审批记录与进度图', '待办推送到钉钉、企业微信、飞书和微信小程序']
  }
]

const PLATFORM_GROUPS = [
  {
    title: '电商平台',
    desc: '授权、拉取订单、回传发货、回传库存、同步在线商品、刊登与改价',
    items: ['亚马逊 Amazon', '速卖通 AliExpress', '虾皮 Shopee', 'Lazada', 'TikTok Shop', 'Temu', 'eBay', 'Shopify', '沃尔玛 Walmart', 'Ozon', '美客多 Mercado Libre（含跨境店铺）', '野莓 Wildberries']
  },
  { title: '海外仓', desc: '入库、一件代发、退件、调拨、库存与费用同步', items: ['谷仓', '万邑通 WINIT', '4PX 海外仓'] },
  { title: '物流商', desc: '下单取号、面单、取消、轨迹', items: ['4PX 递四方', '云途 YunExpress', '17TRACK（轨迹）'] },
  { title: '广告与采购', desc: '广告结构、报告、竞价预算；1688 货源与下单', items: ['Amazon Ads（SP / SB / SD）', '1688 开放平台'] },
  { title: '收款与协同', desc: '回款流水对账、消息与登录', items: ['PingPong', '连连', 'Payoneer', '万里汇', '空中云汇', '钉钉', '企业微信', '飞书', '微信小程序'] },
  { title: '大模型', desc: 'AI 问数、草拟回复、智能录入与报告', items: ['DeepSeek', '通义千问', '智谱 GLM', 'Kimi', '豆包'] }
]

const ADVANTAGES = [
  ['按卖家的流程设计', '店铺 → 在线商品 → 订单 → 打单发货 → 售后 → 结算回款 → 利润分析，每一步都和库存、应收、成本联动'],
  ['利润口径清楚', '出库时按佣金率估算，结算后用实际费用覆盖；FBA 订单计头程成本，自发货计尾程运费，广告与仓储费分摊到 SKU'],
  ['库存只有一套', '本地仓、FBA 平台仓、海外仓都是系统仓库，头程是在途调拨，盘盈盘亏、成本、凭证都走同一套机制'],
  ['业财一体', '出库生成销售出库与应收，结算生成收款核销，采购入库生成应付，多币种按月汇率折算本位币'],
  ['接口可扩展', '渠道、承运商、海外仓、广告、刊登各有独立的连接器 SPI，新增平台只需实现一个 Bean，页面不用改'],
  ['拿来就能用', 'bootTestRun 或 Docker 启动后自动生成一个跨境卖家的完整演示数据：10 个店铺、40 个商品、120 天订单'],
  ['团队协作', '店铺数据权限按负责人与授权隔离，内置电商运营、采购、仓库、会计、出纳、总经理角色，运营目标与绩效'],
  ['可以做成 SaaS', '内置多租户、租户套餐和行业模板（跨境电商卖家、国内电商卖家、商贸批发），服务商可直接对外提供服务'],
  ['安全可靠', '店铺与海外仓授权 AES-256-GCM 加密、只写不读，三级权限与数据权限，操作日志脱敏，审批留痕'],
  ['多端协同', '电脑浏览器处理全部业务；微信小程序看经营数据、审核订单、扫描发货、签收货件、处理退货，还能审批、查库存价格、快速开单；手机 / PDA 扫码收货、上架、盘点']
]

const AUDIENCE = [
  ['跨境电商卖家', '一台服务器部署，免费管理全部店铺，省下每月的 ERP 订阅费；多平台多站点店铺、订单与发货、FBA / 海外仓与头程、结算与利润、广告、补货与 1688 采购，一套闭环'],
  ['国内电商卖家', '店铺与订单、SKU 映射、仓库发货、退货退款、结算与利润，按「国内电商卖家」模板只开通需要的功能'],
  ['软件服务商', '可二次开发的电商 ERP 底座，按 GPL-3.0 开源交付，或用多租户做成 SaaS 服务'],
  ['开发者、学生', '完整的企业级 Java 项目：多模块架构、第三方平台 OAuth 与签名、连接器 SPI、工作流、AI 集成、Docker 部署']
]

const STACK = ['Java 17', 'Spring Boot 4.1', 'Spring Security + JWT', 'MyBatis-Plus 3.5', 'Flowable 8', 'JasperReports 7', 'MySQL 8', 'Redis', 'Vue 3.5', 'Vite 7', 'Ant Design Vue 4', 'Pinia', 'ECharts 5', 'vue-i18n', 'uni-app', 'Docker']

const active = ref(MODULES[0].key)
const current = computed(() => MODULES.find((m) => m.key === active.value)!)
const img = (name: string) => withBase(`/images/home/${name}.jpg`)
</script>

<template>
  <div class="home">
    <section class="shot-hero">
      <div class="browser">
        <div class="bar"><i /><i /><i /></div>
        <img :src="img('dashboard')" alt="柠檬跨境ERP 电商看板" />
      </div>
    </section>

    <section class="stats">
      <div v-for="s in STATS" :key="s.label" class="stat">
        <div class="value">{{ s.value }}</div>
        <div class="label">{{ s.label }}</div>
      </div>
    </section>

    <section class="block">
      <h2>卖家的难题，我们这样解决</h2>
      <p class="sub">从订单、利润、库存、广告到财务对账，把每天最耗时的事交给系统</p>
      <div class="pain">
        <div v-for="p in PAINS" :key="p[0]" class="pain-item">
          <h4>{{ p[0] }}</h4>
          <p>{{ p[1] }}</p>
        </div>
      </div>
    </section>

    <section class="block">
      <h2>为什么选择柠檬跨境ERP</h2>
      <p class="sub">不是在进销存上贴一层「电商订单」，而是按跨境卖家的实际流程设计，每一步都和库存、成本、财务联动</p>
      <div class="adv">
        <div v-for="(a, i) in ADVANTAGES" :key="a[0]" class="adv-item">
          <span class="no">{{ String(i + 1).padStart(2, '0') }}</span>
          <h4>{{ a[0] }}</h4>
          <p>{{ a[1] }}</p>
        </div>
      </div>
    </section>

    <section class="block">
      <h2>覆盖跨境电商经营全流程</h2>
      <p class="sub">商品、刊登、订单、广告、物流、海外仓、采购、仓库、财务，以下截图均来自自带演示数据的真实系统</p>
      <div class="tabs">
        <button v-for="m in MODULES" :key="m.key" :class="{ on: m.key === active }" @click="active = m.key">{{ m.name }}</button>
      </div>
      <div class="module">
        <div class="desc">
          <h3>{{ current.title }}</h3>
          <ul>
            <li v-for="p in current.points" :key="p">{{ p }}</li>
          </ul>
          <a class="more" :href="withBase(current.link)">查看用户手册 →</a>
        </div>
        <div class="pic">
          <img :src="img(current.image)" :alt="current.title" />
        </div>
      </div>
    </section>

    <section id="platforms" class="block">
      <h2>平台与第三方对接</h2>
      <p class="sub">每类对接都是独立的连接器，授权信息加密保存；没有接口的平台也可以用 Excel 导入订单、结算、广告和库存报告</p>
      <div class="plat">
        <div v-for="g in PLATFORM_GROUPS" :key="g.title" class="plat-item">
          <h4>{{ g.title }}</h4>
          <p>{{ g.desc }}</p>
          <div class="chips"><span v-for="t in g.items" :key="t">{{ t }}</span></div>
        </div>
      </div>
      <p class="note">各连接器按平台官方公开文档实现，并用本地模拟服务测试了签名、授权、分页和报文；正式接入前请用自己的开发者账号联调，见 <a :href="withBase('/dev/architecture/connector')">连接器设计</a>。</p>
    </section>

    <section class="block">
      <h2>适合谁使用</h2>
      <p class="sub">从刚起步的跨境团队到为多家卖家服务的软件公司</p>
      <div class="aud">
        <div v-for="a in AUDIENCE" :key="a[0]" class="aud-item"><h4>{{ a[0] }}</h4><p>{{ a[1] }}</p></div>
      </div>
    </section>

    <section class="block">
      <h2>舒适的使用体验</h2>
      <p class="sub">顶部模块导航、多标签页、全局菜单搜索，四种布局，支持深色模式和中英文界面切换</p>
      <div class="browser dark-shot">
        <div class="bar"><i /><i /><i /></div>
        <img :src="img('dashboard-dark')" alt="深色模式" />
      </div>
    </section>

    <section class="block">
      <h2>主流技术栈</h2>
      <p class="sub">前后端分离，Gradle 多模块、单向依赖，代码结构清晰，便于二次开发</p>
      <div class="stack">
        <span v-for="t in STACK" :key="t">{{ t }}</span>
      </div>
    </section>

    <section id="open-source" class="block">
      <h2>GPL-3.0 开源</h2>
      <p class="sub">文档和截图中看到的全部功能，都在 GitHub 上完整开源</p>
      <div class="oss">
        <div class="oss-item"><h4>全部功能开源</h4><p>商品、订单、运营、物流、海外仓、供应链、仓库、财务、AI、流程中心，没有收费模块，也没有授权码</p></div>
        <div class="oss-item"><h4>可以免费商用</h4><p>个人与企业都可以免费使用、修改、部署，用于自己的业务或为客户提供服务</p></div>
        <div class="oss-item"><h4>衍生作品须开源</h4><p>分发修改后的版本或基于它的衍生作品时，须同样按 GPL-3.0 协议公开源码并保留版权与许可声明</p></div>
        <div class="oss-item"><h4>基于柠檬ERP</h4><p>由开源项目 <a href="https://github.com/MakeSomeFakeNews/lemon-erp" target="_blank" rel="noreferrer">柠檬ERP</a> 衍生，沿用其仓库、采购、财务、流程和系统平台能力</p></div>
      </div>
    </section>

    <section id="quick-start" class="block cta">
      <h2>快速体验</h2>
      <p class="sub">启动后自动生成一个跨境卖家的演示数据：10 个平台店铺、40 个带图商品、近 120 天约 5000 张订单，以及头程、结算、广告、客服、海外仓等，约 1–2 分钟</p>
      <div class="steps">
        <div class="step"><b>1</b><div><h4>免装数据库体验</h4><p>H2 内存库 + 内存缓存，自带演示数据</p><code>./gradlew bootTestRun</code></div></div>
        <div class="step"><b>2</b><div><h4>启动前端</h4><p>访问 http://localhost:5173</p><code>cd lemon-web &amp;&amp; npm i &amp;&amp; npm run dev</code></div></div>
        <div class="step"><b>3</b><div><h4>登录</h4><p>超级管理员，或只读用户 test</p><code>admin / admin123</code></div></div>
      </div>
      <div class="docker">
        <span>或者使用 Docker 部署（在 .env 中设置 LEMON_ECOM_DEMO_DATA=true 生成演示数据）</span>
        <code>cd docker &amp;&amp; cp .env.example .env &amp;&amp; docker compose up -d --build</code>
        <a :href="withBase('/dev/deploy/docker')">部署说明 →</a>
      </div>
      <div class="actions">
        <a class="btn primary" :href="withBase('/dev/start/run')">本地运行</a>
        <a class="btn" :href="withBase('/manual/guide/')">阅读用户手册</a>
        <a class="btn" :href="REPO" target="_blank" rel="noreferrer">GitHub 源码</a>
      </div>
    </section>

    <section id="contact" class="block">
      <h2>联系我们</h2>
      <p class="sub">商务合作、定制开发、部署实施或使用中遇到问题，欢迎联系</p>
      <div class="contact">
        <div class="contact-item"><span>电话</span><b>17701123202</b></div>
        <div class="contact-item"><span>微信</span><b>ZHZYM23</b></div>
        <div class="contact-item"><span>邮箱</span><a href="mailto:zmissu@163.com"><b>zmissu@163.com</b></a></div>
        <div class="contact-item"><span>问题反馈</span><a :href="REPO + '/issues'" target="_blank" rel="noreferrer"><b>GitHub Issues</b></a></div>
      </div>
      <WeChatGroup />
    </section>
  </div>
</template>

<style scoped>
.home { max-width: var(--site-max-width); margin: 0 auto; padding: 0 24px 96px; }
.browser { border-radius: 12px; overflow: hidden; border: 1px solid var(--vp-c-divider); box-shadow: 0 24px 64px rgba(15, 23, 42, 0.14); background: var(--vp-c-bg); }
.browser .bar { height: 30px; display: flex; align-items: center; gap: 7px; padding: 0 14px; background: var(--vp-c-bg-soft); border-bottom: 1px solid var(--vp-c-divider); }
.browser .bar i { width: 11px; height: 11px; border-radius: 50%; background: #ff5f57; }
.browser .bar i:nth-child(2) { background: #febc2e; }
.browser .bar i:nth-child(3) { background: #28c840; }
.browser img { display: block; width: 100%; }
.shot-hero { margin-top: 64px; }

.stats { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; margin: 56px 0 0; }
.stat { text-align: center; padding: 24px 12px; border-radius: 12px; background: var(--vp-c-bg-soft); }
.stat .value { font-size: 36px; font-weight: 700; line-height: 1.2; background: linear-gradient(120deg, #f59f00, #40c057); -webkit-background-clip: text; background-clip: text; color: transparent; }
.stat .label { margin-top: 6px; color: var(--vp-c-text-2); font-size: 14px; }

.block { margin-top: 96px; }
.block h2 { text-align: center; font-size: 30px; font-weight: 700; letter-spacing: -0.01em; margin: 0; padding: 0; border: 0; line-height: 1.3; }
.block .sub { text-align: center; color: var(--vp-c-text-2); margin: 12px auto 32px; max-width: 800px; }
.home a { text-decoration: none; }
.home h3, .home h4 { margin: 0; padding: 0; border: 0; }
.module ul { margin: 0; }

.tabs { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; margin-bottom: 28px; }
.tabs button { padding: 7px 18px; border-radius: 20px; border: 1px solid var(--vp-c-divider); color: var(--vp-c-text-2); font-size: 14px; transition: all .2s; }
.tabs button:hover { color: var(--vp-c-brand-1); border-color: var(--vp-c-brand-1); }
.tabs button.on { background: var(--vp-c-brand-1); border-color: var(--vp-c-brand-1); color: #fff; }

.module { display: grid; grid-template-columns: 340px 1fr; gap: 40px; align-items: center; padding: 32px; border-radius: 16px; background: var(--vp-c-bg-soft); }
.module h3 { font-size: 22px; font-weight: 600; margin-bottom: 16px; }
.module ul { padding-left: 0; list-style: none; }
.module li { position: relative; padding-left: 18px; margin: 10px 0; color: var(--vp-c-text-2); line-height: 1.7; font-size: 15px; }
.module li::before { content: ''; position: absolute; left: 0; top: 10px; width: 7px; height: 7px; border-radius: 50%; background: linear-gradient(135deg, #fab005, #40c057); }
.module .more { display: inline-block; margin-top: 12px; font-weight: 500; color: var(--vp-c-brand-1); }
.module .pic img { display: block; width: 100%; border-radius: 10px; border: 1px solid var(--vp-c-divider); box-shadow: 0 12px 32px rgba(15, 23, 42, 0.12); }

.plat { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; }
.plat-item { padding: 22px 20px; border-radius: 14px; background: var(--vp-c-bg-soft); }
.plat-item:first-child { grid-column: span 3; }
.plat-item h4 { font-size: 17px; font-weight: 600; margin-bottom: 6px; }
.plat-item p { margin: 0 0 14px; font-size: 13px; color: var(--vp-c-text-2); line-height: 1.6; }
.chips { display: flex; flex-wrap: wrap; gap: 8px; }
.chips span { padding: 5px 12px; border-radius: 8px; border: 1px solid var(--vp-c-divider); background: var(--vp-c-bg); font-size: 13px; font-weight: 500; }
.plat-item:first-child .chips span { font-size: 14px; padding: 7px 14px; }
.note { margin: 20px auto 0; max-width: 860px; text-align: center; font-size: 13px; color: var(--vp-c-text-3); line-height: 1.7; }
.note a { color: var(--vp-c-brand-1); }

.stack { display: flex; flex-wrap: wrap; justify-content: center; gap: 12px; }
.stack span { padding: 10px 20px; border-radius: 10px; border: 1px solid var(--vp-c-divider); background: var(--vp-c-bg-soft); font-weight: 500; }

.adv { display: grid; grid-template-columns: repeat(5, 1fr); gap: 16px; }
.adv-item { padding: 20px 18px; border-radius: 14px; background: var(--vp-c-bg-soft); }
.adv-item .no { display: block; font-size: 22px; font-weight: 700; line-height: 1; margin-bottom: 12px; background: linear-gradient(120deg, #f59f00, #40c057); -webkit-background-clip: text; background-clip: text; color: transparent; }
.adv-item h4 { font-size: 16px; font-weight: 600; margin-bottom: 8px; }
.adv-item p, .aud-item p { margin: 0; font-size: 13px; line-height: 1.7; color: var(--vp-c-text-2); }
.pain { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; }
.pain-item { padding: 20px 20px 22px; border-radius: 14px; background: var(--vp-c-bg-soft); border-left: 3px solid #f59f00; }
.pain-item h4 { font-size: 16px; font-weight: 600; margin-bottom: 10px; line-height: 1.5; }
.pain-item p { margin: 0; font-size: 13px; line-height: 1.7; color: var(--vp-c-text-2); }
.aud { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; }
.aud-item { padding: 20px 18px; border-radius: 14px; border: 1px solid var(--vp-c-divider); border-top: 3px solid var(--vp-c-brand-1); }
.aud-item h4 { font-size: 16px; font-weight: 600; margin-bottom: 8px; }
.oss { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; }
.oss-item { padding: 22px 20px; border-radius: 14px; background: linear-gradient(160deg, rgba(255, 212, 59, 0.14), rgba(105, 219, 124, 0.12)); border: 1px solid var(--vp-c-divider); }
.oss-item h4 { font-size: 17px; font-weight: 600; margin-bottom: 8px; }
.oss-item p { margin: 0; font-size: 14px; line-height: 1.7; color: var(--vp-c-text-2); }
.oss-item a { color: var(--vp-c-brand-1); }
.contact { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; max-width: 960px; margin: 0 auto; }
.contact-item { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 22px 12px; border-radius: 14px; background: var(--vp-c-bg-soft); }
.contact-item span { font-size: 13px; color: var(--vp-c-text-2); }
.contact-item b { font-size: 17px; color: var(--vp-c-text-1); }
.contact-item a b { color: var(--vp-c-brand-1); }
.steps { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; margin-top: 32px; }
.step { display: flex; gap: 14px; padding: 20px; border-radius: 12px; background: var(--vp-c-bg-soft); }
.step b { flex: none; width: 32px; height: 32px; border-radius: 50%; display: grid; place-items: center; background: var(--vp-c-brand-1); color: #fff; }
.step h4 { font-weight: 600; margin-bottom: 4px; }
.step p { margin: 0 0 8px; font-size: 13px; color: var(--vp-c-text-2); }
.step code { font-size: 13px; padding: 3px 8px; border-radius: 6px; background: var(--vp-c-default-soft); }
.docker { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 12px; margin-top: 20px; color: var(--vp-c-text-2); font-size: 14px; }
.docker code { font-size: 13px; padding: 4px 10px; border-radius: 6px; background: var(--vp-c-default-soft); }
.docker a { color: var(--vp-c-brand-1); font-weight: 500; }
.actions { display: flex; flex-wrap: wrap; justify-content: center; gap: 12px; margin-top: 36px; }
.btn { padding: 10px 24px; border-radius: 20px; border: 1px solid var(--vp-c-divider); font-weight: 600; color: var(--vp-c-text-1); }
.btn.primary { background: var(--vp-c-brand-1); border-color: var(--vp-c-brand-1); color: #fff; }

@media (max-width: 960px) {
  .module { grid-template-columns: 1fr; padding: 20px; }
  .stats, .steps, .oss, .contact, .adv, .aud, .plat, .pain { grid-template-columns: repeat(2, 1fr); }
  .plat-item:first-child { grid-column: span 2; }
}
@media (max-width: 640px) {
  .stats, .steps, .oss, .contact, .adv, .aud, .plat, .pain { grid-template-columns: 1fr; }
  .plat-item:first-child { grid-column: auto; }
  .block h2 { font-size: 24px; }
}
</style>
