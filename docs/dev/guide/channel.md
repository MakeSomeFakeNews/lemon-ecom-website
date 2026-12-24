---
order: 1
---

# 新增平台连接器

以接入一个新平台 `FOO` 为例。订单、库存、店铺、渠道接入页面都按连接器声明工作，**不需要修改页面**。

## 1. 登记平台

- 在 `EcomPlatform` 枚举中加入 `FOO`，在 `sql/init.sql` 的系统字典 `ecom_platform` 中加入取值，同时写 [升级脚本](/dev/deploy/upgrade#编写升级脚本) 供已有的库使用。
- 前端运行 `npm run gen:enums` 重新生成 `constants/enums.js`，在 `locales/en-US/dict.js` 中补英文名称。
- 店铺列表、渠道接入中的平台徽标（颜色与缩写）在 `views/ecom/store/health.js` 的 `PLATFORM_BRAND` 中登记。

## 2. 实现 ChannelConnector

下面是一个用密钥换取访问令牌的平台：

```java
@Component
public class FooConnector implements ChannelConnector {

    private static final String PLATFORM = "Foo";
    private static final int MAX_PAGES = 50;

    private static final ConnectorInfo INFO = new ConnectorInfo(EcomPlatform.FOO, AuthType.KEYS, List.of(
            CredentialField.text("appKey", "ecom.label.cred.fooAppKey", true),
            CredentialField.secret("appSecret", "ecom.label.cred.fooAppSecret"),
            CredentialField.cached("accessToken", true),            // 缓存的访问令牌，不显示在表单中
            CredentialField.cached("expiresAt", false)),
            "https://api.foo.com", "https://sandbox.foo.com",
            EnumSet.of(ConnectorCapability.ORDERS, ConnectorCapability.SHIP_CONFIRM, ConnectorCapability.INVENTORY_PUSH),
            "https://open.foo.com/docs");

    @Override
    public ConnectorInfo info() {
        return INFO;
    }

    /** 每个能力方法开头调用：有效时直接返回，否则独占后刷新 */
    @Override
    public void ensureToken(ConnectorContext ctx) {
        ctx.refreshToken(() -> valid(ctx.credentials()), () -> {
            JsonNode r = HttpJson.postJson(ctx.baseUrl(INFO) + "/token", Map.of(), tokenRequest(ctx.credentials()), PLATFORM);
            ctx.updateCredentials(Map.of(                           // 只传变化的字段，框架加密写回
                    "accessToken", ConnectorJson.str(r, "access_token"),
                    "expiresAt", expiresAt(r)));
        });
    }

    @Override
    public List<OrderDraft> fetchOrders(ConnectorContext ctx, LocalDateTime since) {
        ensureToken(ctx);
        List<OrderDraft> orders = new ArrayList<>();
        int page = Math.max(1, ctx.orderCursor(1));                 // 上次没有拉完时从断点继续
        for (int n = 0; ; n++, page++) {
            if (n >= MAX_PAGES) {
                ctx.continueOrdersAt(String.valueOf(page));         // 达到分页上限，下次从这一页继续
                break;
            }
            JsonNode r;
            try {
                r = queryOrders(ctx, since, page);
            } catch (ConnectorHttpException e) {
                if (e.statusCode() == 429 && !orders.isEmpty()) {
                    ctx.continueOrdersAt(String.valueOf(page));     // 途中被限流：先保存已取到的
                    break;
                }
                throw e;
            }
            r.path("orders").forEach(o -> orders.add(toDraft(o)));
            if (!r.path("has_more").asBoolean()) {
                break;
            }
        }
        return orders;
    }

    @Override
    public ShipmentResult confirmShipment(ConnectorContext ctx, EcomOrder order, List<EcomOrderItem> items) {
        ensureToken(ctx);
        // 提交 order 的承运商、运单号与 items 的行和件数
        return ShipmentResult.confirmed();
    }

    @Override
    public boolean partialShipment() {
        return true;                                                // 平台支持一张订单分多个包裹发货
    }

    @Override
    public InventoryPushResult pushInventoryBatch(ConnectorContext ctx, List<InventoryUpdate> updates) {
        ensureToken(ctx);
        Map<String, String> failures = new HashMap<>();
        // 提交 u.sellerSku()、u.intQty()，把平台拒绝的 SKU 和原因放进 failures
        return new InventoryPushResult(failures);
    }
}
```

### 授权与地址

- 授权方式为 OAuth 时用 `AuthType.OAUTH`，令牌字段用 `CredentialField.token`，再实现 `authorizeUrl` 与 `exchangeCode`，回调地址固定为 `{public-url}/ecom/oauth/callback/foo`，见 [OAuth 授权](/dev/architecture/oauth)。
- 刷新令牌必须经过 `ctx.refreshToken(...)`：它跨线程、跨实例独占，并先读取数据库中最新的授权。直接刷新会让一次性的刷新令牌互相作废。
- 接口地址一律取 `ctx.baseUrl(INFO)`（自定义地址 > 沙箱 / 正式地址），测试才能指向本地模拟服务。每店域名不同时用 `INFO.withPerStoreBaseUrl()`。
- 取值固定的授权字段（区域、发货方式等）用 `CredentialField.select`，表单显示为下拉框。

### 拉取订单

- 按更新时间拉取 `since` 之后的订单，时间用 `ConnectorJson` 换算为服务器时区。
- **没有拉完时必须调用 `ctx.continueOrdersAt(...)`**，否则框架认为已全部拉完并推进同步时间，剩下的订单会漏掉。续拉位置可以是页码、偏移量、分页令牌或时间，同一位置重复拉取没有影响（按店铺 + 订单号幂等）。用页码、偏移量分页时，翻页期间订单可能移位，建议退回一页继续。
- 金额按平台的原币填写，订单级运费、税额填 `shippingAmount`、`taxAmount`；明细带平台行 ID，框架按它识别行的增删。
- 买家申请取消、平台还没有取消时填 `cancelRequested` 和 `cancelRequestReason`，每次同步都要如实填写，变回 `false` 时框架自动恢复订单。
- 有时间窗限制时用 `withOrderWindowNote(消息键)` 在店铺页面说明；只能按创建时间过滤时用 `withLookbackHours(n)` 加长增量回看。

### 回传发货

- 平台物流托管的返回 `ShipmentResult.platformManaged(...)` 并带回平台运单号，平台拆成多个包裹时传 `List<Parcel>`。
- 平台异步处理、暂时不能提交时返回 `ShipmentResult.retryLater(原因)`，框架按退避自动重试。
- 平台上已发货等没有需要回传的内容时返回 `ShipmentResult.skipped(原因)`，不要抛异常。
- 合并包裹、拆分件数要求一次提交时，声明 `combinedShipment()`、`wholeLineShipment()` 并覆盖 `confirmShipments`，参考 `TemuConnector`。

### 库存与商品

- 平台逐个返回结果的覆盖 `pushInventoryBatch`；只能整批成功或失败的实现 `pushInventory`，抛出异常时框架会拆分重试，找出失败的 SKU。
- 拉取在线商品实现 `fetchListings` 并声明 `LISTINGS`：`platformItemId` 填最细一级 ID，`parentItemId` 填所属商品，回传库存还需要的其他 ID 放 `extra`。

### 错误处理

- HTTP 用 `HttpJson`，非 2xx 抛 `ConnectorHttpException`，429 / 503 已自动重试。
- 平台返回业务错误时抛 `BizException("ecom.error.connectorCallFailed", 平台, 原文)`，原文写进同步日志；授权失效用 `ecom.error.connectorAuthFailed`。放在 200 响应体中的限流码转成状态码 429 的 `ConnectorHttpException`。框架按异常类型决定是否保留续拉位置、是否自动重试。
- 错误信息和日志中不要带令牌、密钥和签名。
- 连接器不写库、不开事务，同步、幂等、日志由 `EcomSyncService`、`EcomListingSyncService` 负责。

## 3. 授权字段的名称

授权字段的显示名称写进 `lemon-ecom/src/main/resources/i18n/ecom.properties` 与 `ecom_en.properties`：

```properties
ecom.label.cred.fooAppKey=App Key
ecom.label.cred.fooAppSecret=App Secret
```

运行 `python3 scripts/check_i18n.py` 检查中英文键一致。

## 4. 其他能力（可选）

| 能力 | 接口 | 位置 |
| --- | --- | --- |
| 刊登、改价、类目属性、竞品价格 | `PublishConnector` | `ecom/publish/connector`，复用店铺授权 |
| 买家消息、评价、请求评价 | `MessageConnector` | `ecom/cs/connector` |
| 广告结构、报告、竞价预算 | `AdsConnector` | `ecom/ads`，授权字段名称写 `ecom.label.ads.cred.*` |

注册为 Bean 后，对应页面自动出现该平台的选项和按钮。

## 5. 测试

在 `lemon-modules/lemon-ecom/src/test/.../connector` 下用 `PlatformStubServer`（基于 JDK 自带的 `HttpServer`）模拟平台：把店铺的自定义地址指向本地服务，验证签名、授权、分页与续拉、报文转换、部分失败和错误处理。集成层面的同步、回调、库存回传、令牌刷新可参考 `EcomSyncHubTests`（用测试连接器覆盖），订单变化、重试和并发参考 `EcomOrderLogicTests`。

正式接入前用真实开发者账号联调，把需要核对的点写进连接器的 javadoc 和主项目的 `docs/platforms.md`。

## 6. 平台开发者后台

- 申请开发者账号与应用，获取应用密钥；
- OAuth 平台登记回调地址 `https://<你的域名>/api/ecom/oauth/callback/foo`，并在后端配置 `LEMON_ECOM_PUBLIC_URL`；
- 申请订单、发货、库存、商品等所需的接口权限。
