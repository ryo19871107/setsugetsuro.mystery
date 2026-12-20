/* 雪迷宮エンジン本体：シナリオ実行・状態・UI・手帳・セーブ */
(function () {
'use strict';
var $ = function (s) { return document.querySelector(s); };
var YMZ = window.YMZ = { puzzleTypes: {}, timeScale: 1, charMs: 28, currentPuzzleId: null };
var KEY_SAVE = 'ymz_save_v1', KEY_BM = 'ymz_bm_v1', KEY_META = 'ymz_meta_v1', KEY_MEMO = 'ymz_memo_v1', KEY_TALLY = 'ymz_tally_v1';
var SC = null, S = null, META = null, MEMO = null, labels = {};
var skipOn = false;

/* ---------- util ---------- */
function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
function lsGet(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
function lsDel(k) { try { localStorage.removeItem(k); } catch (e) {} }
function norm(s) {
  s = String(s == null ? '' : s).normalize('NFKC').toLowerCase().replace(/\s+/g, '');
  return s.replace(/[\u30a1-\u30f6]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0x60); });
}
function sameSet(a, b) {
  if (a.length !== b.length) return false;
  var sa = a.slice().sort(), sb = b.slice().sort();
  return sa.every(function (v, i) { return v === sb[i]; });
}
function arr(x) { return x == null ? [] : Array.isArray(x) ? x : [x]; }
/* 数の並びに直す：全角→半角、漢数字は使わない前提。「22時40分0秒」→[22,40,0]、「12:50〜13:20」→[12,50,13,20] */
function numbers(s) { return (String(s == null ? '' : s).normalize('NFKC').match(/\d+/g) || []).map(function (x) { return parseInt(x, 10); }); }
function sameNumbers(input, answer) {
  var a = numbers(input), b = numbers(answer);
  if (!a.length) return false;
  /* 時刻の秒が 0 のとき、秒を書かなくてもよい（22:40 と 22:40:00）。0 埋めの有無は数に直すので問わない */
  function trim(x, n) { x = x.slice(); while (x.length > n && x[x.length - 1] === 0) x.pop(); return x; }
  if (a.join(',') === b.join(',')) return true;
  if (b.length === 3 && a.length === 2) return trim(b, 2).join(',') === a.join(',');
  return false;
}
YMZ.numbers = numbers; YMZ.sameNumbers = sameNumbers;
YMZ.el = el; YMZ.norm = norm; YMZ.sameSet = sameSet; YMZ.arr = arr;

/* ---------- meta (settings / endings / photos / read) ---------- */
function loadMeta() {
  var m = lsGet(KEY_META) || {};
  m.endings = m.endings || {}; m.photos = m.photos || {}; m.read = m.read || {};
  if (m.font == null) m.font = 1; if (m.mute == null) m.mute = false;
  return m;
}
function saveMeta() { lsSet(KEY_META, META); }
var FONTS = ['15px', '17px', '20px', '23px'], FONT_NAMES = ['小', '中', '大', '特大'];
function applySettings() {
  document.documentElement.style.setProperty('--fs', FONTS[META.font] || '17px');
  ['#b-mute-t', '#b-mute'].forEach(function (s) { var b = $(s); if (b) b.textContent = META.mute ? '音: OFF' : '音: ON'; });
  var f = '文字: ' + FONT_NAMES[META.font];
  ['#b-font-t', '#b-font'].forEach(function (s) { var b = $(s); if (b) b.textContent = s === '#b-font' ? '文字:' + FONT_NAMES[META.font] : f; });
  if (bgmEl) bgmEl.muted = META.mute;
}
function cycleFont() { META.font = (META.font + 1) % FONTS.length; saveMeta(); applySettings(); }
function toggleMute() { META.mute = !META.mute; saveMeta(); applySettings(); if (!META.mute && S && S.bgm && !bgmEl) playBgm(S.bgm); }

/* ---------- audio ---------- */
var bgmEl = null;
function playSfx(src) { if (!src || META.mute) return; try { var a = new Audio(src); var p = a.play(); if (p && p.catch) p.catch(function () {}); } catch (e) {} }
function stopBgm() { if (bgmEl) { try { bgmEl.pause(); } catch (e) {} bgmEl = null; } }
function playBgm(src) {
  stopBgm(); if (!src) return;
  try { var a = new Audio(src); a.loop = true; a.volume = 0.5; a.muted = META.mute; bgmEl = a; var p = a.play(); if (p && p.catch) p.catch(function () {}); } catch (e) {}
}

/* ---------- scenario index ---------- */
function indexScenario() {
  labels = {};
  SC.chapters.forEach(function (c, ci) {
    labels[c.id] = [ci, 0, 0];
    c.scenes.forEach(function (s, si) {
      labels[s.id] = [ci, si, 0];
      s.steps.forEach(function (st, i) {
        if (st.label) labels[st.label] = [ci, si, i];
        if (st.type === 'label' && st.name) labels[st.name] = [ci, si, i];
      });
    });
  });
}
function newState() {
  return { pos: [0, 0, 0], flags: {}, ev: [], testi: [], met: [], time: [], solved: {}, stats: {}, dark: false, bg: null, bgm: null, timeouts: 0, ended: false, vars: {}, night: null };
}
function curStep() {
  var c = SC.chapters[S.pos[0]]; if (!c) return null;
  var s = c.scenes[S.pos[1]]; if (!s) return null;
  return s.steps[S.pos[2]] || null;
}
function curScene() { var c = SC.chapters[S.pos[0]]; return c && c.scenes[S.pos[1]]; }
function adv() { S.pos[2]++; }
function posKey() { return S.pos.join('.'); }

/* ---------- save ---------- */
function saveGame() { if (S) lsSet(KEY_SAVE, S); }
/* 段階C2・C3：やり直しても減らない記録。成績（computeRank）に入る数は、全部ここを通す：
   hints（謎ごとに開いたヒントの数）・wrong（間違えた回数）・strikes（決め手で言い返された回数）・failed（失敗した謎＝1）・timeouts（時間切れ。全体で '_'）。
   セーブ・しおり（S）とは別の鍵に、遊びの番号（S.run）ごとに持つ。しおりから読み直しても減らない。「はじめから」で新しい番号＝0 から。
   成績の数は「セーブと、この記録の大きいほう」（古いセーブ・古い記録でも減らない）。新しい数を成績に足す時は、ここに種類を足す */
function tallyAll() { var t = lsGet(KEY_TALLY); return (t && t.runs) ? t : { runs: {}, order: [] }; }
function tallyOf(run) { var t = tallyAll(); return t.runs[run] || { wrong: {}, strikes: {} }; }
function tallyRun() {
  if (!S) return 0;
  if (!S.run) { var t = tallyAll(); S.run = t.order.length ? t.order[t.order.length - 1] : Date.now(); }   /* 番号の無い古いセーブは、いまの遊びの番号に合わせる */
  return S.run;
}
function tallyNew(run) {
  var t = tallyAll(); t.runs[run] = { wrong: {}, strikes: {} }; t.order = t.order.filter(function (r) { return r !== run; }).concat([run]);
  while (t.order.length > 3) delete t.runs[t.order.shift()];
  lsSet(KEY_TALLY, t);
}
function tallyGet(kind, id) { return (tallyOf(tallyRun())[kind] || {})[id] || 0; }
function tallyAdd(kind, id, setTo) {
  var run = tallyRun(), t = tallyAll(), r = t.runs[run] || (t.runs[run] = { wrong: {}, strikes: {} });
  if (t.order.indexOf(run) < 0) t.order.push(run);
  r[kind] = r[kind] || {}; r[kind][id] = setTo != null ? Math.max(r[kind][id] || 0, setTo) : (r[kind][id] || 0) + 1; lsSet(KEY_TALLY, t); return r[kind][id];
}
YMZ.tallyGet = tallyGet;
function freshState() { var ns = newState(); ns.run = Date.now() + Math.random(); tallyNew(ns.run); return ns; }   /* 新しく遊び始める時だけ：減らない記録が 0 から */
function bookmark() {
  var c = SC.chapters[S.pos[0]], s = curScene();
  lsSet(KEY_BM, { label: (c ? c.title : '') + ' / ' + (s ? s.title : ''), data: JSON.stringify(S), at: Date.now() });
  refreshTitle();
}
function hasBm() { var b = lsGet(KEY_BM); return !!(b && b.data); }

/* ---------- toast ---------- */
var toastQ = [], toastBusy = false;
function toastNext() {
  var box = $('#toasts');
  if (!toastQ.length) { toastBusy = false; return; }
  toastBusy = true; var t = el('div', 'toast', toastQ.shift()); box.appendChild(t);
  var pz = !$('#puzzle').classList.contains('hidden'), tb = $('#textbox');
  if (pz) box.style.bottom = (($('#puzzle footer').offsetHeight || 70) + 12) + 'px';
  else if (!tb.classList.contains('hidden') && tb.offsetHeight) box.style.bottom = (innerHeight - tb.getBoundingClientRect().top + 8) + 'px';
  else box.style.bottom = '';
  setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); toastNext(); }, 2500);
}
function toast(msg) { toastQ.push(msg); if (!toastBusy) toastNext(); }
function clearToasts() { toastQ = []; toastBusy = false; $('#toasts').innerHTML = ''; }
YMZ.toast = toast;


/* ---------- 条件・差し込み・夜の配置 ---------- */
function num(k) { var v = S.flags[k]; return typeof v === 'number' ? v : (v ? 1 : 0); }
function condOne(c) {
  if (c && typeof c === 'object') { if (c.night) return nightCond(c.night); if (c.not) return !condOne(c.not); if (c.ev) return arr(c.ev).some(function (i) { return S.ev.indexOf(i) >= 0; }); if (c.any) return c.any.some(condOne); if (c.all) return c.all.every(condOne); if (c.open) return openOk(c.open); return true; }
  c = String(c); var neg = false, r;
  if (c.charAt(0) === '!') { neg = true; c = c.slice(1); }
  var m = c.match(/^([A-Za-z0-9_]+)(>=|<=|==|>|<)(-?\d+)$/);
  if (m) { var v = num(m[1]), n = +m[3]; r = m[2] === '>=' ? v >= n : m[2] === '<=' ? v <= n : m[2] === '==' ? v === n : m[2] === '>' ? v > n : v < n; }
  else r = !!S.flags[c];
  return neg ? !r : r;
}
function condOk(list) { return arr(list).every(condOne); }
/* 任意の謎の入口（段階B）：条件 {open: 謎} は、謎の宣言 open.if（開く条件）を読む。章の選択肢には条件の中身を書かない */
function openOk(pid) { var p = SC.puzzles[pid]; return !!(p && p.open) && condOk(p.open.if || []); }
/* やめた時の行き先：いまの位置を含む入口（謎の宣言 open.at の label〜skip）の skip。宣言の無い任意の謎は null（同じ謎の続きを飛ばす） */
function quitTarget(id) {
  var base = String(id).replace(/[a-z]$/, ''), hit = null;
  Object.keys(SC.puzzles).forEach(function (q) {
    var o = SC.puzzles[q].open; if (!o || String(q).replace(/[a-z]$/, '') !== base) return;
    (o.at || []).forEach(function (at) { var a = labels[at.label], b = labels[at.skip]; if (a && b && a[0] === S.pos[0] && a[1] === S.pos[1] && a[2] <= S.pos[2] && S.pos[2] < b[2]) hit = at.skip; });
  });
  return hit;
}
function fill(t) { return String(t == null ? '' : t).replace(/\{([^{}]+)\}/g, function (_, k) { if (k.charAt(0) === '@') { var m = num(k.slice(1)) % 1440; return Math.floor(m / 60) + ':' + ('0' + (m % 60)).slice(-2); } var v = S.vars && S.vars[k]; if (v == null && YMZ.dbgFill) YMZ.dbgFill.push(k + '@' + (S.pos || []).join('.')); return v == null ? '' : v; }); }
/* ---------- 状態の宣言（段階B：scenario の state。正本 meta.yaml の players・dawn・placementDefaults と flags.yaml の life・mark から変換器が作る）----------
   印の名・三人の名・既定の値は engine に書かない。宣言を読むだけ */
function ST() { var t = (SC && SC.state) || {}; return { players: t.players || [], dawn: t.dawn || [], clear: t.clear || {}, marks: t.marks || [], placementDefaults: t.placementDefaults || {} }; }
function porder() { return ST().players.map(function (p) { return p[0]; }); }
function pname(w) { var p = ST().players.filter(function (x) { return x[0] === w; })[0]; return p ? p[1] : w; }
function namesOf(l) { return l.map(pname).join('と'); }
/* 寿命の表を当てる：出来事 ev（'dawn'：夜明けの場面に入る／'placement'：夜の配置を決めた／'gate'：関所を通る）で消す印を、偽にする。
   宣言（state.clear）だけを読む。tools/src_lib.py の LIFE が、印の life から出来事ごとの一覧を作る */
function clearLife(flags, st, ev) { (st.clear[ev] || []).forEach(function (k) { flags[k] = false; }); }
/* 印を作る：出来事 at（'placement' / 'gate'）で、宣言（state.marks）の印に値を入れる。ctx はその時の値
   placement：{mode, watcher, win, pos}／gate：{ws（その場にいる者）, place, t0, var} */
