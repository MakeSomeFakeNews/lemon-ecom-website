---
order: 6
---

# 同步与定时任务

## 同步机制

| 同步 | 方向 | 说明 |
| --- | --- | --- |
| 拉取订单 | 平台 → ERP | `ecom.orderSync` 每 30 分钟，按「店铺 + 平台订单号」幂等，每张订单一个事务 |
| 回传发货 | ERP → 平台 | 发货事务**提交后**回传运单号；临时错误由 `ecom.shipRetry` 自动重试 |
| 回传库存 | ERP → 平台 | `ecom.inventoryPush` 每 15 分钟，只推有变化的；单个 SKU 失败不影响其他 |
| 拉取在线商品 | 平台 → ERP | `ecom.listingSync` 每天，不覆盖已有映射，平台 SKU 等于物料编码时自动映射 |
| 令牌维护 | - | `ecom.tokenRefresh` 每小时，失败标记需重新授权 |
| 同步日志 | - | 每次同步写 `ecom_sync_log`（店铺、类型、结果、条数、错误），保留 90 天（`ecom.syncLogClean`） |

```mermaid
flowchart LR
  J[定时任务<br/>按租户逐个执行] --> S[EcomSyncService<br/>逐店铺]
  S --> C{连接器<br/>事务之外调用}
  C -- 订单草稿 --> T[每张订单一个事务<br/>按店铺+订单号幂等写入]
  C -- 没有拉完 --> CUR[保存续拉位置<br/>不推进同步时间]
  T --> R[审单规则 · 地址校验 · 利润预估]
  T -- 写入失败 --> F[ecom_order_sync_failure<br/>下次同步重试]
  S --> L[ecom_sync_log]
  E[发货事务提交] -- AFTER_COMMIT --> C2[confirmShipment] --> L
  C2 -- 临时错误 / 稍后重试 --> RT[ecom_ship_retry<br/>退避重试] --> C2
```

所有同步都只处理**启用且配置了授权**的店铺，其中自动拉取订单、自动回传库存可以在店铺上关闭；一个店铺失败不影响其他店铺，失败原因写入同步日志，并在「渠道接入」页面汇总显示各能力最近一次结果和 24 小时失败次数。

![渠道接入](/images/dev/architecture/channel.jpg)

## 拉取订单

### 起始时间与续拉

增量起点为上次同步时间往前重叠 2 小时，再减去连接器声明的 `lookbackHours`；第一次同步取最近 30 天。

达到分页上限或拉取途中被限流时，连接器用 `ctx.continueOrdersAt(cursor)` 记录下一次的起点并返回已取到的订单，框架把位置保存在店铺上：

| `ecom_store` 的列 | 内容 |
| --- | --- |
| `order_cursor` | 续拉位置，含义由连接器定义（页码、偏移量、分页令牌、时间） |
| `order_cursor_since` | 这一轮拉取的起始时间条件 |
| `order_cursor_start` | 这一轮开始的时间，拉完后作为订单同步时间 |

- 没有拉完时**不推进同步时间**，下次从断点继续，所以不会漏单。
- 续拉位置 23 小时内有效（平台的分页令牌通常 24 小时过期），超过后从这一轮的起点重新拉。
- 续拉时平台报错，如果是限流、授权、平台故障或网络错误就保留位置，其他错误视为位置已失效，放弃后从起点重拉。
- 手工指定的起始时间晚于增量起点时，中间有空档，不推进同步时间，也不影响正在续拉的一轮。

### 每张订单一个事务

`EcomSyncService` 在事务之外调用连接器，再逐单用 `EcomTx`（读已提交隔离级别）写入，在同一事务中执行审单规则、地址校验、利润预估。写入失败的（如缺少当月汇率）把 `OrderDraft` 保存到 `ecom_order_sync_failure`，其他订单照常写入；下次同步先重试这些订单，本次重新取到的以新内容为准，成功后删除记录。店铺上显示失败的订单数和原因。

### 已有订单再次取到

| 平台上的变化 | 处理 |
| --- | --- |
| 件数、金额、订单行 | 还没有处理的订单按平台更新并重新匹配物料；已生成包裹或已出库的不改，提示人工处理 |
| 收件信息 | 只补充原来为空的，不覆盖人工填写的 |
| 配送方式 | 未处理的更新并重新执行审单规则；人工改过的不覆盖 |
| 取消、退款 | 货没有出库的释放包裹并关闭；已打单或已推送海外仓的挂起；已发货的保留并提示登记退货 |
| 买家申请取消 | 连接器填写 `OrderDraft.cancelRequested`，未发货的订单挂起；变回 `false` 时自动恢复 |

连接器**每次同步都要如实填写** `cancelRequested` 和 `cancelRequestReason`，不能只在申请出现时填一次。

## 回传发货

发货事务提交后由 `@TransactionalEventListener(AFTER_COMMIT)` 触发：没有拆分的订单走 `EcomSyncService.onShipped`，拆分、合并的包裹走 `EcomPartialShipService`。回传方式由连接器声明：

