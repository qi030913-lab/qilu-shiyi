# 运行栈只读冒烟：API 直打 Django http://localhost:8010，静态/SPA 打 Vite http://localhost:5173
# 覆盖：健康检查 / 公开基线（166 条目、23 作品、7 分类）/ ngram 全文 / 空间 nearby /
#       robots.txt / SPA 深链（Vite 未启动时跳过）/ JWT 角色矩阵 / 教师工作台基线 / hasReview 新字段 /
#       管理控制台角色矩阵（匿名 401、学生 403、管理员 200）/ 装修树公开读与预览鉴权
# 全程只读 + 登录，不产生任何落库数据，可任意重复执行。
# 用法：python scripts/smoke_stack.py [api_base] [front_base]
import json
import sys
import urllib.error
import urllib.request

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8010"
API = BASE + "/api/v1"

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

report = []


def call(method, path, token=None, body=None, accept_errors=False):
    # 传完整 URL（http(s):// 开头）时直连，否则按 API 前缀拼接
    url = path if path.startswith("http://") or path.startswith("https://") else API + path
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(url, data=data, method=method)
    req.add_header("Content-Type", "application/json")
    if token:
        req.add_header("Authorization", f"Bearer {token}")
    def _parse(raw: str):
        if not raw:
            return None
        try:
            return json.loads(raw)
        except json.JSONDecodeError:
            return {"raw": raw[:120]}

    try:
        with urllib.request.urlopen(req) as r:
            return r.status, _parse(r.read().decode()), r.headers
    except urllib.error.HTTPError as e:
        if accept_errors:
            raw = e.read().decode()
            try:
                return e.code, json.loads(raw), e.headers
            except json.JSONDecodeError:
                return e.code, {"raw": raw[:200]}, e.headers
        raise


def check(label, condition, detail=""):
    report.append((label, "PASS" if condition else "FAIL", detail))
    return condition


# ---------- 1. 基础设施 ----------
s, health, _ = call("GET", "/health")
check("健康检查 /health 200", s == 200 and health["status"] == "ok", str(health))

s, version, _ = call("GET", "/version")
check("版本端点 /version 200", s == 200, str(version)[:80])

# ---------- 2. 公开数据基线 ----------
s, entries, _ = call("GET", "/entries?page=1&pageSize=1")
check("可见条目基线 166", s == 200 and entries["total"] == 166, f"total={entries['total']}")

s, works, _ = call("GET", "/works?page=1&pageSize=1")
check("可见作品基线 23", s == 200 and works["total"] == 23, f"total={works['total']}")

s, categories, _ = call("GET", "/categories")
check(
    "7 大分类且计数合计 166",
    s == 200 and len(categories) == 7 and sum(c["count"] for c in categories) == 166,
    f"categories={len(categories)} sum={sum(c['count'] for c in categories)}",
)

# ---------- 3. ngram 全文检索 ----------
import urllib.parse

kw = urllib.parse.quote("风筝")
s, search, _ = call("GET", f"/entries?page=1&pageSize=5&keyword={kw}")
check("ngram 全文检索 风筝 200", s == 200 and isinstance(search.get("items"), list), f"hits={search['total']}")

# ---------- 4. 空间 nearby（MBR 粗筛 + 球面精筛）----------
s, nearby, _ = call("GET", "/entries/nearby?lng=117.0&lat=36.65&radius=50000")
check(
    "nearby 空间端点 1..20 条且无 town 吸附点",
    s == 200 and 0 < len(nearby) <= 20 and all(r["geoPrecision"] != "town" for r in nearby),
    f"rows={len(nearby)}",
)

# ---------- 5. 条目详情 hasReview 字段与条件拉取约定 ----------
s, detail, _ = call("GET", "/entries/1")
check(
    "条目详情携带 hasReview 布尔字段",
    s == 200 and isinstance(detail.get("hasReview"), bool),
    f"hasReview={detail.get('hasReview')}",
)
if detail.get("hasReview"):
    s, review, _ = call("GET", "/entries/1/review")
    check("hasReview=true 时 review 端点 200", s == 200, review.get("teacherName", ""))
