/* 表情抢救：全库扫描 + 自动找回（只增不减，不动聊天文字） */
(function () {
  var BIG = "\0bigref:";
  function ok(src) {
    return typeof src === 'string' && src.slice(0, 8) !== BIG && src.indexOf('blob:') !== 0 &&
      (/^data:image\//i.test(src) || /^https?:\/\//i.test(src));
  }
  function openDb(name) {
    return new Promise(function (res) {
      var done = false;
      try {
        var q = indexedDB.open(name);
        q.onsuccess = function () { if (!done) { done = 1; res(q.result); } };
        q.onerror = function () { if (!done) { done = 1; res(null); } };
        setTimeout(function () { if (!done) { done = 1; res(null); } }, 4000);
      } catch (e) { res(null); }
    });
  }
  function keys(db) {
    return new Promise(function (res) {
      try {
        var tx = db.transaction('kv', 'readonly'), st = tx.objectStore('kv'), out = [];
        var r = st.openKeyCursor();
        r.onsuccess = function (e) { var c = e.target.result; if (c) { out.push(c.key); c.continue(); } else res(out); };
        r.onerror = function () { res(out); };
      } catch (e) { res([]); }
    });
  }
  function get(db, k) {
    return new Promise(function (res) {
      try {
        var tx = db.transaction('kv', 'readonly'), q = tx.objectStore('kv').get(k);
        q.onsuccess = function () { res(q.result); };
        q.onerror = function () { res(undefined); };
      } catch (e) { res(undefined); }
    });
  }

  function statEmojis(list) {
    var n = 0, bad = 0;
    (list || []).forEach(function (e) { n++; if (!ok(e && (e.src || e.url))) bad++; });
    return n + ' 个/失效 ' + bad;
  }

  function collectMsgSrc(st, into) {
    ((st && st.messages) || []).forEach(function (m) {
      if (!m || !m.src) return;
      var v = String(m.src);
      if (!ok(v)) {
        if (v.slice(0, 8) === BIG && m.emojiId) into.refByEmojiId[String(m.emojiId)] = v.slice(8);
        return;
      }
      if (m.emojiId) into.byEmojiId[String(m.emojiId)] = v;
      if (m.id) into.byMsgId[String(m.id)] = v;
    });
  }
  function collectEmojis(st, into) {
    [['me', st && st.emojis], ['partner', st && st.partnerEmojis]].forEach(function (p) {
      (p[1] || []).forEach(function (e) {
        if (!e) return;
        var s = e.src || e.url;
        if (!ok(s)) {
          if (typeof s === 'string' && s.slice(0, 8) === BIG) {
            if (e.id) into.refByEmojiId[String(e.id)] = s.slice(8);
          }
          return;
        }
        if (e.id) into[ 'emoji_' + (e.id) ] = s;
        if (e.name) into['emname_' + (e.name)] = s;
      });
    });
  }

  window.__e11RescueScan = async function (doFix) {
    var names = [];
    try { names = JSON.parse(localStorage.getItem('e11.knownDbNames.v1') || '[]'); } catch (e) {}
    if (window.__e11DbScope) names.push('privateChatDB_v1_' + window.__e11DbScope);
    names.push('privateChatDB_v1');
    names = names.filter(function (v, i, a) { return v && a.indexOf(v) === i; });

    var lines = [], into = { byEmojiId: {}, byMsgId: {}, refByEmojiId: {}, byBigId: {} }, slots = [];
    lines.push('当前页面：' + location.origin + location.pathname);
    function imgCount(v) {
      try { var t = JSON.stringify(v); return (t.match(/data:image\//g) || []).length; } catch (e) { return 0; }
    }
    for (var i = 0; i < names.length; i++) {
      var db = await openDb(names[i]);
      if (!db) { lines.push(names[i] + '：打不开'); continue; }
      var ks = await keys(db);
      var st = await get(db, 'state');
      lines.push(names[i] + '：键 ' + ks.length + ' 个'
        + (st ? '，state 表情 ' + statEmojis(st.emojis) + '／对方 ' + statEmojis(st.partnerEmojis)
          + '，消息 ' + ((st.messages || []).length) : '，无 state'));
      if (st) { collectMsgSrc(st, into); collectEmojis(st, into); }
      var detail = [];
      for (var d = 0; d < ks.length; d++) {
        var dk = ks[d], dv = await get(db, dk);
        var ic = imgCount(dv);
        var sz = 0;
        try { sz = JSON.stringify(dv).length; } catch (e) {}
        if (ic || sz >= 2000) detail.push(dk + (ic ? '（图' + ic + '）' : '') + ' ' + Math.round(sz / 1024) + 'KB');
        if (dv && typeof dv === 'object' && !st && (dv.messages || dv.emojis)) {
          collectMsgSrc(dv, into); collectEmojis(dv, into);
        }
      }
      if (detail.length) lines.push('  ' + detail.join('；'));
      for (var j = 0; j < ks.length; j++) {
        var k = ks[j];
        if (k.indexOf('bk_slot_') === 0 || k === 'bk_preupdate_meta') {
          var b = await get(db, k);
          var bs = b && (b.state || b);
          if (bs && (bs.messages || bs.emojis)) {
            collectMsgSrc(bs, into); collectEmojis(bs, into);
            slots.push(k + '(' + ((bs.messages || []).length) + '条/表情' + statEmojis(bs.emojis) + ')');
          }
        }
        if (k.indexOf('emojiimg:') === 0) {
          var v = await get(db, k);
          if (ok(v)) into.byEmojiId[k.slice(9)] = v;
        }
        if (k.indexOf('bigimg:') === 0) {
          var bv = await get(db, k);
          if (ok(bv)) into.byBigId[k.slice(7)] = bv;
        }
      }
      try { db.close(); } catch (e) {}
    }
    if (slots.length) lines.push('备份槽：' + slots.join('、'));
    lines.push('素材：bigimg 图 ' + Object.keys(into.byBigId).length + ' 张、表情ID ' + Object.keys(into.byEmojiId).length + ' 个');

    var cur = window.state || (typeof state !== 'undefined' ? state : null);
    var fixedEmoji = 0, fixedMsg = 0, fixedList = 0;

    if (cur) {
      // 1) 聊天里失效的表情消息
      (cur.messages || []).forEach(function (m) {
        if (!m || m.type !== 'image') return;
        if (ok(String(m.src || ''))) return;
        var raw = String(m.src || '');
        var c = (m.emojiId && into.byEmojiId[String(m.emojiId)])
          || (raw.slice(0, 8) === BIG && into.byBigId[raw.slice(8)])
          || into.byMsgId[String(m.id)]
          || (m.emojiId && into.refByEmojiId[String(m.emojiId)] && into.byBigId[into.refByEmojiId[String(m.emojiId)]])
          || '';
        if (ok(c)) {
          if (doFix) { m.src = c; delete m.__emojiGone; }
          fixedMsg++;
        }
      });
      // 2) 表情面板
      [['emojis', 'partnerEmojis']].forEach(function (pair) {
        var arr = cur[pair[0]];
        if (!Array.isArray(arr)) return;
        arr.forEach(function (e) {
          if (!e || ok(e.src || e.url)) return;
          var er = String(e.src || e.url || '');
          var c = (e.id && into['emoji_' + e.id])
            || (er.slice(0, 8) === BIG && into.byBigId[er.slice(8)])
            || (e.id && into.refByEmojiId[String(e.id)] && into.byBigId[into.refByEmojiId[String(e.id)]])
            || (e.name && into['emname_' + e.name]) || '';
          if (ok(c)) { if (doFix) e.src = c; fixedList++; }
        });
      });
      if (doFix && (fixedMsg || fixedList)) {
        try { if (typeof save === 'function') save(); } catch (e) {}
        try { if (typeof __flushSave === 'function') __flushSave(true); } catch (e) {}
        setTimeout(function () {
          try { renderChat(true); } catch (e) {}
          try { renderEmojis(); } catch (e) {}
          try { renderAll(); } catch (e) {}
        }, 400);
      }
    }

    var head = (doFix ? '已修好：聊天表情 ' : '可修：聊天表情 ')
      + fixedMsg + ' 条、表情面板 ' + fixedList + ' 个';
    return head + '\n' + lines.join('\n');
  };

  function inject() {
    var anchor = document.getElementById('e11-storage-detail') || document.getElementById('e11-slim-tip');
    if (!anchor || document.getElementById('e11-rescue-btn')) return;
    var b = document.createElement('button');
    b.id = 'e11-rescue-btn';
    b.type = 'button';
    b.textContent = '深度抢救：全库扫描 + 找回表情';
    b.style.cssText = 'width:100%;min-height:46px;margin-top:8px;border-radius:14px;border:1px solid #FF3B30;'
      + 'font-size:14.5px;font-weight:700;color:#FF3B30;background:#fff;';
    b.addEventListener('click', async function () {
      b.disabled = true; b.textContent = '扫描中…';
      var t = '';
      try { t = await window.__e11RescueScan(false); } catch (e) { t = '扫描出错：' + e; }
      var panel = document.getElementById('e11-rescue-out');
      if (panel) panel.textContent = t;
      if (/可修：聊天表情 0 条、表情面板 0 个/.test(t)) {
        b.textContent = '没找到可找回的表情';
      } else if (window.confirm(t + '\n\n点“确定”立即修好（只补图片，不动文字）')) {
        var r = '';
        try { r = await window.__e11RescueScan(true); } catch (e) { r = '修复出错：' + e; }
        if (panel) panel.textContent = r;
        b.textContent = '已修复，正在刷新…';
        setTimeout(function () { location.reload(); }, 1200);
      } else {
        b.disabled = false; b.textContent = '深度抢救：全库扫描 + 找回表情';
      }
    });
    anchor.appendChild(b);
    var d = document.createElement('div');
    d.id = 'e11-rescue-out';
    d.style.cssText = 'margin-top:6px;font-size:10.5px;line-height:1.45;color:#8E8E93;white-space:pre-wrap;';
    anchor.appendChild(d);
  }
  setInterval(inject, 1600);
})();