| 情况 | 默认 | 连接器可声明 |
| --- | --- | --- |
| 一张订单拆成多个包裹 | 全部包裹发完后整单回传一次 | `partialShipment()`：每个包裹发货后按包裹回传 |
| 同一订单行的件数拆到多个包裹 | 按包裹分别回传 | `wholeLineShipment()`：等订单全部发完，一次提交全部包裹 |
| 多张订单合并为一个包裹 | 逐单回传 | `combinedShipment()`：一次提交包裹中的全部订单 |

声明了后两项的连接器覆盖 `confirmShipments(ctx, shipments)`。

结果 `ShipmentResult` 的状态：

| 状态 | 含义 |
| --- | --- |
| `CONFIRMED` | 已回传，或平台已确认发货 |
| `PLATFORM_MANAGED` | 平台物流托管，运单号由平台分配；返回的运单号写入订单和还没有运单号的包裹，平台拆成多个包裹时按订单行对应（`Parcel`） |
| `SKIPPED` | 没有需要回传的内容 |
| `RETRY_LATER` | 平台还在处理，稍后自动再回传一次 |

### 自动重试

失败记录在 `ecom_ship_retry`，由 `EcomShipRetryService` 判断是否重试，任务 `ecom.shipRetry` 每 5 分钟处理到期的：

- **重试**：网络错误、HTTP 429、5xx、令牌正在刷新，以及 `RETRY_LATER`。依次等待 5、15、60、180、480 分钟，最多 5 次。
- **不重试**：授权失效或已清空、平台明确拒绝。这时和用完重试次数一样，在订单上提示人工处理。
- 回传成功后删除重试记录和订单上的提示。也可以在订单或包裹上手工「重新回传」。

手工订单、补发单和演示店铺不回传。

## 回传库存

处理自发货、在售、已映射物料的在线商品，锁定为手工库存的跳过：

> 可售数 = ⌊空闲库存 ÷ 多件装⌋ − 店铺保留数量，不小于 0

空闲库存 = 默认发货仓的库存 − 冻结 − 已预留 − 未发货包裹占用 − 还没有分配包裹的订单需求，按仓库**合计共用它的全部店铺**（`EcomPackageService.sellable`）。组合商品取各组件可凑成套数的最小值。

- 每批 50 个 SKU，成功的记录水位 `last_pushed_qty`，下次只推数量变化的。商品 ID 或平台仓变化时清除水位，重新推送一次。
- 框架调用 `pushInventoryBatch`，结果 `InventoryPushResult.failures` 中的 SKU 记为失败，其余为成功。
- 连接器整批抛出异常时，框架对半拆分重试，找出失败的 SKU（一次回传最多拆分 30 次）。
- 授权失效、限流、网络错误、平台故障会让本店铺的回传停止，下次继续。

## 亚马逊消息通知

`ecom/notify` 从卖家自己的 SQS 队列收取 Notifications API 的消息（`ecom.amzNotifyPoll` 每分钟），订单、报价、报告、FBA 库存、商品状态、多渠道配送的变化不必等定时同步。收到后按通知 ID 去重写入 `ecom_amz_notification`，按店铺和类型合并交给 `AmzNotificationHandler`，处理完成才从队列删除；失败的隔 2、4、8、16 分钟重试，5 次后只能手工重新处理。

新增一种通知：在 `AmzNotificationType` 和字典 `ecom_amz_notification_type` 中登记，在 `AmzMessage.parse` 中取对象标识，实现一个可以重复执行的 `AmzNotificationHandler`。

## 电商定时任务

定时任务在「系统监控 → 定时任务」中修改 Cron（6 段：秒 分 时 日 月 周）、参数、启停和立即执行。下表为默认值：

