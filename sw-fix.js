/* 更新循环修复：抓到新外壳后强制走一次网络，避免「一直提示更新、回不去」 */
(function () {
  if (!('serviceWorker' in navigator)) return;
  var K = 'e11.swfix.at';

  function last() { try { return +sessionStorage.getItem(K) || 0; } catch (e) { return 0; } }
  function mark() { try { sessionStorage.setItem(K, String(Date.now())); } catch (e) {} }

  function forceReload() {
    if (Date.now() - last() < 20000) return;
    mark();
    try {
      var u = new URL(location.href);
      u.searchParams.set('__e11fresh', '1');
      location.replace(u.href);
    } catch (e) { try { location.reload(); } catch (_) {} }
  }

  try {
    navigator.serviceWorker.addEventListener('message', function (ev) {
      var d = ev.data || {};
      if (d.type === 'e11-refresh-done' && d.ok) forceReload();
    });
  } catch (e) {}

  /* 每次打开顺手催一下 sw.js 检查更新（浏览器自己可能半天才查一次） */
  setTimeout(function () {
    try {
      navigator.serviceWorker.getRegistration().then(function (r) { if (r) r.update().catch(function () {}); }).catch(function () {});
    } catch (e) {}
  }, 3000);
})();
