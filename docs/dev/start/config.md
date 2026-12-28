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
| test（需要测试代码） | 测试资源中的配置 | H2 内存库 | 内存缓存 |

切换环境：`--spring.profiles.active=prod`。

## 常用配置项

| 配置项 | 环境变量 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `spring.datasource.url` 等 | `DB_URL`、`DB_USERNAME`、`DB_PASSWORD` | dev 为本机 | MySQL 连接，URL 需带 `nullCatalogMeansCurrent=true` |
| `spring.data.redis.*` | `REDIS_HOST`、`REDIS_PORT`、`REDIS_PASSWORD` | 本机 | Redis |
| `lemon.jwt.secret` | `JWT_SECRET` | dev 有默认值 | 登录令牌签名密钥，生产必须设置，至少 32 字节 |
| `lemon.ecom.credential.key` | `LEMON_CREDENTIAL_KEY` | 空（取 `lemon.jwt.secret`） | 加密保存店铺、广告、物流、海外仓、1688 等平台授权的密钥，建议单独设置 |
| `lemon.ecom.credential.old-keys` | `LEMON_CREDENTIAL_OLD_KEYS` | 空 | 以前使用过的密钥，逗号分隔，更换密钥后用来解密已保存的授权 |
| `lemon.tenant.enabled` | `LEMON_TENANT_ENABLED` | `false` | SaaS 多租户 |
| `lemon.demo.enabled` | `LEMON_DEMO_ENABLED` | `false` | 演示模式：只能查看，不能新增、修改、删除 |
| `lemon.ecom.demo-data.auto-generate` | `LEMON_ECOM_DEMO_DATA` | `false`（`bootTestRun` 为 `true`） | 启动后自动生成电商演示数据 |
| `lemon.ecom.public-url` | `LEMON_ECOM_PUBLIC_URL` | 空 | 后端外网地址（含 `/api`），用于 OAuth 回调地址和刊登时的图片公网地址，见 [OAuth 授权](/dev/architecture/oauth) |
| `lemon.cache.type` | - | `redis` | `redis` 或 `memory`（memory 只用于体验和测试，不支持多实例） |
| `lemon.upload.path` | `UPLOAD_PATH`（prod 必填） | `./uploads` | 上传文件目录，通过 `/api/files/**` 访问（商品图片等） |
| `lemon.upload.attachment-path` | - | `./attachments` | 业务附件、面单目录，不公开访问，按单据权限下载 |
| `lemon.job.enabled` | - | `true` | 定时任务调度；`false` 时只能在「定时任务」中手动执行 |
| `lemon.job.pool-size` | `LEMON_JOB_POOL_SIZE` | `6` | 每个实例同时执行的定时任务数 |
| `lemon.upgrade.enabled` | `LEMON_UPGRADE_ENABLED` | `true`（test 为 `false`） | 启动时自动升级数据库，见 [升级与发版](/dev/deploy/upgrade#数据库自动升级) |
| `lemon.ecom.connector.http-retry.*` | - | 开启，3 次，30 秒 | 平台接口返回 429 / 503 时的自动重试：`enabled`、`max-retries`、`max-wait-seconds` |
| `lemon.ai.secret-key` | `LEMON_AI_SECRET_KEY` | 空（取 JWT 密钥） | 加密保存「AI 设置」中 API Key 的密钥 |
| `lemon.miniapp.*` | `LEMON_MINIAPP_APP_ID`、`LEMON_MINIAPP_APP_SECRET`、`LEMON_MINIAPP_SUBSCRIBE_TEMPLATE_ID` | 空 | 微信小程序登录与审批提醒 |
| `lemon.jwt.expire-hours`、`lemon.security.*` | - | 12 小时等 | 登录有效期、密码策略的默认值，页面「参数设置」修改后以页面为准 |

::: warning 更换密钥
店铺等平台授权用 `CredentialCipher`（AES-256-GCM）加密，密钥取 `lemon.ecom.credential.key`，为空时取 `lemon.jwt.secret`。更换其中任何一个时，要把原来的填进 `LEMON_CREDENTIAL_OLD_KEYS`，否则已保存的授权无法解密，需要逐个重新填写或重新授权。步骤见 [更换授权密钥](/dev/deploy/env#更换授权密钥)。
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
