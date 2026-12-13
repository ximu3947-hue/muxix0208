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

  function watch() {
    var l = document.getElementById('lock-screen');
    if (!l) return;
    if (l.classList.contains('show')) {
      if (armed) { armed = false; pass(); }
    } else { armed = true; }
  }

  document.addEventListener('DOMContentLoaded', function () {
    watch();
    var l = document.getElementById('lock-screen');
    if (l && window.MutationObserver) new MutationObserver(watch).observe(l, { attributes: true, attributeFilter: ['class'] });
  });
})();