function applyMarks(flags, st, at, ctx) {
  st.marks.forEach(function (m) {
    if (m.at !== at) return;
    var v;
    if (m.value === 'watcher') v = ctx.mode === 'watch' && ctx.watcher === m.who;
    else if (m.value === 'mode') v = ctx.mode === m.mode;
    else if (m.value === 'place') v = ctx.pos[m.who];
    else if (m.value === 'winStart') v = ctx.mode === 'zero' ? ctx.win[0] : 0;
    else if (m.value === 'winEnd') v = ctx.mode === 'zero' ? ctx.win[1] : 9999;
    else if (m.value === 'present') v = ctx.ws.indexOf(m.who) >= 0;
    else if (m.value === 'here') v = ctx.place === m.place;
    else if (m.value === 'time') { if (ctx.var !== m.var) return; v = ctx.t0; }
    else return;
    flags[m.flag] = v;
  });
}
function placeAt(w, t) {
  var N = S.night; if (!N) return null;
  var o = N.over && N.over[w]; if (o) return o;
  var p = N.pos[w];
  /* 段階A：場所の移り（23:00 に厨房・勝手口の者は透に追い出されて西の廊下へ、など）は scenario の nightRules.evict で宣言する */
  NR().evict.forEach(function (e) { if (e.places.indexOf(p) >= 0 && t >= e.from && !(e.unless && condOk(e.unless))) p = e.to; });
  return p;
}
/* 夜の規則の宣言（scenario の nightRules）。無い scenario（試作の demo）には夜が無い */
function NR() { var r = (SC && SC.nightRules) || {}; return { watch: r.watch || [0, 0], home: r.home || null, evict: r.evict || [], whoDefault: r.whoDefault || null }; }
function awakeAt(w, t) {
  var N = S.night; if (!N) return false;
  if (N.mode === 'watch') return N.watcher === w && t >= NR().watch[0] && t < NR().watch[1];
  return t >= N.win[0] && t < N.win[1];
}
/* 範囲 [a,b] のうち、最初に起きている時刻（なければ null） */
function awakeFirst(w, a, b) {
  var N = S.night; if (!N) return null;
  if (N.mode === 'watch') return N.watcher === w && b >= NR().watch[0] && a < NR().watch[1] ? Math.max(a, NR().watch[0]) : null;
  var lo = Math.max(a, N.win[0]); return lo < N.win[1] && lo <= b ? lo : null;
}
function personsAt(places, a, b) {
  var out = [];
  porder().forEach(function (w) { var t = awakeFirst(w, a, b); if (t != null && places.indexOf(placeAt(w, t)) >= 0) out.push({ w: w, t: t }); });
  return out;
}
function nightCond(c) {
  var a = c.range ? c.range[0] : c.t, b = c.range ? c.range[1] : c.t, N = S.night; if (!N) return false;
  var places = arr(c.places);
  if (c.mode && c.mode !== N.mode) return false;
  if (c.ws && (N.mode !== 'zero' || N.win[0] < c.ws[0] || N.win[0] > c.ws[1])) return false;
  return porder().some(function (w) {
    var ok; if (c.w && c.w.indexOf(w) < 0) return false;
    if (c.awake === false) ok = !awakeAt(w, a) && places.indexOf(placeAt(w, a)) >= 0;
    else { var t = awakeFirst(w, a, b); ok = t != null && places.indexOf(placeAt(w, t)) >= 0; }
    return ok;
  });
}
function gateStep(st) {
  var a = st.range ? st.range[0] : st.t, b = st.range ? st.range[1] : st.t, N = S.night, hit = null;
  for (var i = 0; N && i < st.places.length && !hit; i++) {
    var ps = st.asleep ? porder().filter(function (w) { return !awakeAt(w, a) && placeAt(w, a) === st.places[i]; }).map(function (w) { return { w: w, t: a }; })
      : personsAt([st.places[i]], a, b);
    ps = ps.filter(function (x) { return !(st.skip && st.skip.indexOf(x.w) >= 0); });
    if (ps.length) hit = { place: st.places[i], ps: ps };
  }
  /* merge：挙げた場所のどこにいても、起きている者を全部「その場にいる者」に入れる（場面C「さらに北にいる者」が雨戸の前と浴場の入口に分かれているとき。第6回） */
  if (hit && st.merge) {
    st.places.slice(st.places.indexOf(hit.place) + 1).forEach(function (pl) {
      personsAt([pl], a, b).forEach(function (x) { if (!(st.skip && st.skip.indexOf(x.w) >= 0) && !hit.ps.some(function (y) { return y.w === x.w; })) hit.ps.push(x); });
    });
    var PO = porder(); hit.ps.sort(function (x, y) { return PO.indexOf(x.w) - PO.indexOf(y.w); });
  }
  if (hit) {
    var ws = hit.ps.map(function (x) { return x.w; }), t0 = Math.min.apply(null, hit.ps.map(function (x) { return x.t; }));
    N.last = ws; S.vars[st.var || 'who'] = namesOf(ws);
    /* 関所の印（宣言の mark：その場にいる者・その場所・起きていた時刻）を、いまの関所の値で書き換える（前の関所・前の夜の値を残さない） */
    clearLife(S.flags, ST(), 'gate'); applyMarks(S.flags, ST(), 'gate', { ws: ws, place: hit.place, t0: t0, var: st.var || 'who' });
    var to = st.routes && st.routes[hit.place];
    if (to) { goto(to); return; }
    adv(); return;
  }
  if (st.no) { goto(st.no); return; }
  adv();
}
function nightOp(st) {
  var N = S.night; if (!N) return;
  if (st.op === 'move') { (st.who ? [st.who] : (N.last || [])).forEach(function (w) { N.over = N.over || {}; N.over[w] = st.to; }); }
  else if (st.op === 'clear') N.over = {};
}

/* ---------- state mutators ---------- */
function addEvidence(id) {
  if (!SC.evidence[id]) { console.error('unknown evidence', id); return; }
  if (S.ev.indexOf(id) < 0) { S.ev.push(id); toast('証拠「' + SC.evidence[id].name + '」を手帳に追加'); }
}
function addTimeline(t) { if (t && S.time.indexOf(t) < 0) S.time.push(t); }
function addTestimony(who, text) {
  if (S.testi.some(function (x) { return x.who === who && x.text === text; })) return;
  S.testi.push({ who: who, text: text }); toast('証言を手帳に記録');
}
function photoN() { return SC && SC.photoTotal != null ? SC.photoTotal : 8; }
function addPhoto(id) {
  if (!META.photos[id]) { META.photos[id] = 1; saveMeta(); toast('隠された写真を見つけた (' + Object.keys(META.photos).length + '/' + photoN() + ')'); refreshTitle(); }
}
/* 手帳へまとめて追記（トーストは1回だけ）。ev:[証拠id] testi:[{who,text,id}] time:[文] */
function applyNotes(st) {
  var n1 = 0, n2 = 0;
  arr(st.ev).forEach(function (id) {
    if (!SC.evidence[id]) { console.error('unknown evidence', id); return; }
    if (S.ev.indexOf(id) < 0) { S.ev.push(id); n1++; }
  });
  arr(st.testi).forEach(function (t) {
    meet(t.who);
    if (t.id) S.flags['t_' + t.id] = true;
    if (!S.testi.some(function (x) { return x.who === t.who && x.text === t.text; })) { S.testi.push({ who: t.who, text: t.text, id: t.id }); n2++; }
  });
  arr(st.time).forEach(addTimeline);
  if (n1 || n2 || arr(st.time).length) toast('手帳に書き足した' + (n1 || n2 ? '（証拠 ' + n1 + '・証言 ' + n2 + '）' : ''));
}
function setFlags(f) { Object.keys(f || {}).forEach(function (k) { S.flags[k] = f[k]; }); }
function flagsOk(req) { return arr(req).every(function (k) { return !!S.flags[k]; }); }
function flagsNone(req) { return arr(req).every(function (k) { return !S.flags[k]; }); }
function meet(who) { if (who && SC.characters[who] && S.met.indexOf(who) < 0) S.met.push(who); }
YMZ.applyReward = function (r) {
  if (!r) return [];
  var out = [];
  arr(r.evidence).forEach(function (id) { addEvidence(id); out.push('証拠: ' + (SC.evidence[id] ? SC.evidence[id].name : id)); });
  arr(r.testimony).forEach(function (t) { addTestimony(t.who, t.text); out.push('証言を記録'); });
  arr(r.timeline).forEach(addTimeline);
  setFlags(r.flags);
  if (r.photo) { addPhoto(r.photo); out.push('隠された写真'); }
  return out;
};

/* ---------- navigation ---------- */
function enterScene(ci, si, silent) {
  var c = SC.chapters[ci], s = c.scenes[si];
  if (ST().dawn.indexOf(s.id) >= 0) clearLife(S.flags, ST(), 'dawn');   /* 夜明け：その日・その夜の印を、宣言（state.clear.dawn）どおりに消す */
  if (s.timeline !== false) addTimeline(s.title);
  if (si === 0 && !silent) { chapterCard(c.title); bookmark(); }
}
var cardHold = false, cardTimer = null;
function chapterCard(t) {
  var e = $('#chapcard'); e.textContent = ''; e.appendChild(el('div', 'cc-in', t)); e.classList.remove('hidden'); e.style.animation = 'none'; void e.offsetWidth; e.style.animation = '';
  cardHold = true; hideLine();
  function done() {
    if (!cardHold) return; cardHold = false; clearTimeout(cardTimer); popGhost(e, 'cc-ghost'); e.classList.add('hidden'); e.onclick = null; run();
  }
  e.onclick = done; cardTimer = setTimeout(done, 2500);
}
function goto(label) {
  var p = labels[label];
  if (!p) { console.error('unknown label', label); adv(); return; }
  var changed = p[0] !== S.pos[0] || p[1] !== S.pos[1];
  S.pos = [p[0], p[1], p[2]];
  if (changed) enterScene(p[0], p[1]);
}
function nextScene() {
  var ci = S.pos[0], si = S.pos[1] + 1;
  if (si >= SC.chapters[ci].scenes.length) { ci++; si = 0; }
  if (ci >= SC.chapters.length) { showFin(); return false; }
  S.pos = [ci, si, 0]; enterScene(ci, si); return true;
}
function showFin() {
  hideLine(); S.ended = true; lsDel(KEY_SAVE);
  var b = $('#ed-body'); b.innerHTML = '';
  b.appendChild(el('p', 'sub', 'シナリオはここまでです。'));
  endButtons(b); $('#ending').classList.remove('hidden');
}

/* ---------- run loop ---------- */
function run() {
  if (cardHold) return;
  var guard = 0;
  while (guard++ < 5000) {
    if (cardHold) return;
    var st = curStep();
    if (!st) { if (!nextScene()) return; continue; }
    if (exec(st) === 'block') return;
  }
  console.error('run loop guard');
}
function exec(st) {
  if (st.if != null && !condOk(st.if)) { adv(); return; }
  switch (st.type) {
    case 'label': adv(); return;
    case 'text':
      showLine({ name: null, text: fill(st.text), cls: 'narr', key: posKey() }); return 'block';
    case 'var': Object.keys(st.set || {}).forEach(function (k) { S.vars[k] = st.set[k]; }); adv(); return;
    case 'gate': gateStep(st); return;
    case 'night': nightOp(st); adv(); return;
    case 'whoset': S.vars[st.var || 'who'] = namesOf(porder().filter(function (w) { var c = {}; Object.keys(st.night).forEach(function (k) { c[k] = st.night[k]; }); c.w = [w].filter(function (x) { return !st.night.w || st.night.w.indexOf(x) >= 0; }); return c.w.length && nightCond(c); })) || pname(NR().whoDefault); adv(); return;
    case 'placement': hideLine(); setPortrait(null); openPlacement(st); return 'block';
    case 'say':
      meet(st.who);
      if (st.testimony) addTestimony(st.who, fill(st.text));
      var ch = SC.characters[st.who] || {};
      var img = st.face === 'none' ? null : (st.portrait || (ch.faces && st.face && ch.faces[st.face]) || ch.portrait);   /* U12a：face none＝その人の写真に合う顔が無い台詞（驚き・叫び）は写真を出さない */
      setPortrait(img);
      showLine({ name: st.name || ch.name || '', text: fill(st.text), cls: 'say', key: posKey() }); return 'block';
    case 'bg': setBg(st.img, st.color); adv(); return;
    case 'sfx': playSfx(st.src); adv(); return;
    case 'bgm': S.bgm = st.src || null; if (st.src) playBgm(st.src); else stopBgm(); adv(); return;
    case 'dark': S.dark = st.on !== false; applyDark(); adv(); return;
    case 'evidence': arr(st.id || st.add).forEach(addEvidence); adv(); return;
    case 'time': addTimeline(st.text); adv(); return;
    case 'photo': addPhoto(st.id); adv(); return;
    case 'notes': applyNotes(st); adv(); return;
    case 'portrait': setPortrait(st.img); adv(); return;
    case 'flag':
      setFlags(st.set);
      Object.keys(st.add || {}).forEach(function (k) { S.flags[k] = num(k) + st.add[k]; });
      if (st.check) {
        var ok = condOk(st.check.flag);
        var to = ok ? st.check.then : st.check.else;
        if (to) { goto(to); return; }
      }
      adv(); return;
    case 'jump': goto(st.to); return;
    case 'closeup': showCloseup(st); return 'block';
    case 'choice': showChoice(st); return 'block';
    case 'puzzle': hideLine(); setPortrait(null); YMZ.openPuzzle(st); return 'block';
    case 'ending': showEnding(st.id); return 'block';
    default: console.error('unknown step type', st.type); adv(); return;
  }
}

