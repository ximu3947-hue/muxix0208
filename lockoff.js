/* 关闭开屏密码：只在锁屏真正出现时放行一次，不干预启动流程 */
(function () {
  var st = document.createElement('style');
  st.textContent = '#lock-screen{display:none!important}';
  (document.head || document.documentElement).appendChild(st);

  var armed = true, done = false;

  function pass() {
    window.__lockPassed = 1;
    try { if (typeof state !== 'undefined' && state && state.settings) state.settings.unlocked = true; } catch (e) {}
    try { document.body.classList.remove('auth-locked'); } catch (e) {}
    var l = document.getElementById('lock-screen'); if (l) l.classList.remove('show');
    try {
      if (!done && typeof window.__afterLockPass === 'function') { done = true; window.__afterLockPass(); }
    } catch (e) {}
  }



  /* 兜底：任何写着「导入数据」的按钮被点到，都直接触发隐藏的 file-import */
  document.addEventListener('click', function (e) {
    var t = e.target;
    while (t && t !== document.body && !(t.textContent || '').match(/^\s*导入数据/)) t = t.parentElement;
    if (!t || t === document.body) return;
    var box = t.closest ? t.closest('.data-main-btn') : null;
    if (!box) return;
    try { e.preventDefault(); e.stopPropagation(); } catch (x) {}
    var i = document.getElementById('file-import');
    if (i) i.click();
  }, true);

  /* 修「导入数据」点不动：label 指向 hidden 的 input，Chrome 不转发点击，改成直接调用 input.click() */
  function fixImport() {
    var l = document.querySelector('label[for="file-import"]');
    if (!l || l.__e11Fixed) return;
    l.__e11Fixed = 1;
    l.removeAttribute('for');
    l.addEventListener('click', function (e) {
      try { e.preventDefault(); } catch (x) {}
      var i = document.getElementById('file-import');
      if (i) i.click();
    }, true);
  }

  function watch() {
    var l = document.getElementById('lock-screen');
    if (!l) return;
    if (l.classList.contains('show')) {
      if (armed) { armed = false; pass(); }
    } else { armed = true; }
  }

  document.addEventListener('DOMContentLoaded', function () {
    watch();
    fixImport();
    setInterval(fixImport, 1500);
    var l = document.getElementById('lock-screen');
    if (l && window.MutationObserver) new MutationObserver(watch).observe(l, { attributes: true, attributeFilter: ['class'] });
  });
})();