| 任务标识 | 默认时间 | 内容 |
| --- | --- | --- |
| `ecom.orderSync` | 每 30 分钟 | 拉取订单 |
| `ecom.autoOutbound` | 每 30 分钟 | 平台已发货的平台配送订单从平台仓出库（店铺上开启后） |
| `ecom.shipRetry` | 每 5 分钟 | 发货回传自动重试 |
| `ecom.inventoryPush` | 每 15 分钟 | 回传库存 |
| `ecom.listingSync` | 每天 3:20 | 拉取在线商品 |
| `ecom.tokenRefresh` | 每小时 | 刷新令牌 |
| `ecom.syncLogClean` | 每天 2:40 | 清理 90 天前的同步日志 |
| `ecom.trackPull` | 每 2 小时 | 拉取发货 60 天内未签收包裹的物流轨迹，计算超时预警 |
| `ecom.publishQueue` | 每 5 分钟 | 处理遗漏的待发布刊登、查询异步刊登结果 |
| `ecom.repricer` | 每 15 分钟 | 执行到期的自动调价规则 |
| `ecom.aplusSync` | 每小时 | 查询 A+ 页面的审核状态 |
| `ecom.transparencyWarn` | 每天 8:30 | 透明码余量预警 |
| `ecom.adsSync` | 每天 4:30 | 同步广告结构与报告（参数 `days`，默认 3 天） |
| `ecom.adRules` | 每小时第 10 分钟 | 执行到点的广告规则 |
| `ecom.adSchedule` | 每小时整点 | 分时调价 |
| `ecom.csMessageSync` / `ecom.csReviewSync` | 每 10 分钟 / 每小时 | 买家消息、评价同步 |
| `ecom.csReviewRequest` | 每天 10:30（默认停用） | 自动请求评价 |
| `ecom.amzNotifyPoll` / `ecom.amzNotifyClean` | 每分钟 / 每天 3:40 | 收取亚马逊通知、清理 30 天前的通知 |
| `ecom.fbaDailySync` / `ecom.amzReportPoll` | 每天 4:30 / 每 2 分钟 | FBA 报告任务的创建与轮询下载 |
| `ecom.amzSettlementSync` | 每天 6:10 | 拉取并导入亚马逊结算报告 |
| `ecom.wbSettlementSync` | 每天 6:40 | 导入野莓每周销售报告 |
| `ecom.wbTokenRemind` | 每天 9:00 | 野莓令牌到期提醒 |
| `ecom.amzTrafficSync` | 每天 7:30 | 同步亚马逊流量与转化数据 |
| `ecom.fbaInboundPoll` / `ecom.fbaInboundReceipt` | 每分钟 / 每天 5:40 | FBA 入库计划的异步操作结果、亚马逊接收数量 |
| `ecom.mcfSync` | 每 15 分钟 | 同步多渠道配送单，取运单号并发货 |
| `ecom.vatUpload` | 每 2 分钟 | 上传 VAT 发票并查询结果 |
| `ecom.owhOutbound` | 每 15 分钟 | 海外仓自动推送出库并同步出库状态 |
| `ecom.owhInbound` | 每小时 | 海外仓入库单、退件单、调拨单状态 |
| `ecom.owhStock` | 每 2 小时 | 海外仓库存 |
| `ecom.owhFee` | 每天 3:30 | 海外仓最近 7 天费用 |
| `ecom.ali1688PriceSync` / `ecom.ali1688OrderSync` | 每天 7:00 / 每小时 | 1688 货源价格库存、1688 采购单状态与物流 |
| `ecom.stockSnapshot` | 每天 23:50 | 每日库存快照（断货日识别、销量预测） |
| `ecom.forecast` | 每天 4:00 | 销量预测 |
| `ecom.monitorFetch` | 每天 7:10 | ASIN 监控抓取 |
| `ecom.autoScanFrequent` / `ecom.autoScanDaily` | 每 15 分钟 / 每天 8:30 | 自动化规则的扫描类触发器 |
| `ecom.opsReport` | 每天 8:30 | 生成并推送运营日报 |

![定时任务](/images/dev/architecture/job.jpg)

### 多实例与并发

- 多个实例连接同一数据库时，每个任务同一时刻只在一个实例上执行：执行前条件更新 `sys_job` 的 `lock_owner` / `lock_until` 占用，执行中每分钟续期，实例异常退出后 5 分钟到期释放；同一次触发按计划时间 `last_fire_time` 判断，已被其他实例执行过的不再执行。占用时同时校验启用状态和 Cron，在一个实例上停用、改频率后，其他实例每 30 秒同步一次配置。续期使用独立线程，不受业务任务占满线程池影响。
- 每个实例同时执行的任务数为 `lemon.job.pool-size`（`LEMON_JOB_POOL_SIZE`，默认 6）。

## 编写同步代码的约定

- 定时任务实现 `framework/job/JobHandler`（`key`、`name`、`defaultCron`、`run`，可选 `defaultEnabled`、`defaultParams`）并注册为 Bean，启动时自动登记；调度器按租户逐个调用。
- 外部接口在事务之外调用，写库逐条提交（`TransactionTemplate`，修改订单、包裹时用 `EcomTx`），一条失败不影响其他。
- 修改订单状态、金额前先 `EcomOrderService.lock(id)`；涉及包裹时先锁订单、后锁包裹。
- 创建类接口超时后结果未知，先按参考号查询再决定是否重发，不要直接重试。
- 会产生实物或费用的调用（海外仓出库、多渠道配送），先在事务中锁定包裹、登记占用并提交，再调用接口；登记前用 `OwhPackageGuard`、`McfPackageGuard` 检查其他渠道，保证互斥。发出请求前记为「结果未确认」，对方明确拒绝且查询不到时才清除；占用时写入标识，完成时按标识回写，避免超时被接手后互相覆盖；迟到的受理单号单独登记待核对。按参考号查询时，只有明确不存在才能返回空，查询失败要报错。
- 分页拉取快照（会删除没有出现的旧数据）时，没有读到最后一页要抛出异常，不能返回部分数据。
- 任务中没有登录用户，`SecurityUtils.getLoginUser()` 会抛出异常，用 `getUserIdOrNull()` 判断；需要生成出入库单等业务单据时以系统身份执行（如海外仓任务的 `EcomOwhSupport.asSystem`）。
- 定时任务不受店铺数据权限限制。
- 演示 / 测试用的海外仓账号关闭「自动同步」，定时任务跳过，只能手工操作。