/* ---------- 寄りの写真（closeup）・手帳の写真 ----------
   写真は scenario.json の photoAr（幅/高さ）の枠に入れる。overlays[ov] の view=[x,y,s]（画像の左上と、写す幅の%）で寄せ、
   blocks の q（画像上の四隅の%：左上・右上・右下・左下）に文字を HTML で重ねる（紙の傾き・遠近に合わせて射影変換）。 */
var OVFONT = { boku: 'YmzBoku', syuku: 'YmzSyuku', kaku: 'YmzKaku', kure: 'YmzKure', kiwi: 'YmzKiwi', mai: 'YmzMai', klee: 'YmzKlee', serif: 'YmzSerif' };
var OV_MINFS = 12;
function ovHash(n) { var x = Math.sin(n * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); }
function ovHomography(w, h, q) {
  var src = [[0, 0], [w, 0], [w, h], [0, h]], A = [], b = [], i, j, k, r;
  for (i = 0; i < 4; i++) {
    var x = src[i][0], y = src[i][1], u = q[i][0], v = q[i][1];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v);
  }
  for (var c = 0; c < 8; c++) {
    var p = c; for (r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    var t = A[c]; A[c] = A[p]; A[p] = t; var tb = b[c]; b[c] = b[p]; b[p] = tb;
    for (r = c + 1; r < 8; r++) { var f = A[r][c] / A[c][c]; for (k = c; k < 8; k++) A[r][k] -= f * A[c][k]; b[r] -= f * b[c]; }
  }
  var s = new Array(8);
  for (i = 7; i >= 0; i--) { var sum = b[i]; for (j = i + 1; j < 8; j++) sum -= A[i][j] * s[j]; s[i] = sum / A[i][i]; }
  return 'matrix3d(' + [s[0], s[3], 0, s[6], s[1], s[4], 0, s[7], 0, 0, 1, 0, s[2], s[5], 0, 1].join(',') + ')';
}
/* r5fix U12a：重ね字の一行を「切ってよい所」で塊（.ck、折り返さない）に分ける。切ってよい所＝正本の「|」（画面には出ない）・空白の後・読点句点と閉じかっこの後・開きかっこの前。
   切ってよい所の無い行は前のまま（どこでも折れる）。折れ目は test_layout の写真の検査（layout_audit の f2）が全件・全条件で見る */
function ovPieces(t) {
  var out = [], cur = '', brk = false;
  Array.from(t).forEach(function (ch) {
    if (ch === '|') { if (cur) out.push({ t: cur, brk: brk }); cur = ''; brk = true; return; }
    if ('（「『'.indexOf(ch) >= 0 && cur) { out.push({ t: cur, brk: brk }); cur = ''; brk = true; }
    cur += ch;
    if (/[\s　、。，．」』）]/.test(ch)) { out.push({ t: cur, brk: brk }); cur = ''; brk = true; }
  });
  if (cur) out.push({ t: cur, brk: brk });
  return out;
}
function ovFill(ln, line, b, seed) {
  var items = Array.isArray(line) ? line : [line], n = 0, spans = [];
  items.forEach(function (it) {
    var o = typeof it === 'string' ? { t: it } : it;
    ovPieces(o.t).forEach(function (pc) {
      (b.jit ? Array.from(pc.t) : [pc.t]).forEach(function (ch, ci) {
        var sp = el('span', null, ch), st = sp.style, k = o.k || 1, op = o.o != null ? o.o : 1, dy = o.dy || 0;
        if (b.jit) {
          n++; var h1 = ovHash(seed * 131 + n * 7.1), h2 = ovHash(seed * 71 + n * 3.7), h3 = ovHash(seed * 17 + n * 5.3);
          k *= 1 + (h1 - 0.5) * 2 * (b.jit.s || 0); dy += (h2 - 0.5) * 2 * (b.jit.y || 0); op *= 1 - h3 * (b.jit.o || 0);
        }
        if (k !== 1) st.fontSize = k + 'em';
        if (op !== 1) st.opacity = op;
        if (o.f) st.fontFamily = '"' + OVFONT[o.f] + '","YmzSerif",serif';
        if (o.c) st.color = o.c;
        if (dy) { st.display = 'inline-block'; st.transform = b.vertical ? 'translateX(' + dy + 'em)' : 'translateY(' + dy + 'em)'; }
        spans.push([sp, ci === 0 && pc.brk]);
      });
    });
  });
  if (!spans.some(function (x, i) { return i > 0 && x[1]; })) { spans.forEach(function (x) { ln.appendChild(x[0]); }); return; }
  var ck = null;
  spans.forEach(function (x, i) { if (!ck || x[1]) { ck = el('span', 'ck'); ln.appendChild(ck); } ck.appendChild(x[0]); });
}
function ovBlock(b, bi, ctl, W, H) {
  var v = ctl.view, q = b.q.map(function (p) { return [(p[0] - v[0]) / v[2] * W, (p[1] - v[1]) / v[2] * H]; });
  function d(a, c) { return Math.hypot(a[0] - c[0], a[1] - c[1]); }
  var bw = (d(q[0], q[1]) + d(q[3], q[2])) / 2, bh = (d(q[0], q[3]) + d(q[1], q[2])) / 2;
  var e = el('div', 'cu-ov'), st = e.style, vert = !!b.vertical, L = vert ? bh : bw;
  e.dataset.bi = bi; e.dataset.font = b.font || 'boku';
  var A = 0; for (var qi = 0; qi < 4; qi++) { var q1 = q[qi], q2 = q[(qi + 1) % 4]; A += q1[0] * q2[1] - q2[0] * q1[1]; }
  var ratio = Math.sqrt(Math.abs(A) / 2 / Math.max(1, bw * bh)) * (ctl.k || 1);   // 紙の傾き・回し・拡大で、字が実際に見える大きさにどれだけ掛かるか
  var MIN = OV_MINFS / Math.max(.3, ratio), fs = Math.max(MIN, (b.fs || 5) * L / 100);
  st.width = bw + 'px'; st.height = bh + 'px';
  st.transform = ovHomography(bw, bh, q) + (b.rot ? ' translate(' + bw / 2 + 'px,' + bh / 2 + 'px) rotate(' + b.rot + 'deg) translate(' + -bw / 2 + 'px,' + -bh / 2 + 'px)' : '');
  st.fontFamily = '"' + OVFONT[b.font || 'boku'] + '","YmzSerif",serif';
  st.fontSize = fs + 'px'; st.lineHeight = b.lh || (vert ? 1.75 : 1.5);
  st.color = b.color || '#1c1712'; if (b.op != null) st.opacity = b.op;
  st.letterSpacing = (b.ls || 0) + 'em'; st.textAlign = b.align || 'start'; st.fontWeight = b.w || 400;
  if (b.blend) st.mixBlendMode = b.blend;
  if (b.shadow) st.textShadow = b.shadow;
  if (vert) st.writingMode = 'vertical-rl';
  st.boxSizing = 'border-box'; if (vert) st.paddingBottom = '.25em'; else st.paddingRight = '.25em';
  if (b.bars) {   // 本文の小さな字を読ませないための灰色の帯（縦書きの段）。bars=[長さ%,…]
    st.writingMode = 'horizontal-tb'; st.display = 'flex'; st.flexDirection = vert ? 'row-reverse' : 'column'; st.alignItems = vert ? 'flex-start' : 'stretch'; st.gap = (b.gap || 0.45) + 'em';
    b.bars.forEach(function (n, k) { var d = el('i'); d.style.cssText = 'display:block;flex:none;background:' + (b.barColor || 'rgba(60,50,40,.35)') + ';' + (vert ? 'width:.3em;height:' + n + '%' : 'height:.3em;width:' + n + '%'); e.appendChild(d); });
  }
  (b.lines || []).forEach(function (line, li) {
    var ln = el('div', 'ln'); if (b.ind && li > 0) ln.style.paddingBlockStart = b.ind + 'em'; ovFill(ln, line, b, bi * 100 + li + 1); e.appendChild(ln);
  });
  ctl.layer.appendChild(e);
  var cur = fs, guard = 0;
  while ((e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1) && cur > MIN && guard++ < 60) { cur = Math.max(MIN, cur * 0.96); st.fontSize = cur + 'px'; }
  e.dataset.eff = (cur * ratio).toFixed(1);   // 実際に画面に見える字の大きさ（px）
  return e;
}
function layoutPhoto(ctl) {
  var st = ctl.stage, ar = ctl.ar, AW = st.clientWidth - 16, AH = st.clientHeight - 16;
  if (AW < 10 || AH < 10) return;
  var w = Math.min(AW, AH * ar), h = w / ar, v = ctl.view;
  ctl.frame.style.width = w + 'px'; ctl.frame.style.height = h + 'px';
  var im = ctl.im.style; im.width = (w * 100 / v[2]) + 'px'; im.height = (h * 100 / v[2]) + 'px'; im.left = (-v[0] / v[2] * w) + 'px'; im.top = (-v[1] / v[2] * h) + 'px';
  var ang = v[3] != null ? v[3] : ((ctl.ov && ctl.ov.ang) || 0), a = Math.abs(ang) * Math.PI / 180, k = Math.cos(a) + Math.sin(a);   // 紙を起こして写す：回してから、枠の隅が空かないよう拡大
  ctl.k = ang ? k : 1; ctl.world.style.transform = ang ? 'rotate(' + ang + 'deg) scale(' + k + ')' : '';
  ctl.layer.innerHTML = '';
  ((ctl.ov && ctl.ov.blocks) || []).forEach(function (b, i) { if (b.v == null || b.v === ctl.vi) ovBlock(b, i, ctl, w, h); });
  ctl.hint.classList.toggle('hidden', ctl.vi >= ctl.views.length - 1);
}
function photoGo(ctl, i) { ctl.vi = i; ctl.view = ctl.views[i]; layoutPhoto(ctl); }
var photoCtl = {};
function showPhoto(secId, img, ovId, cap, onClose) {
  var sec = $('#' + secId), stage = sec.querySelector('.cu-stage'), ov = ovId && SC.overlays && SC.overlays[ovId];
  if (ovId && !ov) console.error('unknown overlay', ovId);
  var ar = (SC.photoAr && SC.photoAr[img]) || 1;
  stage.innerHTML = '';
  var frame = el('div', 'cu-frame'), hint = el('div', 'cu-hint hidden', 'つづき ▶'), world = el('div', 'cu-world'), im = el('img', 'cu-img'), layer = el('div', 'cu-ovl');
  im.alt = ''; im.draggable = false; im.onerror = function () { console.error('photo load error', img); };
  world.appendChild(im); world.appendChild(layer); frame.appendChild(world); frame.appendChild(hint); stage.appendChild(frame);
  var views = (ov && (ov.views || (ov.view && [ov.view]))) || [[0, 0, 100]];
  var ctl = { stage: stage, frame: frame, world: world, hint: hint, im: im, layer: layer, ov: ov, ar: ar, views: views, vi: 0, view: views[0] };
  sec.querySelector('.cu-cap').textContent = cap != null ? cap : ((ov && ov.cap) || '');
  frame.dataset.ar = ar; im.src = img;
  sec.classList.remove('hidden');
  layoutPhoto(ctl); photoCtl[secId] = ctl;
  var t0 = Date.now();
  function close(e) {
    if (e && e.stopPropagation) e.stopPropagation();
    if (YMZ.charMs > 0 && Date.now() - t0 < 400) return;
    sec.classList.add('hidden'); stage.onclick = null; sec.querySelector('.cu-close').onclick = null; delete photoCtl[secId];
    if (onClose) onClose();
  }
  function tap(e) {   // 「つづき ▶」がある時は、次の見どころへ。最後まで来たら閉じる
    if (ctl.vi < ctl.views.length - 1) { if (e && e.stopPropagation) e.stopPropagation(); if (YMZ.charMs > 0 && Date.now() - t0 < 400) return; photoGo(ctl, ctl.vi + 1); return; }
    close(e);
  }
  stage.onclick = tap; sec.querySelector('.cu-close').onclick = close;
}
window.addEventListener('resize', function () { Object.keys(photoCtl).forEach(function (k) { layoutPhoto(photoCtl[k]); }); });
function showCloseup(st) { clearToasts(); saveGame(); hidePortraitFor('closeup'); showPhoto('closeup', st.img, st.ov, st.cap != null ? st.cap : null, function () { adv(); run(); }); }   /* r4fix：説明は段の cap（build が絵ごとの題で埋める）＞ 重ねる字の cap */
YMZ.photoInfo = function (secId) { var c = photoCtl[secId]; return c ? { n: c.views.length, vi: c.vi } : null; };
YMZ.photoGo = function (secId, i) { var c = photoCtl[secId]; if (c) photoGo(c, i); };
YMZ.openPhoto = function (img, ov, cap, secId) { showPhoto(secId || 'evview', img, ov, cap, null); };

