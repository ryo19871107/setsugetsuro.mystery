/* 雪月楼の殺人 オープニング（タイトルシークエンス）
   絵コンテ：opening/storyboard.md（88秒）。画は img/opening/op01..op10.jpg（無ければ暗い仮の絵）。
   音は全部 Web Audio で合成（風・床の軋み・鈴・低い持続音・最後の一撃）。歌は使わない。
   使い方：YMZOpening.play({ mute: false, onDone: fn }) */
(function () {
'use strict';
var DUR = 88;
var TEST_SEC = 6, TEST_GAIN = 1.4;   /* U12a：音量の試しの長さと大きさ（大きさは本編の持続する所に合わせた。data/r5fix_progress.md U12a） */

/* ---------- カット（画） ---------- */
// a,b: 表示区間（秒） fi,fo: フェード秒 s0→s1: 寄り ox,oy: 寄る中心 fb: 既存画像での代用 ph: 仮の絵
var SHOTS = [
  { k: 'op01', a: 7, b: 16.9, fi: 1.4, fo: 1.2, s0: 1.0, s1: 1.10, ox: 50, oy: 62,
    ph: 'radial-gradient(ellipse 42% 18% at 50% 62%,rgba(214,206,190,.55),rgba(214,206,190,0) 70%),radial-gradient(ellipse 60% 30% at 50% 70%,rgba(40,48,66,.9),rgba(0,0,0,0) 80%),linear-gradient(#2b2f38,#15171c 55%,#0b0c0f)' },
  { k: 'op02', a: 16, b: 27.9, fi: 1.6, fo: 1.0, s0: 1.0, s1: 1.12, ox: 50, oy: 63,
    ph: 'radial-gradient(circle at 50% 63%,rgba(255,170,90,.9) 0,rgba(255,150,70,.35) 1.8%,rgba(255,140,60,0) 7%),linear-gradient(transparent 52%,rgba(10,12,16,.95) 52.5%,rgba(10,12,16,.95) 70%,transparent 70.5%),linear-gradient(170deg,#3b4352,#1b2029 45%,#0e1015 60%,#2a2f39 72%,#3a404a)' },
  { k: 'op03', a: 27, b: 36.9, fi: 1.0, fo: 1.0, s0: 1.0, s1: 1.06, ox: 50, oy: 40, fb: 'img/bg_chouba.jpg',
    ph: 'radial-gradient(circle at 50% 34%,rgba(200,170,110,.5) 0,rgba(200,170,110,.2) 12%,rgba(0,0,0,0) 26%),linear-gradient(90deg,transparent 47%,rgba(190,150,80,.35) 49%,rgba(190,150,80,.35) 51%,transparent 53%),linear-gradient(#2a2017,#17110c 60%,#0c0907)' },
  { k: 'op04', a: 36, b: 45, fi: 0.9, fo: 0.7, s0: 1.0, s1: 1.10, ox: 50, oy: 52,
    ph: 'radial-gradient(ellipse 5% 11% at 23% 54%,#b69a72,rgba(0,0,0,0) 100%),radial-gradient(ellipse 5% 11% at 41% 54%,#b69a72,rgba(0,0,0,0) 100%),radial-gradient(ellipse 5% 11% at 59% 54%,#b69a72,rgba(0,0,0,0) 100%),radial-gradient(ellipse 5% 11% at 77% 54%,#b69a72,rgba(0,0,0,0) 100%),linear-gradient(transparent 64%,#3a2a1c 64.5%,#1d140d 67%,transparent 68%),radial-gradient(ellipse at 50% 40%,#3a2b1e,#120c08 70%)' },
  { k: 'op05', a: 45, b: 56.05, fi: 0.8, fo: 0.25, s0: 1.0, s1: 1.15, ox: 50, oy: 38, bob: 1, fb: 'img/bg_rouka.jpg',
    ph: 'radial-gradient(circle at 50% 36%,rgba(255,200,130,.95) 0,rgba(255,180,110,.35) 1.2%,rgba(255,160,90,0) 6%),linear-gradient(90deg,#08070a 0,#16120e 30%,#211912 47%,#211912 53%,#16120e 70%,#08070a 100%),linear-gradient(#0a0807,#18120d 60%,#2a1f15)' },
  { k: 'op06', a: 56.0, b: 56.6, fi: 0.05, fo: 0.05, s0: 1.02, s1: 1.06, ox: 50, oy: 50,
    ph: 'linear-gradient(90deg,#2b241c 0,#3a3127 46%,#020202 47%,#000 52%,#3a3127 53%,#2b241c 100%)' },
  { k: 'op07', a: 56.9, b: 57.5, fi: 0.05, fo: 0.05, s0: 1.02, s1: 1.06, ox: 50, oy: 50,
    ph: 'radial-gradient(ellipse 14% 6% at 52% 50%,rgba(190,160,140,.75),rgba(0,0,0,0) 100%),radial-gradient(circle at 46% 50%,#6d5a3c 0,#6d5a3c 4%,rgba(0,0,0,0) 4.5%),linear-gradient(90deg,#1a1611,#2a231a 60%,#110e0a)' },
  { k: 'op08', a: 57.8, b: 58.6, fi: 0.05, fo: 0.1, s0: 1.02, s1: 1.07, ox: 50, oy: 50,
    ph: 'linear-gradient(90deg,transparent 49%,#5b4a36 49.5%,#5b4a36 51%,transparent 51.5%),linear-gradient(#0c0f15 0,#141a24 52%,#9aa6b8 53%,#56606e 100%)' },
  { k: 'op09', a: 59, b: 68, fi: 1.6, fo: 1.2, s0: 1.04, s1: 1.14, ox: 50, oy: 52,
    ph: 'radial-gradient(ellipse 5% 11% at 23% 54%,#b69a72,rgba(0,0,0,0) 100%),radial-gradient(ellipse 5% 11% at 41% 54%,#b69a72,rgba(0,0,0,0) 100%),radial-gradient(ellipse 5% 11% at 77% 54%,#b69a72,rgba(0,0,0,0) 100%),linear-gradient(transparent 64%,#3a2a1c 64.5%,#1d140d 67%,transparent 68%),radial-gradient(ellipse at 50% 40%,#3a2b1e,#120c08 70%)' },
  { k: 'op10', a: 75.5, b: 88, fi: 2.6, fo: 2.0, s0: 1.10, s1: 1.0, ox: 50, oy: 30, max: 0.9,
    ph: 'linear-gradient(176deg,rgba(0,0,0,0) 0,rgba(0,0,0,0) 17%,#06080c 17.6%,#06080c 21%,rgba(6,8,12,0) 34%),radial-gradient(ellipse 80% 40% at 50% 12%,rgba(150,170,200,.35),rgba(0,0,0,0) 70%),linear-gradient(#1c2433 0,#0a0e16 40%,#070a10 70%,#121a28)' }
];

/* ---------- 小道具 ---------- */
function cl(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
function ss(x) { x = cl(x); return x * x * (3 - 2 * x); }
function env(t, a, b, fi, fo) { return cl((t - a) / fi) * cl((b - t) / fo); }
function E(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }

/* ---------- 音（Web Audio 合成） ---------- */
function Sound() {
  var AC = window.AudioContext || window.webkitAudioContext;
  var ctx = new AC(), me = this;
  this.ctx = ctx;
  var sr = ctx.sampleRate;
  var master = ctx.createGain(); master.gain.value = 0.9;
  var comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14; comp.knee.value = 8; comp.ratio.value = 6; comp.attack.value = 0.004; comp.release.value = 0.25;
  master.connect(comp); comp.connect(ctx.destination);
  this.master = master;
  // 残響（減衰するノイズのインパルス応答）
  function ir(sec, decay) {
    var n = Math.floor(sr * sec), b = ctx.createBuffer(2, n, sr);
    for (var c = 0; c < 2; c++) { var d = b.getChannelData(c); for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, decay); }
    return b;
  }
  var rev = ctx.createConvolver(); rev.buffer = ir(5.5, 2.6);
  var revIn = ctx.createGain(); revIn.gain.value = 1; revIn.connect(rev); rev.connect(master);
  var noise = ctx.createBuffer(1, sr * 4, sr); (function () { var d = noise.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; })();
  var T0 = 0;
  function T(t) { return T0 + t; }
  function out(node, dry, wet) {
    var g = ctx.createGain(); g.gain.value = dry; node.connect(g); g.connect(master);
    if (wet) { var w = ctx.createGain(); w.gain.value = wet; node.connect(w); w.connect(revIn); }
  }
  function pts(param, list) { // [[t, v, 'set'|'lin'|'exp']]
    list.forEach(function (p) {
      var t = T(p[0]), v = p[1];
      if (p[2] === 'set') param.setValueAtTime(v, t);
      else if (p[2] === 'exp') param.exponentialRampToValueAtTime(Math.max(v, 0.0001), t);
      else param.linearRampToValueAtTime(v, t);
    });
  }
  function noiseSrc(at, dur) { var s = ctx.createBufferSource(); s.buffer = noise; s.loop = true; s.start(T(at), Math.random() * 3); if (dur) s.stop(T(at + dur)); return s; }

  /* 風：帯域を揺らしたノイズ二層 */
  function wind() {
    var s = noiseSrc(0, DUR + 1);
    var bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 520; bp.Q.value = 0.8;
    var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600;
    var g = ctx.createGain(); g.gain.value = 0;
    var l1 = ctx.createOscillator(); l1.frequency.value = 0.11; var l1g = ctx.createGain(); l1g.gain.value = 260; l1.connect(l1g); l1g.connect(bp.frequency);
    var l2 = ctx.createOscillator(); l2.frequency.value = 0.37; var l2g = ctx.createGain(); l2g.gain.value = 110; l2.connect(l2g); l2g.connect(bp.frequency);
    l1.start(T(0)); l2.start(T(0)); l1.stop(T(DUR + 1)); l2.stop(T(DUR + 1));
    s.connect(bp); bp.connect(lp); lp.connect(g); out(g, 1, 0.15);
    // 口笛のような細い鳴り
    var s2 = noiseSrc(0, DUR + 1), bp2 = ctx.createBiquadFilter(); bp2.type = 'bandpass'; bp2.frequency.value = 1350; bp2.Q.value = 14;
    var l3 = ctx.createOscillator(); l3.frequency.value = 0.07; var l3g = ctx.createGain(); l3g.gain.value = 380; l3.connect(l3g); l3g.connect(bp2.frequency); l3.start(T(0)); l3.stop(T(DUR + 1));
    var g2 = ctx.createGain(); g2.gain.value = 0; s2.connect(bp2); bp2.connect(g2); out(g2, 1, 0.3);
    var W = [[0, 0, 'set'], [2, 0, 'set'], [5, 0.16], [12, 0.24], [18, 0.36], [20, 0.62], [23, 0.32], [26.5, 0.26], [28, 0.1], [45, 0.07], [56, 0.09], [68, 0.16], [73.45, 0.34], [73.5, 0, 'set'],
      [75.5, 0, 'set'], [75.55, 0.75], [79, 0.28], [85, 0.16], [88, 0]];
    pts(g.gain, W);
    pts(g2.gain, [[0, 0, 'set'], [8, 0, 'set'], [18, 0.05], [20, 0.12], [26, 0.04], [28, 0.0], [68, 0], [73.45, 0.06], [73.5, 0, 'set'], [75.5, 0, 'set'], [76, 0.1], [82, 0.03], [88, 0]]);
    pts(lp.frequency, [[0, 2600, 'set'], [26.5, 2600, 'set'], [28, 650], [73, 900], [75.5, 3200, 'set'], [82, 1800]]);
  }

  /* 低い持続音：うなる二つのサイン＋底の音＋後半の不協和 */
  function drone() {
    var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 380; lp.Q.value = 1.2;
    var g = ctx.createGain(); g.gain.value = 0; lp.connect(g); out(g, 1, 0.25);
    [[55, 'sine', 1], [55.7, 'sine', 0.9], [41.2, 'sine', 0.8], [110.3, 'triangle', 0.18]].forEach(function (o) {
      var osc = ctx.createOscillator(); osc.type = o[1]; osc.frequency.value = o[0];
      var og = ctx.createGain(); og.gain.value = o[2]; osc.connect(og); og.connect(lp); osc.start(T(6.5)); osc.stop(T(73.6));
    });
    pts(g.gain, [[0, 0, 'set'], [7, 0, 'set'], [10, 0.11], [27, 0.12], [43.5, 0.13], [44.5, 0.17], [56, 0.18], [59, 0.2], [68, 0.22], [73.45, 0.4], [73.5, 0, 'lin']]);
    pts(lp.frequency, [[0, 380, 'set'], [68, 380, 'set'], [73.4, 1500]]);
    // 43.5 秒から一段深い底
    var sub = ctx.createOscillator(); sub.frequency.value = 36.7; var sg = ctx.createGain(); sg.gain.value = 0; sub.connect(sg); sg.connect(lp);
    sub.start(T(43)); sub.stop(T(73.6)); pts(sg.gain, [[43.5, 0, 'set'], [46, 0.9], [73.45, 1.1], [73.5, 0]]);
    // 後半の不協和（三全音）
    var dis = ctx.createGain(); dis.gain.value = 0; var dlp = ctx.createBiquadFilter(); dlp.type = 'lowpass'; dlp.frequency.value = 600;
    dis.connect(dlp); out(dlp, 1, 0.4);
    [77.8, 155.6, 233.1].forEach(function (f, i) { var o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = (i - 1) * 9; o.connect(dis); o.start(T(56)); o.stop(T(73.6)); });
    pts(dis.gain, [[56, 0, 'set'], [59, 0.012], [68, 0.02], [73.45, 0.075], [73.5, 0]]);
    pts(dlp.frequency, [[56, 400, 'set'], [73.4, 2400]]);
  }

  /* 振り子 */
  function tick(at, hi) {
    var s = noiseSrc(at, 0.05), bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = hi ? 2600 : 1900; bp.Q.value = 5;
    var g = ctx.createGain(); g.gain.setValueAtTime(0, T(at)); g.gain.linearRampToValueAtTime(0.5, T(at + 0.002)); g.gain.exponentialRampToValueAtTime(0.0001, T(at + 0.045));
    s.connect(bp); bp.connect(g); out(g, 1, 0.22);
    var o = ctx.createOscillator(); o.frequency.value = hi ? 1180 : 940; var og = ctx.createGain();
    og.gain.setValueAtTime(0, T(at)); og.gain.linearRampToValueAtTime(0.06, T(at + 0.003)); og.gain.exponentialRampToValueAtTime(0.0001, T(at + 0.09));
    o.connect(og); out(og, 1, 0.1); o.start(T(at)); o.stop(T(at + 0.1));
  }

  /* 紙の擦れ */
  function paper(at) {
    var n = Math.floor(sr * 0.8), b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0), a = 0;
    for (var i = 0; i < n; i++) { if (Math.random() < 0.002) a = Math.random(); a *= 0.9985; d[i] = (Math.random() * 2 - 1) * a * Math.sin(Math.PI * i / n); }
    var s = ctx.createBufferSource(); s.buffer = b; var hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1400;
    var g = ctx.createGain(); g.gain.value = 0.32; s.connect(hp); hp.connect(g); out(g, 1, 0.12); s.start(T(at));
  }

  /* 床の軋み：不規則な摩擦の打点列を木の共鳴で鳴らす */
  function creak(at, vol, dur, cut, far) {
    var n = Math.floor(sr * dur), b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0);
    var p = 0, i = 0;
    while (i < n) {
      var x = i / n, rate = 38 + 90 * Math.sin(Math.PI * Math.min(1, x * 1.3)) + Math.random() * 18;
      var amp = Math.sin(Math.PI * x) * (0.6 + Math.random() * 0.4);
      for (var k = 0; k < 40 && i + k < n; k++) d[i + k] += amp * Math.exp(-k / 6) * (k % 2 ? -1 : 1);
      i += Math.floor(sr / rate);
    }
    var s = ctx.createBufferSource(); s.buffer = b; var g = ctx.createGain(); g.gain.value = 0;
    [[430, 14, 1], [960, 11, 0.7], [1720, 9, 0.35], [260, 8, 0.6]].forEach(function (r) {
      var f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = r[0] * (0.95 + Math.random() * 0.1); f.Q.value = r[1];
      var fg = ctx.createGain(); fg.gain.value = r[2]; s.connect(f); f.connect(fg); fg.connect(g);
    });
    var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = far ? 900 : 4000; g.connect(lp); out(lp, 1, far ? 0.7 : 0.3);
    g.gain.setValueAtTime(0, T(at)); g.gain.linearRampToValueAtTime(vol, T(at + 0.05));
    if (cut) { g.gain.setValueAtTime(vol, T(at + cut)); g.gain.linearRampToValueAtTime(0, T(at + cut + 0.012)); }
    else g.gain.setValueAtTime(vol, T(at + dur - 0.05));
    s.start(T(at)); s.stop(T(at + dur));
  }

  /* 鈴：非整数倍の倍音、玉が転がる数打 */
  function suzu(at, vol, wet) {
    var hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 900;
    var g = ctx.createGain(); g.gain.value = vol; hp.connect(g); out(g, 1, wet);
    var f0 = 2250 * (0.98 + Math.random() * 0.04);
    [0, 0.075, 0.16, 0.27, 0.41].forEach(function (dt, j) {
      var sv = Math.pow(0.62, j);
      [[1, 1, 1.7], [1.51, 0.55, 1.2], [2.27, 0.38, 0.85], [2.95, 0.22, 0.55], [3.76, 0.14, 0.4]].forEach(function (p) {
        var o = ctx.createOscillator(); o.frequency.value = f0 * p[0] * (1 + (Math.random() - 0.5) * 0.004);
        var og = ctx.createGain(); var t = T(at + dt);
        og.gain.setValueAtTime(0, t); og.gain.linearRampToValueAtTime(p[1] * sv * 0.18, t + 0.003); og.gain.exponentialRampToValueAtTime(0.0001, t + p[2]);
        o.connect(og); og.connect(hp); o.start(t); o.stop(t + p[2] + 0.05);
      });
    });
  }

  /* 豆電球のジッという音 */
  function buzz(at, dur, vol) {
    var o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 100;
    var bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2200; bp.Q.value = 2;
    var g = ctx.createGain(); g.gain.setValueAtTime(0, T(at)); g.gain.linearRampToValueAtTime(vol, T(at + 0.01)); g.gain.setValueAtTime(vol, T(at + dur - 0.01)); g.gain.linearRampToValueAtTime(0, T(at + dur));
    o.connect(bp); bp.connect(g); out(g, 1, 0.1); o.start(T(at)); o.stop(T(at + dur + 0.02));
    var s = noiseSrc(at, dur), hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 3000;
    var ng = ctx.createGain(); ng.gain.setValueAtTime(vol * 0.8, T(at)); ng.gain.exponentialRampToValueAtTime(0.0001, T(at + dur)); s.connect(hp); hp.connect(ng); out(ng, 1, 0);
  }

  /* 鼓動 */
  function thump(at, vol) {
    [[0, 1], [0.27, 0.55]].forEach(function (p) {
      var t = T(at + p[0]), o = ctx.createOscillator(); o.frequency.setValueAtTime(72, t); o.frequency.exponentialRampToValueAtTime(36, t + 0.14);
      var g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * p[1], t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
      o.connect(g); out(g, 1, 0.15); o.start(t); o.stop(t + 0.35);
    });
  }

  /* 最後の一撃：低い衝撃＋割れる音＋梵鐘の長い残響 */
  function hit(at) {
    var t = T(at);
    var o = ctx.createOscillator(); o.frequency.setValueAtTime(62, t); o.frequency.exponentialRampToValueAtTime(24, t + 2.6);
    var g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1.0, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + 4);
    o.connect(g); out(g, 1, 0.3); o.start(t); o.stop(t + 4.1);
    var s = noiseSrc(at, 1.2), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(5000, t); lp.frequency.exponentialRampToValueAtTime(180, t + 0.6);
    var ng = ctx.createGain(); ng.gain.setValueAtTime(0.9, t); ng.gain.exponentialRampToValueAtTime(0.0001, t + 1.1); s.connect(lp); lp.connect(ng); out(ng, 1, 0.6);
    var bell = ctx.createGain(); bell.gain.value = 0.5; out(bell, 1, 0.55);
    var f0 = 104;
    [[0.5, 0.5, 11], [1, 1, 9], [1.183, 0.6, 7.5], [1.506, 0.5, 6], [2.0, 0.42, 5], [2.51, 0.3, 4], [2.97, 0.22, 3], [4.08, 0.12, 2], [5.4, 0.07, 1.3]].forEach(function (p) {
      [0, 1].forEach(function (k) {
        var b = ctx.createOscillator(); b.frequency.value = f0 * p[0] * (k ? 1.0035 : 1);
        var bg = ctx.createGain(); bg.gain.setValueAtTime(0, t); bg.gain.linearRampToValueAtTime(p[1] * 0.16, t + 0.01); bg.gain.exponentialRampToValueAtTime(0.0001, t + p[2]);
        b.connect(bg); bg.connect(bell); b.start(t); b.stop(t + p[2] + 0.1);
      });
    });
  }

  this.start = function () {
    T0 = ctx.currentTime + 0.12;
    wind(); drone(); paper(9.0);
    suzu(24.5, 0.55, 0.9);
    for (var x = 27.5, n = 0; x <= 41.01; x += 1.0, n++) tick(x, n % 2 === 0);
    creak(47.0, 0.10, 0.9, 0, true); creak(49.2, 0.22, 0.8, 0, true); creak(51.0, 0.45, 0.85, 0, false); creak(52.4, 0.6, 0.9, 0.24, false);
    buzz(53.6, 0.4, 0.035); buzz(54.0, 0.12, 0.09); buzz(54.4, 0.15, 0.09); buzz(54.75, 0.06, 0.12);
    thump(56.0, 0.55); thump(56.9, 0.6); thump(57.8, 0.65);
    thump(60.0, 0.5); thump(61.2, 0.45); thump(62.6, 0.42); thump(64.2, 0.38);
    hit(75.5); suzu(82.0, 0.22, 1.0);
    pts(master.gain, [[0, 0.9, 'set'], [86, 0.9, 'set'], [88, 0]]);
    return T0;
  };
  /* U12a：始める前の音量の試し。本編の風と同じ作り（帯域を揺らしたノイズ）を、本編の前半の持続する大きさ（RMS 約 -14dBFS。本編は前半 -13、後半 -10、一撃の山 -1.2dBFS）で数秒だけ鳴らす */
  var testG = null, testEnd = 0;
  this.testing = function () { return !!testG && ctx.state === 'running' && ctx.currentTime < testEnd; };
  this.test = function (sec) {
    me.endTest(0.05);
    var t = ctx.currentTime + 0.05, s = ctx.createBufferSource(); s.buffer = noise; s.loop = true;
    var bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 520; bp.Q.value = 0.8;
    var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600;
    var l1 = ctx.createOscillator(); l1.frequency.value = 0.37; var l1g = ctx.createGain(); l1g.gain.value = 200; l1.connect(l1g); l1g.connect(bp.frequency);
    var g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(TEST_GAIN, t + 0.8); g.gain.setValueAtTime(TEST_GAIN, t + sec - 1.0); g.gain.linearRampToValueAtTime(0, t + sec);
    s.connect(bp); bp.connect(lp); lp.connect(g); out(g, 1, 0.15);
    s.start(t, Math.random() * 3); s.stop(t + sec + 0.1); l1.start(t); l1.stop(t + sec + 0.1);
    testG = g; testEnd = t + sec;
    return t + sec;
  };
  this.endTest = function (fade) {
    if (!testG) return; var g = testG, n = ctx.currentTime; testG = null;
    try { g.gain.cancelScheduledValues(n); g.gain.setValueAtTime(g.gain.value, n); g.gain.linearRampToValueAtTime(0, n + (fade || 0.3)); } catch (e) {}
  };
  this.time = function () { return ctx.currentTime - T0; };
  this.stop = function () {
    try { master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setValueAtTime(master.gain.value, ctx.currentTime); master.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.25); } catch (e) {}
    setTimeout(function () { try { ctx.close(); } catch (e) {} }, 450);
  };
  // iOS：無音を一度鳴らして解錠
  try { var sb = ctx.createBuffer(1, 1, sr), src = ctx.createBufferSource(); src.buffer = sb; src.connect(ctx.destination); src.start(0); } catch (e) {}
  if (ctx.resume) ctx.resume();
  me.ok = true;
}

