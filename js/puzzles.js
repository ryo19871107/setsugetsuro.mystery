/* パズル各種：mount(p, el, api) -> { check():{ok,msg}, summary():string, noSubmit? } */
(function () {
'use strict';
var YMZ = window.YMZ, el = YMZ.el, norm = YMZ.norm, sameSet = YMZ.sameSet, arr = YMZ.arr;
var T = YMZ.puzzleTypes;
function optText(p, id) { var o = (p.options || p.items || []).filter(function (x) { return x.id === id; })[0]; return o ? o.text : id; }

/* logic_grid: solution は ○ の位置 (1/0)。solutions で複数正解可。strict:true なら × も必須 */
T.logic_grid = {
  mount: function (p, host, api) {
    var R = p.rows.length, C = p.cols.length, cells = [];
    for (var r = 0; r < R; r++) { cells.push([]); for (var c = 0; c < C; c++) cells[r].push(''); }
    var g = el('div', 'grid'); g.style.gridTemplateColumns = 'minmax(64px,auto) repeat(' + C + ',minmax(46px,1fr))';
    g.appendChild(el('div', 'h', ''));
    p.cols.forEach(function (c) { g.appendChild(el('div', 'h', c)); });
    p.rows.forEach(function (rn, r) {
      g.appendChild(el('div', 'h', rn));
      p.cols.forEach(function (cn, c) {
        var b = el('button', 'cell', ''); b.dataset.r = r; b.dataset.c = c; b.setAttribute('aria-label', rn + ' × ' + cn);
        b.onclick = function () {
          var n = cells[r][c] === '' ? 'o' : cells[r][c] === 'o' ? 'x' : '';
          cells[r][c] = n; b.textContent = n === 'o' ? '○' : n === 'x' ? '×' : '';
        };
        g.appendChild(b);
      });
    });
    host.appendChild(g);
    host.appendChild(el('p', 'sub', 'マスをタップ: 空 → ○ → × → 空'));
    var sols = p.solutions || [p.solution];
    return {
      check: function () {
        var ok = sols.some(function (s) {
          for (var r = 0; r < R; r++) for (var c = 0; c < C; c++) {
            if ((cells[r][c] === 'o') !== !!s[r][c]) return false;
            if (p.strict && !s[r][c] && cells[r][c] !== 'x') return false; /* strict: ○以外は全て×必須 */
          }
          return true;
        });
        return ok ? { ok: true } : { ok: false, msg: 'どこかが合わない。' };
      },
      summary: function () { var o = []; for (var r = 0; r < R; r++) for (var c = 0; c < C; c++) if (cells[r][c] === 'o') o.push(p.rows[r] + '=' + p.cols[c]); return o.join(' / '); }
    };
  }
};

function selectList(p, host, multi, api) {
  var sel = [], box = el('div', 'opts');
  p.options.forEach(function (o) {
    if (o.ev && api && api.has && !api.has(o.ev)) return; /* 手帳にまだ無い記録は選択肢に出さない */
    var b = el('button', null, o.text); b.dataset.id = o.id;
    b.onclick = function () {
      var i = sel.indexOf(o.id);
      if (multi) { if (i >= 0) sel.splice(i, 1); else sel.push(o.id); } else sel = [o.id];
      box.querySelectorAll('button').forEach(function (x) { x.classList.toggle('sel', sel.indexOf(x.dataset.id) >= 0); x.setAttribute('aria-pressed', sel.indexOf(x.dataset.id) >= 0); });
    };
    box.appendChild(b);
  });
  host.appendChild(box);
  return function () { return sel; };
}
T.multi_select = {
  mount: function (p, host, api) {
    var get = selectList(p, host, true, api); host.appendChild(el('p', 'sub', '当てはまるものを全部選ぶ'));
    return {
      check: function () { var s = get(); return p.accept.some(function (a) { return sameSet(a, s); }) ? { ok: true } : { ok: false, msg: '選んだ組み合わせが違うようだ。' }; },
      summary: function () { return get().map(function (i) { return optText(p, i); }).join('、'); }
    };
  }
};
T.single_select = {
  mount: function (p, host, api) {
    var get = selectList(p, host, false, api);
    return {
      check: function () {
        var s = get();
        if (!s.length) return { ok: false, msg: '一つ選んでください。', nopenalty: true };
        if (arr(p.answer).indexOf(s[0]) >= 0) return { ok: true, route: (p.routes && p.routes[s[0]]) || null };
        return { ok: false, msg: (p.wrongMsgs && p.wrongMsgs[s[0]]) || '違うようだ。', nopenalty: !!p.wrongFree };
      },
      summary: function () { return get().map(function (i) { return optText(p, i); }).join(''); }
    };
  }
};

T.order = {
  mount: function (p, host) {
    var items = p.items.slice(), sol = p.accept || [p.solution], pick = -1;
    // 初期配置：正解と一致しないように回す
    for (var k = 0; k < items.length && sol.some(function (s) { return s.join() === items.map(function (x) { return x.id; }).join(); }); k++) items.push(items.shift());
    var box = el('div', 'opts ord'); host.appendChild(box);
    function draw() {
      box.innerHTML = '';
      items.forEach(function (it, i) {
        var b = el('button', pick === i ? 'sel' : ''); b.dataset.id = it.id;
        b.appendChild(el('span', 'n', (i + 1) + '.')); b.appendChild(el('span', null, it.text));
        b.onclick = function () { if (pick < 0) pick = i; else { var t = items[pick]; items[pick] = items[i]; items[i] = t; pick = -1; } draw(); };
        box.appendChild(b);
      });
    }
    draw(); host.appendChild(el('p', 'sub', '2つ順番にタップすると入れ替わる'));
    return {
      check: function () { var cur = items.map(function (x) { return x.id; }).join(); return sol.some(function (s) { return s.join() === cur; }) ? { ok: true } : { ok: false, msg: '順番が違うようだ。' }; },
      summary: function () { return items.map(function (x) { return x.text; }).join(' → '); }
    };
  }
};

T.input = {
  mount: function (p, host) {
    var inp = el('input', 'txt'); inp.type = 'text'; inp.placeholder = p.placeholder || '答えを入力'; inp.autocomplete = 'off'; inp.setAttribute('autocapitalize', 'off'); inp.setAttribute('enterkeyhint', 'done');
    if (p.numeric) inp.inputMode = 'numeric';
    host.appendChild(inp);
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') document.getElementById('pz-submit').click(); });
    return {
      check: function () {
        if (p.digits) { /* 時刻など：数の並びで比べる（22:40:00 ＝ 22時40分0秒 ＝ ２２：４０：００ ＝ 22時40分。0埋め・全角・空白は問わない） */
          var ok = arr(p.answer).some(function (a) { return YMZ.sameNumbers(inp.value, a); });
          return ok ? { ok: true } : { ok: false, msg: p.wrongMsg || '違うようだ。' };
        }
        var v = norm(inp.value); return v && arr(p.answer).some(function (a) { return norm(a) === v; }) ? { ok: true } : { ok: false, msg: '違うようだ。' };
      },
      summary: function () { return inp.value; }
    };
  }
};


/* ev_all: 手帳の全記録（証拠・証言）から選ぶ。slots=[[いずれか,…],…] を全部満たす。
   n: ちょうど n 個（loose なら min 以上 max 以下）。accept は検証用の例 */
function matchSlots(slots, sel) {
  function go(i, used) {
    if (i === slots.length) return true;
    for (var k = 0; k < slots[i].length; k++) {
      var id = slots[i][k];
      if (sel.indexOf(id) >= 0 && used.indexOf(id) < 0 && go(i + 1, used.concat([id]))) return true;
    }
    return false;
  }
  return go(0, []);
}
YMZ.matchSlots = matchSlots;
/* r5fix U4：選んだ記録を枠に割り当てる（matchSlots と同じ探し方で、どの記録がどの枠かを返す）。合わなければ null */
function assignSlots(slots, sel) {
  function go(i, used) {
    if (i === slots.length) return [];
    for (var k = 0; k < slots[i].length; k++) {
      var id = slots[i][k];
      if (sel.indexOf(id) >= 0 && used.indexOf(id) < 0) { var r = go(i + 1, used.concat([id])); if (r) return [id].concat(r); }
    }
    return null;
  }
  return go(0, []);
}
var CIRC = '①②③④⑤⑥⑦⑧';
/* r5fix U4：問いの画面の「選ぶ物」の一行（build が答えの組から作る）と、枠ごとの役の名（正本の roles）。記録そのものは見せない */
function shapeBox(p, host) {
  if (!p.shape && !p.roles) return;
  var b = el('div', 'pzshape'); b.id = 'pz-shape';
  if (p.shape) b.appendChild(el('p', 'shape', p.shape));
  (p.roles || []).forEach(function (r, i) { b.appendChild(el('p', 'role', CIRC[i] + ' ' + r)); });
  host.appendChild(b);
}
/* r5fix U4：正解の時、選んだ記録を役の名で並べる。[{role, ids}]（添え物は role '添えた記録'） */
function roleRows(p, sel) {
  if (!p.roles) return null;
  var slots = null;
  if (p.alts) p.alts.forEach(function (a) { if (!slots && matchSlots(a.slots, sel)) slots = a.slots; });
  else slots = p.slots || p.roleSlots;
  if (!slots) return null;
  var asg = assignSlots(slots, sel); if (!asg) return null;
  var rows = p.roles.map(function (r, i) { return { role: CIRC[i] + ' ' + r, ids: [asg[i]] }; }), extra = [];
  sel.forEach(function (id) {
    if (asg.indexOf(id) >= 0) return;
    for (var i = 0; i < slots.length; i++) if (slots[i].indexOf(id) >= 0) { rows[i].ids.push(id); return; }
    extra.push(id);
  });
  if (extra.length) rows.push({ role: '添えた記録', ids: extra });
  return rows;
}
YMZ.roleRows = roleRows;
/* r4fix：根拠を選ぶ画面の絞り込み（report4：手帳が200件を超え、型が分かっても選べず、不正解が112回出た）。
   種類・日・場所・人・言葉で絞る。属性は build が記録の字と入る場面だけから作る（謎・答えは見ない）。既定は絞らず、手帳の番号順。
   謎の問いに出る日は、日のボタンの先頭に「問いの日」として出すだけ（並び・既定の選択は変えない）。選んだ記録は、絞っても上にいつも見える */
var KD = ['', '一日目', '二日目', '三日目', '四日目', '五日目'];
function recordList(api, host, onToggle, isSel, p) {
  var recs = api.records(), q = '', fk = '', fd = 0, fp = '', fw = '';
  recs.sort(function (a, b) { return ((SC_recNo(a.id) || 1e9) - (SC_recNo(b.id) || 1e9)); });
  var F = {}; recs.forEach(function (r) { F[r.id] = api.facets(r.id); });
  var qdays = []; String(((p && p.prompt) || '') + ((p && p.title) || '')).replace(/([一二三四五])日目/g, function (m, d) { var n = KD.indexOf(d + '日目'); if (qdays.indexOf(n) < 0) qdays.push(n); return m; });
  var days = []; recs.forEach(function (r) { F[r.id].d.forEach(function (d) { if (days.indexOf(d) < 0) days.push(d); }); }); days.sort();
  days = qdays.filter(function (d) { return days.indexOf(d) >= 0; }).concat(days.filter(function (d) { return qdays.indexOf(d) < 0; }));
  var places = api.places().filter(function (pl) { return recs.some(function (r) { return F[r.id].p.indexOf(pl) >= 0; }); });
  var people = api.people().filter(function (w) { return recs.some(function (r) { return F[r.id].w.indexOf(w) >= 0; }); });
  var bar = el('div', 'fbar'); host.appendChild(bar);
  function chipRow(label, items, cur, set) {
    var r = el('div', 'chips frow'); r.appendChild(el('span', 'flab', label));
    items.forEach(function (it) { var b = el('button', it[0] === cur ? 'sel' : '', it[1]); b.setAttribute('aria-pressed', it[0] === cur); b.dataset.f = label + ':' + it[0]; b.onclick = function () { set(it[0]); draw(true); }; r.appendChild(b); });
    return r;
  }
  function selRow(label, items, cur, set) {
    var r = el('div', 'plrow frow'); r.appendChild(el('span', 'flab', label));
    var s = el('select'); s.setAttribute('aria-label', label + 'で絞る'); s.dataset.f = label;
    [['', 'すべて']].concat(items.map(function (x) { return [x, x]; })).forEach(function (it) { var o = el('option', null, it[1]); o.value = it[0]; if (it[0] === cur) o.selected = true; s.appendChild(o); });
    s.onchange = function () { set(s.value); draw(true); }; r.appendChild(s); return r;
  }
  var inp = el('input', 'txt'); inp.type = 'search'; inp.placeholder = '言葉で探す（記録の字の中から）'; inp.setAttribute('aria-label', '記録を言葉で探す');
  var picked = el('div', 'picked'), status = el('div', 'fstat'), box = el('div', 'opts');
  function label(r) { return YMZ.recLabel(r); }   /* 固定の番号＋手帳と同じ見出し（ヒントも同じ字） */
  function hit(r) {
    var f = F[r.id];
    if (fk && f.k !== fk) return false;
    if (fd && f.d.indexOf(fd) < 0) return false;
    if (fp && f.p.indexOf(fp) < 0) return false;
    if (fw && f.w.indexOf(fw) < 0) return false;
    if (q && label(r).normalize('NFKC').indexOf(q) < 0) return false;
    return true;
  }
  function drawBar() {
    while (bar.firstChild) bar.removeChild(bar.firstChild);
    bar.appendChild(chipRow('種類', [['', 'すべて'], ['e', '証拠・見聞き'], ['t', '証言']], fk, function (v) { fk = v; }));
    bar.appendChild(chipRow('日', [[0, 'すべて']].concat(days.map(function (d) { return [d, KD[d] + (qdays.indexOf(d) >= 0 ? '（問いの日）' : '')]; })), fd, function (v) { fd = v; }));
    bar.appendChild(selRow('場所', places, fp, function (v) { fp = v; }));
    bar.appendChild(selRow('人', people, fw, function (v) { fw = v; }));
    bar.appendChild(inp);
  }
  function draw(full) {
    if (full || !bar.firstChild) drawBar();
    picked.innerHTML = '';
    var sel = recs.filter(function (r) { return isSel(r.id); });
    if (sel.length) {
      picked.appendChild(el('div', 'sec-t', '選んだ記録（タップで外す）'));
      sel.forEach(function (r) { var b = el('button', 'sel pk', label(r)); b.dataset.pick = r.id; b.setAttribute('aria-pressed', 'true'); b.onclick = function () { onToggle(r.id); draw(); }; picked.appendChild(b); });
    }
    box.innerHTML = '';
    var n = 0, any = fk || fd || fp || fw || q;
    [['e', '証拠・見聞き'], ['t', '証言']].forEach(function (g) {
      var rs = recs.filter(function (r) { return r.kind === g[0] && hit(r); });
      if (!rs.length) return;
      box.appendChild(el('div', 'sec-t', g[1] + '（' + rs.length + '）'));
      rs.forEach(function (r) {
        var b = el('button', isSel(r.id) ? 'sel' : '', label(r)); b.dataset.id = r.id; b.setAttribute('aria-pressed', isSel(r.id));
        b.onclick = function () { onToggle(r.id); draw(); };
        box.appendChild(b); n++;
      });
    });
    status.innerHTML = '';
    status.appendChild(el('span', null, '見えている記録 ' + n + ' ／ 手帳 ' + recs.length));
    if (any) { var rb = el('button', 'freset', '絞り込みを外す'); rb.onclick = function () { fk = ''; fd = 0; fp = ''; fw = ''; q = ''; inp.value = ''; draw(true); }; status.appendChild(rb); }
    if (!n) box.appendChild(el('p', 'empty', '当てはまる記録がない。'));
  }
  host.appendChild(picked); host.appendChild(status); host.appendChild(box);
  var composing = false;
  inp.addEventListener('compositionstart', function () { composing = true; });
  inp.addEventListener('compositionend', function () { composing = false; q = inp.value.normalize('NFKC').trim(); draw(false); });
  inp.addEventListener('input', function () { if (composing) return; q = inp.value.normalize('NFKC').trim(); draw(false); });
  inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); inp.blur(); } });
  draw(true);
  return { redraw: function () { draw(false); }, name: function (id) { var r = recs.filter(function (x) { return x.id === id; })[0]; return r ? YMZ.recNo(id) + YMZ.recHead(r.kind, r.name, r.text).slice(0, 18) : id; } };
}
function SC_recNo(id) { var m = /^№(\d+)/.exec(YMZ.recNo(id)); return m ? +m[1] : 0; }
T.ev_all = {
  mount: function (p, host, api) {
    host.classList.add('evall');
    var sel = [], cnt, who = null;
    if (p.who) {
      var wrow = el('div', 'opts whorow'); host.appendChild(el('p', 'sub', p.who.prompt || '名を一つ選ぶ。'));
      p.who.options.forEach(function (nm) {
        var wb = el('button', '', nm); wb.setAttribute('aria-pressed', 'false');
        wb.onclick = function () { who = nm; Array.prototype.forEach.call(wrow.children, function (c) { var on = c === wb; c.className = on ? 'sel' : ''; c.setAttribute('aria-pressed', on); }); };
        wrow.appendChild(wb);
      });
      host.appendChild(wrow);
    }
    shapeBox(p, host);
    cnt = el('div', 'cnt'); host.appendChild(cnt);
    var lo = p.min || p.n, hi = p.max || p.n;
    function upd() { cnt.textContent = '選んだ記録 ' + sel.length + ' / ' + (p.loose ? lo + '個以上・' + hi + '個まで' : p.n + '個'); }   /* r4fix：上限も出す（report4：「8個まで」が選びすぎた時にしか出なかった） */
    var rl = recordList(api, host, function (id) { var i = sel.indexOf(id); if (i >= 0) sel.splice(i, 1); else sel.push(id); upd(); }, function (id) { return sel.indexOf(id) >= 0; }, p);
    upd();
    host.appendChild(el('p', 'sub', '手帳にある全部の記録から選ぶ。種類・日・場所・人・言葉で絞れる。' + (p.loose ? '多いほど、皆が頷く。' : '')));
    return {
      check: function () {
        if (p.who && !who) return { ok: false, msg: '名を一つ選んでください。', nopenalty: true };
        if (sel.length < lo) return { ok: false, msg: '記録を' + lo + '個' + (p.loose ? '以上' : '') + '選んでください。', nopenalty: true };
        if (sel.length > hi) return { ok: false, msg: '選びすぎのようだ。' + hi + '個までにしてみよう。', nopenalty: true };
        var okk;
        if (p.alts) okk = p.alts.some(function (a) { return matchSlots(a.slots, sel); });
        else okk = p.slots ? matchSlots(p.slots, sel) : p.accept.some(function (c) { return c.length === sel.length && c.every(function (x) { return sel.indexOf(x) >= 0; }); });
        if (okk && p.who && who !== p.who.answer) okk = false;
        if (okk) {
          var fl = {};
          (p.alts || []).forEach(function (a) { if (a.flag && matchSlots(a.slots, sel)) fl[a.flag] = true; });
          (p.pickFlags || []).forEach(function (pf) { if (pf[0].some(function (x) { return sel.indexOf(x) >= 0; })) fl[pf[1]] = true; });
          if (Object.keys(fl).length) YMZ.applyReward({ flags: fl });
          return { ok: true };
        }
        if (p.who && who !== p.who.answer && p.who.wrong && p.who.wrong[who]) return { ok: false, msg: p.who.wrong[who] };   /* r5fix U3：名ごとの言い返し（終-8 で三条を選んだ時、外す理由を言う） */
        return { ok: false, msg: p.wrongMsg || '選んだ記録では、答えの裏づけにならないようだ。' };
      },
      summary: function () { return (who ? who + '：' : '') + sel.map(rl.name).join(' ／ '); },
      roleList: function () { var rows = roleRows(p, sel); return rows && rows.map(function (r) { return { role: r.role, recs: r.ids.map(rl.name) }; }); }   /* r5fix U4：正解の画面の役の並び */
    };
  }
};