else:
    s, err, _ = call("GET", "/entries/1/review", accept_errors=True)
    check("hasReview=false 时 review 端点 404（前端不再调用）", s == 404, err.get("code", ""))

# ---------- 6. 静态与 SPA 路由（Vite dev server，未启动则跳过） ----------
FRONT = sys.argv[2] if len(sys.argv) > 2 else "http://localhost:5173"
try:
    urllib.request.urlopen(FRONT + "/", timeout=3).read()
    front_up = True
except Exception:
    front_up = False
if front_up:
    s, _, headers = call("GET", FRONT + "/robots.txt")
    check(
        "robots.txt 200 且 text/plain",
        s == 200 and "text/plain" in headers.get("Content-Type", ""),
        headers.get("Content-Type", ""),
    )
    for path in ("/", "/map", "/entries/1", "/this-route-does-not-exist"):
        s, _, _ = call("GET", FRONT + path)
        check(f"SPA 深链 {path} 返回 200", s == 200, "")
else:
    print(f"[SKIP] 静态与 SPA 路由（Vite 未启动：{FRONT}）")

# ---------- 7. JWT 角色矩阵与工作台基线 ----------
s, teacher_auth, _ = call("POST", "/auth/login", body={"username": "demo_teacher_1", "password": "demo123456"})
check("教师登录 200 发 token", s == 200 and bool(teacher_auth.get("token")), "")
teacher = teacher_auth["token"]

s, student_auth, _ = call("POST", "/auth/login", body={"username": "demo_student_01", "password": "demo123456"})
check("学生登录 200 发 token", s == 200 and bool(student_auth.get("token")), "")
student = student_auth["token"]

s, _, _ = call("GET", "/workspace/summary", accept_errors=True)
check("匿名访问工作台 401", s == 401, "")
s, _, _ = call("GET", "/workspace/summary", token=student, accept_errors=True)
check("学生访问工作台 403", s == 403, "")
s, summary, _ = call("GET", "/workspace/summary", token=teacher)
expected = {"pendingReviews": 12, "pendingComments": 5, "students": 30, "classes": 3}
actual = {k: summary.get(k) for k in expected}
check("教师工作台基线 12/5/30/3", s == 200 and actual == expected, str(actual))

s, me, _ = call("GET", "/users/me", token=teacher)
check("教师 /users/me 角色正确", s == 200 and me.get("role") == "teacher", me.get("role", ""))

# ---------- 8. 管理控制台角色矩阵与装修树预览鉴权（C1-C5，全程只读）----------
s, admin_auth, _ = call("POST", "/auth/login", body={"username": "demo_admin", "password": "demo123456"})
check("管理员登录 200 发 token", s == 200 and bool(admin_auth.get("token")), "")
admin = admin_auth["token"]

s, _, _ = call("GET", "/console/summary", accept_errors=True)
check("匿名访问控制台 401", s == 401, "")
s, _, _ = call("GET", "/console/summary", token=student, accept_errors=True)
check("学生访问控制台 403", s == 403, "")
s, console_summary, _ = call("GET", "/console/summary", token=admin)
check("管理员访问控制台 200", s == 200 and isinstance(console_summary, dict), str(console_summary)[:100])

# 公开端点只回已发布树本体（nav/home/branding），版本号在控制台信封里，不在此出参
s, layout, _ = call("GET", "/site/layout")
page_size = (layout.get("home") or {}).get("strip", {}).get("pageSize")
check("公开装修树 200 且首页条带 pageSize 为整数", s == 200 and isinstance(page_size, int), str(layout)[:100])
s, _, _ = call("GET", "/site/layout?preview=1", accept_errors=True)
check("匿名带 preview=1 读草稿 403", s == 403, "")

# ---------- 汇总 ----------
fails = [(n, d) for n, ok, d in report if ok == "FAIL"]
for name, ok, detail in report:
    print(f"[{ok}] {name}" + (f" — {detail}" if detail and ok == "FAIL" else ""))
print(f"\n共 {len(report)} 项，PASS {len(report) - len(fails)}，FAIL {len(fails)}")
sys.exit(1 if fails else 0)