/* ---------- stage (bg / portrait / dark) ---------- */
function bgStyle(img, color) {
  return img ? 'url("' + img + '")' : (color || '#000');
}
function setBg(img, color) {
  if (!S.bg || S.bg.img !== (img || null)) setPortrait(null);   /* r4fix：場所が変わったら、前の場所の話者の立ち絵を残さない（report4：離れへ渡る場面に、菊の前の龍が残った） */
  S.bg = { img: img || null, color: color || null };
  var a = $('#bg'), b = $('#bg2');
  if (a.dataset.k === undefined) { a.style.background = ''; }
  b.style.background = bgStyle(img, color); b.style.backgroundSize = 'cover'; b.style.backgroundPosition = 'center';
  b.style.opacity = 1;
  setTimeout(function () { a.style.background = b.style.background; a.style.backgroundSize = 'cover'; a.style.backgroundPosition = 'center'; a.dataset.k = 1; b.style.opacity = 0; }, 650);
}
function setBgInstant(bg) {
  var a = $('#bg'), b = $('#bg2'); b.style.opacity = 0;
  a.style.background = bg ? bgStyle(bg.img, bg.color) : '#000'; a.style.backgroundSize = 'cover'; a.style.backgroundPosition = 'center'; a.dataset.k = 1;
}
function setPortrait(src) {
  var p = $('#portrait'), i = p.querySelector('img');
  if (src) { i.src = src; p.classList.remove('hidden'); i.onerror = function () { p.classList.add('hidden'); }; } else { p.classList.add('hidden'); i.removeAttribute('src'); }
}
function hidePortraitFor() { setPortrait(null); }   /* r4fix：寄りの写真の間は、立ち絵を消す */
function applyDark() { $('#dark').classList.toggle('on', !!S.dark); }

/* ---------- text line ---------- */
var line = { typing: false, waitNext: false, timer: null, text: '', key: '', read: false };
function syncTb() { var t = $('#textbox'), g = $('#game'); g.style.setProperty('--tb-h', t.classList.contains('hidden') ? '0px' : t.offsetHeight + 'px'); }
function hideLine() { $('#game').classList.remove('choosing'); stopChTimer(); clearInterval(line.timer); line.typing = false; line.waitNext = false; $('#textbox').classList.add('hidden'); $('#choices').innerHTML = ''; }
function showLine(o) {
  clearInterval(line.timer);
  $('#choices').innerHTML = ''; $('#game').classList.remove('choosing');
  var tb = $('#textbox'); tb.classList.remove('hidden'); tb.scrollTop = 0;
  var nm = $('#name'); if (o.name) { nm.textContent = o.name; nm.classList.remove('hidden'); } else nm.classList.add('hidden');
  var msg = $('#msg'); msg.className = o.cls || 'narr';
  line = { typing: false, waitNext: false, timer: null, text: o.text, key: o.key, read: !!META.read[o.key] };
  $('#next').classList.add('hidden');
  saveGame();
  if (line.read || YMZ.charMs <= 0) { msg.textContent = o.text; endTyping(); return; }
  var i = 0; msg.textContent = ''; line.typing = true;
  line.timer = setInterval(function () { i++; msg.textContent = o.text.slice(0, i); if (i >= o.text.length) endTyping(); }, YMZ.charMs);
}
function endTyping() {
  clearInterval(line.timer); line.typing = false; line.waitNext = true;
  $('#msg').textContent = line.text; $('#next').classList.remove('hidden');
  if (skipOn && line.read) setTimeout(function () { if (skipOn && line.waitNext && line.read) advanceLine(); }, 70);
}
function advanceLine() {
  if (!line.waitNext) return;
  line.waitNext = false; META.read[line.key] = 1; saveMeta();
  adv(); run();
}
function onTap() { if (line.typing) endTyping(); else if (line.waitNext) advanceLine(); }

/* ---------- choice ---------- */
var chTimer = null;
function stopChTimer() { if (chTimer) { clearInterval(chTimer); chTimer = null; } }
/* 選択肢が多くて欄に入りきらない時：余白を詰める → 2列にする → 字を小さくする。それでも切れる時だけ欄の中をスクロール */
function fitChoices() {
  var box = $('#choices'); if (!box || !box.children.length) return;
  box.classList.remove('dense', 'cols2', 'tiny');
  var steps = ['dense', 'cols2', 'tiny'];
  for (var i = 0; i < steps.length && box.scrollHeight > box.clientHeight + 1; i++) box.classList.add(steps[i]);
}
window.addEventListener('resize', function () { setTimeout(fitChoices, 0); });
function showChoice(st) {
  clearToasts(); stopChTimer();
  clearInterval(line.timer); line.typing = false; line.waitNext = false;
  $('#game').classList.add('choosing');
  var tb = $('#textbox'); tb.classList.remove('hidden'); $('#name').classList.add('hidden'); $('#next').classList.add('hidden');
  var msg = $('#msg'); msg.className = 'narr'; msg.textContent = fill(st.prompt || ''); syncTb();
  var box = $('#choices'); box.innerHTML = '';
  bookmark(); saveGame();
  var btns = [];
  function pick(o) {
    stopChTimer(); setFlags(o.set); box.innerHTML = '';
    Object.keys(o.add || {}).forEach(function (k) { S.flags[k] = num(k) + o.add[k]; });
    Object.keys(o.vars || {}).forEach(function (k) { S.vars[k] = o.vars[k]; });
    if (o.goto) { goto(o.goto); } else adv();
    run();
  }
  var shown = [];
  (st.options || []).forEach(function (o, idx) {
    var met = (o.requires == null || condOk(o.requires)) && (o.requiresNot == null || flagsNone(o.requiresNot)) && (o.if == null || condOk(o.if));
    if (!met && o.hideIfLocked) return;
    var b = el('button', null, met ? fill(o.text) : '🔒 ' + fill(o.text));
    b.dataset.choice = o.text; b.dataset.idx = idx; b.disabled = !met;
    b.addEventListener('click', function () { pick(o); });
    box.appendChild(b); shown.push({ o: o, idx: idx, met: met });
  });
  fitChoices();
  if (st.seconds) {
    var secs = st.seconds; (st.bonus || []).forEach(function (bn) { if (condOk(bn[0])) secs += bn[1]; });
    var tw = el('div', 'chtimer'); tw.appendChild(el('i')); var sp = el('span'); tw.appendChild(sp); box.insertBefore(tw, box.firstChild);
    var total = secs * 1000 * YMZ.timeScale, t0 = performance.now();
    chTimer = setInterval(function () {
      var left = total - (performance.now() - t0);
      tw.firstChild.style.width = Math.max(0, left / total * 100) + '%';
      sp.textContent = '残り ' + Math.max(0, Math.ceil(left / 1000 / YMZ.timeScale)) + '秒';
      if (left <= 0) fireTimeout();
    }, 100);
    YMZ.fireTimeout = fireTimeout;
  } else YMZ.fireTimeout = null;
  function fireTimeout() {
    stopChTimer(); S.timeouts = Math.max((S.timeouts || 0) + 1, tallyAdd('timeouts', '_')); toast('時間切れ');
    if (st.onTimeout) { pick(st.onTimeout); return; }
    var d = shown.filter(function (x) { return x.idx === (st.timeout || 0); })[0] || shown.filter(function (x) { return x.met; })[0];
    if (d) pick(d.o);
  }
}

/* ---------- ending / rank ---------- */
function computeRank() {
  var hints = 0, wrong = 0, failed = 0, strikes = 0, T = tallyOf(tallyRun()), ids = {};
  function tv(kind, k) { return (T[kind] || {})[k] || 0; }
  Object.keys(S.stats).forEach(function (k) { ids[k] = 1; });
  ['hints', 'wrong', 'strikes', 'failed'].forEach(function (kind) { Object.keys(T[kind] || {}).forEach(function (k) { ids[k] = 1; }); });
  /* 段階C2・C3：成績の数は、謎ごとに、しおりで巻き戻らない記録（tally）とセーブの大きいほう */
  Object.keys(ids).forEach(function (k) {
    var s = S.stats[k] || {};
    hints += Math.max(s.hintLevel || 0, tv('hints', k)); wrong += Math.max(s.wrong || 0, tv('wrong', k)); strikes += Math.max(s.strikes || 0, tv('strikes', k));
    if (s.failed || tv('failed', k)) failed++;
  });
  /* r5fix U9：ヒントの内訳（謎ごと。（一）（二）・根拠を一つの謎にまとめる）。遊び手が自分の数えと照らせるように */
  var hintBy = [], hb = {}, seen = {};
  Object.keys(SC.puzzles).concat(Object.keys(ids)).forEach(function (k) {   /* 並びは謎の宣言の順（章の順） */
    if (!ids[k] || seen[k]) return; seen[k] = 1;
    var n = Math.max((S.stats[k] || {}).hintLevel || 0, tv('hints', k)); if (!n) return;
    var t = String((SC.puzzles[k] || {}).title || k), m = t.match(/謎\s*([^\s　]+)/), lab = m ? m[1] : t;
    if (hb[lab] == null) { hb[lab] = hintBy.length; hintBy.push([lab, 0]); }
    hintBy[hb[lab]][1] += n;
  });
  var timeouts = Math.max(S.timeouts || 0, tv('timeouts', '_'));
  var score = 100 - hints * 4 - wrong * 3 - strikes * 3 - failed * 10 - timeouts * 10;
  var r = score >= 90 ? 'S' : score >= 75 ? 'A' : score >= 55 ? 'B' : 'C';
  return { rank: r, score: score, hints: hints, wrong: wrong, strikes: strikes, failed: failed, timeouts: timeouts, hintBy: hintBy };
}
YMZ.computeRank = computeRank;
function endButtons(b) {
  var row = el('div', 'menu'); row.style.width = '100%';
  if (hasBm()) { var r = el('button', 'primary', 'しおりから再開'); r.id = 'ed-resume'; r.onclick = function () { $('#ending').classList.add('hidden'); resumeBm(); }; row.appendChild(r); }
  var g = el('button', null, '図鑑'); g.id = 'ed-gallery'; g.onclick = function () { openGallery(); }; row.appendChild(g);
  var t = el('button', null, 'タイトルへ'); t.id = 'ed-title'; t.onclick = function () { toTitle(); }; row.appendChild(t);
  b.appendChild(row);
}
function showEnding(id) {
  hideLine(); setPortrait(null);
  var e = SC.endings[id] || { title: id, mark: '終', text: '' };
  META.endings[id] = 1; saveMeta();
  S.ended = true; saveGame(); lsDel(KEY_SAVE);
  var rk = computeRank();
  var b = $('#ed-body'); b.innerHTML = '';
  b.appendChild(el('p', 'big-mark', e.mark || '終'));
  var h = el('h2', null, e.title); h.id = 'ed-title-text'; b.appendChild(h);
  b.appendChild(el('p', null, e.text || ''));
  var rr = el('p', 'rank', 'ランク ' + rk.rank); rr.id = 'ed-rank'; b.appendChild(rr);
  b.appendChild(el('p', 'sub', 'ヒント ' + rk.hints + '回 ／ 不正解 ' + rk.wrong + '回 ／ 言い返された ' + rk.strikes + '回 ／ 失敗 ' + rk.failed + '個 ／ 時間切れ ' + rk.timeouts + '回'));
  if (rk.hintBy.length) { var hd = el('p', 'sub', 'ヒントの内訳：' + rk.hintBy.map(function (x) { return x[0] + ' ' + x[1]; }).join('・')); hd.id = 'ed-hints'; b.appendChild(hd); }
  b.appendChild(el('p', 'sub', '図鑑 ' + Object.keys(META.endings).length + '/' + Object.keys(SC.endings).length + (photoN() > 0 ? ' ／ 写真 ' + Object.keys(META.photos).length + '/' + photoN() : '')));
  endButtons(b);
  $('#ending').classList.remove('hidden');
  refreshTitle();
}

/* ---------- gallery ---------- */
function openGallery() {
  var b = $('#gl-body'); b.innerHTML = '';
  b.appendChild(el('div', 'sec-t', 'エンディング'));
  var g = el('div', 'gal');
  Object.keys(SC.endings).forEach(function (id) {
    var e = SC.endings[id], seen = META.endings[id];
    var d = el('div', seen ? 'on' : ''); d.dataset.end = id;
    d.appendChild(el('div', 'mark', seen ? (e.mark || '終') : '？'));
    d.appendChild(el('div', null, seen ? e.title : '？？？'));
    g.appendChild(d);
  });
  b.appendChild(g);
  var total = photoN(), n = Object.keys(META.photos).length;
  var pt = el('div', 'sec-t', '隠された写真 ' + n + '/' + total); pt.id = 'gl-photo'; if (total > 0) b.appendChild(pt);
  var pg = el('div', 'gal');
  for (var i = 0; i < total; i++) {
    var pid = (SC.photos && SC.photos[i] && SC.photos[i].id) || ('p' + (i + 1));
    var got = META.photos[pid];
    var d = el('div', got ? 'on' : ''); d.appendChild(el('div', 'mark', got ? '📷' : '？'));
    d.appendChild(el('div', null, got ? ((SC.photos && SC.photos[i] && SC.photos[i].title) || pid) : '？？？')); pg.appendChild(d);
  }
  b.appendChild(pg);
  $('#gallery').classList.remove('hidden');
}