/* decider: 決め手を一つずつ突きつける。deciders=[{id, slots, text, flag}], bad=[{ids:[..], text}], need 個そろえば成功、strikes 回言い返されたら失敗 */
T.decider = {
  mount: function (p, host, api) {
    host.classList.add('evall');
    var sel = [], got = [], strikes = api.tallyGet ? api.tallyGet('strikes') : 0, log = el('div', 'dlog');   /* 段階C2：言い返された回数は、しおりから読み直しても戻らない */
    api.stat.strikes = Math.max(api.stat.strikes || 0, strikes);
    var cnt = el('div', 'cnt'); host.appendChild(cnt); host.appendChild(log);
    function upd() { cnt.textContent = '決め手 ' + got.length + ' / ' + p.need + '　　言い返された ' + strikes + ' / ' + p.strikes + '　　選んだ記録 ' + sel.length; }
    var rl = recordList(api, host, function (id) { var i = sel.indexOf(id); if (i >= 0) sel.splice(i, 1); else sel.push(id); upd(); }, function (id) { return sel.indexOf(id) >= 0; }, p);
    upd();
    var st = { got: got, state: 'run' };
    function say(t, cls) { var d = el('p', cls || '', t); log.appendChild(d); }
    return {
      noSubmit: false,
      dead: function () { return strikes >= p.strikes; },   /* r5fix U1：言い返しが上限に届いた決め手は、開き直しても失敗のまま */
      check: function () {
        if (!sel.length) return { ok: false, msg: '記録を選んでから突きつけてください。', nopenalty: true };
        var hit = null;
        p.deciders.forEach(function (d) { if (!hit && got.indexOf(d.id) < 0 && matchSlots(d.slots, sel)) hit = d; });
        /* r4fix：「先に出すと数えない（after）」は無くした。罰なしの別の返事が、正しい記録の時だけ出て、ただで探れたため（report4 終-7）。決め手はいつ出しても数える */
        var again = null;
        p.deciders.forEach(function (d) { if (!again && got.indexOf(d.id) >= 0 && matchSlots(d.slots, sel)) again = d; });
        var s2 = sel.slice(); sel.length = 0;
        if (hit) {
          got.push(hit.id); var tx = hit.text; (hit.variants || []).forEach(function (v) { if (v.ids.some(function (x) { return s2.indexOf(x) >= 0; })) tx = v.text; }); say('【決め手】' + tx, 'good');
          if (hit.flag) { var f = {}; f[hit.flag] = true; YMZ.applyReward({ flags: f }); }
          upd(); rl.redraw();
          if (got.length >= p.need) return { ok: true, route: p.winGoto };
          return { ok: false, msg: '決め手が一つ通った。（' + got.length + '/' + p.need + '）続けて突きつける。', nopenalty: true, good: true };
        }
        if (again) { upd(); rl.redraw(); return { ok: false, msg: 'それは、もう突きつけた。別の決め手を。', nopenalty: true }; }
        strikes = api.tallyAdd ? Math.max(strikes + 1, api.tallyAdd('strikes')) : strikes + 1; api.stat.strikes = strikes; api.save(); var bt = null;
        (p.bad || []).forEach(function (b) { if (!bt && b.ids.some(function (x) { return s2.indexOf(x) >= 0; })) bt = b.text; });
        say('【言い返された】' + (bt || p.badText || 'それは、決め手にならないようだ。'), 'bad');   /* 段階A：場面の字（葛城の言い返し）は謎の定義 badText に移した */ upd(); rl.redraw();
        /* r5fix U1：打ち切りは失敗として返す（前は ok:true で「正解！」と解いた扱いになり、3回目の言い返しも結果の画面に消えていた）。行き先は failGoto。印は立てない */
        if (strikes >= p.strikes) { api.stat.decFail = true; api.save(); return { ok: false, fail: true, route: p.failGoto, msg: '【言い返された】' + (bt || p.badText || 'それは、決め手にならないようだ。') + '（言い返された ' + strikes + ' / ' + p.strikes + '）' }; }
        return { ok: false, msg: '言い返された。（' + strikes + '/' + p.strikes + '）別の記録で。', nopenalty: true };
      },
      summary: function () { return '決め手 ' + got.length + ' 個'; }
    };
  }
};

