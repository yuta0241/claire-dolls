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

IMG_DIR = os.path.join(ROOT, "images", "posts")
# 公式がよく添付する「特典会レギュレーション」の定常画像はサイトに載せない（2026-12-04 ユーザー指定）。
# 参照画像の平均ハッシュ（16x16）。再アップロードやWebP化で多少変わっても一致とみなす。
REGULATION_AHASHES = [
"1111111111111111110111111111111111111111111111111111100101111111011110000001001101101111111111100111111111111110010111111111111001001111111111100100101100101110011111111111111001110010110111100111111110000010011111111111111000000000000000000000000000000000",
"1111111111111111111111111111111111111011111011111111110101111111111110011001111111111000111111111111000011111111111111111111111100011111111100000000000000000000000000000000000000000111111100000000011111111111000000000001111100000000000000010000000000000000",
]
def img_urls(cell):
    out = []
    for u in re.split(r"[\s,、]+", (cell or "").strip()):
        if re.match(r"https?://", u):
            if "pbs.twimg.com" in u: u = re.sub(r"name=\w+", "name=large", u) if "name=" in u else u + "?name=large"
            out.append(u)
    return out
def save_img(url, pid, k):
    """画像をサイト内（images/posts/）に保存して相対パスを返す。失敗したら元のURLのまま。"""
    if not url.startswith("http"): return url
    try:
        data = urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30).read()
        if len(data) < 500 or len(data) > 6_000_000: return url
        os.makedirs(IMG_DIR, exist_ok=True)
        try:  # 幅900pxに縮めてWebPにする（容量を1/5〜1/8に）
            from PIL import Image
            im = Image.open(io.BytesIO(data)).convert("RGB")
            g = im.convert("L").resize((16, 16), Image.LANCZOS)
            px = list(g.getdata()); avg = sum(px) / len(px)
            h = "".join("1" if p > avg else "0" for p in px)
            if any(sum(1 for a, b in zip(h, ref) if a != b) <= 25 for ref in REGULATION_AHASHES):
                print(f"  特典会レギュレーション画像のためサイトには載せません: {url}")
                return ""
            if im.width > 800: im = im.resize((800, round(im.height * 800 / im.width)), Image.LANCZOS)
            name = f"{pid or 'img'}-{k+1}.webp"
            im.save(os.path.join(IMG_DIR, name), "WEBP", quality=62, method=6)
        except ImportError:
            name = f"{pid or 'img'}-{k+1}" + (".png" if data[:4] == b"\x89PNG" else ".jpg")
            open(os.path.join(IMG_DIR, name), "wb").write(data)
        return f"images/posts/{name}"
    except Exception as e:
        print(f"  画像を保存できませんでした: {url} ({e})"); return url
def tm(x):
    m = re.match(r"(\d{1,2}):(\d{2})", x); return f"{int(m[1])}:{m[2]}"
def rng(s):
    s = (s or "").strip()
    m = re.match(r"^(\d{1,2}:\d{2})\s*[~〜～\-]\s*(\d{1,2}:\d{2})$", s)
    if m: return f"{tm(m[1])}-{tm(m[2])}"
    return "終演後" if s.startswith("終演後") else ""

ALIAS = {"shibuyavident": "渋谷vident", "shibuyaring": "渋谷ring", "tokyo": "", "twinbox": "twinbox", "としま区民センター": "豊島区民センター"}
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
    m = re.match(r"^(.*?)[（(]([^）)]*[都道府県市区][^）)]*)[）)]$", e["venue"])
    if m: e["venue"], e["address"] = m[1].strip(), m[2].strip()
    m = re.search(r"開場\s*(\d{1,2}:\d{2}).*?開演\s*(\d{1,2}:\d{2})", g("開場/開演"))
    if m: e["open"], e["start"] = tm(m[1]), tm(m[2])
    parts = []
    for pm in re.finditer(r"(\d部)\s*[（(]([^）)]*)[）)]\s*(\d{1,2}:\d{2})\s*[~〜～\-]\s*(\d{1,2}:\d{2})", g("開場/開演")):
        parts.append({"label": f"{pm[1]} {pm[2]}".strip(), "time": f"{tm(pm[3])}-{tm(pm[4])}"})
    if parts: e["parts"] = parts
    imgs = img_urls(g("画像URL"))
    if imgs: e["_imgs"] = imgs
    e["live"], e["meet"] = rng(g("出演時間")), rng(g("特典会時間"))
    if g("特典内容") and "後日" not in g("特典内容"): e["perk"] = g("特典内容")
    if g("料金"): e["price"] = re.sub(r"\s+", "", g("料金")).replace("＋", "+").replace("(D別)", "（D別）")
    if g("チケットURL"): e["ticket"] = g("チケットURL")
    if re.search(r"重要LIVE", g("本文そのまま")): e["major"] = True
    dm = re.search(r"([ぁ-んァ-ヶー]{2,10})お披露目", g("本文そのまま"))
    if dm: e["debut"] = dm.group(1)
    pid = g("投稿ID")
    if re.match(r"^\d+$", pid): e["post"] = pid
    return e

