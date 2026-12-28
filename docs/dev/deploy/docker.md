---
order: 1
---

# Docker 部署

`docker/` 目录提供后端、前端（Nginx）镜像的 Dockerfile 和 `docker-compose.yml`（MySQL + Redis + 后端 + 前端）。需要 Docker 20.10+ 与 Compose v2。

## 从源码构建并启动

```bash
cd docker
cp .env.example .env        # 修改其中的密码和 JWT_SECRET
docker compose up -d --build
```

启动完成后访问 `http://服务器地址`（端口为 `.env` 中的 `WEB_PORT`，默认 80），默认账号 `admin` / `admin123`。

- 数据库 `lemon_ecom` 在 MySQL 容器第一次启动时由 `sql/init.sql` 初始化；数据卷保留后再次启动不会重复初始化。
- 上传文件、附件、面单保存在数据卷 `lemon-files` 中。
- 前端镜像中的 Nginx 托管静态文件并把 `/api` 代理到后端。

## 使用发布的镜像

每个 Release 会把镜像推送到 GitHub Packages（`linux/amd64`、`linux/arm64`），并上传 Docker 部署包 `lemon-ecom-docker-<版本>.zip`（`docker-compose.yml` 已去掉构建配置，`.env.example` 已指向 `ghcr.io/makesomefakenews/lemon-ecom` 和对应版本）：

```bash
unzip lemon-ecom-docker-1.0.0.zip && cd lemon-ecom-docker-1.0.0/docker
cp .env.example .env        # 修改密码和 JWT_SECRET
docker compose up -d
```

镜像：`ghcr.io/makesomefakenews/lemon-ecom-backend`、`ghcr.io/makesomefakenews/lemon-ecom-web`。

## 生成演示数据

在 `.env` 中设置：

```
LEMON_ECOM_DEMO_DATA=true
```

后端首次启动完成后自动生成一个跨境卖家的完整业务数据（约 1–2 分钟），已生成过则跳过。正式使用的环境保持 `false`。

## 配置平台回调

接入 OAuth 平台（速卖通、eBay、虾皮、Lazada、TikTok Shop、美客多、Amazon Ads、1688）或刊登系统内的图片时需要后端的外网地址，在 `.env` 中设置后重新创建后端容器：

```
LEMON_ECOM_PUBLIC_URL=https://erp.example.com/api
```

各平台要登记的回调地址见 [环境变量与回调地址](./env#各平台回调地址登记)。

## 正式使用前的其他设置

`.env` 中还可以设置：

| 变量 | 说明 |
| --- | --- |
| `LEMON_CREDENTIAL_KEY` | 平台授权的加密密钥，建议单独设置，与 `JWT_SECRET` 分开 |
| `LEMON_JOB_POOL_SIZE` | 定时任务同时执行的任务数，默认 6，店铺多时调大 |
| `LEMON_UPGRADE_ENABLED` | 启动时自动升级数据库，默认 `true` |
| `JAVA_OPTS` | 后端 JVM 内存，默认 `-Xms512m -Xmx1g` |

全部变量见 [环境变量](./env#环境变量)。

## 构建与推送镜像

```bash
./docker/build.sh                                          # 构建 lemon-ecom-backend:latest、lemon-ecom-web:latest
./docker/build.sh -t 1.0.0                                 # 指定标签
./docker/build.sh -p registry.example.com/lemon/lemon-ecom -t 1.0.0 --push
./docker/build.sh --npm-registry https://registry.npmmirror.com
./docker/build.sh --platform linux/amd64                   # 在 Apple 芯片上构建给 x86 服务器的镜像
```

## 数据库初始化失败

第一次启动要执行完整的初始化脚本，MySQL 健康检查在表可用后才通过，后端随后启动，需要等待一段时间。

MySQL 容器只在数据卷为空（第一次启动）时执行 `sql/init.sql`。如果启动后很多页面提示「系统繁忙，请稍后重试」，先检查初始化是否中断：

```bash
docker compose logs mysql | grep ERROR
```

::: warning
重新初始化会清空数据，只用于第一次部署失败时。已经在使用的系统升级时由后端自动升级数据库，见 [升级与发版](./upgrade)。
:::

出现 `ERROR 1406 (22001) ... Data too long for column` 说明使用的是 2026-12-01 之前的 `init.sql`：镜像里的 mysql 客户端按 latin1 读取脚本，中文被存成乱码，较长的中文字段超长，脚本中断，后面的表都没有建。更新代码后删除数据卷重新初始化（会清空数据库）：

```bash
git pull
docker compose down -v
docker compose up -d --build
```

## 常用命令

```bash
docker compose ps                    # 查看状态
docker compose logs -f backend       # 后端日志
docker compose up -d backend         # 修改 .env 后重新创建后端（restart 不会读取新的 .env）
docker compose down                  # 停止（保留数据卷）
```

::: danger 注意
`docker compose down -v` 会删除数据卷，数据库和上传文件都会丢失。
:::
