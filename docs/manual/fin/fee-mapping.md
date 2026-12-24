---
order: 3
---

# 费用映射

各平台结算报告中的费用名称五花八门（亚马逊的 `FBAPerUnitFulfillmentFee`、`StorageRenewalBilling`，虾皮、TikTok Shop 收入报告的中英文列名等）。费用映射把「平台 + 原始类型名」对应到系统的结算明细类型，导入或自动拉取结算报告时就不用逐行手工填写类型，费用也能准确归类到利润分析的各个费用项。

## 页面入口

财务管理 → 平台结算 → 费用映射

![费用映射](/images/manual/fin/fee-mapping-list.jpg)

## 列表

**查询条件**：平台、系统类型、原始类型名（模糊查询）。

**列表列**：

| 列 | 说明 |
| --- | --- |
| 平台 | 映射适用的平台；平台为「其他」的显示「通用」 |
| 原始类型名 | 平台结算报告中的类型 / 费用名称；系统预置的带「内置」标签 |
| 系统类型 | 对应的结算明细类型 |
| 状态 | 启用 / 停用，可直接切换；停用的映射在导入时不使用 |
| 备注 | |

**工具栏**：「新增映射」，旁边的提示图标说明识别规则。**行操作**：编辑、删除。

## 新增 / 编辑映射

![新增映射](/images/manual/fin/fee-mapping-form.jpg)

| 字段 | 必填 | 说明 |
| --- | --- | --- |
| 平台 | 是 | 选择「其他」为通用映射：店铺平台没有对应的映射时使用 |
| 原始类型名 | 是 | 平台结算报告中的类型 / 费用名称，匹配时忽略首尾空格和大小写；同一平台下不能重复 |
| 系统类型 | 是 | 订单收入、退款、平台佣金、配送费、仓储费、长期仓储费、移除 / 弃置费、退货处理费、入库配置费、订阅费、促销费、优惠券、秒杀费、广告费、赔偿、预留 / 释放、平台代收代缴税、其他费用、调整 |
| 备注 | 否 | |

## 识别规则

**按模板导入**结算报告时，「类型」列为空的行按以下顺序识别「原始类型」：

1. 按店铺所属平台的映射查找；
2. 找不到时按通用映射（平台「其他」）查找；
3. 原始类型直接写成系统类型的代码（如 `STORAGE`）也可以识别。

仍识别不了时提示该原始类型无法识别，整批不导入。到这里补充映射后重新导入即可。

**亚马逊结算报告**（自动拉取或上传）的每笔明细有交易类型、金额类型、金额说明三个名称，系统从具体到一般依次匹配：

1. 组合名称：`交易类型/金额类型/金额说明`、`交易类型/金额说明`、`金额类型/金额说明`；
2. 单个名称：先金额说明，再金额类型，最后交易类型（订单、退款类交易不用交易类型判断）。

需要把同名费用分开时，用组合名称新增映射，如 `ItemFees/Commission`。`Principal`、`Shipping` 等只有属于商品价格时才记为订单收入，在退款交易中记为退款。

找不到映射的费用**不会**阻止导入，先记为「其他费用」。报告任务的说明中列出这些名称，可以直接复制来新增映射；补充后删除未确认的结算单，再到「平台结算」手动「从亚马逊拉取」重新导入。

## 内置映射

系统预置了常见的映射（带「内置」标签），可以修改或停用：

- **亚马逊结算报告**：Principal（订单收入）、Commission、RefundCommission、VariableClosingFee、FixedClosingFee、DigitalServicesFee（平台佣金）、FBAPerUnitFulfillmentFee（配送费）、Storage Fee、StorageRenewalBilling（仓储费 / 长期仓储费）、RemovalComplete（移除费）、FBACustomerReturnPerUnitFee（退货处理费）、FBAInboundPlacementServiceFee（入库配置费）、Subscription Fee（订阅费）、CouponRedemptionFee（优惠券）、LightningDealFee（秒杀费）、Cost of Advertising、ProductAdsPayment（广告费）、FBAInboundTransportationFee（入库配置费）、REVERSAL_REIMBURSEMENT、WAREHOUSE_LOST（赔偿）、Previous / Current Reserve Amount（预留）、BalanceAdjustment（调整）、Tax、MarketplaceFacilitatorTax-*（平台代收代缴税）等。
- **虾皮、TikTok Shop 收入报告**的常见列名，以及一组通用名称。

## 注意事项

- 修改映射只影响之后导入的结算报告，已导入的结算明细类型不变。
- 类型也决定平台费用的入账科目：预留默认记其他应收款，代收代缴税默认记其他应付款，其余默认记销售费用，见「[凭证科目设置](./account-rule#电商平台费用)」。
- 结算明细类型决定费用在利润分析中的归类（佣金、配送费、仓储费分摊、退货处理费、其他费用等），以及哪些费用回写订单、哪些参与分摊，见「[平台结算](./platform-settlement)」。
- 权限：`ecom:feeMapping:list/add/edit/remove`。内置角色中电商运营可维护，会计等其他角色只读。
