---
order: 3
---

# 配置说明

配置文件在 `lemon-admin/src/main/resources`：

| 环境 | 配置文件 | 数据库 | 缓存 |
| --- | --- | --- | --- |
| 公共 | `application.yml` | - | - |
| dev（默认） | `application-dev.yml` | 本机 MySQL `lemon_ecom` | 本机 Redis |
| prod | `application-prod.yml` | 全部取环境变量，无默认值 | Redis |
| test | 测试资源中的配置 | H2 内存库 | 内存缓存 |

切换环境：`--spring.profiles.active=prod`。

## 常用配置项

| 配置项 | 环境变量 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `spring.datasource.url` 等 | `DB_URL`、`DB_USERNAME`、`DB_PASSWORD` | dev 为本机 | MySQL 连接，URL 需带 `nullCatalogMeansCurrent=true` |
| `spring.data.redis.*` | `REDIS_HOST`、`REDIS_PORT`、`REDIS_PASSWORD` | 本机 | Redis |
| `lemon.jwt.secret` | `JWT_SECRET` | dev 有默认值 | 登录令牌签名密钥，生产必须设置，至少 32 字节；**店铺、海外仓、1688、17TRACK 授权的加密密钥也由它派生** |
| `lemon.tenant.enabled` | `LEMON_TENANT_ENABLED` | `false` | SaaS 多租户 |
| `lemon.demo.enabled` | `LEMON_DEMO_ENABLED` | `false` | 演示模式：只能查看，不能新增、修改、删除 |
| `lemon.ecom.demo-data.auto-generate` | `LEMON_ECOM_DEMO_DATA` | `false`（`bootTestRun` 为 `true`） | 启动后自动生成电商演示数据 |
| `lemon.ecom.public-url` | `LEMON_ECOM_PUBLIC_URL` | 空 | 后端外网地址（含 `/api`），用于 OAuth 回调地址和刊登时的图片公网地址，见 [OAuth 授权](/dev/architecture/oauth) |
| `lemon.cache.type` | - | `redis` | `redis` 或 `memory`（memory 只用于体验和测试，不支持多实例） |
| `lemon.upload.path` | - | `./uploads` | 上传文件目录，通过 `/api/files/**` 访问（商品图片、面单等） |
| `lemon.upload.attachment-path` | - | `./attachments` | 业务附件目录，不公开访问，按单据权限下载 |
| `lemon.job.enabled` | - | `true` | 定时任务调度；`false` 时只能在「定时任务」中手动执行 |
| `lemon.ai.secret-key` | `LEMON_AI_SECRET_KEY` | 空（取 JWT 密钥） | 加密保存「AI 设置」中 API Key 的密钥 |
| `lemon.miniapp.*` | `LEMON_MINIAPP_APP_ID`、`LEMON_MINIAPP_APP_SECRET`、`LEMON_MINIAPP_SUBSCRIBE_TEMPLATE_ID` | 空 | 微信小程序登录与审批提醒 |
| `lemon.jwt.expire-hours`、`lemon.security.*` | - | 12 小时等 | 登录有效期、密码策略的默认值，页面「参数设置」修改后以页面为准 |

::: danger 不要随意更换 JWT_SECRET
店铺授权（`CredentialCipher`，AES-256-GCM）的密钥由 `lemon.jwt.secret` 经 SHA-256 得到。更换后已保存的店铺、海外仓、1688 授权都无法解密，需要逐个重新填写或重新授权。
:::

## 页面中的配置

不需要重启的配置在页面中维护：

| 位置 | 内容 |
| --- | --- |
| 系统管理 → 参数设置（平台专属） | 系统名称、水印、登录验证码、密码策略、会话、附件大小上限 |
| 系统管理 → 业务参数（按租户） | 直接开单、单据先存草稿、超收超发比例、信用额度控制、默认税率等 |
| 系统监控 → 定时任务 | 订单同步、库存回传、广告同步、海外仓同步等任务的 Cron、参数、启停 |
| 订单管理 → 物流跟踪 → 跟踪设置 | 审核前地址校验、17TRACK 密钥、轨迹预警时限 |
| 智能 → AI 设置（按租户） | 大模型服务商、API Key、模型、功能开关、每月用量上限 |
