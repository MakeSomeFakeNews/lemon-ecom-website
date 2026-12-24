---
order: 4
---

# 连接器设计

柠檬跨境ERP 对接的第三方分为七类，每类是一个独立的 SPI（Java 接口），由 Spring 收集全部实现、按平台或服务商查找。它们沿用同样的思路：

- `info()` 声明授权方式、授权字段、正式与沙箱地址、支持的能力和文档地址，页面按声明动态生成授权表单、显示可用的按钮；
- 能力之外的方法有默认实现（抛出「不支持」的提示），实现类只写支持的部分；
- 地址一律经上下文取得：配置了自定义地址时用它（测试时指向模拟服务器），否则按环境取正式或沙箱地址；
- 授权信息由框架解密后放在上下文中传给连接器，连接器刷新令牌后通过上下文写回（加密保存）；
- 连接器只负责协议（签名、分页、报文转换），写库、事务、重试、日志由调用它的 Service 负责。

```mermaid
flowchart LR
  subgraph 店铺授权[店铺授权（ecom_store，加密）]
    CH[ChannelConnector<br/>订单 · 发货 · 库存 · 商品]
    PB[PublishConnector<br/>类目 · 属性 · 刊登 · 改价]
    CS[MessageConnector<br/>消息 · 评价]
    AD[AdsConnector<br/>广告结构 · 报告 · 竞价]
  end
  subgraph 独立账号
    CA[CarrierConnector<br/>物流渠道上的授权]
    OW[OwhConnector<br/>海外仓账号]
    A1[Ali1688Client<br/>1688 账号]
  end
  CH --- R1[ConnectorRegistry]
  CA --- R2[CarrierRegistry]
  OW --- R3[OwhRegistry]
  AD --- R4[AdsRegistry]
```

## 渠道连接器 ChannelConnector

包 `ecom/connector`，按 `EcomPlatform` 查找（`ConnectorRegistry`）。

```java
public interface ChannelConnector {
    ConnectorInfo info();                                  // 平台、授权方式、授权字段、地址、能力、文档

    // 授权（OAuth 平台实现前两个）
    default String authorizeUrl(ConnectorContext ctx, String redirectUri, String state) { ... }
    default OAuthResult exchangeCode(ConnectorContext ctx, Map<String, String> params, String redirectUri) { ... }
    default void ensureToken(ConnectorContext ctx) { }     // 令牌快过期时刷新，用 ctx.refreshToken(...)
    default void test(ConnectorContext ctx) { ... }        // 测试授权，默认拉取最近一天的订单

    // ORDERS
    List<OrderDraft> fetchOrders(ConnectorContext ctx, LocalDateTime since);

    // SHIP_CONFIRM
    default ShipmentResult confirmShipment(ConnectorContext ctx, EcomOrder order, List<EcomOrderItem> items) { ... }
    default boolean partialShipment() { return false; }    // 按包裹回传
    default boolean combinedShipment() { return false; }   // 合并包裹的全部订单一次提交
    default boolean wholeLineShipment() { return false; }  // 同一行拆到多个包裹时，全部发完一次提交
    default ShipmentResult confirmShipments(ConnectorContext ctx, List<ChannelShipment> shipments) { ... }

    // INVENTORY_PUSH
    default void pushInventory(ConnectorContext ctx, List<InventoryUpdate> updates) { ... }
    default InventoryPushResult pushInventoryBatch(ConnectorContext ctx, List<InventoryUpdate> updates) { ... }

    // LISTINGS
    default List<ListingDraft> fetchListings(ConnectorContext ctx) { ... }
}
```

### 说明与上下文

- `ConnectorInfo`：`AuthType`（`OAUTH` / `KEYS`）、授权字段、正式 / 沙箱地址、能力 `ConnectorCapability`（`ORDERS`、`SHIP_CONFIRM`、`INVENTORY_PUSH`、`LISTINGS`、`PLATFORM_STOCK`）和文档地址；可选 `withPerStoreBaseUrl()`（每店域名不同，如 Shopify）、`withRedirectNote()`（回调地址说明）、`withOrderWindowNote()`（拉单时间窗说明）、`withLookbackHours()`（增量额外回看的小时数，如 Ozon 只能按创建时间过滤）。
- 授权字段 `CredentialField`：

