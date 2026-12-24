# 部署运维

| 页面 | 内容 |
| --- | --- |
| [Docker 部署](./docker) | docker-compose 一键启动 MySQL、Redis、后端、前端，使用发布的镜像 |
| [环境变量与回调地址](./env) | 全部环境变量、更换授权密钥、外网地址、各平台回调地址登记清单 |
| [生产部署](./production) | 打包运行、Nginx、MySQL 与 Redis、备份、安全检查清单 |
| [升级与发版](./upgrade) | 升级步骤、数据库自动升级、本次升级需要处理的事项、编写升级脚本、发布新版本 |

## 部署结构

```mermaid
flowchart LR
  B[浏览器 / 小程序] -->|HTTPS| N[Nginx<br/>lemon-web 静态文件<br/>/api 反向代理]
  P[电商平台 / Amazon Ads / 1688<br/>OAuth 回调] -->|HTTPS /api/ecom/oauth/callback/*| N
  N --> A[后端 lemon-ecom.jar<br/>:8080，context-path /api]
  A --> M[(MySQL 8<br/>lemon_ecom)]
  A --> R[(Redis)]
  A --> F[/上传文件与附件<br/>商品图片、面单/]
  A -->|HTTPS| X[平台、海外仓、物流商、大模型接口<br/>亚马逊通知的 SQS 队列]
```

后端需要能访问外网（各平台、海外仓、物流商的接口），平台的 OAuth 回调需要能从公网访问到 `/api/ecom/oauth/callback/`，刊登时平台要能下载系统中的商品图片（`/api/files/`）。