function evCards(api, selected, onToggle, host) {
  var cards = el('div', 'cards'); host.appendChild(cards);
  var own = api.owned();
  if (!own.length) cards.appendChild(el('p', 'empty', '証拠がまだない。'));
  own.forEach(function (e) {
    var b = el('button', 'card'); b.dataset.ev = e.id;
    if (e.img) { var im = el('img'); im.src = e.img; im.alt = ''; b.appendChild(im); }
    b.appendChild(el('b', null, e.name)); b.appendChild(el('small', null, e.text || ''));
    b.onclick = function () { onToggle(e.id); };
    cards.appendChild(b);
  });
  return function () { cards.querySelectorAll('button').forEach(function (b) { b.classList.toggle('sel', selected().indexOf(b.dataset.ev) >= 0); b.setAttribute('aria-pressed', selected().indexOf(b.dataset.ev) >= 0); }); };
}

/* present: accept = [{sentence:int, evidence:[ids]}, ...] */
T.present = {
  mount: function (p, host, api) {
    var sIdx = -1, evs = [], t = p.testimony;
    host.appendChild(el('div', 'sec-t', (t.name || '証言') + '（矛盾している一文をタップ）'));
    var sb = el('div', 'sents'); host.appendChild(sb);
    t.sentences.forEach(function (s, i) {
      var b = el('button', null, s); b.dataset.s = i;
      b.onclick = function () { sIdx = i; sb.querySelectorAll('button').forEach(function (x) { x.classList.toggle('sel', +x.dataset.s === sIdx); }); };
      sb.appendChild(b);
    });
    host.appendChild(el('div', 'sec-t', '突きつける証拠（手帳から選ぶ）'));
    var refresh = evCards(api, function () { return evs; }, function (id) { var i = evs.indexOf(id); if (i >= 0) evs.splice(i, 1); else evs.push(id); refresh(); }, host);
    return {
      check: function () {
        var ok = p.accept.some(function (a) { return a.sentence === sIdx && sameSet(arr(a.evidence), evs); });
        return ok ? { ok: true } : { ok: false, msg: 'その組み合わせでは矛盾を突けない。' };
      },
      summary: function () { return '「' + (t.sentences[sIdx] || '') + '」→ ' + evs.map(function (i) { return (api.owned().filter(function (e) { return e.id === i; })[0] || {}).name; }).join('・'); }
    };
  }
};

