/*!
 * MicroGame SDK v1 — 遊戲與網站之間的唯一接口
 *
 * 遊戲在沙盒 iframe 裡執行，不能直接讀寫網站的 localStorage，
 * 所有分數、成就、存檔都透過這個 SDK 交給網站保存。
 * 單獨打開遊戲頁（不在網站裡）時，SDK 會自動變成不做事的模式，遊戲照常可玩。
 *
 *   MicroGame.ready().then(({ save, best, achievements, player, lang }) => { ... });
 *   MicroGame.lang                 // 'en' 或 'zh'（網站目前的語言；單獨開啟時依瀏覽器語言）
 *   MicroGame.score(123);          // 回報一次成績（網站自己判斷是不是新紀錄）
 *   MicroGame.unlock('first-win'); // 解鎖成就（id 必須寫在 game.json 的 achievements）
 *   MicroGame.save({ level: 3 });  // 存檔（JSON，上限 64KB）
 */
(function () {
  'use strict';
  var inHost = window.parent && window.parent !== window;
  var initData = null;
  var waiting = [];
  var navLang = /^zh\b/i.test(navigator.language || '') ? 'zh' : 'en';
  var currentLang = navLang;
  var EMPTY = { save: null, best: null, achievements: [], player: null, standalone: !inHost, lang: navLang };

  function post(type, payload) {
    if (!inHost) return;
    var msg = { type: type, sdk: 1 };
    for (var k in payload) msg[k] = payload[k];
    try { window.parent.postMessage(msg, '*'); } catch (e) { /* 忽略 */ }
  }

  function settle(data) {
    if (initData) return;
    initData = data;
    waiting.splice(0).forEach(function (fn) { fn(data); });
  }

  window.addEventListener('message', function (e) {
    if (e.source !== window.parent) return;
    var m = e.data;
    if (m && m.type === 'mg:init') {
      if (m.lang === 'en' || m.lang === 'zh') currentLang = m.lang;
      settle({
        lang: currentLang,
        save: m.save == null ? null : m.save,
        best: m.best == null ? null : m.best,
        achievements: m.achievements || [],
        player: m.player || null,
        standalone: false,
      });
    }
  });

  window.MicroGame = {
    version: 1,
    get standalone() { return !inHost; },
    get lang() { return currentLang; },
    /** 小工具：MicroGame.t({ en: 'Tap to start', zh: '點擊開始' }) */
    t: function (v) { return v && typeof v === 'object' ? (v[currentLang] || v.en || v.zh || '') : String(v == null ? '' : v); },

    ready: function () {
      return new Promise(function (resolve) {
        if (initData) return resolve(initData);
        waiting.push(resolve);
        if (!inHost) return settle(EMPTY);
        post('mg:ready', {});
        setTimeout(function () { settle(EMPTY); }, 1500); // 網站沒回應也不要卡住遊戲
      });
    },
    score: function (value) {
      var v = Number(value);
      if (isFinite(v)) post('mg:score', { value: v });
    },
    unlock: function (id) { post('mg:achievement', { id: String(id) }); },
    save: function (data) { post('mg:save', { data: data }); },
  };
})();
