const esc = s => (s == null ? "" : String(s)).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safeUrl = u => /^https?:\/\//.test(u||"") ? u : "";
const fmt = d => d.replaceAll("-", ".");

document.getElementById("news-list").innerHTML = NEWS.length
  ? NEWS.map(n => `<li><time>${fmt(n.date)}</time><span class="badge ${n.sample?'sample':''}">${esc(n.type)}</span><span class="body">${esc(n.text)}</span></li>`).join("")
  : `<li class="empty">お知らせはまだありません</li>`;

/* ---------- スケジュール表示 ---------- */
const WD = ["日","月","火","水","木","金","土"];
const todayJST = () => new Date(Date.now() + 9*3600*1000).toISOString().slice(0,10);
const utcOf = d => { const [y,m,dd] = d.split("-").map(Number); return Date.UTC(y, m-1, dd); };
const wdOf = d => new Date(utcOf(d)).getUTCDay();
const daysTo = d => Math.round((utcOf(d) - utcOf(todayJST())) / 86400000);
const hm = t => { const m = (t||"").match(/(\d{1,2}):(\d{2})/); return m ? (+m[1])*60 + (+m[2]) : null; };
const splitRange = r => { const p = (r||"").replace(/[~〜～－–]/g,"-").split("-").map(x => x.trim()); return [p[0]||"", p[1]||""]; };
const rangeText = r => { const [a,b] = splitRange(r); return a ? (b ? `${a}〜${b}` : a) : ""; };
const partStart = e => (e.parts && e.parts[0]) ? splitRange(e.parts[0].time)[0] : "";
const sortKey = e => e.date + String(hm(splitRange(e.live)[0]) ?? hm(e.start) ?? hm(e.open) ?? hm(partStart(e)) ?? 0).padStart(4,"0");

