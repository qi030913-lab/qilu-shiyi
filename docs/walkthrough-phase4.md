# 阶段 4 数据层、Admin 与 docx 导入走查清单

验收口径：**约 30 表 MySQL 迁移落地、四份真实 docx 共 166 条目 / 117 媒体全量入库、导入幂等可重跑、零静默丢失报告、ngram 全文与 SPATIAL 索引实测命中、演示工厂可一键清退重建**。全部操作在本机 Docker 三容器内完成，不依赖宿主 Python。

## 〇、环境与硬约束（沿用全期）

| 容器 | 镜像 | 宿主端口 → 容器端口 | 说明 |
|---|---|---|---|
| qilu-mysql | mysql:8.4 | **3307** → 3306 | 避让宿主 MySQL；utf8mb4_0900、ngram_token_size=2、max_allowed_packet=64M |
| qilu-redis | redis:7-alpine | **6380** → 6379 | 避让宿主 Redis |
| qilu-backend | python:3.12-slim（本地构建） | **8010** → 8000 | 启动命令自动 `migrate` 后 runserver |

- Git Bash 下对容器传绝对路径必须加 **`MSYS_NO_PATHCONV=1`**，否则 `/app/...` 会被改写。
- `.env` 不入库（compose `required: false`）；阶段 4 无任何真实 LLM Key、无真实 AI 调用。
- MinIO 已移除：文件走 Django FileSystemStorage（`apps/common/storage.py` 保留切换抽象），媒体卷 `backend_media` 持久化。
- 坐标一律 **WGS-84** 入库，GCJ-02 转换二期；无公网部署、无地图 Key、无卫星视图。

## 一、从零起栈的完整命令序列

```bash
# 1. 起栈（首次会构建 backend 镜像；backend 启动时自动 migrate）
cd deploy
docker compose -f docker-compose.dev.yml up -d --build

# 2. 种子：行政区（153 条省/市/区县 + 别名）与七分类词表
MSYS_NO_PATHCONV=1 docker exec qilu-backend python manage.py seed_regions
MSYS_NO_PATHCONV=1 docker exec qilu-backend python manage.py seed_taxonomy

# 3. 导入预检：只解析/校验/出报告，不写库、不写一个媒体文件
MSYS_NO_PATHCONV=1 docker exec qilu-backend python manage.py import_docx --dry-run

# 4. 正式导入（幂等，可随时重跑）；也可 --only 泰安 单文档导入 / --dir 指定目录
MSYS_NO_PATHCONV=1 docker exec qilu-backend python manage.py import_docx

# 5. Django Admin 超管（不入库种子，按需手工创建）
MSYS_NO_PATHCONV=1 docker exec -it qilu-backend python manage.py createsuperuser

# 6. 演示数据工厂（先清退旧 is_synthetic 行再重建，真实条目不受影响）
MSYS_NO_PATHCONV=1 docker exec qilu-backend python manage.py seed_demo
```

访问：Admin `http://localhost:8010/admin/`（未登录访问 `/admin/` 302 跳登录页，登录页 HTTP 200）。

## 二、数据模型与迁移（46 表 = 37 业务表 + 9 Django 内置表）

- 12 个 app：accounts / geo / taxonomy / entries / media / interaction / works / curation / reviews / stats / ai / common；业务表显式 `db_table` 短名（`entries`、`media`、`regions` …），不带 app 前缀。
- 全库 InnoDB / **utf8mb4_0900_ai_ci**；每张表 id + created_at + updated_at，软删/审核状态按域落字段。
- ngram FULLTEXT 与 SPATIAL 索引全部以 **RunSQL 迁移落地且带 reverse SQL**（`entries/migrations/0002_fulltext_spatial.py`、`geo/migrations/0002_spatial_indexes.py`、`ai/migrations/0002_fulltext.py`），`migrate` 回滚不会留残索引。
- 实测索引：

