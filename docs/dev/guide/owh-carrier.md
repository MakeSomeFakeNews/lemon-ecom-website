---
order: 2
---

# 新增海外仓 / 物流商

海外仓和物流商的连接器与电商平台相互独立，授权分别保存在「海外仓账号」和「物流渠道」上。

## 新增海外仓服务商

海外仓即「映射了服务商仓库代码的系统仓库」：ERP 中海外仓仍是一个普通仓库，库存、成本、出入库单照常；仓库映射决定它属于哪个服务商账号的哪个仓库，SKU 按账号的 SKU 映射转换（没有映射的按物料编码）。

1. 在 `OwhProvider` 枚举（及系统字典 `ecom_owh_provider`，`init.sql` 与 [升级脚本](/dev/deploy/upgrade#编写升级脚本) 都要写）中加入服务商，`npm run gen:enums`，补英文字典。
2. 实现 `owh/connector/OwhConnector` 并注册为 Bean：

```java
@Component
public class FooOwhConnector implements OwhConnector {
    public OwhProvider provider() { return OwhProvider.FOO; }
    public OwhInfo info() { ... }        // 授权字段（CarrierField）、正式 / 测试地址、能力 OwhCapability
    // warehouses / products / inventory：仓库、物流产品、库存（可用 / 在途 / 锁定，内部分页取完）
    // createInbound / queryInbound：入库单（ASN 按箱 × SKU）与收货数量
    // createOutbound / queryOutbound / cancelOutbound：一件代发出库、运单号与承运商、取消或截单
    // createReturn / queryReturn：退件与质检结果（良品 / 不良品）
    // createTransferOut / queryTransferOut：调拨出库（B2B）
    // cancelInbound / cancelReturn：取消已推送、还没有收货的单据
    // findInbound / findOutbound / findReturn：按参考号查找服务商已有的有效单据，没有时返回 null
    // fees：按日期区间的费用流水
}
```

3. 不支持的操作不声明对应能力，页面会隐藏按钮（例如没有作废退件单接口时显示「标记已作废」）。
4. 授权字段名称写进 `ecom.properties`。

::: warning 防止重复创建
创建接口超时时，服务商可能已经创建成功，直接重推会重复发货。框架用 `EcomOwhSupport.createOnce` 处理：创建失败后，以及重推以前失败过的单据之前，先按参考号查找，已存在就直接关联。因此创建时要把草稿中的参考号传给服务商，并实现对应的 `find*` 方法，查找结果**不含已取消的单据**。服务商没有查询接口时保留默认实现（返回 `null`），超时后需要人工确认，例如万邑通的入库单。
:::

服务商接口都在事务之外调用；入库收货完成后由 `EcomOwhInboundService` 签收 ERP 来源单据（头程货件或在途调拨），出库拿到运单号后按现有流程发货并回传平台，退件收货后调用退货入库——这些业务逻辑与服务商无关，新服务商只需要实现协议。

![海外仓账号](/images/dev/guide/owh-account.jpg)

测试参考 `OwhConnectorsTest`（核对各服务商的报文字段与状态映射）和 `EcomOverseasWarehouseTests`：用本地 HTTP 服务模拟服务商，覆盖签名、库存同步与差异调整、入库推送与部分收货、一件代发与截单、响应丢失后不重复发货、费用入账、退件与调拨。

## 调拨查单与撤单

同一调拨可能经历请求超时、人工核对、换仓重提和迟到受理。接入服务商时，需把普通包裹查询与调拨核对分开验证。

1. 按首次推送时间和参考号覆盖完整查询范围。递四方最多查询 12 段，每段不超过 30 天，在首次请求和当前时间两端各预留 10 分钟。范围不足、总数与分页不一致或上游错误时保持待核对。
2. 用 `TransferOrders` 校验参考号、单号、仓码及状态。历史作废单按各自仓码核对终态。当前有效单只允许一张。按单号重查时仍需检查同页的其他有效单，包括撤单结果不确定后的恢复同步。
3. 网络调用放在数据库行锁之外。发出撤单之前重新读取并核对本次操作标识。相同目标的可信已出库回执优先于迟到的处理中状态。冲突时停止撤单，按需保留已出库待同步标记。
4. 只有确定仍可取消时才调用服务商。已受理截单要等待终态。未知状态、撤单超时、库存写入失败或中断都需保留可恢复路径，不能自动重复撤单。

建议回环测试同一参考号有多张历史作废单的正常路径、两次撤单查询逆序返回、同步和撤单竞争、服务商返回 503 后同页出现另一张有效单。分别断言 HTTP 撤单次数、在途库存单数量、调拨状态及后续同步能否恢复。

## 新增物流商

1. 在 `EcomCarrier` 枚举和系统字典 `ecom_carrier`（`init.sql` 与升级脚本）中加入物流商，`npm run gen:enums`，补英文字典。
2. 实现 `carrier/CarrierConnector`：`info()`（授权字段、正式 / 测试地址）、`createOrder`（下单取号，返回运单号）、`findOrder`（按客户单号查找已有的有效订单，超时后重新申请前调用）、`label`（面单 PDF）、`cancel`、`track` / `trackInfo`（轨迹与归一状态）。
3. 轨迹描述归一为 `EcomTrackStatus`（暂无轨迹、已揽收、运输中、到达待取、已签收、异常、退回），可复用 `TrackStatusNormalizer` 的多语言关键词判断。

物流渠道上选择对接的物流商并填写授权、环境与自定义地址后，「包裹打单」中即可批量申请运单号、打印面单（面单保存在附件目录 `ecom-label/yyyy/MM/`）。没有对接的渠道手工填写运单号；轨迹查不到时由 17TRACK 兜底。

![物流渠道](/images/dev/guide/logistics.jpg)

测试参考 `CarrierConnectorTests`（本地 HttpServer 模拟物流商）。