function priceChips(str){
  return (str||"").split("/").map(t => t.trim()).filter(Boolean).map(t => {
    const m = t.match(/^(.*?)([+＋]?[\d,]+円)$/);
    if (!m) return `<span class="chip"><b>${esc(t)}</b></span>`;
    const amt = m[2].replace("＋","+").replace(/[\d,]+/, n => Number(n.replace(/,/g,"")).toLocaleString("ja-JP"));
    return `<span class="chip">${m[1] ? `<i>${esc(m[1])}</i>` : ""}<b>${esc(amt)}</b></span>`;
  }).join("");
}
function gcalUrl(e){
  const pad = n => String(n).padStart(2,"0");
  const stamp = min => { min = Math.min(min, 24*60-1); return `${e.date.replaceAll("-","")}T${pad(Math.floor(min/60))}${pad(min%60)}00`; };
  const [l1,l2] = splitRange(e.live), [m1,m2] = splitRange(e.meet);
  const pe = (e.parts && e.parts.length) ? hm(splitRange(e.parts.at(-1).time)[1]) : null;
  const s0 = hm(l1) ?? hm(e.start) ?? hm(e.open) ?? hm(partStart(e)) ?? 12*60;
  let t0 = pe ?? hm(m2) ?? hm(l2) ?? s0 + 120; if (t0 <= s0) t0 = s0 + 120;
  const details = [e.perk && `特典：${e.perk}`, e.price && `チケット：${e.price}`, e.ticket].filter(Boolean).join("\n");
  const q = new URLSearchParams({action:"TEMPLATE", text:`Claire♡Dolls ${e.name}`, dates:`${stamp(s0)}/${stamp(t0)}`, ctz:"Asia/Tokyo", location:[e.venue, e.address].filter(Boolean).join(" "), details});
  return "https://calendar.google.com/calendar/render?" + q.toString();
}
function mapUrl(e){ return "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent([e.venue, e.address].filter(Boolean).join(" ")); }

const isMobile = () => window.matchMedia("(max-width:700px)").matches;
let dayCalCache = "", dayHtmlCache = "";
const schState = {month:null, showPast:false, majorOnly:false, open:new Set(), view:"cal", sel:null};

const KIND = {live:"", cheki:"チェキ会", offkai:"オフ会", event:"イベント"};
const memberOf = n => MEMBERS.find(m => m.name.replace(/\s/g,"") === (n||"").replace(/\s/g,""));
function memberChips(list){
  if (!list || !list.length) return "";
  return `<div class="mem-row"><span class="mem-label">出演</span>${list.map(n => {
    const m = memberOf(n), short = (n.split(/\s+/)[1] || n);
    return `<span class="mem-chip" style="--mc:${m ? m.color : "#a4a8d6"}"><i></i>${esc(short)}</span>`;
  }).join("")}${list.length < MEMBERS.length ? `<span class="mem-only">のみ</span>` : ""}</div>`;
}
const X_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z"/></svg>';
const postUrl = v => { v = (v||"").trim(); if (!v) return ""; if (/^https?:\/\//.test(v)) return v; return /^\d+$/.test(v) ? `https://x.com/ClaireDolls2024/status/${v}` : ""; };
const postLink = e => { const u = postUrl(e.post); return u ? `<a class="ev-post" href="${esc(u)}" target="_blank" rel="noopener" aria-label="告知ポストをXで見る" title="告知ポストをXで見る">${X_ICON}<span>告知</span></a>` : ""; };
function bdayCard(e, id, isNext){
  const m = memberOf((e.members||[])[0]), c = m ? m.color : "#f08fb0";
  const days = daysTo(e.date);
  return `<article class="ev bday-card${isNext ? " next" : ""}" style="--mc:${c}">
    <span class="bd-conf" aria-hidden="true">🎀 ✦ 🎈 ✦ 🎀 ✦ 🎈</span>
    <div class="bd-cake" aria-hidden="true">🎂</div>
    <p class="bd-en">HAPPY BIRTHDAY</p>
    <h4 class="ev-name">${esc(e.name)}</h4>
    <p class="bd-msg">${m ? `<span class="bd-dot"></span>${esc(m.colorName)}担当　` : ""}${days > 0 ? `あと${days}日 🎉` : days === 0 ? "今日はお誕生日！🎉" : "おめでとう！🎉"}</p>
  </article>`;
}
const safeUrl2 = u => /^(https:\/\/|images\/posts\/)/.test(u || "");
function evCard(e, id, isNext){
  const kind = e.kind || "live";
  if (kind === "birthday") return bdayCard(e, id, false);
  const slots = (e.parts && e.parts.length)
    ? e.parts.map(p => `<span class="slot part"><b>${esc(p.label)}</b>${esc(rangeText(p.time))}${p.note ? `<em>${esc(p.note)}</em>` : ""}</span>`).join("")
    : (e.live || e.meet)
    ? (e.live ? `<span class="slot live"><b>LIVE</b>${esc(rangeText(e.live))}</span>` : "") + (e.meet ? `<span class="slot meet"><b>特典会</b>${esc(rangeText(e.meet))}</span>` : "")
    : (kind === "live" ? `<span class="slot tbd">出演時間は後日発表</span>` : "");
  const open = schState.open.has(id);
  const ticket = safeUrl(e.ticket)
    ? `<a class="ev-ticket" href="${esc(e.ticket)}" target="_blank" rel="noopener">${kind === "live" ? "チケット" : "詳細・申込"} ↗</a>`
    : (kind === "live" && e.date >= todayJST() ? `<span class="ev-ticket off">チケット情報は後日</span>` : "");
  const row = (dt, dd) => dd ? `<dt>${dt}</dt><dd>${dd}</dd>` : "";
  const detail = `
    <dl>
      ${row("開場・開演", (e.open || e.start) ? `開場 ${esc(e.open||"-")} ／ 開演 ${esc(e.start||"-")}` : "")}
      ${row(kind === "live" ? "チケット代" : "参加費", priceChips(e.price))}
      ${row("出演", e.members && e.members.length ? esc(e.members.map(n => n.replace(/\s/g,"")).join("、")) + (e.members.length < MEMBERS.length ? "（指定メンバーのみ）" : "") : "")}
      ${row("特典", esc(e.perk))}
      ${row("会場", e.venue ? `${esc(e.venue)}${e.address ? `<br><small>${esc(e.address)}</small>` : ""}` : "")}
      ${row("メモ", esc(e.note))}
      ${row("タグ", esc(e.tag))}
    </dl>
    <div class="ev-links">
      <a class="mini" href="${esc(gcalUrl(e))}" target="_blank" rel="noopener">Googleカレンダーに追加</a>
      ${e.venue ? `<a class="mini" href="${esc(mapUrl(e))}" target="_blank" rel="noopener">地図を開く</a>` : ""}
    </div>`;
  const bdM = e.bday ? memberOf(e.bday) : null;
  const bdShort = bdM ? (bdM.name.split(/\s+/)[1] || bdM.name) : (e.bday || "");
  const dbM = e.debut ? memberOf(e.debut) : null;
  const dbShort = dbM ? (dbM.name.split(/\s+/)[1] || dbM.name) : (e.debut || "");
  const flags = [
    e.bday ? `<span class="ev-bday">🎀 ${esc(bdShort)}生誕祭 🎂</span>` : (e.major ? `<span class="ev-major">★ 重要LIVE</span>` : ""),
    e.debut ? `<span class="ev-debut">🎀 ${esc(dbShort)}お披露目</span>` : "",
  ].join("");
  return `
  <article class="ev${isNext ? " next" : ""}${e.major && !e.bday ? " major" : ""}${e.bday ? " bday" : ""}${e.debut ? " debut" : ""} k-${kind}"${e.bday ? ` style="--mc:${bdM ? bdM.color : "#f08fb0"}"` : ""}>
    ${flags ? `<div class="ev-flags">${flags}</div>` : ""}
    ${isNext ? `<span class="ev-next">NEXT${daysTo(e.date) > 1 ? ` ・ あと${daysTo(e.date)}日` : ""}</span>` : ""}
    <div class="ev-meta">${e.bday ? `<span class="kind-badge bday">🎂 生誕祭</span>` : ""}${KIND[kind] ? `<span class="kind-badge ${kind}">${KIND[kind]}</span>` : ""}${e.start ? `<span class="ev-start">開演 ${esc(e.start)}</span>` : ""}${e.venue ? `<span>${esc(e.venue)}</span>` : ""}</div>
    <h4 class="ev-name">${esc(e.name)}</h4>
    ${memberChips(e.members)}
    ${slots ? `<div class="slots">${slots}</div>` : ""}
    ${e.note ? `<p class="ev-note">${esc(e.note)}</p>` : ""}
    ${(e.imgs || []).filter(safeUrl2).length ? `<div class="ev-imgs">${e.imgs.filter(safeUrl2).map(u => `<a href="${esc(u)}" target="_blank" rel="noopener" aria-label="告知画像を大きく見る"><img src="${esc(u)}" alt="告知画像" loading="lazy" decoding="async" referrerpolicy="no-referrer"></a>`).join("")}</div>` : ""}
    <div class="ev-actions">
      ${ticket}
      ${postLink(e)}
      <button type="button" class="ev-more" data-id="${id}" aria-expanded="${open}" aria-controls="d-${id}">詳細</button>
    </div>
    <div class="ev-detail" id="d-${id}" ${open ? "" : "hidden"}>${detail}</div>
  </article>`;
}

const viewToggle = () => `<div class="view-toggle" role="group" aria-label="表示の切り替え"><button type="button" data-view="cal" aria-pressed="${schState.view==="cal"}">カレンダー</button><button type="button" data-view="list" aria-pressed="${schState.view==="list"}">リスト</button></div>`;
const monthTabs = (months, mLabel) => `<div class="tabs" role="group" aria-label="月を選ぶ">${months.map(m => `<button type="button" class="tab" data-m="${m}" aria-pressed="${m === schState.month}">${mLabel(m)}</button>`).join("")}</div>`;

/* カレンダーのマスに出す短い会場名 */
/* 和文と英字の境目に改行の候補（ゼロ幅スペース）を入れる */
const softBreak = s => s.replace(/([ぁ-んァ-ヶー一-龥])(?=[A-Za-z0-9])/g, "$1\u200b").replace(/([A-Za-z0-9!.])(?=[ぁ-んァ-ヶー一-龥])/g, "$1\u200b");
function venueShort(e){
  if (e.kind === "birthday") return "🎂" + ((e.name || "").split(" ")[0] || "");
  let v = (e.venue || "").replace(/[\s　]+/g, "");
  if (!v) return "未定";
  if (typeof VENUES !== "undefined" && VENUES[v.toLowerCase()]) return softBreak(VENUES[v.toLowerCase()]);
  v = v.replace(/(TOKYO|AKIHABARA|EBISU)$/i, "").replace(/^Spotify/i, "").replace(/^GOTANDA/i, "").replace(/^(渋谷|池袋|新宿|秋葉原|五反田|浅草|恵比寿|日暮里)(?=.{2,})/, "");
  const AL = [[/SOUNDPEACE/i,"PEACE"],[/COSMIC/i,"COSMIC"],[/コズミック/,"コズミ"],[/BlackHole/i,"B.Hole"],[/カメイドクロック|カメクロ/,"カメクロ"],[/サンフロリア/,"サンフロ"],[/ネコシアター/,"ネコ劇場"],[/豊島区民/,"区民C"],[/サーキット/,"サーキ"],[/ベルサール/,"ベルサ"],[/ヴィレッジヴァンガード/,"VV"],[/キネマ倶楽部/,"キネマ"],[/複数会場/,"複数"]];
  for (const [re, s] of AL) if (re.test(v)) return s;
  return v.replace(/[（(].*$/, "") || (e.venue || "");
}
function miniChips(evs){
  const shown = evs.slice(0, 2), rest = evs.length - shown.length;
  return `<span class="mc-list">${shown.map(e => `<i class="mc k-${e.kind||"live"}${e.major ? " major" : ""}">${e.major ? "★" : ""}${esc(venueShort(e))}</i>`).join("")}${rest > 0 ? `<i class="mc more">+${rest}</i>` : ""}</span>`;
}
/* 日付シート内カレンダー：選んだ日の週だけを1行で出す（‹ ›で週単位に切替） */
let dsWeekStart = null, SCH_BYDATE = {}, SCH_MIN = null, SCH_MAX = null;
const addDays = (d, n) => new Date(utcOf(d) + n * 86400000).toISOString().slice(0, 10);
const sundayOf = d => addDays(d, -wdOf(d));
function buildWeekCal(){
  const sel = schState.sel, today = todayJST();
  if (!sel || !dsWeekStart) return "";
  const head = ["日","月","火","水","木","金","土"].map((w,i) => `<span class="${i===0?"sun":i===6?"sat":""}">${w}</span>`).join("");
  let cells = "";
  for (let i = 0; i < 7; i++){
    const ds = addDays(dsWeekStart, i), evs = SCH_BYDATE[ds] || [], wd = i;
    const cls = ["cal-day", wd===6?"sat":wd===0?"sun":"", evs.length?"has":"none", ds<today?"past":"", ds===today?"today":"", ds===sel?"sel":""].filter(Boolean).join(" ");
    const [, mm, dd] = ds.split("-");
    cells += evs.length
      ? `<button type="button" class="${cls}" data-day="${ds}" aria-pressed="${ds===sel}" aria-label="${+mm}月${+dd}日 予定${evs.length}件"><span class="n">${+dd}</span>${miniChips(evs)}</button>`
      : `<span class="${cls}"><span class="n">${+dd}</span></span>`;
  }
  const [sy, sm, sd] = dsWeekStart.split("-").map(Number), [, em, ed] = addDays(dsWeekStart, 6).split("-").map(Number);
  const label = `${sy}年${sm}月${sd}日〜${em !== sm ? em + "月" : ""}${ed}日`;
  const canPrev = SCH_MIN ? dsWeekStart > sundayOf(SCH_MIN) : false;
  const canNext = SCH_MAX ? dsWeekStart < sundayOf(SCH_MAX) : false;
  return `<div class="dc-head"><button type="button" data-wnav="-1" aria-label="前の週" ${canPrev ? "" : "disabled"}>‹</button><span>${label}</span><button type="button" data-wnav="1" aria-label="次の週" ${canNext ? "" : "disabled"}>›</button></div><div class="cal-wd">${head}</div><div class="cal-grid dc-grid">${cells}</div>`;
}

function renderCal(all, inMonth, months, mLabel, nextEv, today){
  const byDate = {};
  inMonth.forEach(e => (byDate[e.date] = byDate[e.date] || []).push(e));
  const dates = Object.keys(byDate);
  if (!schState.sel || !byDate[schState.sel]) {
    schState.sel = byDate[today] ? today : (dates.find(d => d >= today) || dates[0] || null);
  }
  document.getElementById("sch-tools").innerHTML = monthTabs(months, mLabel) + `<div class="tools-right">${viewToggle()}</div>`;
  const [y, m] = schState.month.split("-").map(Number);
  const first = new Date(Date.UTC(y, m-1, 1)).getUTCDay();
  const len = new Date(Date.UTC(y, m, 0)).getUTCDate();
  let cells = "";
  for (let i = 0; i < first; i++) cells += `<span class="cal-day blank"></span>`;
  for (let d = 1; d <= len; d++) {
    const ds = `${schState.month}-${String(d).padStart(2,"0")}`, evs = byDate[ds] || [], wd = (first + d - 1) % 7;
    const cls = ["cal-day", wd===6?"sat":wd===0?"sun":"", evs.length?"has":"none", ds<today?"past":"", ds===today?"today":"", ds===schState.sel?"sel":""].filter(Boolean).join(" ");
    const marks = evs.length ? `<span class="cal-marks" aria-hidden="true">${evs.map(e => e.major ? "<b>★</b>" : e.kind === "birthday" ? `<em class="bd-mark">🎂</em>` : `<i class="k-${e.kind||"live"}"></i>`).join("")}</span>` : `<span class="cal-marks"></span>`;
    const label = `${m}月${d}日 ${evs.length ? `予定${evs.length}件${evs.some(e=>e.major)?"（重要LIVEあり）":""}` : "予定なし"}`;
    cells += evs.length
      ? `<button type="button" class="${cls}" data-day="${ds}" aria-pressed="${ds===schState.sel}" aria-label="${label}"><span class="n">${d}</span>${marks}</button>`
      : `<span class="${cls}"><span class="n">${d}</span>${marks}</span>`;
  }
  const head = ["日","月","火","水","木","金","土"].map((w,i) => `<span class="${i===0?"sun":i===6?"sat":""}">${w}</span>`).join("");
  SCH_BYDATE = {};
  all.forEach(e => (SCH_BYDATE[e.date] = SCH_BYDATE[e.date] || []).push(e));
  SCH_MIN = all.length ? all[0].date : null;
  SCH_MAX = all.length ? all[all.length - 1].date : null;
  if (schState.sel && (!dsWeekStart || schState.sel < dsWeekStart || schState.sel > addDays(dsWeekStart, 6))) dsWeekStart = sundayOf(schState.sel);
  dayCalCache = buildWeekCal();
  const cal = `<div class="cal"><div class="cal-wd">${head}</div><div class="cal-grid">${cells}</div>
    <p class="cal-legend"><span><i></i>ライブ</span><span><i class="k-cheki"></i>チェキ会</span><span><i class="k-offkai"></i>オフ会</span><span><i class="k-event"></i>イベント</span><span><b>★</b>重要LIVE</span><span>🎂誕生日</span></p></div>`;
  let detail;
  if (!dates.length) detail = `<p class="sch-empty">この月の予定はまだありません</p>`;
  else {
    const items = byDate[schState.sel], wd = wdOf(schState.sel), [, mm, dd] = schState.sel.split("-");
    detail = `<div class="day${schState.sel < today ? " past" : ""}">
      <div class="day-head"><span class="day-date">${+mm}.${dd}</span><span class="day-wd${wd===6?" sat":wd===0?" sun":""}">${WD[wd]}</span>
      ${items.length > 1 ? `<span class="day-n">この日は${items.length}本</span>` : ""}</div>
      <div class="day-events">${items.map(e => evCard(e, e._id, nextEv && e._id === nextEv._id)).join("")}</div></div>`;
  }
  const mob = isMobile();
  dayHtmlCache = dates.length ? detail : "";
  document.getElementById("sch-list").innerHTML = cal + (dates.length ? `<p class="cal-hint">印のある日をタップすると、その日の予定が${mob ? "開きます" : "下に表示されます"}</p>` : "") + (mob && dates.length ? "" : detail);
}

function renderSchedule(){
  const today = todayJST();
  const all = SCHEDULE.map((e,i) => ({...e, _id:"e"+i})).sort((a,b) => sortKey(a).localeCompare(sortKey(b)));
  const nextEv = all.find(e => e.date >= today && e.kind !== "birthday");
  const months = [...new Set(all.map(e => e.date.slice(0,7)))];
  if (!schState.month) schState.month = (nextEv ? nextEv.date : (all.at(-1)||{date:today}).date).slice(0,7);
  const years = new Set(months.map(m => m.slice(0,4)));
  const mLabel = m => years.size > 1 ? `${m.slice(0,4)}.${m.slice(5)}` : `${+m.slice(5)}月`;

  const inMonth = all.filter(e => e.date.startsWith(schState.month));
  if (schState.view === "cal") return renderCal(all, inMonth, months, mLabel, nextEv, today);
  const pastN = inMonth.filter(e => e.date < today).length;
  const hasMajor = inMonth.some(e => e.major);
  const shown = inMonth.filter(e => (schState.showPast || e.date >= today) && (!schState.majorOnly || e.major));

  document.getElementById("sch-tools").innerHTML =
    `<div class="tabs" role="group" aria-label="月を選ぶ">${months.map(m => `<button type="button" class="tab" data-m="${m}" aria-pressed="${m === schState.month}">${mLabel(m)}</button>`).join("")}</div>` +
    `<div class="tools-right">` + viewToggle() +
      (hasMajor ? `<button type="button" class="major-toggle" data-major="1" aria-pressed="${schState.majorOnly}">★ 重要LIVEだけ</button>` : "") +
      (pastN ? `<button type="button" class="past-toggle" data-past="1">${schState.showPast ? "過去のライブを隠す" : `過去のライブ ${pastN}件を表示`}</button>` : "") +
    `</div>`;

  if (!shown.length) {
    document.getElementById("sch-list").innerHTML = `<p class="sch-empty">${schState.majorOnly ? "この月の重要LIVEはありません" : inMonth.length ? "この月の残りの予定はありません" : "この月の予定はまだありません"}</p>`;
    return;
  }
  const groups = [];
  shown.forEach(e => { const g = groups.at(-1); if (g && g.date === e.date) g.items.push(e); else groups.push({date:e.date, items:[e]}); });
  document.getElementById("sch-list").innerHTML = groups.map(g => {
    const wd = wdOf(g.date), [, mm, dd] = g.date.split("-");
    const flag = g.date === today ? `<span class="day-flag">TODAY</span>` : (daysTo(g.date) === 1 ? `<span class="day-flag">明日</span>` : "");
    return `<div class="day${g.date < today ? " past" : ""}">
      <div class="day-head">
        <span class="day-date">${+mm}.${dd}</span>
        <span class="day-wd${wd === 6 ? " sat" : wd === 0 ? " sun" : ""}">${WD[wd]}</span>${flag}
        ${g.items.length > 1 ? `<span class="day-n">この日は${g.items.length}本</span>` : ""}
      </div>
      <div class="day-events">${g.items.map(e => evCard(e, e._id, nextEv && e._id === nextEv._id)).join("")}</div>
    </div>`;
  }).join("");
}
const schClick = ev => {
  const t = ev.target.closest("button"); if (!t) return;
  if (t.dataset.view) { schState.view = t.dataset.view; renderSchedule(); }
  else if (t.dataset.day) { schState.sel = t.dataset.day; renderSchedule(); if (isMobile()) openDay(); }
  else if (t.dataset.wnav) {
    dsWeekStart = addDays(dsWeekStart || sundayOf(schState.sel || todayJST()), 7 * (+t.dataset.wnav));
    dayCalCache = buildWeekCal();
    if (dsheet.open) document.getElementById("ds-cal").innerHTML = dayCalCache;
  }
  else if (t.dataset.mnav) {
    const ms = [...new Set(SCHEDULE.map(e => e.date.slice(0,7)))].sort(), i = ms.indexOf(schState.month) + (+t.dataset.mnav);
    if (ms[i]) { schState.month = ms[i]; schState.showPast = false; schState.sel = null; renderSchedule(); if (dsheet.open) openDay(); }
  }
  else if (t.dataset.m) { schState.month = t.dataset.m; schState.showPast = false; schState.sel = null; renderSchedule(); }
  else if (t.dataset.major) { schState.majorOnly = !schState.majorOnly; renderSchedule(); }
  else if (t.dataset.past) { schState.showPast = !schState.showPast; renderSchedule(); }
  else if (t.classList.contains("ev-more")) {
    const id = t.dataset.id, box = document.getElementById("d-" + id), open = box.hidden;
    box.hidden = !open; t.setAttribute("aria-expanded", open);
    open ? schState.open.add(id) : schState.open.delete(id);
  }
};
document.getElementById("schedule").addEventListener("click", schClick);
renderSchedule();

/* 加入から約3か月は NEW 表示（join があるメンバーだけ） */
const isNewMember = m => {
  if (!m.join) return false;
  const j = new Date(m.join + "T00:00:00+09:00");
  return Date.now() < j.getTime() + 90 * 24 * 3600 * 1000;
};

document.getElementById("member-list").innerHTML = MEMBERS.map((m,i) => `
  <button type="button" class="member" data-i="${i}" style="--mc:${m.color}" aria-haspopup="dialog" aria-label="${esc(m.name)}のプロフィールを見る">
    <span class="photo">${m.photo?`<img src="${m.photo}" alt="" loading="lazy" width="720" height="960">`:`<svg class="ico" aria-hidden="true"><use href="#bow"/></svg>`}${isNewMember(m)?`<span class="new-badge">NEW</span>`:""}</span>
    <span class="info">
      <span class="name">${esc(m.name)}</span>
      <span class="read">${esc(m.read)}</span>
      <span class="color"><i></i>${esc(m.colorName)}</span><br>
      <span class="more">PROFILE ›</span>
    </span>
  </button>`).join("");

/* ---------- 色のドットでメンバーを選ぶ（スマホ） ---------- */
(function(){
  const box = document.getElementById("mem-dots"), list = document.getElementById("member-list");
  box.innerHTML = MEMBERS.map((m,i) => `<button type="button" class="mem-dot${isNewMember(m) ? " has-new" : ""}" data-i="${i}" style="--mc:${m.color}" aria-label="${esc(m.name)}（${esc(m.colorName)}）${isNewMember(m) ? "・新メンバー" : ""}を見る"></button>`).join("");
  const cards = () => [...list.querySelectorAll(".member")];
  const reduce = matchMedia("(prefers-reduced-motion:reduce)").matches;
  function mark(){
    const c = cards(), mid = list.scrollLeft + list.clientWidth / 2;
    let best = 0, bd = 1e9;
    c.forEach((el,i) => { const d = Math.abs(el.offsetLeft + el.offsetWidth / 2 - mid); if (d < bd) { bd = d; best = i; } });
    box.querySelectorAll(".mem-dot").forEach((b,i) => b.setAttribute("aria-current", i === best ? "true" : "false"));
  }
  box.addEventListener("click", ev => {
    const b = ev.target.closest(".mem-dot"); if (!b) return;
    const el = cards()[+b.dataset.i];
    list.scrollTo({left: el.offsetLeft - (list.clientWidth - el.offsetWidth) / 2, behavior: reduce ? "auto" : "smooth"});
  });
  let t; list.addEventListener("scroll", () => { cancelAnimationFrame(t); t = requestAnimationFrame(mark); }, {passive:true});
  addEventListener("resize", mark); mark();
})();

/* ---------- プロフィール表示 ---------- */
const root = document.documentElement;
const dlg = document.getElementById("profile");
const sheet = document.getElementById("sheet");
const $ = id => document.getElementById(id);
let cur = 0;
const profileCache = {};

function fillProfile(i){
  cur = (i + MEMBERS.length) % MEMBERS.length;
  const m = MEMBERS[cur];
  dlg.style.setProperty("--mc", m.color);
  const img = $("p-img");
  if (m.photo) { img.src = m.photo; img.alt = m.name; img.hidden = false; } else { img.hidden = true; }
  $("p-colorname").textContent = m.colorName;
  $("p-name").textContent = m.name;
  $("p-read").textContent = m.read;
  const fact = (label, v) => `<div class="fact"><dt>${label}</dt><dd class="${v?'':'off'}">${v?esc(v):'準備中'}</dd></div>`;
  const FACTS = [["ニックネーム","nickname"], ["誕生日","birthday"], ["MBTI","mbti"],
    ["好きな食べ物","food"], ["好きなキャラクター","character"], ["好きなくれどる曲","song"],
    ["自分だけの謎ルール","rule"], ["マイブーム","boom"], ["沼落ち注意ポイント","point"],
    ["血液型","blood"], ["趣味","hobby"], ["特技","skill"]];
  $("p-facts").innerHTML = FACTS.filter(([, k]) => m[k] && !m.hide.includes(k)).map(([label, k]) => fact(label, m[k])).join("");
  const c = $("p-comment"); c.textContent = m.comment || "準備中"; c.className = m.comment ? "" : "off";
  /* プロフィール画像があるメンバーは画像をそのまま表示し、SNSリンクだけ下に残す */
  const prof = $("p-profile"), pimg = $("p-profile-img"), pload = $("p-profile-loading");
  const showFacts = () => { sheet.classList.remove("profile-mode"); prof.hidden = true;
    $("p-facts").hidden = false; document.querySelector(".p-comment").hidden = false; };
  if (m.profile) {
    sheet.classList.add("profile-mode"); prof.hidden = false;
    $("p-facts").hidden = true; document.querySelector(".p-comment").hidden = true;
    pimg.alt = m.name + "のプロフィール";
    const cached = profileCache[m.profile];
    if (cached) { pimg.src = cached; pimg.hidden = false; pload.hidden = true; }
    else {
      pimg.hidden = true; pload.hidden = false; pload.textContent = "読み込み中…";
      const token = cur;
      fetch(m.profile).then(r => { if (!r.ok) throw new Error(r.status); return r.text(); })
        .then(uri => { profileCache[m.profile] = uri.trim();
          if (token === cur) { pimg.src = profileCache[m.profile]; pimg.hidden = false; pload.hidden = true; } })
        .catch(() => { if (token === cur) showFacts(); });
    }
  } else showFacts();
  const SNS = {
  x:         {label:"X",         icon:'<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z"/></svg>',
              url: id => `https://x.com/${encodeURIComponent(id)}`},
  instagram: {label:"Instagram", icon:'<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="5.2"/><circle cx="12" cy="12" r="4.2"/><circle cx="17.4" cy="6.6" r="1.1" fill="currentColor" stroke="none"/></svg>',
              url: id => `https://www.instagram.com/${encodeURIComponent(id)}/`},
};
const snsUrl = (kind, v) => {
  v = (v || "").trim();
  if (!v) return "";
  if (/^https?:\/\//.test(v)) return v;
  return SNS[kind].url(v.replace(/^@/, ""));
};
const social = (kind, v) => {
  const u = snsUrl(kind, v), {label, icon} = SNS[kind];
  return u
    ? `<a class="soc ${kind}" href="${esc(u)}" target="_blank" rel="noopener" aria-label="${label}を開く" title="${label}">${icon}</a>`
    : `<span class="soc off" aria-label="${label}（準備中）" title="${label}（準備中）">${icon}</span>`;
};
$("p-links").innerHTML = `<span class="follow">FOLLOW</span>` + social("x", m.x) + social("instagram", m.instagram);
  $("p-body").scrollTop = 0;
}
function openProfile(i){
  fillProfile(i);
  root.classList.add("lock");
  if (!dlg.open) dlg.showModal();
}
function closeProfile(){
  if (!dlg.open || dlg.classList.contains("closing")) return;
  dlg.classList.add("closing");
  let done = false;
  const finish = () => { if (done) return; done = true; dlg.classList.remove("closing"); sheet.style.transform = ""; sheet.style.transition = ""; dlg.close(); };
  sheet.addEventListener("animationend", finish, {once:true});
  setTimeout(finish, 400);
}
document.getElementById("member-list").addEventListener("click", e => {
  const b = e.target.closest(".member"); if (b) openProfile(+b.dataset.i);
});
$("p-close").addEventListener("click", closeProfile);
$("p-prev").addEventListener("click", () => fillProfile(cur - 1));
$("p-next").addEventListener("click", () => fillProfile(cur + 1));
dlg.addEventListener("click", e => { if (e.target === dlg) closeProfile(); });       // 背景タップで閉じる
dlg.addEventListener("cancel", e => { e.preventDefault(); closeProfile(); });         // Escキー
dlg.addEventListener("close", () => root.classList.remove("lock"));
dlg.addEventListener("keydown", e => {
  if (e.key === "ArrowLeft") fillProfile(cur - 1);
  if (e.key === "ArrowRight") fillProfile(cur + 1);
});

