"""从 Python tzdata 生成 MySQL 时区表 SQL（Windows 原生 MySQL 专用）。

Windows 版 mysql_tzinfo_to_sql 解析不了 tzdata 的 TZif2 slim 格式（transitions 全空），
故用 zoneinfo 按网格扫描 + 二分定位突变点自行生成。覆盖 1970–2038（MySQL 32 位过渡时间上限），
2038 后沿用最后一次过渡，对本项目（单一 Asia/Shanghai、当代日期）完全正确。

用法（仓库根目录，venv 内）：
    python scripts/gen_mysql_tz.py > tz.sql
    mysql -uroot -p mysql < tz.sql
"""
import sys
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo, available_timezones

EPOCH = datetime(1970, 1, 1, tzinfo=timezone.utc)
END = datetime(2038, 1, 1, tzinfo=timezone.utc)
GRID = timedelta(days=15)


def offset_at(tz: ZoneInfo, ts: float):
    dt = datetime.fromtimestamp(ts, tz=timezone.utc).astimezone(tz)
    return dt.utcoffset(), dt.dst(), dt.tzname()


def find_transitions(tz: ZoneInfo):
    """返回 [(unix_ts, offset_seconds, is_dst, abbr)]，含 0 时刻的初始状态。"""
    start_ts, end_ts = 0.0, (END - EPOCH).total_seconds()
    types: dict[tuple, int] = {}
    transitions = []

    def type_id(state) -> int:
        if state not in types:
            types[state] = len(types)
        return types[state]

    prev = offset_at(tz, start_ts)
    transitions.append((0, type_id(prev)))
    t = start_ts
    while t < end_ts:
        nxt = min(t + GRID.total_seconds(), end_ts)
        cur = offset_at(tz, nxt)
        if cur != prev:
            lo, hi = t, nxt
            while hi - lo > 1:
                mid = (lo + hi) / 2
                if offset_at(tz, mid) == prev:
                    lo = mid
                else:
                    hi = mid
            transitions.append((int(hi), type_id(cur)))
            prev = cur
        t = nxt
    return transitions, list(types)


def main():
    out = sys.stdout
    out.write("TRUNCATE TABLE time_zone; TRUNCATE TABLE time_zone_name; "
              "TRUNCATE TABLE time_zone_transition; TRUNCATE TABLE time_zone_transition_type;\n")
    zones = sorted(available_timezones())
    for name in zones:
        try:
            tz = ZoneInfo(name)
            transitions, types = find_transitions(tz)
        except Exception:
            continue
        out.write("START TRANSACTION;\n")
        out.write("INSERT INTO time_zone (Use_leap_seconds) VALUES ('N');\n")
        out.write("SET @tz=LAST_INSERT_ID();\n")
        esc = name.replace("'", "''")
        out.write(f"INSERT INTO time_zone_name (Name, Time_zone_id) VALUES ('{esc}', @tz);\n")
        rows = ",\n".join(
            f"(@tz,{i},{int(off.total_seconds())},{int(bool(dst))},'{(abbr or '').replace(chr(39), chr(39)*2)}')"
            for i, (off, dst, abbr) in enumerate(types)
        )
        out.write("INSERT INTO time_zone_transition_type (Time_zone_id,Transition_type_id,Offset,Is_DST,Abbreviation) VALUES\n"
                  + rows + ";\n")
        rows = ",\n".join(f"(@tz,{ts},{tid})" for ts, tid in transitions)
        out.write("INSERT INTO time_zone_transition (Time_zone_id,Transition_time,Transition_type_id) VALUES\n"
                  + rows + ";\n")
        out.write("COMMIT;\n")
    print(f"-- zones: {len(zones)}", file=sys.stderr)


if __name__ == "__main__":
    main()