| 索引名 | 表 | 类型 | 列 |
|---|---|---|---|
| ft_entry_ngram | entries | FULLTEXT(ngram) | title, summary, content |
| idx_entry_location_point | entries | SPATIAL | location_point（生成列） |
| idx_region_center_point | regions | SPATIAL | center_point（生成列） |

### MySQL 8.4 空间轴序约定（踩坑后固化，注释写进迁移）

- 生成列定义 `ST_SRID(POINT(lng, lat), 4326)`：X=经度、Y=纬度，山东经度 116–122 落 X 轴正确，`ST_Latitude/ST_Longitude` 抽测无误。
- **查询点必须写** `ST_GeomFromText('POINT(经度 纬度)', 4326, 'axis-order=long-lat')`。若图省事内联 `ST_SRID(POINT(117.0,36.65),4326)`，MySQL 8.4 按 lat-long 解释会报 **ERROR 3732 latitude out of range**。
- MySQL 无 PostGIS 的 `ST_DWithin`，附近查询用距离比较（实测济南城区 50km 圈）：

```sql
SELECT title,
       ST_Distance_Sphere(location_point,
         ST_GeomFromText('POINT(117.0 36.65)', 4326, 'axis-order=long-lat')) AS dist_m
FROM entries
WHERE ST_Distance_Sphere(location_point,
        ST_GeomFromText('POINT(117.0 36.65)', 4326, 'axis-order=long-lat')) < 50000
ORDER BY dist_m LIMIT 5;
-- 山陕会馆 / 浙闽会馆 / 曲水亭街… 8690.87m 起，同质点吸附同一质心、距离一致，符合预期
```

- 全文检索 CLI 必须带 `--default-character-set=utf8mb4`，否则中文字面量被连接字符集污染返回 0 行。实测：`泰山` 45 条、`会馆` 41 条、`蹴鞠` 1 条。

## 三、四套 docx 语法与地面真值（人工核对，测试固化）

解析器选择**文件名签名优先**（会馆/泰安/罅隙/考述），文件名无命中才回退样式指纹；曾因泰安文档混入 2 个游离 Heading 3 被误判为罅隙语法，文件名优先后根治。

| 素材文件 | 解析器 | 条目 | 包内媒体 | 无图条目 | 无封面条目 |
|---|---|---|---|---|---|
| 山东会馆商会（1).docx | huiguan | 44 | 21 | 29 | 31 |
| 泰安传说.docx | taian | 33（27 传说 + 6 俗语拆分） | 25 | 12 | 12 |
| 走进历史的罅隙（条目版）.docx | xiaxi | 31 | 57 | 1 | 2 |
| 齐鲁文化民间故事神话传说考述.docx | kaoshu | 58 | 14 | 44 | 44 |
| **合计** | — | **166** | **117** | **86** | **89** |

- 117 = 真实图片部件数；docx 包里另有 4 个 `word/media/` 目录条目，早期被误算成 121，现按 part 类型过滤。
- 入库结果与真值逐项一致：entries 166、media 117、entry_media 117、**磁盘文件 117 个**（`/app/media/entries/` 两级哈希分片，文件名 `{sha256}.{ext}`），无孤儿文件。
- 分类分布（全量 published，零 draft）：信仰传说 legend 91、街头巷尾 street 52、岁时节庆 festival 7、乡音方言 dialect 7、老家味道 food 6、红色记忆 memory 2、文化两创 innovation 1。
- 地理精度：区县级 122、市级 38、乡镇级 6；166 条全部有坐标与 region 链（无经纬度素材按行政区质心补点并标 geo_precision）。
- 同名条目属正常数据：山陕会馆 ×3、江西会馆 ×2、广东会馆 ×2（不同城市的同名会馆、正文不同）；幂等唯一键是 **(source_doc, source_index)** 不是标题。

### 显式分类映射，绝不静默默认

