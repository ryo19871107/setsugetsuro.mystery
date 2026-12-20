(function () {
  function fail(m) { var b = document.getElementById('t-sub'); if (b) { b.textContent = m; b.classList.add('err'); } console.error(m); }
  // 同梱の字（YmzSerif 400/700）の読み込みを待ってから画面を出す。途中で字幅が変わらないように。
  function fontsReady() {
    var done = function () { document.documentElement.classList.remove('fontwait'); };
    if (!document.fonts || !document.fonts.load) { window.YMZ_FONT = 'unsupported'; done(); return Promise.resolve(); }
    var t = new Promise(function (res) { setTimeout(function () { res('timeout'); }, 10000); });
    var ov = ['Boku', 'Syuku', 'Kaku', 'Kure', 'Kiwi', 'Mai', 'Klee'].map(function (n) { return document.fonts.load('400 1em Ymz' + n, 'あ').catch(function () { return []; }); });   // 写真に重ねる字（失敗しても本文は出す）
    var l = Promise.all([document.fonts.load('400 1em YmzSerif', '雪月楼あ'), document.fonts.load('700 1em YmzSerif', '雪月楼あ')].concat(ov))
      .then(function (r) { return r[0].length && r[1].length ? 'ok' : 'missing'; }, function () { return 'error'; });
    return Promise.race([l, t]).then(function (st) { window.YMZ_FONT = st; if (st !== 'ok') console.warn('font', st); done(); });
  }
  var fp = fontsReady();
  fetch('scenario.json').then(function (r) { if (!r.ok) throw new Error('scenario.json ' + r.status); return r.json(); })
    .then(function (sc) { return fp.then(function () { window.YMZ.init(sc); }); })
    .catch(function (e) { document.documentElement.classList.remove('fontwait'); fail('シナリオを読み込めません: ' + e.message); });
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function (e) { console.warn('sw', e); }); });
  }
})();