ORDER = ["date","kind","name","venue","address","open","start","live","meet","parts","members","price","perk","ticket","major","debut","post","imgs","bday","note"]
def js(v): return json.dumps(v, ensure_ascii=False, separators=(",", ":")).replace('{"label"', '{label').replace(',"time"', ',time').replace(',"note"', ',note')

VENUES_URL = f"https://docs.google.com/spreadsheets/d/{SHEET_ID}/export?format=csv&gid=1577949146"
VENUES_PATH = os.path.join(ROOT, "data", "venues.js")
def sync_venues(src=None):
    """「会場名」シート（正式名称→表示名）を data/venues.js に書き出す。"""
    try:
        rows = list(csv.reader(io.StringIO(fetch(src or VENUES_URL))))[1:]
    except Exception as e:
        print(f"  会場名シートを読めませんでした（前回のまま）: {e}"); return
    m = {}
    for r in rows:
        if len(r) >= 2 and r[0].strip() and r[1].strip():
            m[re.sub(r"[\s　]", "", r[0]).lower()] = re.sub(r"[\s　]+", " ", r[1]).strip()
    if not m: print("  会場名シートが空でした（前回のまま）"); return
    body = "// 会場名の表示名（スプレッドシート「会場名」から自動生成。直接は編集しないでください）\nconst VENUES = " + json.dumps(m, ensure_ascii=False, indent=1) + ";\n"
    old = open(VENUES_PATH, encoding="utf-8").read() if os.path.exists(VENUES_PATH) else ""
    if body != old: open(VENUES_PATH, "w", encoding="utf-8").write(body); print(f"✎ 会場名の表示名を更新（{len(m)}件）")