/* ---------- memo (プレイヤーのメモ。セーブとは別キーなので「はじめから」でも消えない) ---------- */
function newMemo() { return { pages: {}, notes: {}, pins: [], mine: [] }; }
function loadMemo() {
  var m = lsGet(KEY_MEMO); if (!m || typeof m !== 'object') m = newMemo();
  m.pages = m.pages || {}; m.notes = m.notes || {}; m.pins = Array.isArray(m.pins) ? m.pins : []; m.mine = Array.isArray(m.mine) ? m.mine : [];
  return m;
}
function saveMemo() { lsSet(KEY_MEMO, MEMO); }
function memoCount() {
  var n = Object.keys(MEMO.pages).filter(function (k) { return MEMO.pages[k]; }).length;
  return n + Object.keys(MEMO.notes).length + MEMO.pins.length + MEMO.mine.length;
}
function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
function clip(s, n) { return Array.from(String(s == null ? '' : s)).slice(0, n).join(''); }
function isEnter(e) { return e.key === 'Enter' && !e.isComposing && e.keyCode !== 229; } /* IME変換中のEnterは確定扱いにしない */
/* r5fix U12d：小窓が消える時の静かなフェード。元の窓は（状態の読みを変えないよう）すぐ .hidden にし、
   見た目だけの写し（id なし・押せない・読み上げない）を 0.25 秒で消してから外す */
function popGhost(node, cls) {
  if (!node || node.classList.contains('hidden') || !node.parentNode) return;
  var g = node.cloneNode(true); g.removeAttribute('id'); g.className = cls + ' pop-ghost';
  Array.prototype.forEach.call(g.querySelectorAll('[id]'), function (x) { x.removeAttribute('id'); });
  g.setAttribute('aria-hidden', 'true'); g.setAttribute('inert', '');
  node.parentNode.insertBefore(g, node.nextSibling);
  setTimeout(function () { if (g.parentNode) g.parentNode.removeChild(g); }, 280);
}
function confirmBox(msg, okLabel, cb, cancelCb) {
  var c = $('#confirm'); $('#cf-msg').textContent = msg; $('#cf-ok').textContent = okLabel || '消す';
  c.classList.remove('hidden');
  function close() { popGhost(c, 'cf-ghost'); c.classList.add('hidden'); $('#cf-ok').onclick = null; $('#cf-no').onclick = null; }
  $('#cf-ok').onclick = function () { close(); cb(); };
  $('#cf-no').onclick = function () { close(); if (cancelCb) cancelCb(); };
}
YMZ.confirmBox = confirmBox;
function parseTime(s) {
  s = String(s || '').normalize('NFKC');
  var m = s.match(/(\d{1,2})\s*[:時]\s*(\d{1,2})?/);
  if (!m) return null;
  var h = +m[1], mi = m[2] != null ? +m[2] : (/半/.test(s.slice(m.index + m[0].length, m.index + m[0].length + 1)) ? 30 : 0);
  var d = s.match(/([一二三四五])日目/), off = d ? '一二三四五'.indexOf(d[1]) * 1440 : (h < 6 ? 1440 : 0); /* 0〜5時は夜の続き、「二日目」などの印があればその日 */
  return off + h * 60 + mi;
}
/* 一言メモ（証拠・証言・人物の項目の下）。key で保存 */
function inoteEl(key) {
  var wrap = el('div', 'inote'); wrap.dataset.key = key;
  function view() {
    wrap.innerHTML = ''; var t = MEMO.notes[key];
    var b = el('button', 'inote-b' + (t ? '' : ' none'), t ? '✎ ' + t : '✎ 一言メモ');
    b.onclick = edit; wrap.appendChild(b);
  }
  function edit() {
    wrap.innerHTML = '';
    var prev = MEMO.notes[key] || '';
    var inp = el('input', 'txt inote-in'); inp.type = 'text'; inp.value = prev; inp.placeholder = '一言メモ'; inp.enterKeyHint = 'done'; inp.setAttribute('aria-label', '一言メモ');
    var composing = false;
    function live() { var v = clip(inp.value, 80); if (v) { MEMO.notes[key] = v; saveMemo(); } }
    inp.addEventListener('compositionstart', function () { composing = true; });
    inp.addEventListener('compositionend', function () { composing = false; live(); });
    inp.addEventListener('input', function () { if (!composing) live(); });
    function done() {
      var v = clip(inp.value.trim(), 80);
      if (!v && MEMO.notes[key]) { confirmBox('この一言メモを消しますか？', '消す', function () { delete MEMO.notes[key]; saveMemo(); view(); }, view); return; }
      if (v) MEMO.notes[key] = v; else delete MEMO.notes[key];
      saveMemo(); view();
    }
    inp.addEventListener('keydown', function (e) { if (isEnter(e)) { e.preventDefault(); done(); } });
    var ok = el('button', 'inote-ok', '保存'); ok.onclick = done;
    var row = el('div', 'inote-row'); row.appendChild(inp); row.appendChild(ok); wrap.appendChild(row);
    inp.focus();
  }
  view(); return wrap;
}
/* ---------- 手帳の記録の見出し（番号は入手順で変わらない固定の番号。謎の選択・手帳・ヒントで同じ字を出す） ---------- */
function recNo(id) { var n = SC && SC.recNo && SC.recNo[id]; return n ? '№' + n + '　' : ''; }
function recHead(kind, name, text) {
  text = String(text || '').replace(/\n/g, ' ');
  if (kind === 't') return '【' + name + '】' + text;
  name = String(name || '');
  return (name && text.indexOf(name) === 0) ? text : (text ? name + '：' + text : name); /* 見出しが本文の頭と同じなら重ねない */
}
function recordById(id) {
  var e = SC.evidence[id]; if (e && S.ev.indexOf(id) >= 0) return { id: id, kind: 'e', name: e.name, text: e.text || '' };
  var t = S.testi.filter(function (x) { return x.id === id; })[0];
  if (t) return { id: id, kind: 't', who: t.who, name: (SC.characters[t.who] || {}).name || '', text: t.text };
  return null;
}
function recLabel(r) { return recNo(r.id) + recHead(r.kind, r.name, r.text); }
YMZ.recNo = recNo; YMZ.recHead = recHead; YMZ.recLabel = recLabel;
/* 根拠の枠からヒントを作る：枠ごとに、いま手帳にある候補を一つ選んで、手帳と同じ見出しで示す。
   手帳に無い枠は「まだ手帳に無い」とはっきり言う（取りこぼしを、ヒントで隠さない） */
function slotHints(p) {
  var slots = p.slots || (p.alts && p.alts[0].slots); if (!slots) return null;
  if (p.alts) { for (var a = 0; a < p.alts.length; a++) { if (p.alts[a].slots.every(function (sl) { return sl.some(function (x) { return !!recordById(x); }); })) { slots = p.alts[a].slots; break; } } }
  var used = {};
  var picks = slots.map(function (sl) { for (var i = 0; i < sl.length; i++) { var r = !used[sl[i]] && recordById(sl[i]); if (r) { used[sl[i]] = 1; return r; } } return null; });
  function clip(s) { s = String(s); var i = s.indexOf('。'); if (i >= 0 && i < s.length - 1) s = s.slice(0, i + 1); return s.length > 60 ? s.slice(0, 58) + '…' : s; }
  function show(r) { return r ? '「' + clip(recLabel(r)) + '」' : '（まだ手帳に無い記録。これまでの行動で取りこぼしている）'; }
  var nE = 0, nT = 0;
  slots.forEach(function (sl, i) { var r = picks[i]; var k = r ? r.kind : (SC.evidence[sl[0]] ? 'e' : 't'); if (k === 'e') nE++; else nT++; });
  var miss = picks.filter(function (r) { return !r; }).length;
  /* r4fix：段階C3 の決まり（向き → 近づく → 最後に名指し）。2つ目は、記録ごとの日と種類だけ（見出し・人の名・字は出さない）。絞り込みの「日」「種類」でたどれる */
  var KD = ['', '一日目', '二日目', '三日目', '四日目', '五日目'], ORD = ['一つ目', '二つ目', '三つ目', '四つ目', '五つ目', '六つ目'];
  function near(r, i) {
    if (!r) return ORD[i] + 'は、いまの手帳に無い';
    var f = (SC.recFacets || {})[r.id] || { d: [] };
    var d = f.d.length ? f.d.map(function (x) { return KD[x]; }).join('か') + 'に関わる' : '';
    return ORD[i] + 'は、' + d + (r.kind === 't' ? '証言' : '証拠・見聞きの記録');
  }
  /* r5fix U5：1つ目は「選ぶ物」（shape）と重ならない中身にする。枠（役の①②…）ごとに、手帳に入った場面の時分け（朝・昼・夕方・夜）か、いまの手帳に無いこと */
  var CN = ['①', '②', '③', '④', '⑤', '⑥'];
  function when(r, i) {
    if (!r) return CN[i] + 'は、いまの手帳に無い（これまでの行動で取りこぼしている）';
    var w = (SC.recWhen || {})[r.id] || [];
    return CN[i] + 'は、' + (w.length ? w.join('か') + 'の場面で' : '') + '手帳に入った記録';
  }
  return [
    picks.map(when).join('。') + '。',
    picks.map(near).join('。') + '。（絞り込みの「日」と「種類」で探せる）',
    '要るのは、' + picks.map(show).join('') + '。'
  ];
}
function mapSrc() {
  var m = SC && SC.map; if (!m) return null;
  if (typeof m === 'string') return m;
  /* 段階A：見取り図を印ごとに替える（[{img, if}] の、条件の合う最後の一枚）。序章では雪の跡の点線の無い一枚を出す */
  if (Array.isArray(m)) { var hit = null; m.forEach(function (x) { if (x.if == null || (S && condOk(x.if))) hit = x.img; }); return hit; }
  return m.img || null;
}

/* ---------- notebook ---------- */
var nbTab = 'people', memoPage = 'all', hypEdit = null, selPin = null, pinTool = 'o';
var PIN_CH = { o: '○', x: '×', q: '？' };
function openNotebook() { if (!S) return; clearToasts(); $('#notebook').classList.remove('hidden'); renderNotebook(nbTab); }
function renderNotebook(tab) {
  var hasMap = !!mapSrc() && (!SC.mapFlag || !!S.flags[SC.mapFlag]);
  if (tab === 'map' && !hasMap) tab = 'people';
  nbTab = tab;
  document.querySelectorAll('#nb-tabs button').forEach(function (b) {
    b.classList.toggle('sel', b.dataset.t === tab);
    if (b.dataset.t === 'map') b.classList.toggle('hidden', !hasMap);
  });
  var b = $('#nb-body'); b.innerHTML = '';
  var empty = function (t) { b.appendChild(el('p', 'empty', t)); };
  if (tab === 'people') {
    if (!S.met.length) return empty('まだ誰とも会っていない。');
    S.met.forEach(function (id) {
      var c = SC.characters[id], d = el('div', 'person');
      if (c.portrait) { var im = el('img'); im.src = c.portrait; im.alt = ''; d.appendChild(im); } else d.appendChild(el('div', 'ph'));
      var r = el('div', 'pbody'); r.appendChild(el('b', null, c.name));
      if (c.desc) r.appendChild(el('div', 'sub', c.desc));
      r.appendChild(inoteEl('p:' + id));
      var ts = S.testi.filter(function (t) { return t.who === id; });
      ts.forEach(function (t) { r.appendChild(el('blockquote', null, (t.id ? recNo(t.id) : '') + t.text)); r.appendChild(inoteEl('t:' + id + '|' + t.text)); });
      d.appendChild(r); b.appendChild(d);
    });
  } else if (tab === 'evidence') {
    if (!S.ev.length) return empty('証拠はまだない。');
    S.ev.forEach(function (id) {
      var e = SC.evidence[id], d = el('div', 'ecard');
      if (e.img) { var im = el('img'); im.src = e.img; im.alt = ''; var ib = el('button', 'eimg'); ib.setAttribute('aria-label', '写真を大きく見る：' + e.name); ib.appendChild(im); (function (e) { ib.onclick = function () { showPhoto('evview', e.img, e.ov, e.name, null); }; })(e); d.appendChild(ib); }
      var dup = e.name && String(e.text || '').indexOf(e.name) === 0;
      var r = el('div', 'pbody'); r.appendChild(el('b', null, recNo(id) + (dup ? '' : e.name))); r.appendChild(el('div', 'sub', e.text || '')); r.appendChild(inoteEl('e:' + id)); d.appendChild(r); b.appendChild(d);
    });
  } else if (tab === 'time') {
    renderTime(b);
  } else if (tab === 'map') {
    renderMap(b);
  } else if (tab === 'memo') {
    renderMemo(b);
  } else if (tab === 'solved') {
    var ks = Object.keys(S.solved);
    if (!ks.length) return empty('解いた謎はまだない。');
    ks.forEach(function (k) { var d = el('div', 'ecard'); var r = el('div'); r.appendChild(el('b', null, S.solved[k].title)); r.appendChild(el('div', 'sub', S.solved[k].prompt)); r.appendChild(el('div', null, '答え: ' + S.solved[k].answer)); d.appendChild(r); b.appendChild(d); });
  } else if (tab === 'unknown') {
    var us = (SC.unknowns || []).filter(function (u) { return (u.showIf == null || flagsOk(u.showIf)) && (u.hideIf == null || flagsNone(u.hideIf)); });
    if (!us.length) return empty('いま分からないことはない。');
    var ul = el('ul', 'list'); us.forEach(function (u) { ul.appendChild(el('li', null, u.text)); }); b.appendChild(ul);
  }
}

