#!/usr/bin/env python3
"""Googleスプレッドシート(X自動収集)の内容を data/schedule.js にマージする。
- 既存の予定は「空欄を埋める」「短縮URL(t.co)を正式URLに置き換える」だけ。手入れした項目は上書きしない。
- 新しい予定は追加する。
- 使い方: python3 scripts/sync_schedule.py [CSVのURL or ファイル]  （--dry で書き込まず結果だけ表示）
"""
import csv, io, json, os, re, subprocess, sys, urllib.request, urllib.error

SHEET_ID = "1iNI-C1pfD1-6ZhVhldIeKGteQcDf6QZNe05HZc_B490"
DEFAULT_URL = f"https://docs.google.com/spreadsheets/d/{SHEET_ID}/export?format=csv&gid=0"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PATH = os.path.join(ROOT, "data", "schedule.js")
UA = {"User-Agent": "Mozilla/5.0 (compatible; claire-dolls-sync)"}

def fetch(src):
    if re.match(r"https?://", src):
        req = urllib.request.Request(src, headers=UA)
        return urllib.request.urlopen(req, timeout=30).read().decode("utf-8-sig")
    return open(src, encoding="utf-8-sig").read()

def expand(url):
    """t.co などの短縮URLを1回開いて正式URLにする。失敗したらそのまま返す。"""
    if not re.match(r"https?://t\.co/", url or ""): return url
    try:
        req = urllib.request.Request(url, headers=UA)
        final = urllib.request.urlopen(req, timeout=20).geturl()
        if final and "t.co/" not in final: return final.split("?utm_")[0]
    except Exception as e:
        print(f"  短縮URLを展開できませんでした: {url} ({e})")
    return url

def tm(x):
    m = re.match(r"(\d{1,2}):(\d{2})", x); return f"{int(m[1])}:{m[2]}"
def rng(s):
    s = (s or "").strip()
    m = re.match(r"^(\d{1,2}:\d{2})\s*[~〜～\-]\s*(\d{1,2}:\d{2})$", s)
    if m: return f"{tm(m[1])}-{tm(m[2])}"
    return "終演後" if s.startswith("終演後") else ""

ALIAS = {"shibuyavident": "渋谷vident", "shibuyaring": "渋谷ring", "tokyo": "", "twinbox": "twinbox"}
def vnorm(v):
    v = re.sub(r"[\s　]", "", (v or "").lower())
    for a, b in ALIAS.items(): v = v.replace(a, b)
    return v
def same_venue(a, b):
    a, b = vnorm(a), vnorm(b)
    return bool(a and b and (a in b or b in a or a[:5] == b[:5]))

def row_to_entry(r):
    g = lambda k: (r.get(k) or "").strip()
    date = g("開催日")
    if not re.match(r"^\d{4}-\d{2}-\d{2}$", date): return None
    body = g("本文そのまま") + " " + g("イベント名") + " " + g("種類")
    kind = "offkai" if "オフ会" in body else "cheki" if "チェキ会" in body else "live"
    e = {"date": date, "kind": kind, "name": g("イベント名"), "venue": g("会場"), "address": ""}
    m = re.search(r"開場\s*(\d{1,2}:\d{2}).*?開演\s*(\d{1,2}:\d{2})", g("開場/開演"))
    if m: e["open"], e["start"] = tm(m[1]), tm(m[2])
    e["live"], e["meet"] = rng(g("出演時間")), rng(g("特典会時間"))
    if g("特典内容") and "後日" not in g("特典内容"): e["perk"] = g("特典内容")
    if g("料金"): e["price"] = re.sub(r"\s+", "", g("料金")).replace("＋", "+").replace("(D別)", "（D別）")
    if g("チケットURL"): e["ticket"] = g("チケットURL")
    if re.search(r"重要LIVE", g("本文そのまま")): e["major"] = True
    pid = g("投稿ID")
    if re.match(r"^\d+$", pid): e["post"] = pid
    return e

