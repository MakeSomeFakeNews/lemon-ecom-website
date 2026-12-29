---
order: 6
---

# 前端约定

## 列表页

参照 `views/system/user/index.vue`：根元素 `class="table-page"`，表格卡片 `table-card`，表格 `:scroll="{ x: scrollX, y: '100%' }"`，即可获得固定页头、只有表格滚动的效果。

- 列宽：`useColumns(columns, 存储键)` 返回的 `scrollX` 作为 `scroll.x`，不要写死数字。所有列默认显示，一列只放一项信息，宽度不够时横向滚动，用户可在「列设置」中隐藏列。字典列在列定义中写 `dict: 字典类型`。
- 查询条件放在 `<SearchForm>` 中，每个 `a-form-item` 一格，超过 3 个时可展开；日期范围等宽条件加 `data-wide`。
- 字典：`useDict('ecom_order_type')` + `<DictTag>`。
- 订单这类按状态分组的列表用页签并显示数量（如平台订单的待审核、缺货、待打单、待发货、已发货、异常 / 挂起、全部）。

## 操作列

统一用 `<TableActions :actions="rowActions(record)" />`，列定义用 `actionColumn(图标数)`：

- 操作显示为图标按钮，悬停显示文字，图标之间用竖线分隔，右对齐；一行只有一个操作时显示「图标 + 文字」。
- 顺序：查看 → 编辑 → 主操作（审核、发货、推送等）→ 删除 → 更多；不常用的操作写 `more: true` 放进「更多」（三个点）。每行直接显示的图标不超过 4 个。
- 每个操作 `{ type 或 key, label, icon, onClick, perm, show, disabled, confirm, more }`，`perm` 代替 `v-perm`，`show` 代替 `v-if`。

## 表单、详情与子页

- 表单用 `useFormDrawer` + `<FormDrawer>`：自带加载详情、校验、保存、未保存修改的关闭确认、Ctrl / ⌘ + Enter 保存。
- **抽屉还是子页**：字段少的简单资料（仓库、库位、物流渠道、订单标签等）用抽屉；字段多、有明细行、有多个分区的表单（编辑店铺、在线商品、订单规则、广告规则、刊登模板、供应商、客户等）加 `<FormDrawer page>`，详情用 `<SubPage>`（用法同 `a-drawer`）。子页占满内容区、覆盖在列表之上，返回后列表的筛选、分页、滚动位置不变。
- 从详情进入编辑时不要关闭详情，保存后调用详情组件暴露的 `reload()`。
- 页面超过 500 行时，把弹窗、标签页、表单拆成同目录子组件（`defineExpose({ open })` + 事件）。

## 常用组件与函数

| 场景 | 用法 |
| --- | --- |
| 单条操作 | `useAction(api, { confirm, successKey, reload: () => load() })`：确认 → 调接口 → 提示 → 刷新 |
| 明细行 | `useLineItems(() => form.value.items, { newRow })` + `<LineItemsTable>` |
| 切换对象后加载 | `useLatest`：只接受最新一次请求的结果。详情、弹窗切换对象时先清空旧数据，操作用**已显示对象**的 ID，加载完成前禁用提交。表头、明细都读完再一起写入页面状态。「搜索后自动选中」算同一次操作，手工选择后旧搜索作废；换来源时重新带出默认值，不能只在字段为空时赋值。`useFormDrawer` 只采用最后一次打开的数据，`fetch` 中改了其他状态的要自行判断 |
| 列表勾选 | `useTable` 在查询条件、页码变化时清空勾选；刷新后只保留当前页仍在的勾选；行标识不是 `id` 的传 `rowKey`，确实需要跨页勾选的传 `keepSelection` |
| 金额、数量 | `utils/number.js` 的 `money`、`price`、`qty`、`round2`、`sumBy`，与后端 `Decimals` 精度一致 |
| 远程下拉 | 店铺 `components/ecom/StoreSelect`、物流渠道 `ChannelSelect`、客户 / 供应商 `PartnerSelect`、物料 `MaterialSelect`（支持扫码）、人员 `IdentityUserSelect`；其他用 `RemoteSelect` / `useRemoteOptions`。下拉接口分页（默认 20、最多 50），支持按 `ids` 回显 |
| 附件、变更历史、自定义字段 | `<AttachmentPanel>`、`<ChangeLogPanel>`、`useCustomFields` |
| AI 草拟 / 翻译按钮 | `components/ecom/ai/AiTextButton.vue` 与 `useEcomAi` |