/* 時系列：本物の記録 + 自分の仮説（時刻順に混ぜる） */
function renderTime(b) {
  var form = el('div', 'hyp-form'); form.id = 'hyp-form';
  form.appendChild(el('div', 'sec-t', hypEdit ? '仮説を直す' : '自分の仮説を書き足す'));
  var tin = el('input', 'txt'); tin.type = 'text'; tin.id = 'hyp-time'; tin.placeholder = '時刻（例 21:30）'; tin.setAttribute('aria-label', '仮説の時刻'); tin.enterKeyHint = 'next';
  var xin = el('input', 'txt'); xin.type = 'text'; xin.id = 'hyp-text'; xin.placeholder = '仮説（例 この頃、犯人が部屋に入った）'; xin.setAttribute('aria-label', '仮説の文'); xin.enterKeyHint = 'done';
  var cur = hypEdit && MEMO.mine.filter(function (h) { return h.id === hypEdit; })[0];
  if (cur) { tin.value = cur.t; xin.value = cur.text; }
  var add = el('button', 'primary', cur ? '更新' : '仮説を追加'); add.id = 'hyp-add';
  function submit() {
    var t = tin.value.trim(), x = xin.value.trim();
    if (!x) { toast('仮説の文を書いてください'); xin.focus(); return; }
    x = clip(x, 120); t = clip(t, 12);
    if (cur) { cur.t = t; cur.text = x; } else MEMO.mine.push({ id: uid(), t: t, text: x });
    hypEdit = null; saveMemo(); renderNotebook('time');
  }
  add.onclick = submit;
  tin.addEventListener('keydown', function (e) { if (isEnter(e)) { e.preventDefault(); xin.focus(); } });
  xin.addEventListener('keydown', function (e) { if (isEnter(e)) { e.preventDefault(); submit(); } });
  form.appendChild(tin); form.appendChild(xin);
  var fr = el('div', 'inote-row'); fr.appendChild(add);
  if (cur) { var cc = el('button', null, 'やめる'); cc.onclick = function () { hypEdit = null; renderNotebook('time'); }; fr.appendChild(cc); }
  form.appendChild(fr); b.appendChild(form);

  var items = [], last = -1, heads = sceneTitles();
  /* r5fix U9：場面の題の行は、その後ろに本物の記録の行が続く時だけ出す（中身の無い見出しが続かない）。S.time（セーブ）は変えない */
  S.time.forEach(function (t, i) {
    if (heads[t] && !(i + 1 < S.time.length && !heads[S.time[i + 1]])) return;
    var m = parseTime(t); if (m != null) last = m; items.push({ real: true, key: last, ord: i, text: t });
  });
  MEMO.mine.forEach(function (h, i) { var m = parseTime(h.t); items.push({ real: false, key: m == null ? 1e9 : m, ord: 1000 + i, h: h }); });
  items.sort(function (a, c) { return a.key - c.key || a.ord - c.ord; });
  if (!items.length) { b.appendChild(el('p', 'empty', '記録はまだない。')); return; }
  var legend = el('p', 'sub', '金の線＝本物の記録 ／ 青の点線＝自分の仮説'); b.appendChild(legend);
  var list = el('div', 'tl');
  items.forEach(function (it) {
    if (it.real) {
      var r = el('div', 'tl-row real'); r.appendChild(el('span', 'tl-tag', '記録')); r.appendChild(el('span', 'tl-txt', it.text)); list.appendChild(r);
    } else {
      var h = it.h, r2 = el('div', 'tl-row hyp'); r2.dataset.id = h.id;
      r2.appendChild(el('span', 'tl-tag', '仮説'));
      r2.appendChild(el('span', 'tl-txt', (h.t ? '【' + h.t + '】' : '') + h.text));
      var ac = el('div', 'tl-ac');
      var eb = el('button', 'hyp-edit', '直す'); eb.onclick = function () { hypEdit = h.id; renderNotebook('time'); $('#nb-body').scrollTop = 0; };
      var db = el('button', 'hyp-del', '消す'); db.onclick = function () {
        confirmBox('この仮説を消しますか？\n' + h.text, '消す', function () { MEMO.mine = MEMO.mine.filter(function (x) { return x.id !== h.id; }); if (hypEdit === h.id) hypEdit = null; saveMemo(); renderNotebook('time'); });
      };
      ac.appendChild(eb); ac.appendChild(db); r2.appendChild(ac); list.appendChild(r2);
    }
  });
  b.appendChild(list);
}

var _sceneTitles = null;
function sceneTitles() {
  if (_sceneTitles && _sceneTitles.sc === SC) return _sceneTitles.set;
  var set = {}; (SC.chapters || []).forEach(function (c) { (c.scenes || []).forEach(function (s) { if (s.title) set[s.title] = 1; }); });
  _sceneTitles = { sc: SC, set: set }; return set;
}
YMZ.sceneTitles = sceneTitles;
/* 見取り図：タップした位置に ○×？ と短い文字 */
function renderMap(b) {
  var src = mapSrc();
  b.appendChild(el('p', 'sub', '画像をタップして印を置く。印をタップで編集、長押しで削除。'));
  var pal = el('div', 'mp-pal');
  ['o', 'x', 'q'].forEach(function (k) {
    var pb = el('button', 'mp-tool' + (pinTool === k ? ' sel' : ''), PIN_CH[k] + ' を置く'); pb.dataset.k = k;
    pb.onclick = function () { pinTool = k; pal.querySelectorAll('.mp-tool').forEach(function (x) { x.classList.toggle('sel', x.dataset.k === k); }); };
    pal.appendChild(pb);
  });
  b.appendChild(pal);
  var wrap = el('div', 'mp-wrap'); wrap.id = 'mp-wrap';
  var im = el('img'); im.src = src; im.alt = '見取り図'; im.draggable = false; wrap.appendChild(im);
  var layer = el('div', 'mp-layer'); wrap.appendChild(layer); b.appendChild(wrap);
  var ed = el('div', 'mp-edit'); ed.id = 'mp-edit'; b.appendChild(ed);
  var lpFired = false;
  function drawPins() {
    layer.innerHTML = '';
    MEMO.pins.forEach(function (p) {
      var pb = el('button', 'mp-pin k-' + p.k + (selPin === p.id ? ' sel' : ''), PIN_CH[p.k] || '○'); pb.dataset.id = p.id;
      pb.style.left = 'clamp(22px,' + (p.x * 100) + '%,calc(100% - 22px))'; pb.style.top = 'clamp(22px,' + (p.y * 100) + '%,calc(100% - 22px))'; pb.setAttribute('aria-label', '印 ' + (p.text || ''));
      var timer = null;
      pb.addEventListener('pointerdown', function () { lpFired = false; clearTimeout(timer); timer = setTimeout(function () { lpFired = true; askDel(p); }, 600); });
      ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (ev) { pb.addEventListener(ev, function () { clearTimeout(timer); }); });
      pb.addEventListener('contextmenu', function (e) { e.preventDefault(); });
      pb.addEventListener('click', function (e) { e.stopPropagation(); if (lpFired) { lpFired = false; return; } selPin = p.id; drawPins(); drawEdit(); });
      layer.appendChild(pb);
      if (p.text) { var lb = el('span', 'mp-lab' + (p.y > 0.8 ? ' up' : ''), p.text); lb.style.left = 'clamp(24%,' + (p.x * 100) + '%,76%)'; lb.style.top = 'calc(clamp(22px,' + (p.y * 100) + '%,calc(100% - 22px)) ' + (p.y > 0.8 ? '- 24px' : '+ 24px') + ')'; layer.appendChild(lb); }
    });
  }
  function askDel(p) {
    confirmBox('この印を消しますか？' + (p.text ? '\n' + p.text : ''), '消す', function () {
      MEMO.pins = MEMO.pins.filter(function (x) { return x.id !== p.id; }); if (selPin === p.id) selPin = null; saveMemo(); drawPins(); drawEdit();
    });
  }
  function drawEdit() {
    ed.innerHTML = '';
    var p = MEMO.pins.filter(function (x) { return x.id === selPin; })[0];
    if (!p) { ed.appendChild(el('p', 'empty', MEMO.pins.length ? '印をタップすると、ここで直せる。' : 'まだ印がない。')); return; }
    ed.appendChild(el('div', 'sec-t', '選んだ印'));
    var kr = el('div', 'mp-pal');
    ['o', 'x', 'q'].forEach(function (k) {
      var kb = el('button', 'mp-kind' + (p.k === k ? ' sel' : ''), PIN_CH[k]); kb.dataset.k = k; kb.setAttribute('aria-label', '印の種類 ' + PIN_CH[k]);
      kb.onclick = function () { p.k = k; saveMemo(); drawPins(); drawEdit(); }; kr.appendChild(kb);
    });
    ed.appendChild(kr);
    var inp = el('input', 'txt'); inp.type = 'text'; inp.id = 'mp-text'; inp.value = p.text || ''; inp.placeholder = '短い文字（20字まで）'; inp.setAttribute('aria-label', '印の文字'); inp.enterKeyHint = 'done';
    var cnt = el('div', 'sub', ''); cnt.id = 'mp-cnt';
    function upd() { cnt.textContent = Array.from(inp.value).length + '/20字'; }
    var composing = false;
    function apply() { var v = clip(inp.value, 20); if (v !== inp.value) inp.value = v; p.text = v; saveMemo(); upd(); drawPins(); }
    inp.addEventListener('compositionstart', function () { composing = true; });
    inp.addEventListener('compositionend', function () { composing = false; apply(); });
    inp.addEventListener('input', function () { if (!composing) apply(); else upd(); });
    inp.addEventListener('keydown', function (e) { if (isEnter(e)) { e.preventDefault(); inp.blur(); } });
    upd();
    ed.appendChild(inp); ed.appendChild(cnt);
    var row = el('div', 'inote-row');
    var dn = el('button', 'primary', '完了'); dn.id = 'mp-done'; dn.onclick = function () { selPin = null; drawPins(); drawEdit(); };
    var dl = el('button', null, 'この印を消す'); dl.id = 'mp-del'; dl.onclick = function () { askDel(p); };
    row.appendChild(dn); row.appendChild(dl); ed.appendChild(row);
    return inp;
  }
  wrap.addEventListener('click', function (e) {
    if (e.target.closest && e.target.closest('.mp-pin')) return;
    var r = wrap.getBoundingClientRect(); if (!r.width || !r.height) return;
    var x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
    if (MEMO.pins.length >= 60) { toast('印は60個までです'); return; }
    var p = { id: uid(), k: pinTool, x: Math.round(x * 1000) / 1000, y: Math.round(y * 1000) / 1000, text: '' };
    MEMO.pins.push(p); selPin = p.id; saveMemo(); drawPins(); var i = drawEdit(); if (i) i.focus();
  });
  drawPins(); drawEdit();
}

/* メモタブ：全体ページ + 章ごとのページ（章IDごとに自動） */
function renderMemo(b) {
  var pages = [{ id: 'all', label: '全体' }].concat(SC.chapters.map(function (c) { return { id: c.id, label: String(c.title || c.id).replace(/\s+/g, ' ') }; }));
  if (!pages.some(function (p) { return p.id === memoPage; })) memoPage = 'all';
  var chips = el('div', 'chips memo-pages');
  pages.forEach(function (p) {
    var cb = el('button', 'memo-pg' + (p.id === memoPage ? ' sel' : ''), p.label + (MEMO.pages[p.id] ? ' ●' : '')); cb.dataset.page = p.id;
    cb.onclick = function () { memoPage = p.id; renderNotebook('memo'); }; chips.appendChild(cb);
  });
  b.appendChild(chips);
  var ta = el('textarea', 'memo-ta'); ta.id = 'memo-ta'; ta.rows = 10; ta.value = MEMO.pages[memoPage] || ''; ta.placeholder = 'ここに自由にメモ（改行できます）'; ta.setAttribute('aria-label', 'メモ');
  var composing = false, pg = memoPage;
  function save() { if (ta.value) MEMO.pages[pg] = ta.value; else delete MEMO.pages[pg]; saveMemo(); }
  ta.addEventListener('compositionstart', function () { composing = true; });
  ta.addEventListener('compositionend', function () { composing = false; save(); });
  ta.addEventListener('input', function () { if (!composing) save(); });
  ta.addEventListener('blur', save);
  b.appendChild(ta);
  var row = el('div', 'inote-row');
  var del = el('button', null, 'このページを消す'); del.id = 'memo-clear';
  del.onclick = function () {
    if (!MEMO.pages[pg] && !ta.value) { toast('このページは空です'); return; }
    confirmBox('このページのメモをすべて消しますか？', '消す', function () { delete MEMO.pages[pg]; saveMemo(); renderNotebook('memo'); });
  };
  row.appendChild(del); b.appendChild(row);
}