/* スマホ：上のつまみ部分を下へドラッグして閉じる */
(() => {
  const grab = $("grab"); let y0 = null, dy = 0;
  grab.addEventListener("pointerdown", e => { y0 = e.clientY; dy = 0; grab.setPointerCapture(e.pointerId); sheet.style.transition = "none"; });
  grab.addEventListener("pointermove", e => { if (y0 === null) return; dy = Math.max(0, e.clientY - y0); sheet.style.transform = `translateY(${dy}px)`; });
  const end = () => {
    if (y0 === null) return; y0 = null;
    if (dy > 90) closeProfile();
    else { sheet.style.transition = "transform .2s"; sheet.style.transform = ""; }
  };
  grab.addEventListener("pointerup", end); grab.addEventListener("pointercancel", end);
})();

function svcBlock(head, list, allUrl){
  const ok = (list || []).filter(l => safeUrl(l.url));
  if (!ok.length && !safeUrl(allUrl)) return `<p class="rel-listen">${head}</p><div class="rel-links"><span class="rel-none">配信リンクは準備中</span></div>`;
  return `<p class="rel-listen">${head}</p>${ok.length ? `<div class="svc-grid">${ok.map(l => `<a class="svc" href="${esc(l.url)}" target="_blank" rel="noopener" aria-label="${esc(l.label)}で開く"><img src="${ICONS[l.icon] || ""}" alt="" width="56" height="56" loading="lazy"><span>${esc(l.label)}</span></a>`).join("")}</div>` : ""}${safeUrl(allUrl) ? `<a class="all-link" href="${esc(allUrl)}" target="_blank" rel="noopener">すべての配信先 <span aria-hidden="true">›</span></a>` : ""}`;
}
document.getElementById("music-list").innerHTML = MUSIC.map(r => `
  <article class="release">
    <div class="rel-cover">${r.cover ? `<img src="${r.cover}" alt="${esc(r.title)} ジャケット" loading="lazy" width="720" height="720">` : ""}</div>
    <div class="rel-body">
      <span class="rel-kind">${esc(r.type || "SINGLE")}${r.date ? ` ・ ${esc(r.date)}` : ""}</span>
      <h3 class="rel-title">${esc(r.title)}</h3>
      <p class="rel-artist">${esc(r.artist)}</p>
      <ol class="tracks">${(r.tracks || []).map((t, i) => `<li><span class="no">${i + 1}</span><span class="tt">${esc(t.t)}</span>${t.d ? `<span class="td">${esc(t.d)}</span>` : ""}</li>`).join("")}</ol>
      ${svcBlock("LISTEN ON", r.links, r.all)}
    </div>
  </article>`).join("");
