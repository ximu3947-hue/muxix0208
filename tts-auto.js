/* 语音：把填了 MiniMax 密钥却选了「OpenAI 兼容」的配置自动纠正过来，并提供一键诊断 */
(function () {
  var KEY = 'e11.apiCfg';

  function read() { try { return JSON.parse(localStorage.getItem(KEY) || 'null') || {}; } catch (e) { return {}; } }
  function write(o) { try { localStorage.setItem(KEY, JSON.stringify(o)); return true; } catch (e) { return false; } }

  function fixProvider() {
    var sel = document.getElementById('set-tts-provider');
    if (!sel) return 'no-sel';
    var mmEl = document.getElementById('set-mm-key');
    var c = read();
    var mm = String((mmEl && mmEl.value) || c.mmKey || '').trim();
    var key = String(c.key || '').trim();
    if (mm && !key && String(sel.value || '') === 'openai') {
      sel.value = 'minimax';
      try { sel.dispatchEvent(new Event('change', { bubbles: true })); } catch (e) {}
      try { toast('已把「语音服务」自动切成 MiniMax'); } catch (e) {}
      return 'switched';
    }
    return sel.value;
  }

  function line() {
    var c = read();
    var sel = document.getElementById('set-tts-provider');
    var mmEl = document.getElementById('set-mm-key');
    var p = String((sel && sel.value) || c.ttsProvider || 'openai').toLowerCase();
    var mm = String((mmEl && mmEl.value) || c.mmKey || '').trim() || String(c.key || '').trim();
    if (!mm) return '⚠ 还没填 MiniMax 密钥 —— 去 platform.minimaxi.com 领一串 eyJ 开头的 Key，粘进上面「MiniMax API Key」';
    return (p === 'minimax' ? 'MiniMax' : 'OpenAI 兼容')
      + '　·　密钥已填'
      + '　·　' + (c.voiceGender || '男') + '声'
      + '　·　' + (c.ttsModel || 'speech-2.8-turbo');
  }

  function inject() {
    var sel = document.getElementById('set-tts-provider');
    if (!sel) return;
    if (document.getElementById('e11-tts-diag')) { tick(); return; }
    var box = sel.closest ? sel.closest('.set-group') : null;
    if (!box) return;

    var info = document.createElement('div');
    info.id = 'e11-tts-info';
    info.style.cssText = 'padding:8px 14px 0;font-size:11.5px;color:#8E8E93;';
    info.textContent = line();

    var b = document.createElement('button');
    b.id = 'e11-tts-diag';
    b.type = 'button';
    b.textContent = '测试语音（出错会显示原因）';
    b.style.cssText = 'width:calc(100% - 28px);margin:8px 14px 12px;min-height:42px;border-radius:12px;'
      + 'border:1px dashed #34C759;background:#fff;color:#34C759;font-size:13.5px;font-weight:600;';
    b.addEventListener('click', function () {
      b.disabled = true;
      var old = b.textContent;
      b.textContent = '正在合成…';
      var done = function (t) { b.disabled = false; b.textContent = old; try { toast(t); } catch (e) {} info.textContent = line(); };
      if (typeof window.__e11TtsFetch !== 'function') return done('页面里没有语音模块，先刷新');
      Promise.resolve(window.__e11TtsFetch('你好呀，我在呢。')).then(function (r) {
        try {
          var src = typeof r === 'string' ? r : (r && (r.url || r.src)) || '';
          if (src) { var a = new Audio(src); a.play().catch(function () {}); }
        } catch (e) {}
        done('合成成功，听到声音就说明接通了');
      }).catch(function (e) {
        done('失败：' + String(e && e.message || e).slice(0, 150));
      });
    });

    box.appendChild(info);
    box.appendChild(b);
    fixProvider();
    info.textContent = line();
    setTimeout(function () { fixProvider(); info.textContent = line(); }, 1200);
  }

  function tick() {
    fixProvider();
    var i = document.getElementById('e11-tts-info');
    if (i) i.textContent = line();
  }
  setTimeout(tick, 2500);
  setInterval(inject, 1500);
})();