/* ---------- puzzle host ---------- */
YMZ.openPuzzle = function (st) {
  var id = st.id, p0 = SC.puzzles[id];
  if (!p0) { console.error('unknown puzzle', id); adv(); run(); return; }
  var timed = p0.type === 'timed';
  var p = timed ? (typeof p0.puzzle === 'string' ? SC.puzzles[p0.puzzle] : p0.puzzle) : p0;
  var mod = YMZ.puzzleTypes[p.type];
  if (!mod) { console.error('unknown puzzle type', p.type); adv(); run(); return; }
  var hadStat = !!S.stats[id], resumed = YMZ.resumeAt != null && YMZ.resumeAt === posKey(); YMZ.resumeAt = null;
  var stat = S.stats[id] || (S.stats[id] = { hintLevel: 0, wrong: 0, failed: false, solved: false, found: [] });
  stat.wrong = Math.max(stat.wrong || 0, tallyGet('wrong', id));   /* 段階C2：しおりから読み直しても、間違えた回数（回数の上限の判定にも効く）は戻らない */
  YMZ.currentPuzzleId = id; saveGame();
  var title = p0.title || p.title || '謎', prompt = p0.prompt || p.prompt || '';
  var hints = (p0.hints || p.hints || []).slice(0, 3);
  if (p.type === 'ev_all' && p.autoHints) { var sh = slotHints(p); if (sh) hints = sh; }
  stat.hintLevel = Math.min(hints.length, Math.max(stat.hintLevel || 0, tallyGet('hints', id)));   /* 段階C3：しおりから読み直しても、開いたヒントは開いたまま（数も戻らない） */
  var limit = p0.retry !== undefined ? p0.retry : (p.retry !== undefined ? p.retry : 5);
  var P = $('#puzzle'), body = $('#pz-body'), fb = $('#pz-fb'), hbox = $('#pz-hints'), sbtn = $('#pz-submit'), hbtn = $('#pz-hint');
  clearToasts(); P.classList.remove('hidden'); body.classList.remove('evall'); body.innerHTML = ''; fb.textContent = ''; fb.className = ''; hbox.innerHTML = '';
  $('#pz-title').textContent = title; $('#pz-prompt').textContent = prompt;
  if (p0.img || p.img) { var im = el('img', 'pzimg'); im.src = p0.img || p.img; im.alt = '見取り図'; im.onclick = function () { im.classList.toggle('big'); }; body.appendChild(im); }
  sbtn.classList.remove('hidden'); sbtn.disabled = false; sbtn.textContent = '決定'; sbtn.onclick = null;
  hbtn.classList.remove('hidden'); hbtn.disabled = false;
  var qbtn = $('#pz-quit'), canQuit = !timed && (p0.optional === true || (Array.isArray(p0.optional) && condOk(p0.optional)));
  qbtn.classList.toggle('hidden', !canQuit); qbtn.disabled = false;
  qbtn.onclick = !canQuit ? null : function () {
    confirmBox('この謎は任意です。いまは解かずに、先へ進みますか？（あとで解ける所があれば、また出ます）', 'やめて先へ', function () {
      if (done) return; done = true; stat.skipped = true; saveGame(); closePanel(); qbtn.classList.add('hidden');
      /* 入口の宣言があれば、やめた時の行き先（先へ進むと同じ所）へ。解いた道だけの段（印・手帳）を通らない */
      var qt = quitTarget(id); if (qt) { goto(qt); run(); return; }
      /* 同じ謎の続き（（二）や根拠）も、まとめてやめる */
      var base = String(id).replace(/[a-z]$/, ''); adv();
      for (var g = 0; g < 8; g++) { var nx = curStep(); if (nx && nx.type === 'puzzle' && String(nx.id).replace(/[a-z]$/, '') === base) adv(); else break; }
      run();
    });
  };
  P.querySelector('.scroll').scrollTop = 0;
  var done = false, timerH = null;
  function refreshHints() {
    hbox.innerHTML = '';
    for (var i = 0; i < stat.hintLevel; i++) hbox.appendChild(el('p', null, 'ヒント' + (i + 1) + ': ' + hints[i]));
    hbtn.textContent = hints.length ? 'ヒント (' + stat.hintLevel + '/' + hints.length + ')' : 'ヒントなし';
    hbtn.disabled = !hints.length || stat.hintLevel >= hints.length;
  }
  hbtn.onclick = function () { if (stat.hintLevel < hints.length) { stat.hintLevel = Math.min(hints.length, Math.max(stat.hintLevel + 1, tallyAdd('hints', id))); refreshHints(); saveGame(); } };
  refreshHints();
  var api = {
    stat: stat,
    tallyGet: function (kind) { return tallyGet(kind, id); },
    tallyAdd: function (kind) { return tallyAdd(kind, id); },
    has: function (id) { return S.ev.indexOf(id) >= 0 || !!S.flags['t_' + id]; },
    records: function () {
      var out = [];
      S.ev.forEach(function (i) { var e = SC.evidence[i]; if (e) out.push({ id: i, kind: 'e', name: e.name, text: e.text || '' }); });
      S.testi.forEach(function (t) { if (t.id) out.push({ id: t.id, kind: 't', who: t.who, name: (SC.characters[t.who] || {}).name || '', text: t.text }); });
      return out;
    },
    owned: function () { return S.ev.map(function (i) { var e = SC.evidence[i]; return { id: i, name: e.name, text: e.text, img: e.img }; }); },
    facets: function (rid) { return (SC.recFacets || {})[rid] || { k: SC.evidence[rid] ? 'e' : 't', d: [], p: [], w: [] }; },   /* r4fix：絞り込みの属性（build が記録の字から作る） */
    places: function () { return SC.recPlaces || []; },
    people: function () { return ['ryo', 'ai', 'chizuru', 'tooru', 'koharu', 'kuroiwa', 'makabe', 'katsuragi', 'sanjo'].map(function (k) { return (SC.characters[k] || {}).name; }).filter(Boolean); },
    solve: function () { finish(true); },
    setSubmit: function (v) { sbtn.classList.toggle('hidden', !v); },
    save: saveGame
  };
  var inst = mod.mount(p, body, api), routeGo = null;
  if (inst.noSubmit) sbtn.classList.add('hidden');
  /* r5fix U1：外れの一行は、選び直す・入れ直すと消す（前は次の submit まで残り、正しく選び直した画面にも「違うようだ」が見えた）。結果の画面（done）は消さない。
     #pz-body は謎ごとに使い回すので、受け手は一度だけ付け、いまの謎の done を YMZ._pzFbLive で見る */
  YMZ._pzFbLive = function () { return !done; };
  if (!body.dataset.fbClear) {
    body.dataset.fbClear = '1';
    var clr = function () { if (YMZ._pzFbLive && YMZ._pzFbLive() && fb.textContent) { fb.textContent = ''; fb.className = ''; } };
    body.addEventListener('click', function (ev) { if (ev.target.closest('button')) clr(); });
    body.addEventListener('input', clr);
  }

  function stopTimer() { if (timerH) { clearInterval(timerH); timerH = null; } $('#pz-timer').classList.add('hidden'); }
  function closePanel() { stopTimer(); P.classList.add('hidden'); YMZ.currentPuzzleId = null; }
  function after(go) { S.pendRes = null; closePanel(); if (go) goto(go); else adv(); run(); }
  function resultView(ok, fr) {
    done = true; stopTimer(); $('#pz-quit').classList.add('hidden');
    body.innerHTML = ''; hbox.innerHTML = ''; hbtn.classList.add('hidden');
    sbtn.classList.remove('hidden'); sbtn.disabled = false; sbtn.textContent = 'つづける';
    var go;
    if (ok) {
      var rw = {}; var rs = (p === p0 ? [p.reward] : [p.reward, p0.reward]).filter(Boolean);   /* r5fix U1：時間つきでない謎（p===p0）は報酬を1回だけ（前は同じ報酬を二度足し、結果の行が二重） */
      var outs = []; rs.forEach(function (r) { outs = outs.concat(YMZ.applyReward(r)); });
      fb.textContent = p0.solvedText || p.solvedText || '正解！'; fb.className = 'good';
      body.appendChild(el('p', null, '解決した。'));
      var rl = inst.roleList && inst.roleList();   /* r5fix U4：選んだ記録を、枠ごとの役の名で並べる（正解の時だけ） */
      if (rl && rl.length) { var rb = el('div', 'pzroles'); rb.id = 'pz-roles'; rl.forEach(function (r) { var d = el('p', null); d.appendChild(el('b', null, r.role)); d.appendChild(el('span', null, '　' + r.recs.join(' ／ '))); rb.appendChild(d); }); body.appendChild(rb); }
      if (outs.length) { var ul = el('ul', 'list'); outs.forEach(function (o) { ul.appendChild(el('li', null, o)); }); body.appendChild(ul); }
      S.solved[id] = { title: title, prompt: prompt, answer: inst.summary ? inst.summary() : '' };
      stat.solved = true; go = st.onSolved || p0.solvedGoto || routeGo;
    } else {
      stat.failed = true; tallyAdd('failed', id, 1);   /* 段階C3：失敗も、しおりで戻らない */
      fb.textContent = p0.failText || p.failText || 'ここまでのようだ…。'; fb.className = 'ng';
      if (fr && fr.msg) body.appendChild(el('p', 'bad', fr.msg));   /* r5fix U1：失敗に至った最後の一言（決め手の3回目の言い返し）を結果に残す */
      if (p0.solution || p.solution_text) body.appendChild(el('p', null, p0.solution || p.solution_text));
      go = st.onFail || (fr && fr.route) || p0.failGoto || p.failGoto;
    }
    /* r5fix U9：結果の画面のまま読み直しても、同じ結果の画面に戻す（前は謎の段から白紙で開き直した。報酬は二度足さない） */
    S.pendRes = { id: id, pos: posKey(), go: go || null, fb: fb.textContent, fbc: fb.className, html: body.innerHTML };
    saveGame();
    sbtn.onclick = function () { after(go); };
  }
  function finish(ok, fr) { if (done) return; resultView(ok, fr); }
  YMZ.forceSolve = function () { finish(true); };
  sbtn.onclick = function () {
    if (done) return;
    var r = inst.check();
    if (r && r.ok) { routeGo = r.route || null; finish(true); return; }
    if (r && r.fail) { finish(false, r); return; }   /* r5fix U1：謎の側が失敗と決めた（決め手の打ち切り） */
    if (!(r && r.nopenalty)) { stat.wrong = Math.max(stat.wrong + 1, tallyAdd('wrong', id)); saveGame(); }
    fb.className = (r && r.good) ? 'good' : 'ng'; fb.textContent = (r && r.msg) || '違うようだ…。';
    if (limit != null && stat.wrong >= limit) finish(false);
  };
  var pr = S.pendRes;
  if (pr && pr.id === id && pr.pos === posKey()) {
    done = true; $('#pz-quit').classList.add('hidden'); hbox.innerHTML = ''; hbtn.classList.add('hidden');
    body.innerHTML = pr.html; fb.textContent = pr.fb; fb.className = pr.fbc || '';
    sbtn.classList.remove('hidden'); sbtn.disabled = false; sbtn.textContent = 'つづける';
    sbtn.onclick = function () { after(pr.go); };
    return;
  }
  if (S.pendRes) S.pendRes = null;
  if (resumed && hadStat && !stat.solved) { fb.textContent = '再開したので、選んでいた物は空に戻っている。選び直してください。'; fb.className = ''; }
  if (limit != null && stat.wrong >= limit && !stat.solved) { finish(false); return; }
  if (inst.dead && inst.dead() && !stat.solved) { finish(false); return; }
  if (timed) {
    var total = (p0.seconds || 30) * 1000 * YMZ.timeScale, t0 = performance.now();
    var tb = $('#pz-timer'); tb.classList.remove('hidden');
    timerH = setInterval(function () {
      var left = total - (performance.now() - t0);
      tb.querySelector('i').style.width = Math.max(0, left / total * 100) + '%';
      tb.querySelector('span').textContent = Math.max(0, Math.ceil(left / 1000 / YMZ.timeScale)) + '秒';
      if (left <= 0) {
        if (done) return; done = true; S.timeouts = Math.max((S.timeouts || 0) + 1, tallyAdd('timeouts', '_'));
        closePanel(); toast('時間切れ'); saveGame();
        if (p0.timeoutGoto) goto(p0.timeoutGoto); else adv();
        run();
      }
    }, 100);
  }
};


