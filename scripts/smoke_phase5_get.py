# 阶段 5 只读端点冒烟：经 Vite 代理核验 works/stats/geo/ai/citation 全部分组
import json
import urllib.request

BASE = "http://localhost:5173/api/v1"


def get(path):
    with urllib.request.urlopen(BASE + path) as r:
        return r.status, json.loads(r.read().decode())


checks = []

status, works = get("/works?page=1&pageSize=5")
checks.append(("works list", status, works["total"], len(works["items"])))
status, featured = get("/works?featured=true&pageSize=20")
checks.append(("works featured", status, featured["total"]))
status, videos = get("/works?workType=video&pageSize=20")
checks.append(("works video", status, videos["total"]))
status, wstats = get("/works/stats")
checks.append(("works/stats", status, len(wstats), [s["value"] for s in wstats][:3]))

status, platform = get("/stats/platform")
checks.append(("stats/platform", status, [(s["label"], s["value"]) for s in platform]))
status, growth = get("/stats/growth-curve")
checks.append(("growth-curve", status, growth["months"]))
status, source = get("/stats/course-source")
checks.append(("course-source", status, sum(s["value"] for s in source), len(source)))
status, network = get("/stats/relation-network")
checks.append(("relation-network", status, len(network["nodes"]), network["nodes"][0]["name"]))
status, news = get("/news")
checks.append(("news", status, len(news), [n["dot"] for n in news]))

status, nearby = get("/entries/nearby?lng=117.0&lat=36.65&pageSize=10")
checks.append(("nearby Jinan", status, len(nearby)))
status, citation = get("/entries/631/citation?style=gb")
checks.append(("citation gb", status, citation["citation"][:48]))
status, citation2 = get("/entries/631/citation?style=apa")
checks.append(("citation apa", status, citation2["citation"][:48]))
status, related = get("/entries/631/related")
checks.append(("related", status, len(related)))

status, sugg = get("/ai/suggestions")
checks.append(("ai suggestions", status, len(sugg)))
status, caps = get("/ai/capabilities")
checks.append(("ai capabilities", status, len(caps)))

req = urllib.request.Request(
    BASE + "/ai/conversations/messages",
    data=json.dumps({"content": "泰山封禅"}).encode(),
    method="POST",
    headers={"Content-Type": "application/json"},
)
with urllib.request.urlopen(req) as r:
    ai_resp = json.loads(r.read().decode())
checks.append(("ai message", r.status, ai_resp["message"]["content"][:40], len(ai_resp["message"].get("citations", []))))

status, children = get("/regions/370100/children")
checks.append(("Jinan children", status, len(children)))
status, rstats = get("/regions/stats")
checks.append(("regions/stats", status, len(rstats)))
status, onestat = get("/regions/370100/stats")
checks.append(("region 370100 stats", status, onestat))

for item in checks:
    print(json.dumps(item, ensure_ascii=False))
