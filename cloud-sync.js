/* 云备份：把整站数据（含表情原图）存进你自己的 GitHub 私有仓库 */
(function () {
  var CFG_KEY = 'e11.cloud.v1', LAST_KEY = 'e11.cloud.last.v1';
  var FILE = 'e11-backup.json';

  function S() {
    try {
      if (window.state) return window.state;
      if (window.__e11StateGet) { var v = window.__e11StateGet(); if (v) return v; }
      if (typeof state !== 'undefined' && state) return state;
    } catch (e) {}
    return null;
  }
  function cfg() { try { return JSON.parse(localStorage.getItem(CFG_KEY) || 'null') || {}; } catch (e) { return {}; } }
  function saveCfg(c) { try { localStorage.setItem(CFG_KEY, JSON.stringify(c)); } catch (e) {} }

  function b64enc(str) {
    var bytes = new TextEncoder().encode(str);
    var bin = '', CH = 0x8000;
    for (var i = 0; i < bytes.length; i += CH) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
    return btoa(bin);
  }
  function b64dec(s) {
    var bin = atob(String(s).replace(/\s/g, ''));
    var u = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(u);
  }

  function openDb(n) {
    return new Promise(function (r) {
      var done = false;
      try {
        var q = indexedDB.open(n);
        q.onsuccess = function () { if (!done) { done = 1; r(q.result); } };
        q.onerror = function () { if (!done) { done = 1; r(null); } };
        setTimeout(function () { if (!done) { done = 1; r(null); } }, 5000);
      } catch (e) { r(null); }
    });
  }
  /* 把 IndexedDB 里所有图片取出来（bigimg: / emojiimg:） */
  async function dumpImages() {
    var out = {};
    var names = [];
    try { names = JSON.parse(localStorage.getItem('e11.knownDbNames.v1') || '[]'); } catch (e) {}
    if (window.__e11DbScope) names.push('privateChatDB_v1_' + window.__e11DbScope);
    names.push('privateChatDB_v1');
    names = names.filter(function (v, i, a) { return v && a.indexOf(v) === i; });
    for (var i = 0; i < names.length; i++) {
      var db = await openDb(names[i]);
      if (!db) continue;
      try {
        var ks = await new Promise(function (res) {
          try {
            var o = [];
            var q = db.transaction('kv', 'readonly').objectStore('kv').openKeyCursor();
            q.onsuccess = function (e) { var c = e.target.result; if (c) { o.push(c.key); c.continue(); } else res(o); };
            q.onerror = function () { res(o); };
          } catch (e) { res([]); }
        });
        for (var j = 0; j < ks.length; j++) {
          var k = ks[j];
          if (!/^(bigimg:|emojiimg:)/.test(k)) continue;
          var v = await new Promise(function (res) {
            try {
              var q2 = db.transaction('kv', 'readonly').objectStore('kv').get(k);
              q2.onsuccess = function () { res(q2.result); };
              q2.onerror = function () { res(undefined); };
            } catch (e) { res(undefined); }
          });
          if (typeof v === 'string' && v.indexOf('data:image/') === 0) out[k] = v;
        }
      } catch (e) {}
      try { db.close(); } catch (e) {}
    }
    return out;
  }

  var BIG = '\u0000bigref:';
  function resolveRefs(o, imgs) {
    if (typeof o === 'string') {
      if (o.slice(0, 8) === BIG) {
        var v = imgs['bigimg:' + o.slice(8)];
        return v || o;
      }
      return o;
    }
    if (Array.isArray(o)) { for (var i = 0; i < o.length; i++) o[i] = resolveRefs(o[i], imgs); return o; }
    if (o && typeof o === 'object') {
      for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) o[k] = resolveRefs(o[k], imgs);
      return o;
    }
    return o;
  }

  async function buildBackup() {
    var st = S();
    if (!st) throw new Error('数据还没加载好，稍等几秒再试');
    var imgs = await dumpImages();
    var clone;
    try { clone = JSON.parse(JSON.stringify(st)); } catch (e) { throw new Error('数据太大，浏览器整理不动'); }
    resolveRefs(clone, imgs);
    return { app: 'privateChat', version: 4, full: true, exportedAt: new Date().toISOString(), state: clone, idb: imgs };
  }

  function gh(c) {
    var h = { 'Accept': 'application/vnd.github+json', 'Authorization': 'Bearer ' + c.token };
    return h;
  }
  function api(c, p) {
    return 'https://api.github.com/repos/' + c.repo + '/' + p;
  }

  window.__e11CloudTest = async function () {
    var c = cfg();
    if (!c.repo || !c.token) throw new Error('还没填仓库和令牌');
    var r = await fetch('https://api.github.com/repos/' + c.repo, { headers: gh(c) });
    if (r.status === 401) throw new Error('令牌无效或已过期');
    if (r.status === 404) throw new Error('仓库找不到（名字写错，或令牌没给它权限）');
    if (!r.ok) throw new Error('连接失败 ' + r.status);
    var j = await r.json();
    return (j.private ? '私有仓库' : '公开仓库（不建议）') + '：' + j.full_name;
  };

  window.__e11CloudPush = async function (opts) {
    opts = opts || {};
    var c = cfg();
    if (!c.repo || !c.token) throw new Error('还没填仓库和令牌');
    var payload = await buildBackup();
    var text = JSON.stringify(payload);
    var path = 'contents/' + FILE;
    var sha = null, remoteSize = 0;
    var g = await fetch(api(c, path), { headers: gh(c) });
    if (g.ok) { try { var gj = await g.json(); sha = gj.sha; remoteSize = gj.size || 0; } catch (e) {} }
    /* 防呆：绝不允许用「明显更少」的本机数据把云端覆盖掉。
       之前自动备份在数据没加载完时把 18.88MB 的云端冲成了 0.01MB，这里堵死。 */
    var localCount = ((payload.state && payload.state.messages) || []).length;
    if (!opts.force && remoteSize > 100000) {
      if (localCount === 0) throw new Error('已拦下：本机现在没有聊天记录，不会覆盖云端的 ' + (remoteSize / 1048576).toFixed(1) + 'MB 备份');
      if (text.length < remoteSize * 0.5) throw new Error('已拦下：本机这次只有 ' + (text.length / 1048576).toFixed(1) + 'MB，比云端的 ' + (remoteSize / 1048576).toFixed(1) + 'MB 少了一大半，不会覆盖');
    }
    var body = { message: '备份 ' + new Date().toLocaleString('zh-CN'), content: b64enc(text) };
    if (sha) body.sha = sha;
    var r = await fetch(api(c, path), { method: 'PUT', headers: gh(c), body: JSON.stringify(body) });
    if (!r.ok) {
      var t = '';
      try { t = (await r.text()).slice(0, 160); } catch (e) {}
      throw new Error('上传失败 ' + r.status + ' ' + t);
    }
    var meta = { at: Date.now(), bytes: text.length };
    try { localStorage.setItem(LAST_KEY, JSON.stringify(meta)); } catch (e) {}
    updateUI();
    return '已上传到云：' + (Math.round(text.length / 1024 / 102.4) / 10) + ' MB';
  };

  window.__e11CloudPull = async function (silent) {
    var c = cfg();
    if (!c.repo || !c.token) throw new Error('还没填仓库和令牌');
    var g = await fetch(api(c, 'contents/' + FILE), { headers: gh(c) });
    if (g.status === 404) throw new Error('云端还没有备份，先上传一次');
    if (!g.ok) throw new Error('读取失败 ' + g.status);
    var meta = await g.json();
    var b = await fetch(api(c, 'git/blobs/' + meta.sha), { headers: gh(c) });
    if (!b.ok) throw new Error('下载失败 ' + b.status);
    var bj = await b.json();
    var text = b64dec(bj.content);
    var obj = JSON.parse(text);
    var when = obj.exportedAt ? new Date(obj.exportedAt).toLocaleString('zh-CN') : '未知时间';
    if (!silent) {
      if (!window.confirm('云端备份时间：' + when + '\n\n恢复会用云端数据覆盖本机现在的数据。\n建议先点「全量导出全部数据」留个底。\n\n确定恢复？')) return '已取消';
    }
    if (typeof window.__importBackupText !== 'function') throw new Error('导入功能不可用');
    await window.__importBackupText(text);
    return '已开始从云端恢复，页面会自动重开';
  };

  function updateUI() {
    var el = document.getElementById('e11-cloud-status');
    if (!el) return;
    var c = cfg();
    var last = {};
    try { last = JSON.parse(localStorage.getItem(LAST_KEY) || 'null') || {}; } catch (e) {}
    if (!c.repo || !c.token) {
      el.textContent = '还没有连接云端';
      el.style.color = '#8E8E93';
      return;
    }
    var t = last.at ? new Date(last.at) : null;
    var d = t ? Math.floor((Date.now() - t.getTime()) / 86400000) : -1;
    el.textContent = (t ? (d <= 0 ? '今天已备份' : d + ' 天前备份过') : '连上了，还没上传')
      + '　·　' + c.repo;
    el.style.color = (d >= 3) ? '#FF3B30' : '#8E8E93';
  }

  function inject() {
    var anchor = document.getElementById('e11-rescue-out') || document.getElementById('e11-slim-tip');
    if (!anchor || document.getElementById('e11-cloud-box')) return;
    var c = cfg();
    var box = document.createElement('div');
    box.id = 'e11-cloud-box';
    box.style.cssText = 'margin-top:14px;padding:12px;border:1px dashed #C7C7CC;border-radius:14px;text-align:left;';
    box.innerHTML =
      '<div style="font-size:13.5px;font-weight:700;margin-bottom:8px;">云备份（GitHub 私有仓库）</div>'
      + '<input id="e11-cloud-repo" placeholder="用户名/e11-backup" style="width:100%;box-sizing:border-box;padding:9px 10px;border:1px solid #E5E5EA;border-radius:10px;font-size:13px;margin-bottom:6px;">'
      + '<input id="e11-cloud-token" type="password" placeholder="粘贴 github_pat_ 开头的令牌" style="width:100%;box-sizing:border-box;padding:9px 10px;border:1px solid #E5E5EA;border-radius:10px;font-size:13px;margin-bottom:8px;">'
      + '<button id="e11-cloud-save" style="width:100%;min-height:40px;border-radius:10px;border:1px solid #8E8E93;background:#fff;font-size:13.5px;font-weight:600;margin-bottom:6px;">保存并测试连接</button>'
      + '<button id="e11-cloud-push" style="width:100%;min-height:44px;border-radius:10px;border:0;background:#34C759;color:#fff;font-size:14.5px;font-weight:700;margin-bottom:6px;">立即上传到云</button>'
      + '<button id="e11-cloud-pull" style="width:100%;min-height:44px;border-radius:10px;border:0;background:#007AFF;color:#fff;font-size:14.5px;font-weight:700;">从云恢复</button>'
      + '<label style="display:flex;align-items:center;gap:8px;margin-top:10px;font-size:12.5px;color:#3C3C43;">'
      + '<input id="e11-cloud-auto" type="checkbox" style="width:18px;height:18px;">每天自动备份一次</label>'
      + '<div id="e11-cloud-status" style="margin-top:8px;font-size:11.5px;color:#8E8E93;"></div>';
    anchor.appendChild(box);

    var ri = box.querySelector('#e11-cloud-repo'), ti = box.querySelector('#e11-cloud-token');
    ri.value = c.repo || 'ximu3947-hue/e11-backup';
    ti.value = c.token || '';
    function grab() {
      var n = { repo: ri.value.trim().replace(/^https:\/\/github\.com\//, '').replace(/\.git$/, ''), token: ti.value.trim() };
      saveCfg(n);
      return n;
    }
    box.querySelector('#e11-cloud-save').addEventListener('click', async function () {
      var n = grab();
      if (!n.repo || !n.token) return toast('仓库和令牌都要填');
      if (n.token.indexOf('gh') !== 0) return toast('令牌应该以 github_pat_ 或 ghp_ 开头');
      try { toast(await window.__e11CloudTest()); } catch (e) { toast(e.message || String(e)); }
      updateUI();
    });
    box.querySelector('#e11-cloud-push').addEventListener('click', async function () {
      grab();
      var b = box.querySelector('#e11-cloud-push');
      var old = b.textContent;
      b.disabled = true; b.textContent = '正在整理并上传…';
      try { toast(await window.__e11CloudPush()); }
      catch (e) {
        var msg = e.message || String(e);
        if (msg.indexOf('已拦下') === 0 && window.confirm(msg + '\n\n确实要用更少的数据覆盖云端吗？')) {
          try { toast(await window.__e11CloudPush({ force: true })); }
          catch (e2) { toast(e2.message || String(e2)); }
        } else { toast(msg); }
      }
      finally { b.disabled = false; b.textContent = old; }
    });
    var au = box.querySelector('#e11-cloud-auto');
    au.checked = localStorage.getItem('e11.cloud.autooff') !== '1';
    au.addEventListener('change', function () {
      try { localStorage.setItem('e11.cloud.autooff', au.checked ? '0' : '1'); } catch (e) {}
      toast(au.checked ? '已开启：每天首次打开自动备份' : '已关闭自动备份');
    });
    box.querySelector('#e11-cloud-pull').addEventListener('click', async function () {
      grab();
      try { toast(await window.__e11CloudPull(false)); }
      catch (e) { toast(e.message || String(e)); }
    });
    updateUI();
  }

  function autoBackup() {
    var c = cfg();
    if (!c.repo || !c.token) return;
    if (localStorage.getItem('e11.cloud.autooff') === '1') return;
    if (window.__e11CloudBusy) return;
    var last = 0;
    try { last = (JSON.parse(localStorage.getItem(LAST_KEY) || '{}') || {}).at || 0; } catch (e) {}
    if (Date.now() - last < 20 * 3600 * 1000) return;   // 一天一次就够
    window.__e11CloudBusy = 1;
    try { toast('正在自动云备份…'); } catch (e) {}
    window.__e11CloudPush().then(function (m) {
      try { toast('已自动云备份（' + m.replace('已上传到云：', '') + '）'); } catch (e) {}
    }).catch(function () {
    }).then(function () { window.__e11CloudBusy = 0; });
  }

  setInterval(inject, 1600);
  setTimeout(autoBackup, 25000);
})();
