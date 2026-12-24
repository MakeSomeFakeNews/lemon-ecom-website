---
order: 2
---

# 环境变量与回调地址

## 环境变量

| 变量 | 必填 | 说明 |
| --- | --- | --- |
| `DB_URL` | prod 必填 | MySQL 连接，需带 `nullCatalogMeansCurrent=true`，例如 `jdbc:mysql://db:3306/lemon_ecom?useUnicode=true&characterEncoding=utf8&serverTimezone=Asia/Shanghai&nullCatalogMeansCurrent=true&allowPublicKeyRetrieval=true&useSSL=false` |
| `DB_USERNAME` / `DB_PASSWORD` | prod 必填 | 数据库账号 |
| `REDIS_HOST` / `REDIS_PORT` / `REDIS_PASSWORD` | prod 必填 | Redis；另有 `REDIS_DATABASE`，默认 0 |
| `JWT_SECRET` | prod 必填 | 登录令牌签名密钥，至少 32 字节（`openssl rand -base64 48`）；没有单独设置 `LEMON_CREDENTIAL_KEY` 时也用来加密平台授权，更换前先看 [更换授权密钥](#更换授权密钥) |
| `UPLOAD_PATH` | prod 必填 | 上传文件（商品图片等）目录，对应 `lemon.upload.path`；Docker 镜像已设为 `/data/uploads` |
| `LEMON_CREDENTIAL_KEY` | 否，建议设置 | 加密保存店铺、广告、物流、海外仓、1688 等平台授权的密钥，为空时使用 `JWT_SECRET` |
| `LEMON_CREDENTIAL_OLD_KEYS` | 更换密钥时 | 以前使用过的密钥，逗号分隔，用来解密已保存的授权 |
| `LEMON_JOB_POOL_SIZE` | 否 | 每个实例同时执行的定时任务数，默认 6 |
| `LEMON_UPGRADE_ENABLED` | 否 | 启动时自动升级数据库，默认 `true`；`false` 时由管理员手工执行脚本，见 [升级与发版](./upgrade#手工执行) |
| `LEMON_ECOM_PUBLIC_URL` | 接入 OAuth 平台或刊登时必填 | 后端外网地址，含 `/api`，如 `https://erp.example.com/api` |
| `LEMON_ECOM_DEMO_DATA` | 否 | `true` 时首次启动后自动生成演示数据，默认 `false` |
| `LEMON_TENANT_ENABLED` | 否 | SaaS 多租户，默认 `false` |
| `LEMON_DEMO_ENABLED` | 否 | 演示模式（只能查看），默认 `false` |
| `LEMON_AI_SECRET_KEY` | 否 | 加密 AI API Key 的密钥，为空时使用 `JWT_SECRET`；更换后需要在 AI 设置中重新填写 API Key |
| `LEMON_MINIAPP_APP_ID` / `LEMON_MINIAPP_APP_SECRET` | 用小程序时 | 微信小程序 AppID / AppSecret |
| `LEMON_MINIAPP_SUBSCRIBE_TEMPLATE_ID` | 否 | 审批提醒的订阅消息模板 ID |
| `JAVA_OPTS` | 否 | 后端 JVM 参数，Docker 默认 `-Xms512m -Xmx1g` |

Docker 部署时在 `docker/.env` 中设置，`docker-compose.yml` 会传给后端；数据库与 Redis 的地址、上传目录已固定，不用设置。另有 `WEB_PORT`、`MYSQL_ROOT_PASSWORD`、`IMAGE_PREFIX`、`IMAGE_TAG`、`NPM_REGISTRY`，见 `docker/.env.example`。

## 更换授权密钥

平台授权用 AES-256-GCM 加密保存。解密时依次尝试 `LEMON_CREDENTIAL_KEY`、`JWT_SECRET`、`LEMON_CREDENTIAL_OLD_KEYS`，所以按下面的方式更换，已保存的授权仍能使用：

| 场景 | 设置 |
| --- | --- |
| 原来没有设置 `LEMON_CREDENTIAL_KEY`，现在单独设置 | 直接设置 `LEMON_CREDENTIAL_KEY`，`JWT_SECRET` 保持不变 |
| 更换 `LEMON_CREDENTIAL_KEY` | 设置新密钥，原来的填在 `LEMON_CREDENTIAL_OLD_KEYS` |
| 更换 `JWT_SECRET` | 有授权是用它加密的，把旧的 `JWT_SECRET` 填在 `LEMON_CREDENTIAL_OLD_KEYS` |

- 旧数据在下次保存（修改店铺、刷新令牌）时改用新密钥加密，没有保存过的仍是旧密钥，`LEMON_CREDENTIAL_OLD_KEYS` 不要过早删除。
- 密钥丢失后已保存的授权无法恢复，需要重新填写或重新授权。请与数据库备份分开保管。
- 更换 `JWT_SECRET` 会让全部用户重新登录；没有设置 `LEMON_AI_SECRET_KEY` 时，AI 设置中的 API Key 要重新填写。

## 外网地址 lemon.ecom.public-url

部署在反向代理后面时，后端按请求推算的地址可能是内网地址，以下两处需要外网地址：

1. **OAuth 回调**：平台授权后浏览器跳回 `{public-url}/ecom/oauth/callback/<平台>`；
2. **刊登图片**：系统内的商品图片 `/api/files/...` 转为 `{public-url}/files/...` 交给平台下载。

各 OAuth 平台的店铺授权表单中有回调地址的登记说明（连接器的 `redirectNote`）。Nginx 要把 `/api/` 完整代理到后端，并保证这两个路径能从公网访问。

## 各平台回调地址登记

以 `LEMON_ECOM_PUBLIC_URL=https://erp.example.com/api` 为例，需要在各平台开发者后台登记的回调地址（Redirect URI）：

| 平台 | 回调地址 |
| --- | --- |
| 速卖通 | `https://erp.example.com/api/ecom/oauth/callback/aliexpress`（应用管理中的 Callback URL） |
| eBay | 回调用 RuName 表示：在 eBay 开发者后台「User Tokens」中把 RuName 的 Your auth accepted URL 设为 `https://erp.example.com/api/ecom/oauth/callback/ebay`，再把 RuName 填到店铺授权中 |
| 虾皮 Shopee | `https://erp.example.com/api/ecom/oauth/callback/shopee`（开放平台校验回调域名，需在应用设置中登记后端域名） |
| Lazada | `https://erp.example.com/api/ecom/oauth/callback/lazada`（应用管理中的 Callback URL） |
| TikTok Shop | `https://erp.example.com/api/ecom/oauth/callback/tiktok`（Partner Center 应用设置中的 Redirect URL，平台不使用授权链接中的回调地址） |
| 美客多 | `https://erp.example.com/api/ecom/oauth/callback/mercado_libre`（必须与应用后台登记的 Redirect URI 完全一致；跨境店铺在 Global Selling 的开发者后台创建应用，回调地址相同） |
| Amazon Ads | `https://erp.example.com/api/ecom/oauth/callback/amazon-ads`（LWA 安全配置文件的 Allowed Return URLs） |
| 1688 | `https://erp.example.com/api/ecom/oauth/callback/alibaba1688` |

亚马逊 SP-API、Shopify、Temu、沃尔玛、Ozon 在店铺上直接填写密钥 / 令牌，不需要回调地址。回调路径中的平台标识是平台枚举的小写，新接入的 OAuth 平台同样按 `/ecom/oauth/callback/<平台小写>` 登记。

::: tip
回调接口不需要登录，靠签名的 state 确定租户与店铺，state 30 分钟内有效；授权页打开后请在 30 分钟内完成授权。
:::

## 其他第三方的配置位置

| 第三方 | 配置位置 |
| --- | --- |
| 物流商（4PX、云途） | 物流管理 → 物流渠道：选择对接的物流商，填写授权、环境 |
| 海外仓（谷仓、万邑通、4PX） | 物流管理 → 海外仓 → 海外仓账号：授权、测试环境、自定义地址、自动同步 |
| 亚马逊消息通知 | 运营管理 → 店铺管理 → 亚马逊通知：SQS 队列 ARN、区域、访问密钥与订阅 |
| 17TRACK | 订单管理 → 物流跟踪 → 跟踪设置 |
| 大模型 | 智能 → AI 设置 |
| 钉钉、企业微信、飞书 | 系统管理 → 第三方集成 |