document.getElementById("music-list").classList.toggle("one", MUSIC.length < 2);
document.getElementById("music-hint").hidden = MUSIC.length < 2;
document.getElementById("video-list").innerHTML = VIDEOS.length
  ? VIDEOS.map(v => `<div class="video"><div class="frame"><iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(v.id)}" title="${esc(v.title)}" loading="lazy" allowfullscreen></iframe></div><p>${esc(v.title)}</p></div>`).join("")
  : `<div class="card video-empty"><p style="margin:0 0 12px">動画はここに並びます。</p><a class="btn line" href="https://www.youtube.com/@ClaireDolls" target="_blank" rel="noopener">YouTubeチャンネルへ</a></div>`;


/* ---------- スマホ：日付タップで予定シートを開く ---------- */
const dsheet = document.getElementById("daysheet"), dbox = document.getElementById("ds-body");
function fitDaySheet(){
  if (!dsheet.open) return;
  const vv = window.visualViewport;
  if (!vv) return;
  dsheet.style.height = vv.height + "px";
  dsheet.style.maxHeight = vv.height + "px";
  dsheet.style.top = vv.offsetTop + "px";
  dsheet.style.left = vv.offsetLeft + "px";
}
function openDay(){
  document.getElementById("ds-cal").innerHTML = dayCalCache;
  dbox.innerHTML = dayHtmlCache || `<p class="sch-empty">この月の予定はまだありません</p>`;
  dbox.scrollTop = 0;
  root.classList.add("lock");
  if (!dsheet.open) dsheet.showModal();
  fitDaySheet();
  requestAnimationFrame(() => { fitDaySheet(); dbox.scrollTop = 0; });
  setTimeout(() => { fitDaySheet(); if (dbox.scrollTop < 40) dbox.scrollTop = 0; }, 380);
}
if (window.visualViewport) window.visualViewport.addEventListener("resize", fitDaySheet);
window.addEventListener("resize", fitDaySheet);

