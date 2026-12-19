/* 声音克隆：把一段音频练成专属音色（MiniMax voice_clone），练好自动写进语音配置 */
(function () {
  var KEY = 'e11.apiCfg';
  var HOSTS = ['https://api.minimax.cn', 'https://api.minimaxi.com', 'https://api.minimax.chat', 'https://api.minimax.io'];

  function cfg() { try { return JSON.parse(localStorage.getItem(KEY) || 'null') || {}; } catch (e) { return {}; } }
  function save(o) { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} }
  function apiKey() { var c = cfg(); return String(c.mmKey || '').trim() || String(c.key || '').trim(); }
  /* 密钥（JWT）里自带权威的 GroupID，优先用它；手填的只作为兜底，
     因为用户很容易把「用户 ID」当成 Group ID 填进来，导致上传被判 invalid api key */
  function keyGroup() {
    var k = apiKey();
    try {
      var b = k.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      var p = JSON.parse(atob(b));
      var g = p.GroupID || p.GroupId || p.group_id || p.group || '';
      return g ? String(g) : '';
    } catch (e) { return ''; }
  }
  function groupId() {
    var fromKey = keyGroup();
    if (fromKey) return fromKey;
    var c = cfg();
    return String(c.mmGroup || '').trim();
  }
  function hosts() {
    var c = cfg(); var r = String(c.mmRegion || 'auto').toLowerCase();
    if (r === 'cn') return ['https://api.minimax.cn', 'https://api.minimaxi.com'];
    if (r === 'os') return ['https://api.minimax.io'];
    return HOSTS;
  }
  function toast_(t, ms) { try { toast(t, ms); } catch (e) { console.log(t); } }

  function say(el, t, ok) {
    el.textContent = t;
    el.style.color = ok === false ? '#FF3B30' : (ok === true ? '#34C759' : '#8E8E93');
  }

  function upload(file) {
    var key = apiKey(), gid = groupId();
    if (!key) return Promise.reject(new Error('先在上面填 MiniMax API Key'));
    var fd = new FormData();
    fd.append('purpose', 'voice_clone');
    fd.append('file', file, file.name || 'sample.mp3');
    var hs = hosts(), i = 0;
    function tryNext(lastErr) {
      if (i >= hs.length) throw lastErr;
      var url = hs[i++] + '/v1/files/upload' + (gid ? '?GroupId=' + encodeURIComponent(gid) : '');
      return fetch(url, { method: 'POST', headers: { Authorization: 'Bearer ' + key }, body: fd })
        .then(function (r) { return r.json(); })
        .then(function (j) {
          var fid = (j.file && (j.file.file_id || j.file.id)) || j.file_id || j.fileID;
          if (fid) return fid;
          var msg = (j.base_resp && j.base_resp.status_msg) || JSON.stringify(j).slice(0, 160);
          return tryNext(new Error(msg));
        })
        .catch(function (e) { return tryNext(e); });
    }
    return Promise.resolve().then(function () { return tryNext(new Error('上传失败（四个域名都试过了）')); });
  }

  function clone(fid, voiceId) {
    var key = apiKey(), gid = groupId();
    var hs = hosts(), i = 0;
    function tryNext(lastErr) {
      if (i >= hs.length) throw lastErr;
      var url = hs[i++] + '/v1/voice_clone' + (gid ? '?GroupId=' + encodeURIComponent(gid) : '');
      return fetch(url, {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
        body: JSON.stringify({ file_id: fid, voice_id: voiceId })
      }).then(function (r) { return r.json(); }).then(function (j) {
        var br = j.base_resp || {};
        if (br.status_code === 0 || br.status_code === '0' || j.voice_id) return true;
        var msg = br.status_msg || '克隆失败';
        return tryNext(new Error(msg));
      }).catch(function (e) { return tryNext(e); });
    }
    return Promise.resolve().then(function () { return tryNext(new Error('克隆失败')); });
  }

  function inject() {
    var anchor = document.getElementById('set-tts-voice');
    if (!anchor || document.getElementById('e11-vc')) return;
    var box = anchor.closest ? anchor.closest('.set-group') : null;
    if (!box) return;

    var wrap = document.createElement('div');
    wrap.id = 'e11-vc';
    wrap.style.cssText = 'padding:4px 14px 14px;border-top:1px solid #F2F2F7;margin-top:6px;';
    wrap.innerHTML =
      '<div style="font-size:13px;font-weight:600;margin:10px 0 4px;">练一个专属音色（声音克隆）</div>' +
      '<div style="font-size:11.5px;color:#8E8E93;line-height:1.5;margin-bottom:8px;">' +
      '选一段 10 秒以上、干净、单人说话、没有背景音乐的音频（mp3 / m4a / wav）。' +
      '建议 1 分钟以上，越长越像。练好后会自动填进上面的 Voice ID。</div>' +
      '<input id="e11-vc-file" type="file" accept="audio/*" style="width:100%;font-size:12px;margin-bottom:8px;">' +
      '<button id="e11-vc-go" type="button" style="width:100%;min-height:44px;border:none;border-radius:12px;' +
      'background:#007AFF;color:#fff;font-size:14px;font-weight:600;">上传并开始练声</button>' +
      '<div id="e11-vc-state" style="font-size:12px;color:#8E8E93;margin-top:8px;line-height:1.5;"></div>' +
      '<div style="margin-top:14px;padding-top:12px;border-top:1px solid #F2F2F7;">' +
      '<div style="font-size:13px;font-weight:600;margin-bottom:6px;">让 TA 现在说一句</div>' +
      '<div id="e11-vc-diag" style="font-size:11.5px;color:#8E8E93;line-height:1.55;margin-bottom:8px;"></div>' +
      '<input id="e11-vc-line" type="text" placeholder="想听哪句？留空就随便说一句" ' +
      'style="width:100%;box-sizing:border-box;padding:10px 12px;border:1px solid #E5E5EA;border-radius:10px;font-size:13px;margin-bottom:8px;">' +
      '<button id="e11-vc-say" type="button" style="width:100%;min-height:44px;border:none;border-radius:12px;' +
      'background:#34C759;color:#fff;font-size:14px;font-weight:600;margin-bottom:8px;">让 TA 发一条语音（马上能听）</button>' +
      '<button id="e11-vc-max" type="button" style="width:100%;min-height:40px;border:1px solid #007AFF;border-radius:12px;' +
      'background:#fff;color:#007AFF;font-size:13px;">把「发语音概率」直接设成 100%</button>' +
      '<button id="e11-vc-back" type="button" style="display:none;width:100%;min-height:40px;margin-top:8px;border:1px solid #34C759;border-radius:12px;' +
      'background:#fff;color:#34C759;font-size:13px;"></button>' +
      '<button id="e11-vc-clean" type="button" style="display:none;width:100%;min-height:40px;margin-top:8px;border:1px solid #FF9500;border-radius:12px;' +
      'background:#fff;color:#FF9500;font-size:13px;">清理本地缓存（让配置能存进去）</button>' +
      '</div>';

    box.appendChild(wrap);
    var st = wrap.querySelector('#e11-vc-state');
    var btn = wrap.querySelector('#e11-vc-go');
    var inp = wrap.querySelector('#e11-vc-file');
    var picked = null;

    say(st, '当前音色：' + (cfg().ttsVoice || '（默认）') + (groupId() ? '　·　Group 已从密钥读到' : '　·　Group ID 留空也能试'));

    /* —— 让 TA 现在说一句 —— */
    var diagEl = wrap.querySelector('#e11-vc-diag');
    var lineEl = wrap.querySelector('#e11-vc-line');
    var DEFAULTS = ['在的，我一直在。', '怎么啦，今天是不是有点累？', '别熬夜了，早点睡好不好。', '过来，让我抱一下。'];

    /* 原页面的保存监听没绑上，这里自己绑一遍：填什么立刻写进配置 */
    function bindField(elId, key, isNum) {
      var el = document.getElementById(elId);
      if (!el || el.__e11Bound) return;
      el.__e11Bound = 1;
      var h = function () {
        var v = String(el.value == null ? '' : el.value);
        var o = {};
        try { o = JSON.parse(localStorage.getItem('e11.apiCfg') || '{}') || {}; } catch (e) {}
        o[key] = isNum ? Math.max(0, Math.min(100, Math.round(Number(v) || 0))) : v.trim();
        try { localStorage.setItem('e11.apiCfg', JSON.stringify(o)); } catch (e) {}
        remember(o, key);
      };
      el.addEventListener('input', h);
      el.addEventListener('change', h);
      el.addEventListener('blur', h);
    }

    /* 用户亲手填过的值就记成“想要的”，之后页面再写回默认也抢回来 */
    function remember(o, key) {
      try {
        if (key === 'mmKey' && o.mmKey && String(o.mmKey).trim().length >= 20) {
          localStorage.setItem('e11.lastKey.v1', String(o.mmKey).trim());
        }
        if (key === 'ttsVoice') {
          var v = String(o.ttsVoice || '').trim();
          if (v.length >= 6 && !/^(alloy|echo|fable|onyx|nova|shimmer)$/i.test(v)) localStorage.setItem('e11.lastVoice.v1', v);
        }
        if (key === 'voiceProb') localStorage.setItem('e11.wantProb', String(o.voiceProb));
      } catch (e) {}
    }

    function bindAll() {
      bindField('set-mm-key', 'mmKey');
      bindField('set-tts-voice', 'ttsVoice');
      bindField('set-mm-group', 'mmGroup');
      bindField('set-voice-prob', 'voiceProb', true);
      bindField('set-tts-model', 'ttsModel');
    }

    function canWrite() {
      try {
        var k = '__e11_wtest';
        localStorage.setItem(k, '1');
        localStorage.removeItem(k);
        return true;
      } catch (e) { return false; }
    }

    /* 输入框里有值但没存进配置时，自动补存一次（粘贴/自动填充经常不触发事件） */
    function syncFields() {
      bindAll();
      var pairs = [['set-tts-voice', 'ttsVoice', 6], ['set-mm-key', 'mmKey', 20]];
      var c0 = cfg();
      var patch = {};
      pairs.forEach(function (p) {
        var el = document.getElementById(p[0]);
        if (!el) return;
        if (document.activeElement === el) return;   /* 别在人家还在输入时抄半截 */
        var v = String(el.value == null ? '' : el.value).trim();
        if (v.length < p[2]) return;
        var cur = String(c0[p[1]] == null ? '' : c0[p[1]]).trim();
        if (v !== cur) patch[p[1]] = v;
      });
      if (Object.keys(patch).length) {
        try {
          var o = JSON.parse(localStorage.getItem('e11.apiCfg') || '{}') || {};
          Object.keys(patch).forEach(function (k) { o[k] = patch[k]; });
          localStorage.setItem('e11.apiCfg', JSON.stringify(o));
          Object.keys(patch).forEach(function (k) { remember(o, k); });
        } catch (e) {}
        try { if (typeof setCfg === 'function') setCfg(patch); } catch (e) {}
      }
    }

    function diagText() {
      syncFields();
      var c = cfg();
      var p = Number(c.voiceProb) || 0;
      var pv = c.partnerVoiceOn !== false;
      var tt = c.ttsOn !== false;
      var vEl = document.getElementById('set-tts-voice');
      var vv = String((vEl && vEl.value != null ? vEl.value : c.ttsVoice) || '').trim();
      var kLen = String(c.mmKey || '').trim().length;
      var warn = [];
      if (!canWrite()) warn.push('本地存储满了，填进去的字存不下来（点下面「清理本地缓存」）');
      if (kLen < 20) warn.push('MiniMax 密钥还没存进来（长度 ' + kLen + ' 位，正常是几百位）');
      if (String(c.ttsProvider || '').toLowerCase() !== 'minimax') warn.push('语音服务不是 MiniMax');
      if (!pv) warn.push('「对方可发语音」是关的');
      if (!tt) warn.push('「云端语音合成」是关的');
      if (!p) warn.push('概率是 0');
      if (!vv) warn.push('Voice ID 是空的');
      var ver = '';
      try {
        var b = String(window.__E11_BUILD || '');
        ver = b ? ('　·　<span style="color:#007AFF;">版本 ' + b.replace(/^\d{4}-\d{2}-\d{2}/, '') + '</span>') : '';
      } catch (e) {}
      return '现在生效：概率 <b>' + p + '%</b>　·　对方可发语音 <b>' + (pv ? '开' : '关') + '</b>　·　云端 TTS <b>' +
        (tt ? '开' : '关') + '</b>　·　音色 <b>' + (vv || '默认') + '</b>　·　密钥 <b>' + (kLen >= 20 ? kLen + ' 位' : '未存') + '</b>' + ver +
        (warn.length ? '<br><span style="color:#FF3B30;">⚠ ' + warn.join('，') + '，所以不会发语音</span>' : '');
    }

    function fixProb() {
      var c = cfg();
      if (c.partnerVoiceOn === false) { var b1 = document.getElementById('sw-partner-voice'); if (b1) b1.click(); }
      if (c.ttsOn === false) { var b2 = document.getElementById('sw-cloud-voice'); if (b2) b2.click(); }
      var el = document.getElementById('set-voice-prob');
      if (el) {
        el.value = '100';
        try { el.dispatchEvent(new Event('input', { bubbles: true })); } catch (e) {}
        try { el.dispatchEvent(new Event('change', { bubbles: true })); } catch (e) {}
      }
      try { localStorage.setItem('e11.wantProb', '100'); } catch (e) {}
      if (diagEl) diagEl.innerHTML = diagText();
      say(st, '已把概率设成 100% 并锁定（页面再想改回 0 我会自动改回来）。现在回聊天页发条消息，TA 会发语音。', true);
    }

    function sayNow() {
      var c = cfg();
      var locked = '';
      try { locked = localStorage.getItem('e11.lastVoice.v1') || ''; } catch (e) {}
      var t = String((lineEl && lineEl.value) || '').trim();
      if (!t) t = DEFAULTS[Math.floor(Math.random() * DEFAULTS.length)];
      try {
        if (typeof pushMsg !== 'function') throw new Error('页面还没完全准备好，先回聊天页待两秒再进来');
        var dur = Math.max(2, Math.min(30, Math.round(t.length / 4)));
        var useVoice = locked || c.ttsVoice || 'sxhmxtz45wk';
        var mid = pushMsg('partner', 'voice', '', { ttsText: t, voice: useVoice, dur: dur });
        if (typeof __chatAppendPartner === 'function') { try { __chatAppendPartner(mid); } catch (e) {} }
        if (typeof renderChat === 'function') { try { renderChat(); } catch (e) {} }
        if (typeof save === 'function') { try { save(); } catch (e) {} }
        say(st, '✓ 已经发到聊天里了，内容是「' + t + '」。回聊天页点那条语音就能听。', true);
      } catch (e) {
        say(st, '✕ ' + String(e && e.message || e), false);
      }
    }

    function fillVoice(v) {
      var el = document.getElementById('set-tts-voice');
      if (!el) return false;
      el.value = v;
      try { el.dispatchEvent(new Event('input', { bubbles: true })); } catch (e) {}
      try { el.dispatchEvent(new Event('change', { bubbles: true })); } catch (e) {}
      return true;
    }
    function paintBack() {
      var back = wrap.querySelector('#e11-vc-back');
      if (!back) return;
      var last = '';
      try { last = localStorage.getItem('e11.lastVoice.v1') || ''; } catch (e) {}
      var cur = String(cfg().ttsVoice || '').trim();
      if (last && !cur) {
        back.style.display = 'block';
        back.textContent = '填回上次练好的音色：' + last;
      } else if (last && cur && cur !== last) {
        back.style.display = 'block';
        back.textContent = '切回上次练好的音色：' + last;
      } else {
        back.style.display = 'none';
      }
    }
    var backBtn = wrap.querySelector('#e11-vc-back');
    if (backBtn) backBtn.addEventListener('click', function () {
      var last = '';
      try { last = localStorage.getItem('e11.lastVoice.v1') || ''; } catch (e) {}
      if (!last) return;
      fillVoice(last);
      try { localStorage.setItem('e11.lastVoice.v1', last); } catch (e) {}
      say(st, '✓ 已填回音色 ' + last + '（已锁定，页面想改回 alloy 我会自动改回来），现在让 TA 说一句试试。', true);
      paintBack();
    });

    var sayBtn = wrap.querySelector('#e11-vc-say');
    var maxBtn = wrap.querySelector('#e11-vc-max');
    bindAll();
    if (sayBtn) sayBtn.addEventListener('click', sayNow);
    if (maxBtn) maxBtn.addEventListener('click', fixProb);
    var cleanBtn = wrap.querySelector('#e11-vc-clean');
    if (cleanBtn) cleanBtn.addEventListener('click', function () {
      var r = '';
      try { if (typeof window.__e11StorageClean === 'function') r = window.__e11StorageClean(true); } catch (e) {}
      cleanBtn.style.display = canWrite() ? 'none' : 'block';
      var first = String(r || '').split('\n')[0];
      say(st, (canWrite() ? '✓ 空间够了，现在重新填一次密钥和 Voice ID，这次能存住了。' : '还是满的。') +
        (first ? '（' + first + '）' : ''), canWrite());
    });

    function paintDiag() {
      if (diagEl) diagEl.innerHTML = diagText();
      paintBack();
      if (cleanBtn) cleanBtn.style.display = canWrite() ? 'none' : 'block';
    }
    paintDiag();
    setInterval(paintDiag, 1500);

    inp.addEventListener('change', function () {
      picked = (inp.files && inp.files[0]) || null;
      if (picked) say(st, '已选：' + picked.name + '（' + (picked.size / 1024 / 1024).toFixed(2) + ' MB）');
    });

    var builtin = document.createElement('button');
    builtin.type = 'button';
    builtin.id = 'e11-vc-builtin';
    builtin.textContent = '用内置样本练声（沈星回 · 除夕电话 78 秒）';
    builtin.style.cssText = 'width:100%;min-height:42px;border:1px solid #007AFF;border-radius:12px;'
      + 'background:#fff;color:#007AFF;font-size:13px;font-weight:600;margin-bottom:8px;';
    wrap.insertBefore(builtin, btn);

    builtin.addEventListener('click', function () {
      if (builtin.disabled) return;
      builtin.disabled = true;
      say(st, '正在取内置样本…');
      fetch('./voice/sxh_sample.mp3?x=147')
        .then(function (r) { if (!r.ok) throw new Error('样本下载失败 ' + r.status); return r.blob(); })
        .then(function (b) {
          picked = new File([b], 'sxh_sample.mp3', { type: 'audio/mpeg' });
          say(st, '已载入内置样本（' + (b.size / 1024).toFixed(0) + ' KB），开始练声…');
          run(picked);
        })
        .catch(function (e) { builtin.disabled = false; say(st, '✕ ' + e.message, false); });
    });

    function run(f) {
      if (f.size > 20 * 1024 * 1024) return say(st, '文件超过 20MB，先压缩一下', false);
      btn.disabled = true;
      say(st, '① 正在上传样本…');
      var vid = 'sxh' + Date.now().toString(36);
      upload(f)
        .then(function (fid) {
          say(st, '② 已上传，正在练声（约 10–60 秒）…');
          return clone(fid, vid);
        })
        .then(function () {
          var c = cfg();
          c.ttsVoice = vid;
          c.ttsProvider = 'minimax';
          if (!String(c.ttsModel || '').trim()) c.ttsModel = 'speech-2.8-turbo';
          save(c);
          var vEl = document.getElementById('set-tts-voice');
          if (vEl) { vEl.value = vid; vEl.dispatchEvent(new Event('change', { bubbles: true })); }
          try { localStorage.setItem('e11.lastVoice.v1', vid); } catch (e) {}
      say(st, '③ 练好了！Voice ID = ' + vid + '　正在试听…', true);
          btn.disabled = false;
          if (typeof window.__e11TtsFetch === 'function') {
            Promise.resolve(window.__e11TtsFetch('沈星回，收到。'))
              .then(function (r) {
                var src = typeof r === 'string' ? r : (r && (r.url || r.src)) || '';
                if (src) new Audio(src).play().catch(function () {});
                try { localStorage.setItem('e11.lastVoice.v1', vid); } catch (e) {}
      say(st, '③ 练好了！Voice ID = ' + vid + '（若没声音，点上面的「测试语音」看原因）', true);
              })
              .catch(function (e) {
                say(st, '③ 音色已保存，但试听报错：' + String(e && e.message || e).slice(0, 120), false);
              });
          }
        })
        .catch(function (e) {
          btn.disabled = false;
          say(st, '✕ ' + String(e && e.message || e).slice(0, 180), false);
        });
    }

    btn.addEventListener('click', function () {
      if (!picked) return say(st, '先选一个音频文件，或点上面的内置样本', false);
      run(picked);
    });
  }

  /* —— 语音气泡兜底：不管谁后加载覆盖了，都持续装回我们的版本 —— */
  (function () {
    function install() {
      var cur = null;
      try { cur = window.playVoiceMsg; } catch (e) { return; }
      if (typeof cur !== 'function' || cur.__e11patched) return;
      var prev = cur;
      var fn = function (id, bubble) {
        var m = null, arr = [];
        try {
          /* 页面里 state 是顶层 let 声明，不挂在 window 上，必须直接引用 */
          if (typeof state !== 'undefined' && state && state.messages) arr = state.messages;
        } catch (e) { arr = []; }
        if (!arr || !arr.length) {
          try { arr = (window.state && window.state.messages) || []; } catch (e) { arr = []; }
        }
        try {
          m = arr.filter(function (x) { return x && String(x.id) === String(id); })[0];
          if (!m) {
            /* id 对不上时，退一步：取最近一条语音 */
            for (var k = arr.length - 1; k >= 0 && k > arr.length - 6; k--) {
              var c = arr[k];
              if (c && c.type === 'voice' && !c.src && (c.ttsText || c.text)) { m = c; break; }
            }
          }
        } catch (e) {}
        if (m && !m.src) {
          var t = String(m.ttsText || m.text || '').trim();
          var isVoice = (m.type === 'voice') || !!m.ttsText;
          if (isVoice && t && typeof window.__e11PlayTts === 'function') {
            var v = m.voice || '';
            if (!v) { try { v = cfg().ttsVoice || ''; } catch (e) {} }
            try { window.__e11PlayTts(t, v, bubble || null); return; } catch (e) {}
          }
        }
        try { if (typeof prev === 'function') return prev(id, bubble); } catch (e) {}
        try { toast('这条语音是空的，删掉重发一条'); } catch (e) {}
      };
      fn.__e11patched = 1;
      try { window.playVoiceMsg = fn; } catch (e) {}
    }
    install();
    setInterval(install, 700);
  })();

  /* —— 守护：页面的“整体写回默认”会把音色/概率冲掉，这里持续抢回来 —— */
  function guard() {
    var wantProb = null, wantVoice = '', lastKey = '';
    try {
      wantProb = localStorage.getItem('e11.wantProb');
      wantVoice = localStorage.getItem('e11.lastVoice.v1') || '';
      lastKey = localStorage.getItem('e11.lastKey.v1') || '';
    } catch (e) { return; }
    if (wantProb == null && !wantVoice && !lastKey) return;
    var c = {};
    try { c = JSON.parse(localStorage.getItem('e11.apiCfg') || '{}') || {}; } catch (e) { return; }
    var patch = {};
    /* 密钥被整体写回默认（mmKey 变空）时抢回来 —— 这是「填一下就消失」的根因 */
    var curKey = String(c.mmKey || '').trim();
    if (curKey.length >= 20) {
      if (curKey !== lastKey) { lastKey = curKey; try { localStorage.setItem('e11.lastKey.v1', curKey); } catch (e) {} }
    } else if (lastKey.length >= 20) {
      patch.mmKey = lastKey;
    }
    if (lastKey.length >= 20) {
      if (String(c.ttsProvider || '').toLowerCase() !== 'minimax') patch.ttsProvider = 'minimax';
      if (c.ttsOn === false) patch.ttsOn = true;
      if (c.partnerVoiceOn === false) patch.partnerVoiceOn = true;
    }
    if (wantProb != null && String(Number(c.voiceProb) || 0) !== String(Number(wantProb))) {
      patch.voiceProb = Number(wantProb);
    }
    var curV = String(c.ttsVoice || '').trim();
    var bad = !curV || /^(alloy|echo|fable|onyx|nova|shimmer)$/i.test(curV);
    if (wantVoice && bad) patch.ttsVoice = wantVoice;
    if (!Object.keys(patch).length) return;
    Object.keys(patch).forEach(function (k) { c[k] = patch[k]; });
    try { localStorage.setItem('e11.apiCfg', JSON.stringify(c)); } catch (e) {}
  }
  setInterval(guard, 800);

  setInterval(inject, 1500);
})();
