# 阶段 6-1 审核闭环冒烟：经 Vite 代理(5173)打真实 Ninja 后端
# 覆盖：角色矩阵 → 学生投稿 → 教师审核(通过/驳回/退回/批量) → 精选 → 认领审批 → 作品审核 → 评论审核
# 本脚本会产生落库数据（新条目/审核单/通知/认领/评论状态变更），跑完外部执行
#   docker exec qilu-backend python manage.py cleanup_smoke
#   docker exec qilu-backend python manage.py seed_demo
# 先清退冒烟数据、再重建演示工厂，恢复 166 条目基线（docx 真实数据不受影响）。
import json
import sys
import urllib.error
import urllib.request

BASE = "http://localhost:5173/api/v1"

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

report = []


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
        raw = e.read().decode()
        try:
            return e.code, json.loads(raw)
        except json.JSONDecodeError:
            return e.code, {"raw": raw[:200]}


def check(label, condition, detail):
    report.append((label, "PASS" if condition else "FAIL", detail))
    return condition


def login(username):
    status, payload = call(
        "POST", "/auth/login", body={"username": username, "password": "demo123456"}
    )
    assert status == 200, payload
    return payload["token"]


def submit_entry(student, title):
    regions = call("GET", "/regions")[1]
    region = next(r["adcode"] for r in regions if r["adcode"] != 370000)
    status, payload = call(
        "POST",
        "/entries",
        token=student,
        body={
            "title": title,
            "categoryKey": "legend",
            "adcode": region,
            "regionName": "冒烟测试地区",
            "summary": "阶段六审核闭环冒烟摘要",
            "content": "阶段六审核闭环冒烟正文，覆盖投稿到发布全链路。",
            "tags": ["冒烟测试"],
            "reason": "请审核老师把关",
        },
    )
    assert status == 200, payload
    return payload["id"]


def find_task(teacher, target_type, target_id):
    status, page = call(
        "GET", f"/workspace/review/tasks?targetType={target_type}&status=pending&pageSize=100",
        token=teacher,
    )
    assert status == 200, page
    for item in page["items"]:
        if item["targetId"] == target_id:
            return item["id"]
    raise AssertionError(f"未找到 {target_type}#{target_id} 的待审核任务")


student = login("demo_student_01")
teacher = login("demo_teacher_1")

# 1. 工作台角色矩阵
check("anon summary 401", call("GET", "/workspace/summary")[0] == 401, None)
check("student summary 403", call("GET", "/workspace/summary", student)[0] == 403, None)
s, summary = call("GET", "/workspace/summary", teacher)
check("teacher summary 200", s == 200, summary)

# 2. 学生投稿 → 队列可见 → 审核通过 → 前台可访问
entry_id = submit_entry(student, "冒烟条目-审核通过")
task_id = find_task(teacher, "entry", entry_id)
s, approved = call(
    "POST", f"/workspace/review/tasks/{task_id}/approve", teacher, {"comment": "材料完整，同意发布"}
)
check("approve entry task", s == 200 and approved["status"] == "approved", approved.get("status"))
check("entry visible after approve", call("GET", f"/entries/{entry_id}")[0] == 200, None)
check("duplicate approve 409",
      call("POST", f"/workspace/review/tasks/{task_id}/approve", teacher, {"comment": "x"})[0] == 409, None)

# 3. 精选开/关
s, feat = call("POST", f"/workspace/entries/{entry_id}/feature?featured=true", teacher)
check("feature on", s == 200 and feat["featured"] is True, feat)
s, unfeat = call("POST", f"/workspace/entries/{entry_id}/feature?featured=false", teacher)
check("feature off", s == 200 and unfeat["status"] == "published", unfeat)

# 4. 驳回：缺原因 422 → 补原因后驳回 → 前台 404
reject_id = submit_entry(student, "冒烟条目-审核驳回")
reject_task = find_task(teacher, "entry", reject_id)
check("reject needs reason",
      call("POST", f"/workspace/review/tasks/{reject_task}/reject", teacher, {"reason": "  "})[0] == 422, None)