def main():
    sync_venues(os.environ.get("VENUES_CSV"))
    args = [a for a in sys.argv[1:] if not a.startswith("--")]; dry = "--dry" in sys.argv
    rows = list(csv.DictReader(io.StringIO(fetch(args[0] if args else DEFAULT_URL))))
    src = fetch_text = open(PATH, encoding="utf-8").read()
    S = json.loads(subprocess.run(["node", "-e", 'eval(require("fs").readFileSync(process.argv[1],"utf8")+";console.log(JSON.stringify(SCHEDULE))")', PATH], capture_output=True, text=True, check=True).stdout)
    log = []; seen = set(); found = []
    from collections import Counter
    post_counts = Counter((r.get("投稿ID") or "").strip() for r in rows if (r.get("投稿ID") or "").strip())
    for r in rows:  # シートは新しい投稿が上 → 同じ日・会場は最初(最新)を採用
        n = row_to_entry(r)
        if not n or not n["name"]: continue
        key = (n["date"], vnorm(n["venue"]))
        if key in seen: continue
        seen.add(key)
        name_core0 = lambda x: re.sub(r"\s+", "", re.sub(r"@.*$", "", x or "")).lower()
        cands = [e for e in S if e["date"] == n["date"] and same_venue(e.get("venue", ""), n["venue"])] or \
                [e for e in S if n.get("post") and e.get("post") == n["post"] and e["date"] == n["date"] and name_core0(e["name"]) == name_core0(n["name"])]
        if len(cands) > 1:
            c2 = [e for e in cands if n.get("start") and e.get("start") == n["start"]]
            cands = c2 if len(c2) == 1 else cands
        if len(cands) > 1: log.append(f"? {n['date']} {n['name'][:20]}: 同じ日・会場に複数あるので手動確認"); continue
        if not cands:
            if n.get("ticket"): n["ticket"] = expand(n["ticket"])
            n["imgs"] = [p for p in [save_img(u, n.get("post"), k) for k, u in enumerate(n.pop("_imgs", []))] if p] or None
            if not n["imgs"]: n.pop("imgs")
            S.append(n); log.append(f"＋ 追加 {n['date']} {n['name']}")
            if n["kind"] != "live": found.append(f"- {n['date']} 【{ {'cheki':'チェキ会','offkai':'オフ会'}[n['kind']] }】{n['name']}（{n['venue']}）")
            continue
        e = cands[0]; ch = []
        # 再告知（同じイベント名のまま投稿が差し替わった）場合は告知元と画像も最新に差し替える（2026-12-04 ユーザー指定）
        # サイト側だけ「@会場名」が付いている場合も同じイベントとして扱う（1部/2部は名前末尾が違うので区別できる）
        name_core = lambda x: re.sub(r"\s+", "", re.sub(r"@.*$", "", x or "")).lower()
        if n.get("post") and e.get("post") and n["post"] != e["post"] and name_core(n["name"]) == name_core(e["name"]):
            e["post"] = n["post"]; ch.append("post(再告知)")
            if n.get("_imgs") and post_counts.get(n["post"], 0) <= 1:
                saved = [p for p in [save_img(u, n.get("post"), k) for k, u in enumerate(n["_imgs"])] if p]
                if saved: e["imgs"] = saved; ch.append("imgs(再告知)")
        if "画像参照" in e.get("venue", "") and n["venue"] and "画像参照" not in n["venue"]:
            e["venue"] = n["venue"]; ch.append("venue")
            if n.get("address"): e["address"] = n["address"]
        if n.get("parts") and not e.get("parts"): e["parts"] = n["parts"]; ch.append("parts")
        if n.get("address") and not e.get("address"): e["address"] = n["address"]; ch.append("address")
        if n.get("_imgs") and not e.get("imgs"):
            saved = [p for p in [save_img(u, n.get("post"), k) for k, u in enumerate(n["_imgs"])] if p]
            if saved: e["imgs"] = saved; ch.append("imgs")
        if e["name"].startswith("ライブ（詳細") and n["name"]: e["name"] = n["name"]; ch.append("name")
        for k in ("open", "start", "live", "meet", "price"):  # 時間と料金はシートを優先して上書き
            if n.get(k) and n[k] != e.get(k): e[k] = n[k]; ch.append(k + "(シート優先)" if e.get(k) else k)
        for k in ("perk", "post"):
            if n.get(k) and not e.get(k): e[k] = n[k]; ch.append(k)
        if n.get("major") and not e.get("major"): e["major"] = True; ch.append("major")
        if n.get("debut") and not e.get("debut"): e["debut"] = n["debut"]; ch.append("debut")
        if n.get("ticket") and (not e.get("ticket") or "t.co/" in e.get("ticket", "")):
            t = expand(n["ticket"])
            if t != e.get("ticket"): e["ticket"] = t; ch.append("ticket")
        diff = []
        if ch: log.append(f"✎ 更新 {e['date']} {e['name'][:18]}: {','.join(ch)}")
        if diff: log.append(f"△ 食い違い（上書きしません） {e['date']} {e['name'][:18]}: {','.join(f'{k} サイト={e[k]} シート={n[k]}' for k in diff)}")
    # 既存の t.co をまとめて正式URLに
    for e in S:
        if "t.co/" in (e.get("ticket") or ""):
            t = expand(e["ticket"])
            if t != e["ticket"]: e["ticket"] = t; log.append(f"✎ URL展開 {e['date']} {e['name'][:18]}")
    for e in S:
        if any(u.startswith("http") for u in e.get("imgs", [])):
            e["imgs"] = [p for p in [save_img(u, e.get("post"), k) for k, u in enumerate(e["imgs"])] if p]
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
