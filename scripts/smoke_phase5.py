# 阶段 5 联调冒烟：经 Vite 代理(5173)打真实 Ninja 后端，覆盖鉴权/互动/认领越权矩阵
# 评论与认领产生的落库数据由脚本末尾不清理——统一在外部 shell 做清场（见 walkthrough）
import json
import urllib.error
import urllib.request

BASE = "http://localhost:5173/api/v1"


def call(method, path, token=None, body=None):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(BASE + path, data=data, method=method)
    req.add_header("Content-Type", "application/json")
    if token:
        req.add_header("Authorization", f"Bearer {token}")
    try:
        with urllib.request.urlopen(req) as r:
            return r.status, json.loads(r.read().decode())
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read().decode())


report = []

# 1. 错误口令 → 统一错误信封
status, payload = call("POST", "/auth/login", body={"username": "demo_student_01", "password": "wrong"})
report.append(("bad login envelope", status, payload))

# 2. 学生登录
status, payload = call("POST", "/auth/login", body={"username": "demo_student_01", "password": "demo123456"})
report.append(("student login", status, {"token_len": len(payload["token"]), "user": payload["user"]["username"], "role": payload["user"]["role"]}))
student = payload["token"]

# 3. /users/me
status, payload = call("GET", "/users/me", token=student)
report.append(("me", status, {"name": payload["displayName"], "role": payload["role"], "school": payload.get("school")}))

# 4. 无 token 访问受保护端点
status, payload = call("POST", "/entries/631/like")
report.append(("anon like 401", status, payload))

# 5. 点赞/收藏切换（开→关，状态还原）
s1, p1 = call("POST", "/entries/631/like", token=student)
s2, p2 = call("POST", "/entries/631/like", token=student)
report.append(("like toggle on/off", s1, s2, p1, p2))
s1, p1 = call("POST", "/entries/631/favorite", token=student)
s2, p2 = call("POST", "/entries/631/favorite", token=student)
report.append(("favorite toggle on/off", s1, s2, p1, p2))

# 6. 评论（真实落库，稍后清场）
before = call("GET", "/entries/631/comments")[1]
status, created = call("POST", "/entries/631/comments", token=student, body={"content": "阶段五联调冒烟评论，稍后清场"})
after = call("GET", "/entries/631/comments")[1]
report.append(("comment create", status, created.get("id"), "count", len(before), "->", len(after)))

# 7. 认领：教师 403、学生 200、重复 409
status, teacher_login = call("POST", "/auth/login", body={"username": "demo_teacher_1", "password": "demo123456"})
teacher = teacher_login["token"]
s_t, p_t = call("POST", "/entries/631/claims", token=teacher, body={"reason": "教师不应能认领"})
report.append(("teacher claim 403", s_t, p_t))
s_s, p_s = call("POST", "/entries/631/claims", token=student, body={"reason": "阶段五联调冒烟认领，稍后清场"})
report.append(("student claim 200", s_s, {"id": p_s.get("id"), "status": p_s.get("status")}))
s_dup, p_dup = call("POST", "/entries/631/claims", token=student, body={"reason": "重复认领"})
report.append(("duplicate claim 409", s_dup, p_dup))

# 8. 学生投稿 → pending + 自动审核任务
status, sub = call("POST", "/entries", token=student, body={
    "title": "阶段五冒烟投稿条目（清场用）",
    "categoryKey": "legend",
    "adcode": 370100,
    "regionName": "济南市",
    "summary": "这是一条阶段五前后端联调自动生成的冒烟投稿，用于验证 pending 与审核任务落库。",
    "content": "正文内容超过二十个字，用于通过后端的字段校验并成功创建待审核条目。",
    "tags": ["冒烟测试"],
})
report.append(("student submit pending", status, sub))

# 9. 未知分类 → 422 信封
status, bad = call("POST", "/entries", token=student, body={
    "title": "未知分类冒烟", "categoryKey": "nope", "adcode": 370100, "regionName": "济南市",
    "summary": "xxxxxxxxxx", "content": "xxxxxxxxxxxxxxxxxxxxxxxx", "tags": [],
})
report.append(("unknown category 422", status, bad))

# 10. 404 信封
status, nf = call("GET", "/entries/999999")
report.append(("entry 404 envelope", status, nf))

for item in report:
    print(json.dumps(item, ensure_ascii=False))