/* fill_blanks: text に {0} {1}…、bank 単語、blanks[i].accept=[{word, ev:id|[ids(いずれか)]}] */
T.fill_blanks = {
  mount: function (p, host, api) {
    var n = p.blanks.length, words = [], evs = [], active = 0;
    for (var i = 0; i < n; i++) { words.push(null); evs.push(null); }
    var line = el('p', 'blank-line'); host.appendChild(line);
    var parts = p.text.split(/\{(\d+)\}/);
    var blankEls = [];
    parts.forEach(function (s, k) {
      if (k % 2 === 0) line.appendChild(document.createTextNode(s));
      else { var i = +s, b = el('span', 'blank', '　'); b.setAttribute('role', 'button'); b.dataset.i = i; b.onclick = function () { active = i; draw(); }; blankEls[i] = b; line.appendChild(b); }
    });
    host.appendChild(el('div', 'sec-t', '言葉（空欄をタップして選び、言葉を選ぶ）'));
    var chips = el('div', 'chips'); host.appendChild(chips);
    p.bank.forEach(function (w) { var b = el('button', null, w); b.dataset.w = w; b.onclick = function () { words[active] = w; draw(); }; chips.appendChild(b); });
    host.appendChild(el('div', 'sec-t', 'その言葉を裏付ける証拠'));
    var refresh = evCards(api, function () { return evs[active] ? [evs[active]] : []; }, function (id) { evs[active] = evs[active] === id ? null : id; draw(); }, host);
    function draw() {
      blankEls.forEach(function (b, i) {
        var evn = evs[i] ? (api.owned().filter(function (e) { return e.id === evs[i]; })[0] || {}).name : '';
        b.textContent = (words[i] || '　') + (evn ? '〔' + evn + '〕' : ''); b.classList.toggle('act', i === active);
      });
      chips.querySelectorAll('button').forEach(function (b) { b.classList.toggle('sel', b.dataset.w === words[active]); });
      refresh();
    }
    draw();
    return {
      check: function () {
        for (var i = 0; i < n; i++) if (!words[i] || !evs[i]) return { ok: false, msg: '空欄と証拠を全部選んでください。' };
        var ok = p.blanks.every(function (bl, i) { return bl.accept.some(function (a) { return a.word === words[i] && arr(a.ev).indexOf(evs[i]) >= 0; }); });
        return ok ? { ok: true } : { ok: false, msg: '証拠と合わない所がある。' };
      },
      summary: function () { return words.join('・'); }
    };
  }
};