/* ---------- 夜の配置 ---------- */
function fmtMin(m) { m = m % 1440; return Math.floor(m / 60) + ':' + ('0' + (m % 60)).slice(-2); }
function openPlacement(st) {
  var P = $('#place'), body = $('#pl-body'), ok = $('#pl-ok');
  var PO = porder(), HOME = NR().home, PD = ST().placementDefaults;
  function homePos() { var o = {}; PO.forEach(function (w) { o[w] = HOME; }); return o; }
  var mode = null, win = null, watcher = null, pos = homePos();
  // 第7回：四夜目は龍と愛を選べない（関所が二人を数えない）。置き場所は fixed のまま、理由を原稿の一行で出す
  var fixed = st.fixed || {}, fixNote = null;
  Object.keys(fixed).forEach(function (w) { pos[w] = fixed[w]; });
  (st.fixedNotes || []).some(function (n) { if (n.if == null || condOk(n.if)) { fixNote = n.text; return true; } return false; });
  // 第8回：locks（前から見て最初に当たる一つ）。place＝その人の置き場所を選べない（見張りでも同じ）。all＝画面ごと選べない（理由の行だけ出す）
  // tools/night_sim.py の lock_conforms・screen_contexts と同じ規則。変えたら両方直す
  var lock = null;
  (st.locks || []).some(function (l) { if (l.if == null || condOk(l.if)) { lock = l; return true; } return false; });
  var lplace = (lock && lock.place) || {};
  Object.keys(lplace).forEach(function (w) { pos[w] = lplace[w]; });
  P.classList.remove('hidden'); $('#pl-title').textContent = st.title || '夜の配置';
  function placeOk(pl, w) {
    if (!pl.range) return true;
    var a, b;
    if (mode === 'watch') { a = NR().watch[0]; b = NR().watch[1]; } else if (w) { a = w[0]; b = w[1]; } else return true;
    return a < pl.range[1] && b > pl.range[0];
  }
  /* r4fix：場所の移り（nightRules.evict）を、その置き場所の名の後ろに書き添える。宣言から作る（手で書かない）。窓・見張りの時間に掛かる時だけ */
  function evictNote(key, range) {
    var out = '';
    NR().evict.forEach(function (e) { if (e.places.indexOf(key) >= 0 && (!range || range[1] > e.from) && !(e.unless && condOk(e.unless)) && e.note) out = '（' + e.note + '）'; });
    return out;
  }
  function homeLabel() { var h = st.places.filter(function (pl) { return pl.key === HOME; })[0]; return h ? String(h.label).replace(/（.*$/, '') : '眠る場所'; }
  function btn(txt, sel, fn, id) { var b = el('button', sel ? 'sel' : '', txt); if (id) b.dataset.id = id; b.setAttribute('aria-pressed', !!sel); b.onclick = fn; return b; }
  function draw() {
    body.innerHTML = '';
    if (lock && lock.all) {
      if (fixNote) body.appendChild(el('p', 'sub', fixNote));
      body.appendChild(el('p', 'sub', lock.text));
      ok.disabled = false; return;
    }
    body.appendChild(el('p', null, st.lead || '次のどちらか一つを選ぶ。'));
    var m = el('div', 'opts');
    m.appendChild(btn((lock && lock.watchText) || st.watchText || '夜通しの見張り：一人を一か所に、朝六時まで置く。ほかの二人は菊で眠る。見張った者は、翌日の朝食のあとから四時まで眠る。', mode === 'watch', function () { mode = 'watch'; watcher = watcher || PD.watcher; draw(); }, 'mode-watch'));
    m.appendChild(btn((lock && lock.zeroText) || st.zeroText || 'ゼロ時間の配置：三人をそれぞれ一か所に置き、三十分の窓を一つ選ぶ。窓の中だけ起きている。窓の外は、置いた場所で眠る。', mode === 'zero', function () { mode = 'zero'; draw(); }, 'mode-zero'));
    body.appendChild(m);
    if (mode === 'watch') {
      body.appendChild(el('div', 'sec-t', '見張る人'));
      var r = el('div', 'row2');
      PO.forEach(function (w) { var b = btn(pname(w), watcher === w, function () { if (fixed[w]) return; watcher = w; draw(); }, 'who-' + w); if (fixed[w]) b.disabled = true; r.appendChild(b); });
      body.appendChild(r);
      if (fixNote) body.appendChild(el('p', 'sub', fixNote));
      if (lock && lock.text) body.appendChild(el('p', 'sub', lock.text));
      body.appendChild(el('div', 'sec-t', '見張る場所'));
      var l = el('div', 'opts');
      st.places.forEach(function (pl) {
        if (pl.key === HOME) return;
        if (!placeOk(pl)) return;
        if (lplace[watcher] && pl.key !== lplace[watcher]) return;
        l.appendChild(btn(pl.label + evictNote(pl.key, NR().watch), pos[watcher] === pl.key, function () { pos[watcher] = pl.key; draw(); }, 'pl-' + pl.key));
      });
      body.appendChild(l);
    } else if (mode === 'zero') {
      body.appendChild(el('div', 'sec-t', '時刻の窓（三十分）'));
      var wl = el('div', 'opts');
      st.windows.forEach(function (w, i) { wl.appendChild(btn(w.label, win === i, function () { win = i; draw(); }, 'win-' + i)); });
      body.appendChild(wl);
      body.appendChild(el('div', 'sec-t', st.posTitle || '三人の置き場所'));
      var wv = win == null ? null : st.windows[win].range, dropped = [];
      PO.forEach(function (w) {
        var row = el('div', 'plrow'); row.appendChild(el('span', null, pname(w)));
        var sel = el('select'); sel.dataset.who = w; sel.setAttribute('aria-label', pname(w) + 'の置き場所');
        st.places.forEach(function (pl) {
          var fw = fixed[w] || lplace[w];
          if (fw && pl.key !== fw) return;
          if (!placeOk(pl, wv)) { if (pos[w] === pl.key) { pos[w] = HOME; dropped.push(pname(w)); } return; }
          var o = el('option', null, pl.label + evictNote(pl.key, wv)); o.value = pl.key; if (pos[w] === pl.key) o.selected = true; sel.appendChild(o);
        });
        sel.onchange = function () { if (!fixed[w] && !lplace[w]) pos[w] = sel.value; };
        if (fixed[w] || lplace[w]) sel.disabled = true;
        row.appendChild(sel); body.appendChild(row);
      });
      if (dropped.length) body.appendChild(el('p', 'sub pl-dropped', dropped.join('・') + 'の置き場所は、この窓では選べないので、' + homeLabel() + 'に戻した。'));
      if (fixNote) body.appendChild(el('p', 'sub', fixNote));
      if (lock && lock.text) body.appendChild(el('p', 'sub', lock.text));
    }
    var good = mode === 'watch' ? !!(watcher && pos[watcher] !== HOME) : mode === 'zero' ? win != null : false;
    ok.disabled = !good;
    if (mode === 'watch' && watcher && pos[watcher] === HOME) body.appendChild(el('p', 'sub', '見張る場所を選ぶ。'));
  }
  ok.onclick = function () {
    if (ok.disabled) return;
    if (lock && lock.all) { mode = lock.mode || PD.mode; win = lock.win || PD.win || 0; watcher = lock.watcher || PD.watcher; PO.forEach(function (w) { pos[w] = lplace[w] || fixed[w] || HOME; }); }
    var N = { n: st.night, mode: mode, watcher: mode === 'watch' ? watcher : null, win: mode === 'zero' ? st.windows[win].range : null, pos: homePos(), over: {}, last: [] };
    if (mode === 'watch') N.pos[watcher] = pos[watcher]; else PO.forEach(function (w) { N.pos[w] = pos[w]; });
    Object.keys(fixed).forEach(function (w) { N.pos[w] = fixed[w]; });
    S.night = N;
    /* 夜の配置で消す印・作る印は、宣言（state.clear.placement・state.marks）だけ */
    clearLife(S.flags, ST(), 'placement'); applyMarks(S.flags, ST(), 'placement', { mode: mode, watcher: N.watcher, win: N.win, pos: N.pos });
    P.classList.add('hidden'); saveGame(); adv(); run();
  };
  draw();
}

/* ---------- settings ---------- */
function openSettings() {
  $('#st-memo-info').textContent = 'いまのメモ: ' + memoCount() + '件（「はじめから」でも消えません）';
  $('#settings').classList.remove('hidden');
}

/* ---------- game start / resume / title ---------- */
function showScreen(name) {
  ['#title', '#game'].forEach(function (s) { $(s).classList.toggle('hidden', s !== '#' + name); });
  ['#puzzle', '#notebook', '#gallery', '#ending', '#settings', '#closeup', '#evview'].forEach(function (s) { $(s).classList.add('hidden'); });
}
function startFrom(state, fresh, norun) {
  S = state; S.vars = S.vars || {}; showScreen('game'); hideLine(); skipOn = false; $('#b-skip').setAttribute('aria-pressed', 'false');
  setBgInstant(S.bg); applyDark(); setPortrait(null);
  stopBgm(); if (S.bgm) playBgm(S.bgm);
  if (fresh) { S.pos = [0, 0, 0]; enterScene(0, 0); }
  YMZ.resumeAt = fresh ? null : posKey();   /* r5fix U9：読み直した位置（そこで謎を開き直したら、選び直しの一行を出す） */
  if (!norun) run();
}
function newGame() {
  lsDel(KEY_SAVE);
  var go = function () { startFrom(freshState(), true); };   /* 段階C2：減らない記録が 0 に戻るのは、ここだけ */
  // オープニングは「はじめから」の時だけ（つづきから・しおりでは出さない）
  if (window.YMZOpening && !YMZ.noOpening && !/[?&]noop\b/.test(location.search)) YMZOpening.play({ mute: META.mute, onDone: go });
  else go();
}
function continueGame() { var s = lsGet(KEY_SAVE); if (s) startFrom(s, false); }
function resumeBm() { var b = lsGet(KEY_BM); if (b && b.data) { try { startFrom(JSON.parse(b.data), false); } catch (e) { console.error(e); } } }
function toTitle() {
  stopBgm(); hideLine(); showScreen('title'); refreshTitle();
}
function refreshTitle() {
  if (!SC) return;
  $('#t-title').textContent = SC.title; $('#t-sub').textContent = SC.subtitle || '';
  $('#b-continue').classList.toggle('hidden', !lsGet(KEY_SAVE));
  var bm = lsGet(KEY_BM); $('#b-bm').classList.toggle('hidden', !(bm && bm.data));
  if (bm && bm.label) $('#b-bm').textContent = 'しおりから再開（' + bm.label + '）';
  $('#t-photo').textContent = (photoN() > 0 ? '隠された写真 ' + Object.keys(META.photos).length + '/' + photoN() + ' ／ ' : '') + '図鑑 ' + Object.keys(META.endings).length + '/' + Object.keys(SC.endings).length;
}

YMZ.init = function (scenario) {
  SC = scenario; META = loadMeta(); MEMO = loadMemo(); indexScenario(); applySettings(); refreshTitle();
  $('#b-new').onclick = newGame; $('#b-continue').onclick = continueGame; $('#b-bm').onclick = resumeBm;
  $('#b-gallery').onclick = openGallery; $('#gl-close').onclick = function () { $('#gallery').classList.add('hidden'); };
  $('#b-font-t').onclick = cycleFont; $('#b-font').onclick = cycleFont;
  $('#b-mute-t').onclick = toggleMute; $('#b-mute').onclick = toggleMute;
  $('#b-note').onclick = openNotebook; $('#pz-note').onclick = openNotebook; $('#pl-note').onclick = openNotebook;
  $('#nb-close').onclick = function () { $('#notebook').classList.add('hidden'); };
  document.querySelectorAll('#nb-tabs button').forEach(function (b) { b.onclick = function () { renderNotebook(b.dataset.t); }; });
  $('#b-settings').onclick = openSettings;
  $('#st-close').onclick = function () { $('#settings').classList.add('hidden'); };
  $('#st-memo-clear').onclick = function () {
    confirmBox('メモ（全体・章ごと・一言メモ・見取り図の印・自分の仮説）をすべて消します。元に戻せません。', 'メモも消す', function () {
      lsDel(KEY_MEMO); MEMO = newMemo(); selPin = null; hypEdit = null; memoPage = 'all'; openSettings(); toast('メモを消しました');
    });
  };
  $('#b-home').onclick = function () { saveGame(); toTitle(); };
  $('#b-skip').onclick = function () {
    skipOn = !skipOn; this.setAttribute('aria-pressed', skipOn);
    if (skipOn && line.waitNext && line.read) advanceLine();
  };
  $('#stage-tap').onclick = onTap; $('#textbox').onclick = onTap;
  document.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && !$('#game').classList.contains('hidden') && $('#puzzle').classList.contains('hidden') && $('#notebook').classList.contains('hidden') && document.activeElement && document.activeElement.tagName !== 'BUTTON') onTap(); });
  if (window.ResizeObserver) new ResizeObserver(syncTb).observe($('#textbox'));
  YMZ.get = function () { return { S: S, SC: SC, META: META, MEMO: MEMO }; };
  YMZ.debugJump = function (label) { startFrom(freshState(), false, true); S.pos = [0, 0, 0]; hideLine(); goto(label); run(); };
  /* 検査用（tools/test_layout.py の夜の場面の全枠・夜の配置の画面）：章 ci・場面 si・番号 i の枠を、条件を見ずにそのまま出す。vars で {who} などを埋める */
  YMZ.debugStep = function (ci, si, i, vars, dark, flags) {
    startFrom(freshState(), false, true); hideLine(); S.vars = vars || {}; S.pos = [ci, si, i]; S.dark = !!dark; applyDark();
    Object.keys(flags || {}).forEach(function (k) { S.flags[k] = flags[k]; });
    var st = curStep(), c = {}; Object.keys(st).forEach(function (k) { if (k !== 'if') c[k] = st[k]; });
    return exec(c) === 'block';
  };
  /* 検査用（tools/stageB_equiv.py）：いまの状態のまま、章 ci・場面 si・番号 i の段を一つ動かす（条件を見ない）。状態は作り直さない */
  YMZ.debugExec = function (ci, si, i) {
    S.pos = [ci, si, i]; var st = curStep(), c = {}; Object.keys(st).forEach(function (k) { if (k !== 'if') c[k] = st[k]; });
    return exec(c) === 'block';
  };
  YMZ.debugCond = function (c) { return condOk(c); };
  YMZ.ready = true;
};
})();
