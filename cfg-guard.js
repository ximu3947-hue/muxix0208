/* 语音配置守护：镜像备份 + 自动补回 + 文字备份/恢复 */
(function () {
  var KEY = 'e11.apiCfg';
  var MIRROR = 'e11.apiCfg.mirror.v2';
  var CRIT = ['mmKey', 'ttsVoice', 'ttsProvider', 'voiceProb', 'ttsOn'];
  var dbbuf = null;

  function readRaw(k) {
    try { return localStorage.getItem(k) || ''; } catch (e) { return ''; }
  }
  function parse(s) { try { return JSON.parse(s || '{}') || {}; } catch (e) { return {}; } }
  function main() { return parse(readRaw(KEY)); }

  function score(o) {
    if (!o) return 0;
    var n = 0;
    CRIT.forEach(function (k) { if (o[k]) n++; });
    return n;
  }

  /* ---- IndexedDB 兜底（跟聊天数据放在同一套存储里） ---- */
  function openDB(cb) {
    if (dbbuf) return cb(dbbuf);
    try {
      var r = indexedDB.open('e11-cfg-guard', 1);
      r.onupgradeneeded = function () { try { r.result.createObjectStore('kv'); } catch (e) {} };
      r.onsuccess = function () { dbbuf = r.result; cb(dbbuf); };
      r.onerror = function () { cb(null); };
    } catch (e) { cb(null); }
  }
  function dbPut(obj) {
    openDB(function (db) {
      if (!db) return;
      try { db.transaction('kv', 'readwrite').objectStore('kv').put(obj, 'cfg'); } catch (e) {}
    });
  }
  function dbGet(cb) {
    openDB(function (db) {
      if (!db) return cb(null);
      try {
        var q = db.transaction('kv', 'readonly').objectStore('kv').get('cfg');
        q.onsuccess = function () { cb(q.result || null); };
        q.onerror = function () { cb(null); };
      } catch (e) { cb(null); }
    });
  }

  /* ---- 持续镜像 ---- */
  var lastSnap = '';
  function tick() {
    var m = main();
    var s = JSON.stringify(m);
    if (s === lastSnap) return;
    lastSnap = s;
    if (score(m) >= 2) {
      try { localStorage.setItem(MIRROR, s); } catch (e) {}
      dbPut(m);
    }
  }

  /* ---- 启动自愈：关键项没了就用备份补 ---- */
  function healed(src) {
    var m = main();
    if (!src || score(src) <= score(m)) return false;
    var merged = {};
    Object.keys(src).forEach(function (k) { merged[k] = src[k]; });
    Object.keys(m).forEach(function (k) { if (m[k] !== '' && m[k] !== null && m[k] !== undefined) merged[k] = m[k]; });
    CRIT.forEach(function (k) { if (src[k]) merged[k] = src[k]; });
    try { localStorage.setItem(KEY, JSON.stringify(merged)); } catch (e) { return false; }
    return true;
  }

  function heal() {
    var m = main();
    if (score(m) >= 2) return;
    var fromLocal = parse(readRaw(MIRROR));
    if (healed(fromLocal)) return bounce();
    dbGet(function (d) { if (healed(d)) bounce(); });
  }
  function bounce() {
    var now = Date.now();
    var last = 0;
    try { last = Number(sessionStorage.getItem('e11.cfgGuard.at') || 0); } catch (e) {}
    if (now - last < 20000) return;
    try { sessionStorage.setItem('e11.cfgGuard.at', String(now)); } catch (e) {}
    try { if (typeof toast === 'function') toast('语音配置已自动恢复'); } catch (e) {}
    setTimeout(function () { try { location.reload(); } catch (e) {} }, 1000);
  }

  /* ---- 文字备份 / 恢复：一个底部弹层 ---- */
  function copyText(t) {
    try {
      var ta = document.createElement('textarea');
      ta.value = t;
      ta.style.cssText = 'position:fixed;left:-9999px;top:0;';
      document.body.appendChild(ta);
      ta.select();
      ta.setSelectionRange(0, t.length);
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) {}
      ta.remove();
      if (ok) return true;
    } catch (e) {}
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(t);
        return true;
      }
    } catch (e) {}
    return false;
  }

  function panel(mode) {
    var old = document.getElementById('e11-cfg-panel');
    if (old) old.remove();
    var m = main();
    var text = mode === 'backup' ? JSON.stringify(m) : '';

    var mask = document.createElement('div');
    mask.id = 'e11-cfg-panel';
    mask.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.42);z-index:99999;display:flex;align-items:flex-end;';
    mask.innerHTML =
      '<div style="width:100%;max-height:80vh;background:#fff;border-radius:18px 18px 0 0;padding:18px 20px 26px;overflow:auto;box-sizing:border-box;">' +
      '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">' +
      '<div style="font-size:16px;font-weight:700;">' + (mode === 'backup' ? '备份语音配置' : '从文字恢复配置') + '</div>' +
      '<button id="e11-cfg-close" style="border:none;background:#F2F2F7;color:#007AFF;border-radius:999px;padding:6px 14px;font-size:13px;">关闭</button>' +
      '</div>' +
      '<div style="font-size:12px;color:#8E8E93;line-height:1.6;margin-bottom:8px;">' +
      (mode === 'backup'
        ? '下面这串字符里包含你的密钥和音色。复制它，粘到微信文件传输助手或备忘录里存着。以后哪天配置又丢了，就用「从文字恢复配置」粘回来。'
        : '把之前存下来的那串字符整个粘到下面，点应用。') +
      '</div>' +
      '<textarea id="e11-cfg-text" ' + (mode === 'backup' ? 'readonly' : '') +
      ' style="width:100%;box-sizing:border-box;height:150px;font-size:12px;line-height:1.5;padding:10px;border:1px solid #E5E5EA;border-radius:10px;word-break:break-all;">' +
      (mode === 'backup' ? text.replace(/&/g, '&amp;').replace(/</g, '&lt;') : '') +
      '</textarea>' +
      '<button id="e11-cfg-act" style="width:100%;min-height:46px;margin-top:10px;border:none;border-radius:12px;background:#007AFF;color:#fff;font-size:15px;font-weight:600;">' +
      (mode === 'backup' ? '全选并复制' : '应用并刷新') + '</button>' +
      '<div id="e11-cfg-msg" style="font-size:12px;color:#34C759;margin-top:8px;text-align:center;"></div>' +
      '</div>';
    document.body.appendChild(mask);

    var ta = mask.querySelector('#e11-cfg-text');
    var msg = mask.querySelector('#e11-cfg-msg');
    mask.addEventListener('click', function (e) { if (e.target === mask) mask.remove(); });
    mask.querySelector('#e11-cfg-close').addEventListener('click', function () { mask.remove(); });

    mask.querySelector('#e11-cfg-act').addEventListener('click', function () {
      if (mode === 'backup') {
        var ok = copyText(text);
        ta.focus();
        ta.select();
        msg.textContent = ok ? '✓ 已复制，去粘到备忘录里存好' : '长按上面的框 → 全选 → 复制';
        return;
      }
      var raw = String(ta.value || '').trim();
      if (!raw) { msg.style.color = '#FF3B30'; msg.textContent = '先粘一段内容进来'; return; }
      var obj = parse(raw);
      if (!obj || typeof obj !== 'object' || !Object.keys(obj).length) {
        msg.style.color = '#FF3B30'; msg.textContent = '这串内容看不懂，重新复制一遍';
        return;
      }
      var cur = main();
      Object.keys(obj).forEach(function (k) { cur[k] = obj[k]; });
      try { localStorage.setItem(KEY, JSON.stringify(cur)); } catch (e) {}
      try { localStorage.setItem(MIRROR, JSON.stringify(cur)); } catch (e) {}
      dbPut(cur);
      msg.style.color = '#34C759';
      msg.textContent = '✓ 已写入，正在刷新…';
      setTimeout(function () { try { location.reload(); } catch (e) {} }, 800);
    });
  }

  /* ---- 设置页“通用”里加两行 ---- */
  function mkRow(label, sub, onClick) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'ios-row';
    b.style.cssText = 'display:flex;align-items:center;width:100%;background:transparent;border:none;padding:14px 16px;text-align:left;';
    b.innerHTML = '<span class="ios-row-label" style="flex:1;font-size:15px;">' + label +
      (sub ? '<span style="display:block;font-size:11px;color:#8E8E93;margin-top:2px;">' + sub + '</span>' : '') +
      '</span><span class="ios-chev">›</span>';
    b.addEventListener('click', onClick);
    return b;
  }

  function injectUI() {
    if (document.getElementById('e11-cfg-row')) return;
    var anchor = document.querySelector('[data-ios-val="general"]');
    if (!anchor) return;
    var list = anchor.closest('.ios-list') || anchor.parentNode;
    if (!list) return;
    var wrap = document.createElement('div');
    wrap.id = 'e11-cfg-row';
    wrap.style.cssText = 'margin-top:10px;background:#fff;border-radius:12px;overflow:hidden;';
    wrap.appendChild(mkRow('备份语音配置', '把密钥和音色存成一段文字，丢了能贴回来', function () { panel('backup'); }));
    var line = document.createElement('div');
    line.style.cssText = 'height:1px;background:#F2F2F7;margin-left:16px;';
    wrap.appendChild(line);
    wrap.appendChild(mkRow('从文字恢复配置', '把之前备份的那段文字粘回来', function () { panel('restore'); }));
    list.parentNode.insertBefore(wrap, list.nextSibling);
  }

  setTimeout(heal, 2600);
  setTimeout(function () { tick(); injectUI(); }, 1200);
  setInterval(tick, 2000);
  setInterval(injectUI, 1500);
})();