/* gimmick: hotspots [{x,y,w,h (%), text, weird:bool, id}] need 個の違和感で解決 */
T.gimmick = {
  mount: function (p, host, api) {
    var need = p.need || 3, found = api.stat.found = api.stat.found || [];
    var box = el('div', 'gm'); if (p.image) box.style.backgroundImage = 'url("' + p.image + '")';
    box.setAttribute('role', 'button'); box.setAttribute('aria-label', '画像を調べる');
    var info = el('p', null, '画像をタップして調べる'); var cnt = el('p', 'counter');
    host.appendChild(box); host.appendChild(cnt); host.appendChild(info);
    function drawCount() { cnt.textContent = (p.counterLabel || '違和感') + ' ' + Math.min(found.length, need) + '/' + need; }
    function mark(h) { var m = el('div', 'mark' + (h.weird ? '' : ' n')); m.style.left = (h.x + h.w / 2) + '%'; m.style.top = (h.y + h.h / 2) + '%'; box.appendChild(m); }
    p.hotspots.forEach(function (h) { if (found.indexOf(h.id) >= 0) mark(h); });
    drawCount();
    box.addEventListener('click', function (ev) {
      var r = box.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width * 100, y = (ev.clientY - r.top) / r.height * 100;
      var hit = p.hotspots.filter(function (h) { return x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h; })[0];
      if (!hit) { info.textContent = p.defaultText || '特に変わった所はない。'; return; }
      info.textContent = hit.text;
      if (found.indexOf(hit.id) < 0 && hit.weird) { found.push(hit.id); mark(hit); drawCount(); api.save(); if (found.length >= need) setTimeout(api.solve, 600); }
    });
    return { noSubmit: true, check: function () { return { ok: found.length >= need }; }, summary: function () { return found.length + '個の違和感'; } };
  }
};
})();
