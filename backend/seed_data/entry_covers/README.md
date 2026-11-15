# 条目级氛围封面种子素材

本目录的 6 张 JPEG 是 Seedream 生成素材（2026-11-14，`doubao-seedream-5-0-flash`，
1600×900，无水印）的取用副本，原始素材与生成记录见仓库
`步履中国参考页面/步履中国参考页面/seedream-素材/`（文件名保持一致，可双向溯源）。

## 挂载方式

素材与条目的对应关系**不在本目录维护**，统一以显式人工编目写在
`apps/common/management/commands/seed_entry_covers.py` 的 `COVER_SEED`：
每条映射用「精确标题 + 行政区码」双重定位，零命中或多重命中一律 `CommandError`
终止，绝不静默乱挂。

```bash
python manage.py seed_entry_covers            # 读 settings.ENTRY_COVER_DIR（即本目录）
python manage.py seed_entry_covers --dry-run  # 只校验素材与映射，不写库不落盘
python manage.py seed_entry_covers --dir <p>  # 覆盖素材目录
```

幂等口径：`Media` 走 sha256 内容去重，`EntryMedia` 走 `(entry, media)` get_or_create，
重跑只收敛 `is_cover` / 图注，不产生重复行。回归见
`apps/common/tests/test_seed_entry_covers.py`。

## 为什么放在 backend/ 内

- 生产镜像 `Dockerfile.prod` 的 `COPY . .` 会把本目录烤进镜像，容器内路径固定，
  无需额外挂载；可用环境变量 `ENTRY_COVER_DIR` 覆盖。
- dev 栈 bind-mount 整个 `backend/`，本机新增素材即时可见。