## 样式

- 强调色用 CSS 变量 `--app-primary` 等（随主题色变化），不要写死 `#1677ff`；图表系列色、平台品牌色是数据颜色，不跟随主题。
- 深色模式样式写在非 scoped 的 `<style>` 中（`html[data-theme='dark'] ...`）。

## 小程序

`lemon-mp` 只放随时随地、操作轻、能用上手机能力的功能，接口与 Web 端共用，权限、数据权限、多租户都由后端控制。目前包括电商（经营数据、平台订单、扫描发货、头程货件、退货退款）、审批、消息与公告、商品速查、快速开单 / 入库、单据草稿、库存查询与扫码作业；订单导入、合并拆分、打单、刊登、广告、海外仓等留在电脑端。

### 目录与登记

- `pages` 是主包（底部导航四个页面、登录、修改密码），各功能区放在分包：`pkg-ecom`、`pkg-approval`、`pkg-notice`、`pkg-wms`。接口、语言包、工作台入口按功能区分文件：`src/api/<区>.js`、`src/locales/<语言>/<区>.js`、`src/config/entries/<区>.js`。
- 新功能入口在 `src/config/entries/<区>.js` 登记：`icon`（图标名）、`perm`（任一权限）、`permAll`、`links`（对应的 Web 端路由前缀，待办和消息的链接据此转到小程序页面）、`rule`（布尔型业务参数，关闭时隐藏入口）。
- 页面按与 Web 端相同的查询参数名读取筛选条件（如 `/ecom/order?overdue=true`）。

### 设计规范

- **颜色、圆角、阴影**只用 `src/uni.scss` 的变量：主色 `$l-primary` 用于操作和选中，成功 / 警告 / 危险各有浅底色 `*-soft`；深蓝渐变与柠檬黄只用于工作台、我的、登录的头部。功能入口的颜色按分组统一（`config/entries/index.js` 的 `TONES`），不逐个配色。
- **层次**：白色卡片放在浅灰底上，少用边框。每个页面最重要的数字或状态最大，辅助信息用 `$l-text-3`；数字用 `.l-num` / `$l-num`。
- **操作**：一屏最多一个主按钮，次要操作用 `--ghost` / `--default` / `--danger`；触控区不小于 72rpx。不能撤销的操作先说明后果再确认。
- **图标**用 `l-icon`，不用文字或符号代替图标。

### 通用组件

`src/components/l-*` 由 easycom 自动引入：

| 组件 | 用途 |
| --- | --- |
| `l-icon` / `l-thumb` | 线条图标 / 商品缩略图（没有图片时显示占位） |
| `l-card` / `l-cell` / `l-field` | 内容卡片 / 信息行与入口行 / 表单项 |
| `l-segmented` / `l-chips` | 2–4 项等宽切换 / 可横向滚动、带数量的状态筛选 |
| `l-search` / `l-scan-input` | 搜索框（`scan` 显示扫码按钮）/ 连续扫码输入（兼容扫码枪） |
| `l-popup` | 底部弹层，按钮放 `footer` 插槽 |
| `l-steps` / `l-bars` | 时间线 / 柱状图（可带对比值，点击看明细） |
| `l-tag` / `l-empty` / `l-skeleton` / `l-load-more` | 状态标签 / 空状态（说明为什么空、可以做什么）/ 首次加载占位 / 加载更多 |
| `l-nav` | 自定义导航栏，避开状态栏和微信胶囊按钮 |

组合函数：`usePaged`（下拉刷新 + 触底加载）、`runAction`（确认 → 调接口 → 提示 → 回调）、`useTitle`（按语言设置标题）、`scanCode` / `vibrate`。

### 注意

- 小程序中没有 DOM、`window`、`localStorage`，用 `uni.*` API；平台差异用条件编译（`#ifdef MP-WEIXIN`）。
- 组件样式相互隔离，`App.vue` 中的全局类（`.l-btn`、`.l-item`、`.l-footer`、`.l-sticky` 等）只在页面中有效。
- 界面文字写进中英文语言包，提交前运行 `npm run i18n:check`；字典英文译文、后端枚举常量与 Web 端共用。

开发命令、登录流程、语音输入插件等见主项目 `lemon-mp/README.md`。