function closeDay(){
  if (!dsheet.open || dsheet.classList.contains("closing")) return;
  dsheet.classList.add("closing");
  let done = false;
  const box = document.getElementById("ds-sheet");
  const finish = () => { if (done) return; done = true; dsheet.classList.remove("closing"); box.style.transform = ""; box.style.transition = ""; dsheet.close(); };
  box.addEventListener("animationend", finish, {once:true});
  setTimeout(finish, 400);
}
document.getElementById("ds-close").addEventListener("click", closeDay);
dsheet.addEventListener("click", e => { if (e.target === dsheet) closeDay(); else schClick(e); });
dsheet.addEventListener("cancel", e => { e.preventDefault(); closeDay(); });
dsheet.addEventListener("close", () => root.classList.remove("lock"));
window.matchMedia("(max-width:700px)").addEventListener("change", () => { if (dsheet.open) dsheet.close(); renderSchedule(); });
(() => {
  const grab = document.getElementById("ds-grab"), box = document.getElementById("ds-sheet");
  let y0 = null;
  grab.addEventListener("pointerdown", e => { y0 = e.clientY; grab.setPointerCapture(e.pointerId); box.style.transition = "none"; });
  grab.addEventListener("pointermove", e => { if (y0 === null) return; box.style.transform = `translateY(${Math.max(0, e.clientY - y0)}px)`; });
  const end = e => {
    if (y0 === null) return; const dy = e.clientY - y0; y0 = null;
    if (dy > 90) closeDay(); else { box.style.transition = "transform .2s"; box.style.transform = ""; }
  };
  grab.addEventListener("pointerup", end); grab.addEventListener("pointercancel", end);
})();


