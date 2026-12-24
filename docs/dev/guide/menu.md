---
order: 4
---

# 菜单与权限

## 菜单层级

`sys_menu` 的一级目录是**模块**，和「首页」一起显示在顶部导航；模块下可以再建不填路由地址的二级目录作为侧边栏**分组**，页面地址仍是完整路径。电商的页面地址统一为 `/ecom/<页面>`，模块只是导航上的归类：

| 模块 | 分组 |
| --- | --- |
| 商品管理 `/product` | 商品资料、刊登定价、产品开发 |
| 订单管理 `/order` | 订单处理、售后客服、订单设置 |
| 运营管理 `/ops` | 店铺管理、广告管理、运营监控、数据分析、智能运营 |
| 物流管理 `/logistics` | 头程物流、FBA、海外仓 |
| 供应链 `/scm` | 补货采购、1688 采购、批发销售、往来单位、进销存报表 |
| 仓库管理 `/wms` | 库存作业、库存查询、库存控制、基础资料 |
| 财务管理 `/fin` | 平台结算、总账、应收应付、资金与费用、资产与成本、预算与分析、期末与设置 |
| 智能、流程中心、系统管理、系统监控 | - |

登录后前端请求 `/auth/menus`，按菜单的 `component`（相对 `lemon-web/src/views`，如 `ecom/order/index`）动态注册路由。

![菜单管理](/images/dev/guide/menu.jpg)

## 新增页面的步骤

1. **菜单**：在 `sql/init.sql` 的 `sys_menu` 中登记页面（类型 `C`，父菜单为所在分组，路径 `/ecom/foo`，组件路径 `ecom/foo/index`）和按钮（类型 `F`，权限标识如 `ecom:foo:list` / `add` / `edit` / `remove`）。菜单 ID 按所在区段选择不冲突的值。
2. **接口权限**：Controller 方法加 `@PreAuthorize("@ss.hasPerm('ecom:foo:list')")`，增删改加 `@OperLog`。
3. **按钮权限**：前端用 `v-perm="'ecom:foo:add'"`，操作列用 `TableActions` 的 `perm` 属性。
4. **内置角色授权**：在 `sys_role_menu` 中给超级管理员以外需要的内置角色（电商运营、总经理、普通用户只读等）勾选页面和按钮；勾选页面会连带所在分组和模块。
5. **功能模块**：放在已有分组下的页面自动归入对应功能模块；放在新位置时要在 `SysFeatureCatalog` 中登记，`TenantTests.industryTemplate` 会检查每个页面都属于某个模块。
6. **英文名称**：在 `locales/en-US/menu.js` 中按菜单 ID 补英文。
7. **首页待办**（可选）：实现 `framework/todo/TodoProvider`，链接带筛选参数（如 `/ecom/order?localStatus=EXCEPTION`），页面在 `onMounted` 中按参数筛选。

### 已有的库：同时写升级脚本

`init.sql` 只用于新建的库。菜单、字典、授权的变更还要写进 `db/upgrade` 的升级脚本，已有的库在启动时自动执行，用 `NOT EXISTS` 保证可重复执行：

```sql
INSERT INTO sys_menu (id, parent_id, name, type, path, component, perms, icon, sort, visible, status, create_time, update_time)
SELECT 700, 983, '示例页面', 'C', '/ecom/foo', 'ecom/foo/index', 'ecom:foo:list', 'TagsOutlined', 9, 1, 1, NOW(), NOW()
FROM (SELECT 1 AS x) t WHERE NOT EXISTS (SELECT 1 FROM sys_menu WHERE id = 700);

-- 内置角色授权
INSERT INTO sys_role_menu (role_id, menu_id)
SELECT r.id, m.id FROM sys_role r JOIN sys_menu m ON m.id IN (700)
WHERE r.id IN (1, 5) AND NOT EXISTS (SELECT 1 FROM sys_role_menu x WHERE x.role_id = r.id AND x.menu_id = m.id);
```

脚本命名、登记和其他注意事项见 [编写升级脚本](/dev/deploy/upgrade#编写升级脚本)。

直接改库后要清理权限缓存（Redis 中的 `login:perms:*`）。

## 角色与数据权限

![角色管理](/images/dev/guide/role.jpg)

- 角色的「菜单权限」决定功能，「数据权限」决定可见部门；电商数据另按店铺授权过滤，见 [权限与店铺数据权限](/dev/architecture/permission)。
- 查询需要按部门隔离的单据：表里加 `dept_id`、`create_by`，查询方法加 `@DataPermission(table, deptColumn, userColumn)`。新的电商表只要有 `store_id` 列就会自动按店铺过滤。
