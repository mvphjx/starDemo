# -*- coding: utf-8 -*-
"""把步数 Excel 转成同目录的 data.js：每人每日 24 点的最终步数，不导出备注。

用法：python build_data.py <xlsx 路径>
"""
import datetime
import json
import os
import sys
from openpyxl import load_workbook

if len(sys.argv) < 2:
    sys.exit("用法：python build_data.py <xlsx 路径>")
SRC = sys.argv[1]
DST = os.path.join(os.path.dirname(os.path.abspath(__file__)), "data.js")

wb = load_workbook(SRC, data_only=True)
users = []
for ws in wb.worksheets:
    header = [c.value for c in ws[1]]
    hour_cols = {i: v for i, v in enumerate(header) if i > 0 and isinstance(v, (int, float))}
    total_col = max(hour_cols, key=lambda i: hour_cols[i])
    days = {}
    for row in ws.iter_rows(min_row=2, values_only=True):
        raw = row[0]
        if raw is None or (isinstance(raw, str) and not raw.strip()):
            continue
        if isinstance(raw, (datetime.datetime, datetime.date)):
            date = raw.strftime("%Y-%m-%d")
        else:
            date = str(raw).strip().replace("/", "-")
        v = row[total_col] if total_col < len(row) else None
        if isinstance(v, bool) or not isinstance(v, (int, float)):
            continue  # 空值、'END' 之类的标记
        days[date] = int(v)
    users.append({"name": ws.title,
                  "days": [[d, days[d]] for d in sorted(days)]})

lines = ["// 由 随记Temp.xlsx 生成：每人每日 24 点的最终步数，按日期升序",
         "window.STEPS_DATA = {", '  "users": [']
for ui, u in enumerate(users):
    lines.append("    {")
    lines.append('      "name": ' + json.dumps(u["name"], ensure_ascii=False) + ",")
    lines.append('      "days": [')
    for di, (date, steps) in enumerate(u["days"]):
        comma = "," if di < len(u["days"]) - 1 else ""
        lines.append('        ["%s", %d]%s' % (date, steps, comma))
    lines.append("      ]")
    lines.append("    }" + ("," if ui < len(users) - 1 else ""))
lines += ["  ]", "};"]
with open(DST, "w", encoding="utf-8", newline="\n") as f:
    f.write("\n".join(lines) + "\n")

for u in users:
    vals = [v for _, v in u["days"]]
    print(u["name"], len(u["days"]), u["days"][0], u["days"][-1],
          "avg", round(sum(vals) / len(vals)), "max", max(vals))
print("written", DST)