/* ---------- 告知画像ビューア（閉じるボタン・スワイプで次の画像・背景は透過） ---------- */
(() => {
  const lb = document.getElementById("lightbox"), track = document.getElementById("lb-track");
  const prev = document.getElementById("lb-prev"), next = document.getElementById("lb-next"), count = document.getElementById("lb-count");
  const slides = () => [...track.children];
  const idx = () => Math.round(track.scrollLeft / track.clientWidth);
  function mark(){
    const n = slides().length, i = idx();
    count.textContent = `${i + 1} / ${n}`;
    prev.disabled = i <= 0; next.disabled = i >= n - 1;
  }
  function open(urls, i){
    track.innerHTML = urls.map(u => `<div class="lb-slide"><img src="${esc(u)}" alt="告知画像" decoding="async" referrerpolicy="no-referrer"></div>`).join("");
    const multi = urls.length > 1;
    prev.hidden = next.hidden = count.hidden = !multi;
    lb.showModal();
    track.scrollLeft = track.clientWidth * i; mark();
  }
  const close = () => { if (lb.open) lb.close(); };
  document.addEventListener("click", e => {
    const a = e.target.closest(".ev-imgs a"); if (!a) return;
    e.preventDefault();
    const links = [...a.parentElement.querySelectorAll("a")];
    open(links.map(l => l.getAttribute("href")), links.indexOf(a));
  });
  document.getElementById("lb-close").addEventListener("click", close);
  lb.addEventListener("click", e => { if (e.target === lb || e.target.classList.contains("lb-slide")) close(); });
  const go = d => track.scrollTo({left: track.clientWidth * (idx() + d), behavior: "smooth"});
  prev.addEventListener("click", () => go(-1)); next.addEventListener("click", () => go(1));
  track.addEventListener("scroll", () => requestAnimationFrame(mark), {passive:true});
  lb.addEventListener("keydown", e => { if (e.key === "ArrowLeft") go(-1); else if (e.key === "ArrowRight") go(1); });
  lb.addEventListener("close", () => { track.innerHTML = ""; });
})();

