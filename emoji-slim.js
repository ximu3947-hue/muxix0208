/* 表情瘦身：表情图以 base64 存在本地存储里，总量超过约 5MB 时浏览器写不进去，
   页面会退化成“只存文字”，重进后表情全变灰框。这里把大图压小，腾出空间。 */
(function () {
  /* 关键：站点没把 state 挂到 window 上时，旧代码会误判“表情 0 个”并跳过瘦身 */
  function S() {
    try {
      if (window.state) return window.state;
      if (window.__e11StateGet) { var v = window.__e11StateGet(); if (v) return v; }
      if (typeof state !== 'undefined' && state) return state;
    } catch (e) {}
    return null;
  }
  var MAXSIDE = 220;      // 表情显示尺寸不大，220px 足够
  var QUALITY = 0.82;
  var MIN_SIZE = 12000;   // 小于 12KB 的图不动

  function shrink(dataUrl) {
    return new Promise(function (resolve) {
      if (typeof dataUrl !== 'string' || dataUrl.slice(0, 11) !== 'data:image/') return resolve(null);
      if (dataUrl.length < MIN_SIZE) return resolve(null);
      var img = new Image();
      img.onload = function () {
        try {
          var w = img.naturalWidth || img.width;
          var h = img.naturalHeight || img.height;
          if (!w || !h) return resolve(null);
          var scale = Math.min(1, MAXSIDE / Math.max(w, h));
          var cw = Math.max(1, Math.round(w * scale));
          var ch = Math.max(1, Math.round(h * scale));
          var cv = document.createElement('canvas');
          cv.width = cw; cv.height = ch;
          var ctx = cv.getContext('2d');
          ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cw, ch);
          ctx.drawImage(img, 0, 0, cw, ch);
          var out = cv.toDataURL('image/webp', QUALITY);
          if (!out || out.indexOf('data:image/') !== 0) out = cv.toDataURL('image/jpeg', QUALITY);
          resolve(out.length < dataUrl.length * 0.85 ? out : null);
        } catch (e) { resolve(null); }
      };
      img.onerror = function () { resolve(null); };
      try { img.src = dataUrl; } catch (e) { resolve(null); }
    });
  }

  function slimList(list, tag) {
    if (!Array.isArray(list) || !list.length) return Promise.resolve(0);
    var saved = 0, i = 0;
    function next() {
      if (i >= list.length) return Promise.resolve(saved);
      var item = list[i++];
      var src = item && (typeof item === 'string' ? item : item.src || item.url);
      if (!src || String(src).slice(0, 8) === '\u0000bigref:') return next();
      return shrink(src).then(function (small) {
        if (small) {
          var before = src.length;
          if (typeof item === 'string') list[i - 1] = small;
          else if (item.src === src) item.src = small;
          else if (item.url === src) item.url = small;
          saved += before - small.length;
        }
        return next();
      });
    }
    return next();
  }

  function topKeys() {
    var arr = [];
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        var n = (localStorage.getItem(k) || '').length;
        if (n > 100000) arr.push({ k: k, n: n });
      }
    } catch (e) {}
    arr.sort(function (a, b) { return b.n - a.n; });
    return arr.slice(0, 3).map(function (x) { return x.k + ' ' + Math.round(x.n / 1024) + 'KB'; }).join('、');
  }

  function storageKB() {
    var n = 0;
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        n += (k || '').length + (localStorage.getItem(k) || '').length;
      }
    } catch (e) {}
    return Math.round(n / 1024);
  }

  window.__e11SlimEmojis = function (silent) {
    var st = S();
    if (!st) return Promise.resolve(0);
    if (window.__e11Slimming) return Promise.resolve(0);
    window.__e11Slimming = 1;
    var before = storageKB();
    return slimList(st.emojis, 'me')
      .then(function (a) { return slimList(st.partnerEmojis, 'partner').then(function (b) { return a + b; }); })
      .then(function (saved) {
        window.__e11Slimming = 0;
        if (saved > 0) {
          try { save(); } catch (e) {}
          try { if (window.__flushSave) window.__flushSave(true); } catch (e) {}
          try { if (typeof renderEmojis === 'function') renderEmojis(); } catch (e) {}
        }
        var after = storageKB();
        if (!silent) {
          try {
            toast(saved > 0
              ? '已瘦身：省下 ' + Math.round(saved / 1024) + ' KB，占用 ' + before + ' → ' + after + ' KB'
              : '表情已经很小了，不用压缩（占用 ' + after + ' KB）');
          } catch (e) {}
        }
        return saved;
      })
      .catch(function () { window.__e11Slimming = 0; return 0; });
  };


  /* 表情体检 + 修复：从本机备份把失效的表情图找回来 */
  function stats() {
    var out = { me: 0, meBad: 0, p: 0, pBad: 0 };
    function cnt(list, k) {
      (list || []).forEach(function (x) {
        var src = String((typeof x === 'string' ? x : (x && (x.src || x.url))) || '');
        var ok = src.indexOf('data:image') === 0 || src.indexOf('http') === 0 || src.indexOf('blob:') === 0;
        out[k]++;
        if (!ok || (x && x.__missing)) out[k + 'Bad']++;
      });
    }
    var st = S();
    cnt(st && st.emojis, 'me');
    cnt(st && st.partnerEmojis, 'p');
    return out;
  }

  window.__e11EmojiCheck = function () {
    var before = stats();
    var steps = [];
    try { if (typeof __repairEmojiState === 'function') { __repairEmojiState(); steps.push('state'); } } catch (e) {}
    return Promise.resolve()
      .then(function () {
        if (typeof __recoverMediaFromBackups === 'function') {
          return Promise.resolve(__recoverMediaFromBackups()).then(function (n) { steps.push('backup:' + (n || 0)); });
        }
      })
      .catch(function () {})
      .then(function () { return window.__e11SlimEmojis(true); })
      .then(function () {
        try { if (typeof renderEmojis === 'function') renderEmojis(); } catch (e) {}
        try { if (typeof renderAll === 'function') renderAll(); } catch (e) {}
        var after = stats();
        var msg = '表情 ' + after.me + ' 个（失效 ' + after.meBad + '）/ 对方 ' + after.p + ' 个（失效 ' + after.pBad + '）';
        if (after.meBad < before.meBad) msg = '已找回 ' + (before.meBad - after.meBad) + ' 个；' + msg;
        try { toast(msg); } catch (e) {}
        var big = topKeys();
        var tip = document.getElementById('e11-slim-tip');
        if (tip) tip.textContent = msg + '　·　' + (Math.round(storageKB() / 10) / 100).toFixed(2) + ' MB' + (big ? '\n占用最大：' + big : '');
        return msg;
      });
  };

  /* 设置页加一个入口 */
  function injectBtn() {
    var anchor = document.getElementById('e11-oneclick-backup');
    if (!anchor || document.getElementById('e11-slim-btn')) return;
    var b = document.createElement('button');
    b.id = 'e11-slim-btn';
    b.type = 'button';
    b.textContent = '表情瘦身（省空间，防失效）';
    b.style.cssText = 'width:100%;min-height:46px;margin-top:8px;border-radius:14px;border:1px solid #1E88E5;'
      + 'font-size:14.5px;font-weight:700;color:#1E88E5;background:#fff;';
    b.addEventListener('click', function () { window.__e11SlimEmojis(false); });
    var c = document.createElement('button');
    c.id = 'e11-emoji-fix';
    c.type = 'button';
    c.textContent = '表情体检 / 找回失效表情';
    c.style.cssText = 'width:100%;min-height:46px;margin-top:8px;border-radius:14px;border:1px solid #FF9500;'
      + 'font-size:14.5px;font-weight:700;color:#FF9500;background:#fff;';
    c.addEventListener('click', function () { window.__e11EmojiCheck(); });
    var tip = document.createElement('div');
    tip.id = 'e11-slim-tip';
    tip.style.cssText = 'margin-top:6px;font-size:12px;color:#8E8E93;text-align:center;line-height:1.5;';
    anchor.appendChild(b);
    anchor.appendChild(c);
    anchor.appendChild(tip);
    updateTip();
  }

  function updateTip() {
    var tip = document.getElementById('e11-slim-tip');
    if (!tip) return;
    var kb = storageKB();
    var warn = kb > 4000;
    tip.textContent = '当前本地占用 ' + (Math.round(kb / 10) / 100).toFixed(2) + ' MB'
      + (warn ? '　·　接近上限，建议立刻瘦身或备份' : '');
    tip.style.color = warn ? '#FF3B30' : '#8E8E93';
  }

  setInterval(injectBtn, 1500);
  setInterval(updateTip, 4000);

  /* 占用过高时自动瘦身一次，避免写不进去导致表情全丢 */
  var autoTried = false;
  setInterval(function () {
    if (autoTried) return;
    if (storageKB() > 4300 && window.state) {
      autoTried = true;
      window.__e11SlimEmojis(true).then(function () {
        try { toast('本地快满了，已自动压缩表情图片'); } catch (e) {}
      });
    }
  }, 6000);
})();