- `mapping.py` 只保留显式 `CATEGORY_MAPPING`，未命中返回 `None` → 条目置 **draft 进待审清单**，报告 `unmapped_categories` 逐条列出。本次素材未命中数为 0。
- 会馆文档 44 条的「归属」字段存的是商帮类型而非七分类，无法走映射表；由 huiguan 解析器声明文档级默认 `DEFAULT_CATEGORY="street"`，应用时逐条进报告 **`category_default_applied`（44 条）**，原值保留在 `original_category`，前台与 Admin 均可回溯。taian/xiaxi 的 DEFAULT_CATEGORY 为 None，不享受默认。
- 泰安 6 条俗语拆分别句带 `parser_note`（全库 parser_note 非空 8 行，如「人心齐，泰山移」），字段经 `entries/migrations/0003` 落地。
- 清洗规则回归：脏标题 `10 .姊妹松`（点号前多空格）入库为 `姊妹松`；课程名统一为 `齐鲁历史与文化`（修掉 `齐鲁历史与文化》` 书名号残留，全库 courses 仅 1 行）。

## 四、零静默丢失报告（import_reports/import-时间戳.json）

每文档一个 `FileReport`，末尾 totals 汇总；**任何人工应知事项都有清单字段，没有隐式兜底**：

| 字段 | 含义 | 本次结果 |
|---|---|---|
| unmapped_categories | 映射未命中（条目置 draft） | 0 |
| category_default_applied | 应用解析器默认分类、原值留痕 | 44（全在会馆文档） |
| region_issues | 地区匹配问题 | **1**（见下） |
| media_unreferenced | 包内存在但无条目引用的媒体部件 | 0 |
| media_errors / extension_fixed | 坏图 / 无扩展名嗅探补齐 | 0 / 0 |
| low_quality | Pillow 校验宽 <400px，**禁作封面** | 6 张 |
| entries_without_media | 无图条目（前端用七分类国风占位封面） | 86 |
| entries_without_cover | 无可用封面 = 86 无图 + **3 条仅含低清图** | 89 |
| empty_content | 空正文 | 0 |

- **唯一人工复核项**：`连云港孔望山的孔子痕迹与其文化关联`，issue=`region_out_of_scope`，note=`出省地点，省级兜底：江苏省 连云港市 海州区`——江苏省地点不进山东行政区链，按规则吸附省级兜底并显式留痕，不静默丢弃。
- 媒体规则：sha256 内容哈希去重（重跑 117 张全复用）；低清图打 `is_low_quality` 标且永不做封面，每个有可用图的条目恰好 1 张封面（全库封面 77 张、零低清封面）。
- dry-run 与正式运行走同一套解析/嗅探路径，dry-run 用进程内 sha 集合统计 + `transaction.set_rollback(True)`，保证**不写一行库、不落一个文件**（测试断言空目录）。

## 五、幂等性证据（两类命令均可反复重跑）

`import_docx` 第二次全量运行的报告 totals：

```
entries_seen=166  entries_created=0  entries_updated=166
media_parts_total=117  media_created=0  media_reused=117  media_unreferenced=0
```

- upsert 键 `(source_doc, source_index)`；重跑时 tags / topics / EntryMedia 先清后建，Course 走 get_or_create，不产生重复行。
- 早期预发 dry-run 曾在媒体目录留下 92 个孤儿文件（当时 Media 行为 0），已 `rm -rf /app/media/entries` 清场；当前 runner 从机制上保证 dry-run 零写入，不会复发。
- PyMySQL 备忘：`bulk_create` 不回填自增主键（返回对象 `.id` 全为 None），凡需插入后按 id 批量改字段（如演示事件回填 created_at），统一用 **id 窗口** `id__gt=last_id` 取回新行。

## 六、Django Admin（11 个 admin.py / 37 处注册）

- 全部业务 app 注册 Admin：中文 verbose_name、列表页 list_display/filter/search，条目 Admin 可按分类、状态、地区、source_doc 筛选并全文搜索。
- 教师/学生账号不走 Django Admin 登录（无 is_staff），Admin 仅给运营超管；超管不写种子，由 `createsuperuser` 按需创建。
- 冒烟：`/admin/login/` 200；未登录 `/admin/` 302 跳登录；`manage.py check` 零 issue。

