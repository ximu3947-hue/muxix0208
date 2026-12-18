/* 存储体检：找出占满本地存储的键，并清理可再生的缓存 */
(function () {
  var PROTECT = /^(e11\.(lockPwd|pwPass|settings|themeMode|names|forceLock|skipGate|knownDbNames|cloud|auth\.bak|exit)|__theme|uiPrefs|wnsLoggedIn|wnsSid|__pwForce)/;
  /* 明确“可再生产”的大缓存：页面会自己重建，删了不丢内容 */
  /* 可再生的镜像/备份副本：主数据都在 IndexedDB，删了页面会自己重建 */
  var REGEN = /(Bak|bak|Dup|Snapshot|__emergency)|^(privateChat|privateChat__|__e11ImportUpload|e11\.liteState|liteState|callSave|cp2EmojiLib|e11\.bootBg|e11\.exit|e11\.chatlog|e11\.appearance|e11\._starfall_|bigPending)/;

  function sizeOf(k) {
    try { var v = localStorage.getItem(k); return v ? v.length : 0; } catch (e) { return 0; }
  }

  function all() {
    var out = [];
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (!k) continue;
        out.push({ k: k, n: sizeOf(k) });
      }
    } catch (e) {}
    return out.sort(function (a, b) { return b.n - a.n; });
  }

  window.__e11StorageList = function () {
    return all().slice(0, 12).map(function (x) {
      var kb = x.n / 1024;
      return x.k + '  ' + (kb >= 1024 ? (kb / 1024).toFixed(2) + ' MB' : Math.round(kb) + ' KB');
    }).join('\n');
  };

  window.__e11StorageClean = function (really) {
    var list = all();
    var total = 0, removed = [];
    list.forEach(function (x) {
      if (x.n < 120000) return;          // 只处理 200KB 以上的大块
      if (PROTECT.test(x.k)) return;
      if (!REGEN.test(x.k)) return;
      if (really) {
        try { localStorage.removeItem(x.k); } catch (e) {}
      }
      total += x.n;
      removed.push(x.k);
    });
    if (really && total > 0) {
      try { if (typeof save === 'function') save(); } catch (e) {}
    }
    return (really ? '已清理 ' : '可清理 ') + removed.length + ' 项，约 '
      + (total / 1048576).toFixed(2) + ' MB' + (removed.length ? '\n' + removed.join('\n') : '');
  };

  function inject() {
    var anchor = document.getElementById('e11-slim-tip');
    if (!anchor || document.getElementById('e11-storage-btn')) return;
    var b = document.createElement('button');
    b.id = 'e11-storage-btn';
    b.type = 'button';
    b.textContent = '存储体检 / 清理可再生的缓存';
    b.style.cssText = 'width:100%;min-height:46px;margin-top:8px;border-radius:14px;border:1px solid #7C4DFF;'
      + 'font-size:14.5px;font-weight:700;color:#7C4DFF;background:#fff;';
    b.addEventListener('click', function () {
      var c = window.confirm(window.__e11StorageClean(false) + '\n\n点“确定”立即清理（不会删聊天和表情，只删可再生的临时缓存）');
      if (c) {
        var r = window.__e11StorageClean(true);
        try { toast(r.split('\n')[0]); } catch (e) {}
        setTimeout(function () { location.reload(); }, 800);
      }
    });
    anchor.appendChild(b);
    var d = document.createElement('div');
    d.id = 'e11-storage-detail';
    d.style.cssText = 'margin-top:6px;font-size:11px;line-height:1.5;color:#8E8E93;white-space:pre-wrap;text-align:left;';
    anchor.appendChild(d);
    setTimeout(function () { try { d.textContent = window.__e11StorageList(); } catch (e) {} }, 300);
  }

  setInterval(inject, 1600);
})();
