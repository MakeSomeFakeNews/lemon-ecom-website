---
order: 1
---

# 模块与依赖

## 模块依赖

模块依赖只允许单向，由各模块的 `build.gradle` 声明、Gradle 强制，不能形成循环：

```mermaid
flowchart LR
  common[lemon-common] --> framework[lemon-framework]
  framework --> system & workflow & ai & wms
  system --> monitor --> dashboard
  wms --> scm --> fin --> ecom
  admin[lemon-admin<br/>组装全部模块] -.-> dashboard & workflow & ai & ecom
```

- `wms ← scm ← fin ← ecom`：电商依赖财务、供应链、仓库；`system ← monitor ← dashboard`；`workflow`、`ai` 只依赖 framework。
- 上游需要下游的能力时，由 framework 定义接口或事件、下游模块实现。例如电商取汇率用 `framework/finance/ExchangeRateProvider`（财务实现），校验负责人用 `framework/org/UserLookup`（系统实现），工作流用 `framework/workflow/FlowApi`，AI 问数工具实现 `framework/ai/AiTool`。
- **跨模块访问数据**：Java 代码只注入本模块的 Mapper，读写其他模块的表一律调用所属模块的 Service。例如订单出库调用 `ScmTradeDocService.create` 生成销售出库单，头程货件发运调用 `WmsStockDocService.createConfirmed` 生成在途调拨单，平台结算调用 `FinSettlementService.create` 生成收款单。mapper XML 中跨模块的只读 JOIN（看板、利润报表、进销存报表）允许保留，写操作必须经过所属模块的 Service。

## 业务联动

```mermaid
flowchart TB
  subgraph 电商[lemon-ecom]
    O[平台订单<br/>导入 / 同步]
    PK[包裹<br/>取号、打单]
    RT[退货退款]
    IB[头程货件]
    ST[平台结算]
    PF[利润]
  end
  subgraph 供应链[lemon-scm]
    SO[销售出库<br/>客户 = 店铺对应的客户]
    SR[销售退货]
    PO[采购订单 / 入库]
  end
  subgraph 仓库[lemon-wms]
    OUT[出库单 · 库存 · 移动加权成本]
    TR[在途调拨<br/>本地仓 → 平台仓 / 海外仓]
    IN[入库单]
  end
  subgraph 财务[lemon-fin]
    AR[应收单]
    RC[收款单 · 核销]
    AP[应付单]
    V[凭证]
  end
  O --> PK -- 发货 --> SO --> OUT
  SO -- TradeDocConfirmedEvent --> AR
  PK -. 事务提交后回传平台 .-> X[电商平台]
  RT -- 退货入库 --> SR --> IN
  SR --> AR
  IB -- 发运 --> TR -- 签收 --> IN
  IB -. 按批次的头程成本 .-> PF
  ST -- 确认 --> RC --> AR
  ST -. 实际费用回写订单 .-> PF
  PO --> IN --> AP
  FI[FBA 入库计划] -- 生成 --> IB
  FR[货代询价] -. 运费写回 .-> IB
  IB --> CD[报关单据]
  AR & AP & RC --> V
```

- 由业务单据生成的仓库单据保存即确认，`wms_stock_doc.source_no` 记录来源单号；库存不足、序列号不在库等错误会让整张业务单据回滚。平台订单批量出库时每张订单一个事务，失败的订单记为异常并返回原因。
- 平台订单出库生成的销售出库单不能修改删除，订单层面的撤销走退货退款。
- 店铺新建时自动建立对应的客户（编码 `ST-店铺编码`，改名同步），平台订单的出库、应收都挂在它下面；平台结算按净额生成收款单，平台费用按类型生成红字应收，一起核销这个客户的应收，多出部分转预收。
- 头程货件发运生成在途调拨单（调入平台仓或海外仓），签收后调拨收货；头程费用按数量、重量、体积或货值分摊为单件头程成本，平台配送订单出库时按先进先出的货件批次计入物流成本，见 [利润口径](./profit#头程成本按批次)。
- 头程货件、海外仓调拨生成的在途调拨单只能在来源单据中收货：wms 定义契约 `TransferReceiveOwner`，电商实现 `EcomTransferReceiveOwner`，仓库的「调拨单」不显示「收货」并提示来源。
- FBA 入库计划本身不动库存，完成后为每个亚马逊货件生成头程货件草稿；货代询价选定后把运费、承运商、物流渠道写回头程货件；报关单据由头程货件生成并保存快照。
- 多渠道配送用某个亚马逊店铺的 FBA 库存发其他平台的订单：配送单对应一个包裹，提交时把发货仓改为平台仓，拿到运单号后走原有的发货流程，库存只扣减一次。
- 海外仓的入库、一件代发、退件、调拨同样落到 ERP 的在途调拨、销售出库、销售退货上，见 [新增海外仓 / 物流商](/dev/guide/owh-carrier)。

## 模块内的公共机制

| 机制 | 位置 | 说明 |
| --- | --- | --- |
| 引用检查 | `framework/ref/ReferenceChecker` | 物料、仓库、客户、供应商、用户被店铺、在线商品、订单、货件、物流渠道引用时不能删除（`EcomReferenceChecker` + `EcomRefMapper.xml`） |
| 往来单位合并 | `framework/ref/PartnerMergeHandler` | 合并客户 / 供应商时迁移店铺对应的客户、物流渠道的供应商（`EcomPartnerMergeHandler`） |
| 首页待办 | `framework/todo/TodoProvider` | 待处理 / 异常 / 逾期未发货订单、在途货件、待处理退货等（`EcomTodoProvider`） |
| 单据编号 | `DocNoService` | 头程货件 `HJ`、退货退款 `TK`、包裹 `PK`、发货计划 `FP`、采购计划 `CJ`、开发项目 `KF`、FBA 入库计划 `FBJ`、报关单据 `BGD`、货代询价 `XJ`、多渠道配送 `MCF`、海外仓单据 `OWI` / `OWO` / `OWR` / `OWT` 等，在 `EcomDocNos` 等类中声明 |
| AI 问数工具 | `framework/ai/AiTool` | 销售与利润、补货建议、商品分析、销量预测、利润对比、广告、退货差评、订单问题、FBA 等 9 个工具（`ecom/ai`、`ecom/assistant/tool`） |
| 服务端生成 PDF | `framework/print/PdfPrinter` | 不经过前端组装的单据，如 VAT 发票（`VatInvoicePdf`），由系统模块的 `JasperPdfPrinter` 实现 |
| 收款单被删除 | `FinSettlementDeletedEvent`（财务模块） | 删除结算生成的收款单时清除关联，已登记到账的拒绝删除（`EcomSettlementReceiptListener`） |