ORDER = ["date","kind","name","venue","address","open","start","live","meet","parts","members","price","perk","ticket","major","post","bday","note"]
def js(v): return json.dumps(v, ensure_ascii=False, separators=(",", ":")).replace('{"label"', '{label').replace(',"time"', ',time').replace(',"note"', ',note')

def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]; dry = "--dry" in sys.argv
    rows = list(csv.DictReader(io.StringIO(fetch(args[0] if args else DEFAULT_URL))))
    src = fetch_text = open(PATH, encoding="utf-8").read()
    S = json.loads(subprocess.run(["node", "-e", 'eval(require("fs").readFileSync(process.argv[1],"utf8")+";console.log(JSON.stringify(SCHEDULE))")', PATH], capture_output=True, text=True, check=True).stdout)
    log = []; seen = set(); found = []
    for r in rows:  # シートは新しい投稿が上 → 同じ日・会場は最初(最新)を採用
        n = row_to_entry(r)
        if not n or not n["name"]: continue
        key = (n["date"], vnorm(n["venue"]))
        if key in seen: continue
        seen.add(key)
        cands = [e for e in S if e["date"] == n["date"] and same_venue(e.get("venue", ""), n["venue"])]
        if len(cands) > 1:
            c2 = [e for e in cands if n.get("start") and e.get("start") == n["start"]]
            cands = c2 if len(c2) == 1 else cands
        if len(cands) > 1: log.append(f"? {n['date']} {n['name'][:20]}: 同じ日・会場に複数あるので手動確認"); continue
        if not cands:
            if n.get("ticket"): n["ticket"] = expand(n["ticket"])
            S.append(n); log.append(f"＋ 追加 {n['date']} {n['name']}")
            if n["kind"] != "live": found.append(f"- {n['date']} 【{ {'cheki':'チェキ会','offkai':'オフ会'}[n['kind']] }】{n['name']}（{n['venue']}）")
            continue
        e = cands[0]; ch = []
        if e["name"].startswith("ライブ（詳細") and n["name"]: e["name"] = n["name"]; ch.append("name")
        for k in ("open", "start", "live", "meet", "perk", "price", "post"):
            if n.get(k) and not e.get(k): e[k] = n[k]; ch.append(k)
        if n.get("major") and not e.get("major"): e["major"] = True; ch.append("major")
        if n.get("ticket") and (not e.get("ticket") or "t.co/" in e.get("ticket", "")):
            t = expand(n["ticket"])
            if t != e.get("ticket"): e["ticket"] = t; ch.append("ticket")
        diff = [k for k in ("open","start","live","meet","price") if n.get(k) and e.get(k) and n[k] != e[k]]
        if ch: log.append(f"✎ 更新 {e['date']} {e['name'][:18]}: {','.join(ch)}")
        if diff: log.append(f"△ 食い違い（上書きしません） {e['date']} {e['name'][:18]}: {','.join(f'{k} サイト={e[k]} シート={n[k]}' for k in diff)}")
    # 既存の t.co をまとめて正式URLに
    for e in S:
        if "t.co/" in (e.get("ticket") or ""):
            t = expand(e["ticket"])
            if t != e["ticket"]: e["ticket"] = t; log.append(f"✎ URL展開 {e['date']} {e['name'][:18]}")
    S.sort(key=lambda e: e["date"])
    lines = ["  {" + ", ".join(f"{k}:{js(e[k])}" for k in ORDER if k in e and e[k] not in (None, "", False)) + "}," for e in S]
    head = src[:src.index("const SCHEDULE = [")]
    out = head + "const SCHEDULE = [\n" + "\n".join(lines) + "\n];\n"
    print("\n".join(log) or "変更なし")
    if found and os.environ.get("REPORT_FILE") and not dry:
        open(os.environ["REPORT_FILE"], "w", encoding="utf-8").write("\n".join(found))
    if out != src and not dry:
        open(PATH, "w", encoding="utf-8").write(out); print("data/schedule.js を更新しました")

if __name__ == "__main__":
    main()
