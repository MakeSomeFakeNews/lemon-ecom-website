---
order: 7
---

# 单据公共组件

新写单据时直接使用下面的组件，不要在业务 Service 中重复实现：

| 场景 | 组件 | 说明 |
| --- | --- | --- |
| 接入审批 | `framework/workflow/ApprovalFlow`、`ApprovalSupport` | 声明 `ApprovalFlow` 常量（流程标识 + 业务标识前缀，上线后不能修改），提交用 `approvalSupport.submit(flow, id, 变量, 直接生效, 改为审批中, 记录实例 ID)`（流程未发布时直接生效）；撤回用 `cancelIfRunning`；结果在 `@EventListener` 中 `FLOW.onFinished(e, (id, approved) -> ...)` |
| 订单、包裹的写入 | `EcomTx`、`EcomOrderService.lock` | 先锁订单再锁包裹，读已提交隔离级别（默认的可重复读在等到锁之后仍读旧快照） |
| 状态流转 | `framework/data/StatusTransitions` | 按原状态条件更新：`change`（失败提示刷新）、`tryChange`、`changeFromAny` |
| 按数据权限读取 | `framework/security/datascope/DataScopes` | `load(rule, loader)`、`require(...)`，看不到的数据视为不存在；电商数据按店铺用 `EcomStoreScope.require` |
| 明细行整体替换 | `framework/data/DetailLines` | 先删后用 XML 多值 INSERT 插入 |
| 只取前几条 | `framework/data/Queries` | `first`、`limit`，不在 Java 中写 `.last("LIMIT 1")` |
| 金额、数量 | `common/util/Decimals` | 金额 2 位、数量和单价 4 位，HALF_UP |
| 制单人 | `CreateByInnerInterceptor` | 插入时自动填当前用户 |
| 单据编号 | `DocNoService.next(规则标识)` | 在本模块 `XxxDocNos` 中声明 `DocNoCatalog`，「编码规则」页面据此列出 |

## 接入审批示例

以头程货件为例：

```java
// 1. 声明业务流程及其变量（EcomFlowBusinesses），名称写消息键
@Bean
public FlowBusiness inboundFlow() {
    return FlowBusiness.of("ecom_inbound", "ecom.label.inboundApproval",
            number("amount", "ecom.label.inboundCost"),
            number("totalQty", "ecom.label.totalQty"),
            text("storeName", "ecom.label.store"));
}

// 2. Service 中提交（EcomInboundService）
static final ApprovalFlow FLOW = new ApprovalFlow("ecom_inbound", "ecom_inbound:");

public boolean submit(Long id) {
    EcomInbound i = require(id);
    Map<String, Object> vars = Map.of("amount", totalCost(i), "totalQty", i.getTotalQty(), "storeName", storeName);
    return approvalSupport.submit(FLOW, id, vars,
            () -> ship(i),                                            // 流程未发布：直接发运
            () -> StatusTransitions.change(inboundMapper, EcomInbound::getId, id, EcomInbound::getStatus,
                    InboundStatus.DRAFT, InboundStatus.APPROVING, "ecom.error.inboundStatusChanged"),
            instanceId -> saveInstanceId(id, instanceId));            // 记录流程实例
}

// 3. 监听结果（与审批操作在同一事务中，抛异常会回滚审批）
@EventListener
@Transactional
public void onFlowFinished(FlowFinishedEvent e) {
    FLOW.onFinished(e, (id, approved) -> {
        if (approved) ship(inboundMapper.selectById(id)); else backToDraft(id);
    });
}
```

流程变量要与 `flowApi.start` 实际传入的一致：设计器的条件分支、流程详情的「业务信息」都依赖它。

## 数据访问规范

- **SQL 只写在 mapper XML 里**，Java 中不写 SQL 字符串（包括 `.apply`、`.inSql`、`.setSql`、`.last`）；单表简单条件可用 `Wrappers`。
- 统计在数据库中 `GROUP BY` / `COUNT`；批量写入用单条多值 `INSERT`；关联查询用 JOIN 避免 N+1；不对索引列套函数。
- 列表接口不返回大字段（平台原始报文、描述）和敏感字段（授权）。
- 分页单页上限 500，无 WHERE 的 UPDATE / DELETE 会被拦截。
- 跨模块只允许只读 JOIN，写操作经过所属模块的 Service。
- 新增业务表引用物料、仓库、客户、供应商、用户时，在本模块 `XxxRefMapper.xml` 中登记引用检查；引用客户 / 供应商时还要在 `XxxMergeMapper.xml` 中登记合并迁移。
- 缓存通过 `CacheService`，新增缓存前缀登记到 `CacheMonitorService.CACHES`。