/* ホーム画面に追加（スマホのみ表示・インストール済み／スタンドアロンでは出さない） */
(() => {
  const btn = document.getElementById("a2hsBtn");
  if (!btn) return;
  if (window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true) return;
  btn.hidden = false;
  let deferred = null;
  window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); deferred = e; });
  window.addEventListener("appinstalled", () => { btn.hidden = true; });
  const guide = document.getElementById("a2hsGuide");
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (/macintosh/i.test(navigator.userAgent) && "ontouchend" in document);
  if (guide) {
    const m = navigator.userAgent.match(/(?:iphone os|cpu os) (\d+)_/i), iosVer = m ? +m[1] : null;
    const lists = { ios: document.getElementById("a2hsStepsIos"), ios26: document.getElementById("a2hsStepsIos26"), and: document.getElementById("a2hsStepsAnd") };
    const key = !isIOS ? "and" : (iosVer && iosVer >= 26 ? "ios26" : "ios");
    for (const k in lists) if (lists[k]) lists[k].hidden = k !== key;
  }
  btn.addEventListener("click", async () => {
    if (deferred) {
      deferred.prompt();
      const r = await deferred.userChoice.catch(() => null);
      deferred = null;
      if (r && r.outcome === "accepted") btn.hidden = true;
    } else if (guide) guide.showModal();
  });
  if (guide) {
    document.getElementById("a2hsOk")?.addEventListener("click", () => guide.close());
    guide.addEventListener("click", e => { if (e.target === guide) guide.close(); });
  }
})();
