/* 一键修好语音：清空间 → 设好参数 → 只留「粘密钥」一步 */
(function () {
  function canWrite() {
    try {
      var k = '__e11_wtest';
      localStorage.setItem(k, '1');
      localStorage.removeItem(k);
      return true;
    } catch (e) { return false; }
  }

  function cfg() {
    try { return JSON.parse(localStorage.getItem('e11.apiCfg') || '{}') || {}; } catch (e) { return {}; }
  }
  function setCfg(patch) {
    if (typeof window.setCfg === 'function') { try { window.setCfg(patch); return true; } catch (e) {} }
    try {
      var o = cfg();
      Object.keys(patch).forEach(function (k) { o[k] = patch[k]; });
      localStorage.setItem('e11.apiCfg', JSON.stringify(o));
      return true;
    } catch (e) { return false; }
  }

  var SAFE = /(^e11\.(exit|chatlog|bootBg|appearance|liteState|_starfall_)|Bak$|bak|Dup|Snapshot|__emergency|^privateChat|^cp2|^callSave|bigPending|^__e11ImportUpload)/;

  function sweep() {
    var freed = 0, gone = [];
    try {
      var keys = [];
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (!k) continue;
        var n = 0;
        try { n = (localStorage.getItem(k) || '').length; } catch (e) {}
        keys.push({ k: k, n: n });
      }
      keys.sort(function (a, b) { return b.n - a.n; });
      keys.forEach(function (x) {
        if (x.n < 50000) return;
        if (!SAFE.test(x.k)) return;
        if (x.k === 'e11.apiCfg' || x.k === 'e11.apiCfg.mirror.v2') return;
        try { localStorage.removeItem(x.k); freed += x.n; gone.push(x.k); } catch (e) {}
      });
    } catch (e) {}
    return { freed: freed, gone: gone };
  }

  function mb(n) { return (n / 1048576).toFixed(2) + ' MB'; }

  function run() {
    var st = document.getElementById('e11-onestep-state');
    function say(t, ok) {
      if (!st) return;
      st.style.color = ok === false ? '#FF3B30' : (ok ? '#34C759' : '#8E8E93');
      st.innerHTML = t;
    }

    say('① 正在清空间…');
    var cleanReport = '';
    try { if (typeof window.__e11StorageClean === 'function') cleanReport = window.__e11StorageClean(true); } catch (e) {}

    if (!canWrite()) {
      var s1 = sweep();
      cleanReport += (s1.freed ? '　另清 ' + mb(s1.freed) : '');
    }

    if (!canWrite()) {
      say('✕ 空间还是不够。请打开「数据与备份」→ 存储体检，把那页截图发我，我按实际占用再清。', false);
      return;
    }

    say('② 空间够了，正在写参数…');
    var lastVoice = '';
    try { lastVoice = localStorage.getItem('e11.lastVoice.v1') || ''; } catch (e) {}
    var c = cfg();
    var patch = {
      ttsProvider: 'minimax',
      ttsOn: true,
      partnerVoiceOn: true,
      voiceProb: 100,
      mmRegion: 'auto',
      voiceSpeed: 1
    };
    if (!String(c.ttsVoice || '').trim()) {
      patch.ttsVoice = lastVoice || 'sxhmxtz45wk';
    }
    var ok = setCfg(patch);

    if (!ok || !canWrite()) {
      say('✕ 参数没写进去，空间可能又满了。把「数据与备份」那页截图发我。', false);
      return;
    }

    var hasKey = !!String(cfg().mmKey || '').trim();
    var vv = String(cfg().ttsVoice || '');

    if (hasKey) {
      say('✓ 全部就绪：概率 100%、语音已开、音色 ' + vv + '、密钥已填。<br>回聊天页发条消息，TA 就会用这个声音回你。', true);
      setTimeout(function () { try { location.reload(); } catch (e) {} }, 1200);
    } else {
      say('✓ 空间和参数都好了，音色是 <b>' + vv + '</b>。<br><b>现在只差一步：</b>往上滑到「MiniMax API Key」，把你的密钥粘进去（粘完点一下空白处）。' +
        (cleanReport ? '<br><span style="color:#8E8E93;font-size:11px;">' + cleanReport.split('\n')[0] + '</span>' : ''), true);
    }
  }

  function inject() {
    if (document.getElementById('e11-onestep')) return;
    var anchor = document.getElementById('set-tts-provider');
    if (!anchor) return;
    var box = anchor.closest ? anchor.closest('.set-group') : null;
    if (!box || !box.parentNode) return;

    var wrap = document.createElement('div');
    wrap.id = 'e11-onestep';
    wrap.style.cssText = 'padding:14px 14px 6px;';
    wrap.innerHTML =
      '<button id="e11-onestep-go" type="button" style="width:100%;min-height:52px;border:none;border-radius:14px;' +
      'background:linear-gradient(135deg,#34C759,#28A745);color:#fff;font-size:16px;font-weight:700;' +
      'box-shadow:0 6px 16px rgba(52,199,89,.28);">一键修好语音</button>' +
      '<div id="e11-onestep-state" style="font-size:12px;color:#8E8E93;line-height:1.6;margin-top:8px;"></div>';

    box.parentNode.insertBefore(wrap, box);
    var btn = wrap.querySelector('#e11-onestep-go');
    btn.addEventListener('click', function () {
      btn.disabled = true;
      btn.textContent = '正在处理…';
      setTimeout(function () {
        run();
        btn.disabled = false;
        btn.textContent = '一键修好语音';
      }, 50);
    });

    var st = wrap.querySelector('#e11-onestep-state');
    if (!canWrite()) {
      st.style.color = '#FF9500';
      st.innerHTML = '检测到本地存储已经满了，所以填进去的密钥存不住。点上面的按钮，我帮你清空间。';
    }
  }

  setInterval(inject, 1500);
})();