## 订单变更与并发

订单变更使用 `POST /scm/{kind}/order/{id}/change`。打开抽屉时保留订单 ID、往来单位、版本和原始明细，不要用后台刷新后的版本号替换仍在编辑的表单版本。只新增行或只改优惠时没有原行 ID 作依据，提交前也要复核详情。加载失败或确认框所属详情失效时，停止操作并重读。

例如，订单详情当前版本为 3，用户只把明细 42 的数量改为 6，可以提交以下内容。

```json
{
  "reason": "按到货计划调整数量",
  "expectedVersion": 3,
  "lines": [
    { "action": "MODIFY", "orderItemId": 42, "qty": 6 }
  ]
}
```

- `qty`、`price`、`deliveryDate` 省略或为 `null` 时保持原值。交期需要恢复到订单日期时，使用订单的交货日期，表头也无交货日期时传 `clearDeliveryDate: true`。空变更不能推进版本。
- 保存草稿修改、合并往来单位、变更生效都会使版本递增。提交变更时锁定表头后先核对版本，再分配变更单号和锁定明细。旧客户端仅在订单从 V1 起全部升版均由变更单生效产生时可省略版本。
- 变更生效时核对 `basis_partner_id`、版本及原金额。已有变更在审批时拒绝反审核或合并来源单位。对升级前缺少快照且没有原单行的待审申请，请先驳回再提交。
- 只有 `APPROVED` 表示变更已生效。读取历史记录失败时保留提交结果，提示用户重新核对。不要把 `REJECTED` 当成已生效。

## 试算、草稿和过账

引用订单时，采购入库和销售出库用 `POST /scm/{kind}/estimate-execution` 试算。退货试算以本位币返回。前端应以当前来源和最后一次有效请求为准，加载期间禁用保存，重试不得覆盖用户为该来源手选的仓库。

| 环节 | 核对事项 |
| --- | --- |
| 金额分配 | `OrderLineAmounts` 按订单明细计算本单总量，区分普通量、待补量及超量，再逐行分配。不要用四位展示价乘回总量。独立过账的不同单据各自取整 |
| 本位币转换 | `TradeBaseAmounts` 复用初始快照和累积余额。对完整的同汇率历史，原币耗尽时处理可退本位币尾差。货款、优惠和税额都须校验拆行前后合计 |
| 库存和报表 | 明细 `stock_cost_amount` 记录销售实际分配的本位币库存成本，`discount_share_net` 记录不含税优惠。旧行允许为空。历史成本不全时使用回退口径并保留缺失提示 |
| 关单 | 优惠前计价起点和净额分摊起点分开保存。关单调整可能产生红蓝两张调整单，财务按方向入账，期间成本不能按调整单数量重复计算 |
| 取号 | `WmsDocSequenceMapper.lock` 以租户和编号键原子创建或递增流水。锁定、读号与业务单据写入必须在同一事务内完成 |

回归时同时对照合并录入、同单按库位拆行、分单过账和最后一次全退。核对原币、本位币、库存金额、税额、账龄和各凭证科目余额。升级路线还应覆盖部分退款、改价后退补和连续扩量。详见[升级与发版](../deploy/upgrade)。

## 事务

- 有两次及以上写操作的 public 方法加 `@Transactional`，加在被外部调用的入口上。
- 事务内不做平台接口、海外仓、物流商、大模型等外部调用，改用 `@TransactionalEventListener(AFTER_COMMIT)` 或在事务之外调用后再开事务写结果（如刊登：领取 → 调用连接器 → 在事务中写结果）。
- **先锁后读**：修改、删除、确认同一张单据时，事务中的第一个读取用 `FOR UPDATE` 锁定表头，再读明细、校验状态。MySQL 默认的可重复读在普通读取之后再加锁，读到的仍是旧快照；必须先普通读取的，用 `EcomTx` 或 `READ_COMMITTED`。条件更新要检查影响行数，为 0 时抛出异常回滚。
- 金额分摊用 `Allocations.allocate`（最大余数法）：各份非负、合计严格相等，不要自己把尾差补到某一行。
- 定时任务、批量操作逐条处理时每条一个事务（`TransactionTemplate`），一条失败不影响其他。