s, rejected = call(
    "POST", f"/workspace/review/tasks/{reject_task}/reject", teacher, {"reason": "出处不清，补田野材料"}
)
check("reject entry task", s == 200 and rejected["status"] == "rejected", rejected.get("status"))
check("rejected entry hidden", call("GET", f"/entries/{reject_id}")[0] == 404, None)

# 5. 退回修改：条目保持 pending，可二次通过
changes_id = submit_entry(student, "冒烟条目-退回修改")
changes_task = find_task(teacher, "entry", changes_id)
s, changed = call(
    "POST", f"/workspace/review/tasks/{changes_task}/changes", teacher, {"reason": "摘要补方言注音"}
)
check("changes requested", s == 200 and changed["status"] == "changes_requested", changed.get("status"))
check("entry still pending", call("GET", f"/entries/{changes_id}")[0] == 404, None)
s, re_approved = call(
    "POST", f"/workspace/review/tasks/{changes_task}/approve", teacher, {"comment": "修改到位"}
)
check("re-approve after changes", s == 200 and re_approved["status"] == "approved", re_approved.get("status"))

# 6. 批量通过
batch_ids = [submit_entry(student, f"冒烟条目-批量{i}") for i in (1, 2)]
batch_tasks = [find_task(teacher, "entry", eid) for eid in batch_ids]
s, batch = call("POST", "/workspace/review/batch-approve", teacher,
                {"ids": [*batch_tasks, 999999], "comment": "批量通过"})
check("batch approve", s == 200 and batch["processed"] == 2 and batch["skipped"] == [999999], batch)

# 7. 作品审核：取一条种子待审 work 任务通过，作品进入公开 /works
s, page = call("GET", "/workspace/review/tasks?targetType=work&status=pending&pageSize=1", teacher)
work_task = page["items"][0]
s, work_done = call(
    "POST", f"/workspace/review/tasks/{work_task['id']}/approve", teacher, {"comment": "作品完成度高"}
)
check("work approve", s == 200 and work_done["status"] == "approved", work_done.get("status"))
s, works_page = call("GET", "/works?pageSize=100")
check("work listed publicly",
      s == 200 and any(w["id"] == work_task["targetId"] for w in works_page["items"]), None)

# 8. 认领审批：学生认领 → 教师通过 → 学生视角状态 approved
claim_entry = call("GET", "/entries?pageSize=1&status=continuation")[1]["items"][0]["id"]
s, claim = call("POST", f"/entries/{claim_entry}/claims", student, {"reason": "冒烟认领，希望续写"})
check("student claim", s == 200 and claim["status"] == "pending", claim.get("status"))
claim_id = claim["id"]
s, claim_ok = call("POST", f"/workspace/claims/{claim_id}/approve", teacher, {"comment": "同意"})
check("claim approve", s == 200 and claim_ok["status"] == "approved", claim_ok.get("status"))
s, my_claims = call("GET", "/claims", student)
check("student sees approved claim",
      s == 200 and any(c["id"] == claim_id and c["status"] == "approved" for c in my_claims), None)

# 9. 评论审核：待审评论通过后条目评论数 +1，再隐藏复位
s, pending_comments = call("GET", "/workspace/comments?status=pending", teacher)
if pending_comments:
    target = pending_comments[0]
    before = call("GET", f"/entries/{target['entryId']}/comments")[1]
    s, approved_comment = call("POST", f"/workspace/comments/{target['id']}/approve", teacher)
    after = call("GET", f"/entries/{target['entryId']}/comments")[1]
    check("comment approve recount",
          s == 200 and len(after) == len(before) + 1, (len(before), len(after)))
    s, hidden = call("POST", f"/workspace/comments/{target['id']}/hide", teacher,
                     {"reason": "冒烟隐藏，稍后 re-seed 清场"})
    restored = call("GET", f"/entries/{target['entryId']}/comments")[1]
    check("comment hide recount", s == 200 and hidden["status"] == "hidden" and len(restored) == len(before),
          (len(before), len(restored)))
else:
    check("comment queue not empty", False, "种子无待审评论")

fails = [row for row in report if row[1] == "FAIL"]
for label, verdict, detail in report:
    print(f"[{verdict}] {label} {detail if detail is not None else ''}")
print(f"\n共 {len(report)} 项，失败 {len(fails)} 项")
sys.exit(1 if fails else 0)