/* ---------- 雪（canvas 粒子） ---------- */
function Snow(cv) {
  var g = cv.getContext('2d'), W = 0, H = 0, dpr = 1, P = [];
  var spr = document.createElement('canvas'); spr.width = spr.height = 32;
  (function () { var s = spr.getContext('2d'), gr = s.createRadialGradient(16, 16, 0, 16, 16, 16);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(240,244,250,.75)'); gr.addColorStop(1, 'rgba(230,236,245,0)'); s.fillStyle = gr; s.fillRect(0, 0, 32, 32); })();
  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1); W = cv.clientWidth; H = cv.clientHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    var want = Math.round(Math.min(220, W * H / 2000));
    while (P.length < want) P.push(mk(true)); P.length = want;
  }
  function mk(any) {
    var z = Math.random();
    return { x: Math.random() * (W + 80) - 40, y: any ? Math.random() * H : -10, z: z, r: 1 + z * z * 5.5, v: 18 + z * 70, ph: Math.random() * 6.28, sw: 8 + Math.random() * 22 };
  }
  this.resize = resize; resize();
  this.draw = function (dt, alpha, speed, windX, time) {
    g.clearRect(0, 0, W, H);
    if (alpha <= 0.01) return;
    for (var i = 0; i < P.length; i++) {
      var p = P[i];
      p.y += p.v * speed * dt; p.x += (windX * (0.4 + p.z) + Math.sin(time * 0.9 + p.ph) * p.sw * 0.25) * dt;
      if (p.y > H + 12 || p.x < -60 || p.x > W + 60) { var q = mk(false); if (windX > 60) { q.x = -20; q.y = Math.random() * H; } P[i] = q; continue; }
      g.globalAlpha = alpha * (0.25 + p.z * 0.7);
      var r = p.r; g.drawImage(spr, p.x - r, p.y - r, r * 2, r * 2);
    }
    g.globalAlpha = 1;
  };
}