## 七、演示数据工厂 seed_demo（is_synthetic 分桶，重跑幂等）

固定随机种子 `RNG.seed(20261112)`，同机重跑结果逐行一致；`--keep` 仅调试追加用，默认先清退后重建。

**可登录演示账号（统一口令 `demo123456`）**

| 账号 | 角色 | 数量 |
|---|---|---|
| demo_teacher_1（王明远）、demo_teacher_2（沈知微） | 教师 | 2 |
| demo_student_01 … demo_student_30 | 学生（3 个班，每班 10 人） | 30 |

**合成规模（实测）**：36 作品（published 18 / featured 5 / pending 12 / rejected 1，覆盖审核闭环四态）、2 场【演示】展览 + 16 展品、294 点赞、173 收藏、48 评论（普通 39 + 续写 9，含 10% 待审）、8 条教师策展评语、4 条关注名单、**3412 条学习事件均匀铺 60 天（60 个不同日期）**、252 条看板快照（platform 60 + 3 班 ×60=180 + 12 名学生画像）。

- 清退路径：watchlist → snapshots → events → reviews → comments/favorites/likes → 展览（按 `【演示】` 前缀）→ works/classes/users（按 `is_synthetic`）。测试断言重跑两次计数完全一致，且 **166 条真实条目与 117 媒体原样保留**、全库不存在未打标记的合成行。
- 快照中全校量级数字（活跃 1200→3600）是聚合演示口径，不对应真实账号；原型 3568 学生/1280 作品的规模感由快照曲线表达，命令 docstring 与本走查均注明。

## 八、自动化与静态检查

```bash
MSYS_NO_PATHCONV=1 docker exec qilu-backend sh -c "cd /app && python -m pytest -q"
# 23 passed in 92.70s —— 对真实 MySQL 测试库从零跑迁移，禁 SQLite 替身
MSYS_NO_PATHCONV=1 docker exec qilu-backend sh -c "cd /app && ruff check ."
# All checks passed!（ruff.toml：py312、行宽 120；忽略 EXE002 Windows 挂载执行位、RUF012；迁移豁免 E501）
```

| 测试文件 | 用例 | 保护点 |
|---|---|---|
| tests/test_docx_import.py | 5 | 166/117 地面真值、四解析器计数、幂等（0 新建/166 更新/117 复用）、封面与 6 张低清、脏数据归一、dry-run 零写入 |
| tests/test_importer_units.py | 8 | 显式映射、DEFAULT_CATEGORY 常量、clean_title/head 正则（`10 .姊妹松`）、clean_course 参数化 |
| geo/tests/test_region_matcher.py | 7 | 区县链、别名（黄渤海新区）、乡镇精度、出省兜底、全省备注、质心坐标 |
| tests/test_seed_demo.py | 3 | 合成规模与标记、重跑幂等（3412 事件/252 快照/166 真实条目不动）、无未标记合成行 |

（21 个测试函数经 parametrize 展开为 23 个用例。）

## 九、已知边界与遗留口径

- **89 条无可用封面**（86 无图 + 3 仅低清）：前端继续用阶段 1 的七分类国风占位封面，报告已逐条列名，不算丢失。
- 6 张低清图（宽 <400px）保留入库但 `is_low_quality=True`、禁作封面；二期补素材后重跑导入即可自动替换关联。
- 连云港出省条目按省级兜底保留，是否在前台地图展示留待阶段 5 联调时按产品口径决定。
- 运营管理全部收敛在 Django Admin，阶段 5 的 Ninja API 不重复造管理端点；AI 表（conversations/messages/citations）已建表与 ngram 索引，阶段 6 接 OpenAI 兼容 mock 服务。
- 阶段 4 不涉及任何真实 LLM 调用、公网暴露与地图 Key；`.env` 保持不入库。