| 方法 | 用途 |
| --- | --- |
| `text` / `secret` | 普通输入框 / 密码框 |
| `select` | 固定取值，显示为下拉框（如美客多的店铺类型与站点） |
| `token` / `oauthInfo` | OAuth 回调写入的令牌 / 非敏感信息，只读显示 |
| `cached` | 连接器自己缓存的访问令牌、过期时间，不显示，修改店铺时保留 |

- `ConnectorContext`：店铺、解密后的授权 `credentials()`、是否沙箱；`baseUrl(info)` 取接口地址；`updateCredentials(changes)` 只传变化的字段，合并到数据库最新的授权后加密保存；`refreshToken(valid, refresh)` 跨实例独占刷新令牌，见 [OAuth 授权](./oauth#令牌刷新的互斥)；`orderCursor()` / `continueOrdersAt(cursor)` 用于订单续拉，见 [同步与定时任务](./sync#起始时间与续拉)。

### 返回值约定

| 类型 | 约定 |
| --- | --- |
| `OrderDraft` | 时间换算为服务器时区；平台只给订单级运费、税额时填 `shippingAmount`、`taxAmount`，优先于明细合计；买家申请取消填 `cancelRequested`、`cancelRequestReason`，每次同步都要如实填写 |
| `ShipmentResult` | `confirmed()`、`platformManaged(运单号, 承运商)`、`platformManaged(List<Parcel>)`（平台拆成多个包裹）、`skipped(原因)`、`retryLater(原因)`（平台还在处理，稍后自动再回传） |
| `ChannelShipment` | 一张订单在一个包裹中发出的部分：`order` 的运单号、承运商、发货时间取自包裹，`getShipPackageRef()` 为包裹号；`items` 的数量为该包裹发出的件数 |
| `InventoryUpdate` | 可售数量按平台 SKU 件数，已折算多件装并扣除保留数量；带父商品 ID、平台仓库 ID 和在线商品的附加 ID |
| `InventoryPushResult` | `failures`：平台拒绝的 SKU → 原因，其余为成功 |
| `ListingDraft` | `platformItemId` 为最细一级 ID，`parentItemId` 为所属商品；其他平台 ID 放 `extra`，回传库存时原样带回，键 `warehouseId` 作为平台仓库 ID |

### 库存回传的部分失败

框架调用 `pushInventoryBatch`，默认实现转到 `pushInventory`。平台逐个返回结果时有两种写法：

- 覆盖 `pushInventoryBatch`，把失败的 SKU 放进 `InventoryPushResult`；
- 只实现 `pushInventory`，单个 SKU 被拒绝时继续处理其余的，最后抛出异常，由框架对半拆分重试找出失败的 SKU。现有连接器采用这种写法，用包内工具 `PushErrors` 汇总。

授权失效、限流、网络错误一律直接抛出，框架会停止本店铺的回传。

### 公共工具

- `HttpJson`：JDK HttpClient 的 JSON 请求。429 / 503 按 `Retry-After` 或退避自动重试，最多 3 次、总等待不超过 30 秒，可用 `lemon.ecom.connector.http-retry.*`（`enabled`、`max-retries`、`max-wait-seconds`）调整；`requestRaw` 原样发送请求体，供签名包含请求体的平台使用。
- `ConnectorHttpException`：非 2xx 时抛出，带状态码、响应头和响应体摘要（令牌、密钥已遮盖）。放在 200 响应体中的限流码也要转成 429 抛出，框架才会保留续拉位置并重试。
- `ConnectorJson`：取值、时间换算（`isoTime`、`unixSeconds`、`unixMillis` 等，统一换算为服务器时区）。
- `ConnectorSigns`：HMAC、MD5、SHA-256 签名与参数编码。

已实现的平台：

| 平台 | 实现类 | 授权 | 说明 |
| --- | --- | --- | --- |
| 亚马逊 | `AmazonSpConnector` | 密钥（LWA 刷新令牌） | SP-API，按区域选网关，含静态沙箱；订单用 Orders API v2026-01-01，发货回传仍用 v0 的 confirmShipment |
| 速卖通 | `AliExpressConnector` | OAuth | 开放平台新网关 `api-sg.aliexpress.com`，协议在 `AliExpressApi`；店铺仍填旧网关地址时自动改用新网关 |
| 虾皮 Shopee | `ShopeeConnector` | OAuth | 官方沙箱，平台物流需要发货方式（上门揽收 / 自行寄件） |
| Lazada | `LazadaConnector` | OAuth | 按站点选网关 |
| TikTok Shop | `TikTokShopConnector` | OAuth | Partner Center 测试店铺 |
| Temu | `TemuConnector` | 密钥 | 半托管 / 本土卖家，按区域选网关，协议在 `TemuApi` |
| eBay | `EbayConnector` | OAuth | 沙箱 `api.sandbox.ebay.com` |
| Shopify | `ShopifyConnector` | 密钥（访问令牌，或 Client ID / Secret） | Admin GraphQL，每店域名不同 |
| 沃尔玛 | `WalmartConnector` | 密钥 | 只支持美国站，沙箱 `sandbox.walmartapis.com` |
| Ozon | `OzonConnector` | 密钥 | FBS / FBO |
| 美客多 | `MercadoLibreConnector` | OAuth | 本地店铺；站点选「跨境店铺」（CBT）时转到 `MercadoLibreGlobal`，一个跨境账号建一个店铺，覆盖全部站点 |
| 野莓 | `WildberriesConnector` | 密钥 | FBS / FBW，接口调用与限流在 `WbApi`，令牌解析在 `WbToken`；发货时把装配任务加入供货单，供货单与销售报告在包 `ecom/wb` |

- 按包裹回传（`partialShipment()` 为 `true`）：亚马逊、eBay、Shopify、TikTok Shop、沃尔玛、Temu；其他平台全部包裹发完后整单回传一次。
- 合并包裹、拆分件数一次提交（`combinedShipment()`、`wholeLineShipment()`）：Temu。
- 使用平台物流的（Lazada、虾皮 SLS、Ozon、美客多 me2）运单号由平台生成，回传发货后带回平台运单号。

::: warning 联调状态
各连接器均按平台官方公开文档实现，每个都有模拟服务器单元测试（验证签名、授权、分页、报文与错误），**尚未用真实开发者账号联调**。各连接器的 javadoc 中列出了需要核对的点，正式接入前请用自己的开发者账号验证。
:::

## 刊登连接器 PublishConnector

包 `ecom/publish/connector`，与订单连接器分开但复用店铺授权（调用前先由订单连接器 `ensureToken`）。能力 `PublishCapability`：`CATEGORIES`、`ATTRIBUTES`、`PUBLISH`、`OFFLINE`、`PRICE`、`COMPETITIVE_PRICE`；方法 `categories`、`attributes`、`publish`（`PublishPayload` → `PublishResult`：成功 / 处理中 / 失败）、`checkPublish`（异步平台查询结果）、`offline`、`updatePrices`（逐条返回结果）、`competitivePrices`，另有 `categoryRequired()`、`minImages()`、`note()` 声明发布要求；`PublishSupport` 提供图片下载与 multipart 上传。12 个平台都有实现（亚马逊 Listings Items + Product Type Definitions、eBay Inventory API、Shopify productSet、沃尔玛 MP_ITEM feed、Ozon import 等），Shopify、沃尔玛没有接口查询类目与属性。

## 客服连接器 MessageConnector

包 `ecom/cs/connector`：能力 `CsCapability`，方法 `fetchThreads`、`sendMessage`、`markRead`、`fetchReviews`、`replyReview`、`requestReview`（请求评价）。已实现虾皮聊天、TikTok Shop 客服、亚马逊请求评价（Solicitations）；亚马逊买家消息平台不开放，TikTok 评价只能导入。

## 广告连接器 AdsConnector

包 `ecom/ads`：`AdsConnectorInfo` 声明授权字段、能力 `AdsCapability`（`PROFILES`、`STRUCTURE`、`REPORTS`、`UPDATE_BID`、`UPDATE_BUDGET`、`UPDATE_STATE`、`NEGATIVE_KEYWORDS`）、最低竞价、可拉取的报告类型、一次报告最多天数；方法 `ensureToken`、`test`、`profiles`、`fetchStructure`、`fetchReports`（异步报告由连接器内部完成创建 → 轮询 → 下载）、`applyChanges`（逐项返回结果）、`createNegativeKeywords`、OAuth 的 `authorizeUrl` / `exchangeCode`，以及按广告类型和层级判断能力的 `supports(adType, level, capability)`。已实现 `AmazonAdsConnector`（SP）+ `AmazonAdsSbSd`（SB、SD）。

## 物流商连接器 CarrierConnector

包 `ecom/carrier`，按 `EcomCarrier` 查找（`CarrierRegistry`），授权填在物流渠道上：

```java
public interface CarrierConnector {
    EcomCarrier carrier();
    CarrierInfo info();                                                     // 授权字段 CarrierField、正式 / 测试地址
    CarrierWaybill createOrder(CarrierContext ctx, CarrierShipment shipment); // 下单取号，返回运单号与面单
    default CarrierWaybill findOrder(CarrierContext ctx, String refNo) { return null; } // 按客户单号查找已有的有效订单，防止重复下单
    byte[] label(CarrierContext ctx, CarrierWaybill waybill);               // 面单 PDF
    void cancel(CarrierContext ctx, CarrierWaybill waybill);                // 取消运单
    List<CarrierTrackEvent> track(CarrierContext ctx, String trackingNo);   // 轨迹
    default CarrierTrackInfo trackInfo(CarrierContext ctx, String trackingNo) { ... } // 轨迹 + 归一状态
}
```

已实现 4PX 递四方（MD5 签名）和云途 YunExpress（Basic 认证）；没有对接或查不到轨迹时用 `SeventeenTrackClient`（17TRACK API v2.2），状态由 `TrackStatusNormalizer` 归一为 `EcomTrackStatus`。

## 海外仓连接器 OwhConnector

包 `ecom/owh/connector`，按 `OwhProvider` 查找（`OwhRegistry`），授权在海外仓账号上。方法：`warehouses`、`products`（物流产品）、`inventory`、`createInbound` / `queryInbound`、`createOutbound` / `queryOutbound` / `cancelOutbound`、`fees`、`createReturn` / `queryReturn`、`createTransferOut` / `queryTransferOut`、`cancelInbound` / `cancelReturn`，以及 `findInbound` / `findOutbound` / `findReturn`（按参考号查找服务商已有的有效单据，超时后重推前调用，避免重复创建）；能力 `OwhCapability` 决定页面是否显示对应操作，没有取消接口的服务商页面显示「标记已作废」。已实现谷仓 `GoodcangConnector`、万邑通 `WinitConnector`、4PX 海外仓 `FourPxFb4Connector`。

## 亚马逊专用客户端

下列功能只面向亚马逊，不抽象成 SPI，各自一个客户端，复用店铺的 SP-API 授权：

| 功能 | 包 | 客户端 | 接口 |
| --- | --- | --- | --- |
| 报告（FBA、结算、流量） | `ecom/fba` | `AmazonReportsClient` | Reports API 2021-06-30 |
| Feed 提交 | `ecom/feed` | `AmazonFeedsClient` | Feeds API 2021-06-30 |
| FBA 入库计划 | `ecom/fba/inbound` | `FulfillmentInboundClient` | Fulfillment Inbound API v2024-03-20 |
| 多渠道配送 | `ecom/mcf` | `AmazonOutboundClient` | Fulfillment Outbound API v2020-07-01 |
| 消息通知 | `ecom/notify` | `AmazonNotificationsClient`、`SqsClient` | Notifications API v1，SQS JSON 协议（自行实现 SigV4 签名） |
| A+ 页面 | `ecom/aplus` | `AmazonAplusClient` | A+ Content API、Uploads API 2020-11-01 |

VAT 发票（`ecom/vat`）经 `AmazonFeedsClient` 上传；透明计划（`ecom/transparency`）没有公开的取码接口，由人工导入透明码。

## 1688

包 `ecom/dev/ali1688`：`Ali1688Signer`（`param2/1/{namespace}/{name}/{appKey}` + 排序参数，HMAC-SHA1 转大写十六进制）与 `Ali1688Client`（商品详情、`fastCreateOrder` 下单、订单详情与物流、支付链接、取消）。授权为 OAuth，回调 `/api/ecom/oauth/callback/alibaba1688`。

扩展方法见 [新增平台连接器](/dev/guide/channel) 与 [新增海外仓 / 物流商](/dev/guide/owh-carrier)。