/* ---------- 本体 ---------- */
var O = window.YMZOpening = { playing: false };

O.play = function (opt) {
  opt = opt || {};
  var host = document.getElementById('app') || document.body;
  var root = E('div'); root.id = 'op';
  var stage = E('div', 'op-stage'); root.appendChild(stage);
  var layers = SHOTS.map(function (s) {
    var d = E('div', 'op-shot'); d.style.backgroundImage = s.ph; d.style.transformOrigin = s.ox + '% ' + s.oy + '%'; stage.appendChild(d);
    var im = new Image();
    im.onload = function () { d.style.backgroundImage = 'url("' + im.src + '")'; d.classList.remove('fb'); s.real = true; };
    im.onerror = function () { if (s.fb && !s.triedFb) { s.triedFb = true; var f = new Image(); f.onload = function () { if (!s.real) { d.style.backgroundImage = 'url("' + s.fb + '")'; d.classList.add('fb'); } }; f.src = s.fb; } };
    im.src = 'img/opening/' + s.k + '.jpg';
    return d;
  });
  var dim = E('div', 'op-dim'); stage.appendChild(dim);
  var cv = E('canvas'); stage.appendChild(cv);
  var flash = E('div', 'op-flash'); stage.appendChild(flash);
  var grain = E('div', 'op-grain'); stage.appendChild(grain);
  grain.style.backgroundImage = 'url(' + grainURL() + ')';
  stage.appendChild(E('div', 'op-vig'));
  var tEra = E('div', 'op-txt t-era', '昭和六十三年　冬'); stage.appendChild(tEra);
  var tInv = E('div', 'op-txt t-inv', '雪月楼より'.split('').map(function (c) { return '<span>' + c + '</span>'; }).join('')); stage.appendChild(tInv);
  var invCh = tInv.querySelectorAll('span');
  var tKo = E('div', 'op-txt t-kokeshi', 'ひと晩に、ひとつ。'); stage.appendChild(tKo);
  var tL1 = E('div', 'op-txt t-l1', '誰かが、殺される。'); stage.appendChild(tL1);
  var tL2 = E('div', 'op-txt t-l2', 'その準備は、もう始まっている。'); stage.appendChild(tL2);
  var title = E('div', 'op-title', '雪月楼の殺人'); stage.appendChild(title);
  /* U12a：音を出す時は、始める前に一言と音量の試し（風の音を数秒）。「始める」でだけ本編へ進む（音量を合わせる間の指で始まらない）。音を消している時は前のまま */
  var startEl = opt.mute ? E('div', 'op-start', '<b>タップして始める</b>')
    : E('div', 'op-start op-vol', '<div class="op-vmsg"><b>音が出ます。イヤホン推奨</b><p>いま、風の音を鳴らしています。<br>本体の音量ボタンで、聞きやすい大きさに<br>合わせてから始めてください。</p></div>' +
        '<button type="button" class="op-go">始める</button><button type="button" class="op-again">もう一度鳴らす</button>');
  root.appendChild(startEl);
  var skipBtn = E('button', 'op-skip', 'スキップ'); skipBtn.type = 'button'; root.appendChild(skipBtn);
  var hint = E('div', 'op-hint', '長押しでも飛ばせます'); root.appendChild(hint);
  var ring = E('div', 'op-ring', '<svg width="64" height="64" viewBox="0 0 64 64"><circle class="bg" cx="32" cy="32" r="26"/><circle class="fg" cx="32" cy="32" r="26" stroke-dasharray="163.4" stroke-dashoffset="163.4"/></svg>');
  root.appendChild(ring); var ringFg = ring.querySelector('.fg');
  host.appendChild(root);

  var snow = new Snow(cv);
  var snd = null, started = false, done = false, raf = 0, last = 0, t0perf = 0, seekT = null;
  var cache = {};
  function set(el, key, val) { var id = key; if (el.__c === undefined) el.__c = {}; if (el.__c[id] === val) return; el.__c[id] = val; if (key === 'opacity') el.style.opacity = val; else if (key === 'transform') el.style.transform = val; else if (key === 'visibility') el.style.visibility = val; }
  function now() {
    if (seekT != null) return seekT;
    if (snd && snd.ok && snd.ctx.state === 'running') return snd.time();
    return (performance.now() - t0perf) / 1000;
  }

  function frame(ts) {
    raf = requestAnimationFrame(frame);
    var dt = last ? Math.min(0.05, (ts - last) / 1000) : 0.016; last = ts;
    var t = started ? now() : -1;
    render(t, dt);
    if (started && t >= DUR && seekT == null) finish();
  }

  function render(t, dt) {
    // 画
    for (var i = 0; i < SHOTS.length; i++) {
      var s = SHOTS[i], L = layers[i];
      var a = t < 0 ? 0 : env(t, s.a, s.b, s.fi, s.fo) * (s.max || 1);
      if (a <= 0.001) { set(L, 'visibility', 'hidden'); continue; }
      set(L, 'visibility', 'visible');
      var p = ss((t - s.a) / (s.b - s.a)), sc = s.s0 + (s.s1 - s.s0) * p, by = s.bob ? Math.sin(t * 3.4) * 2.2 : 0;
      set(L, 'opacity', a.toFixed(3));
      set(L, 'transform', 'translate3d(0,' + by.toFixed(2) + 'px,0) scale(' + sc.toFixed(4) + ')');
    }
    // 暗さ（廊下の豆電球の明滅と消灯／全体のかすかな揺らぎ）
    var d = 0;
    if (t >= 53.95 && t < 54.08) d = 0.72; else if (t >= 54.38 && t < 54.55) d = 0.82; else if (t >= 54.75 && t < 56.05) d = 0.55 + 0.4 * ss((t - 54.75) / 0.2);
    else if (t > 7 && t < 73.5) d = 0.05 + 0.05 * Math.sin(t * 1.7) * Math.sin(t * 0.63);
    set(dim, 'opacity', d.toFixed(3));
    // 雪
    var sa = 0, sp = 1, wx = 14;
    if (t >= 1.5 && t < 73.5) sa = ss((t - 1.5) / 2.5);
    if (t >= 16 && t < 27) { wx = 14 + 40 * Math.max(0, 1 - Math.abs(t - 20) / 3); sp = 1.15; }
    if (t >= 27 && t < 59) { sa *= 0.55; sp = 0.8; }
    if (t >= 59 && t < 68) sa *= 0.7;
    if (t >= 68 && t < 73.5) { sp = 1 + 0.9 * ss((t - 68) / 5.5); wx = 14 + 30 * ss((t - 68) / 5.5); }
    if (t >= 75.5) { var k = t - 75.5; sa = Math.min(1, 0.4 + k); wx = 14 + 260 * Math.exp(-k * 1.1); sp = 1 + 2.2 * Math.exp(-k * 0.9); }
    if (t >= 86) sa *= cl((88 - t) / 2);
    snow.draw(seekT != null ? 0 : dt, sa, sp, wx, t);
    // 粒状感
    set(grain, 'transform', 'translate3d(' + ((Math.random() * 160) | 0) + 'px,' + ((Math.random() * 160) | 0) + 'px,0)');
    // 文字
    set(tEra, 'opacity', '0'); // 序章1行目と重なるため出さない
    var invOut = t < 0 ? 0 : cl((16 - t) / 1.0);
    for (var c = 0; c < invCh.length; c++) set(invCh[c], 'opacity', (cl((t - 10 - c * 0.42) / 0.6) * invOut).toFixed(3));
    set(tKo, 'opacity', (t < 0 ? 0 : env(t, 63, 67.4, 1.2, 1.0)).toFixed(3));
    var jit = (Math.random() < 0.12) ? (Math.random() - 0.5) * 1.6 : 0;
    set(tL1, 'opacity', (t < 0 ? 0 : env(t, 68.5, 73.4, 1.0, 0.6)).toFixed(3));
    set(tL1, 'transform', 'translate3d(' + jit.toFixed(2) + 'px,0,0)');
    set(tL2, 'opacity', (t < 0 ? 0 : env(t, 70.5, 73.4, 1.0, 0.6)).toFixed(3));
    // 題字と一撃
    var ta = 0, tsc = 1, shake = '';
    if (t >= 75.5) {
      var h = t - 75.5; ta = cl(h / 0.04) * cl((88 - t) / 2); tsc = 1 + 0.08 * Math.pow(1 - cl(h / 0.25), 3) + 0.035 * ss((h - 0.25) / 12);
      if (h < 0.45) { var m = (1 - h / 0.45) * 7; shake = 'translate3d(' + ((Math.random() - 0.5) * m).toFixed(1) + 'px,' + ((Math.random() - 0.5) * m).toFixed(1) + 'px,0)'; }
    }
    set(title, 'opacity', ta.toFixed(3)); set(title, 'transform', 'scale(' + tsc.toFixed(4) + ')');
    set(flash, 'opacity', (t >= 75.5 && t < 75.9 ? 0.32 * (1 - (t - 75.5) / 0.4) : 0).toFixed(3));
    set(stage, 'transform', shake || 'none');
  }

  function begin() {
    if (started || done) return;
    started = true;
    if (!opt.mute) { try { if (!snd) snd = new Sound(); snd.endTest(0.3); snd.start(); } catch (e) { console.warn('opening audio', e); snd = null; } }
    t0perf = performance.now();
    startEl.style.transition = 'opacity .4s'; startEl.style.opacity = '0'; setTimeout(function () { startEl.remove(); }, 450);
    hint.classList.add('on'); setTimeout(function () { hint.classList.remove('on'); }, 4000);
  }
  function finish() {
    if (done) return; done = true; O.playing = false;
    if (snd) snd.stop();
    cancelAnimationFrame(raf); removeEventListener('resize', snow.resize);
    if (opt.onDone) try { opt.onDone(); } catch (e) { console.error(e); }
    root.classList.add('out'); setTimeout(function () { root.remove(); }, 750);
  }
  O.skip = finish;
  O.seek = function (t) { if (!started) begin(); seekT = t; if (t != null) render(t, 0); };  // 検証用（その時刻で止める）
  O.time = function () { return started ? now() : -1; };
  O.testing = function () { return !!(snd && snd.testing && snd.testing()); };   // 検証用（音量の試しが鳴っているか）

  // 操作：タップで開始／スキップボタン／長押しで飛ばす
  var press = null, swallow = false;
  if (opt.mute) startEl.addEventListener('click', function (e) { e.stopPropagation(); if (swallow) { swallow = false; return; } begin(); });
  else {
    startEl.addEventListener('click', function (e) { e.stopPropagation(); });
    startEl.querySelector('.op-go').addEventListener('click', function (e) { e.stopPropagation(); if (swallow) { swallow = false; return; } begin(); });
    startEl.querySelector('.op-again').addEventListener('click', function (e) { e.stopPropagation(); if (snd) { if (snd.ctx.resume) snd.ctx.resume(); snd.test(TEST_SEC); } });
    // 「はじめから」を押した指の続きで鳴らす（Chrome は一度触れたページなら AudioContext を鳴らせる）
    try { snd = new Sound(); snd.test(TEST_SEC); } catch (e) { console.warn('opening audio test', e); snd = null; }
  }
  skipBtn.addEventListener('click', function (e) { e.stopPropagation(); finish(); });
  skipBtn.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
  root.addEventListener('pointerdown', function (e) {
    if (done) return;
    var r = root.getBoundingClientRect();
    press = { t: performance.now(), id: e.pointerId };
    ring.style.left = (e.clientX - r.left) + 'px'; ring.style.top = (e.clientY - r.top) + 'px';
    (function step() {
      if (!press || done) return;
      var k = (performance.now() - press.t) / 800;
      if (k > 0.15) ring.classList.add('on');
      ringFg.setAttribute('stroke-dashoffset', (163.4 * (1 - cl(k))).toFixed(1));
      if (k >= 1) { press = null; ring.classList.remove('on'); swallow = true; eatNextClick(); finish(); return; }
      requestAnimationFrame(step);
    })();
  });
  function endPress() { press = null; ring.classList.remove('on'); }
  root.addEventListener('pointerup', endPress); root.addEventListener('pointercancel', endPress); root.addEventListener('pointerleave', endPress);
  root.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  function eatNextClick() { // 長押しの指を離した時のクリックが下のゲーム画面に届かないように
    var h = function (e) { e.stopPropagation(); e.preventDefault(); document.removeEventListener('click', h, true); };
    document.addEventListener('click', h, true); setTimeout(function () { document.removeEventListener('click', h, true); }, 600);
  }
  addEventListener('resize', snow.resize);
  O.playing = true;
  raf = requestAnimationFrame(frame);
};

function grainURL() {
  var c = document.createElement('canvas'); c.width = c.height = 160; var g = c.getContext('2d'), im = g.createImageData(160, 160);
  for (var i = 0; i < im.data.length; i += 4) { var v = (Math.random() * 255) | 0; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; }
  g.putImageData(im, 0, 0); return c.toDataURL('image/png');
}
})();
