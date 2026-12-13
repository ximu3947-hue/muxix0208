/* 一键备份：显眼按钮 + 上次备份时间 + 久未备份提醒（表情包这类图片最容易因换网址丢失） */
(function () {
  var KEY = 'e11.lastBackupAt.v1';

  function lastAt() {
    try { return Number(localStorage.getItem(KEY)) || 0; } catch (e) { return 0; }
  }

  function human(ts) {
    if (!ts) return '还没有备份过';
    var d = Math.floor((Date.now() - ts) / 86400000);
    if (d <= 0) return '今天备份过';
    if (d === 1) return '昨天备份过';
    return d + ' 天前备份过';
  }

  function build() {
    var exp = document.getElementById('btn-export');
    if (!exp || document.getElementById('e11-oneclick-backup')) return;

    var wrap = document.createElement('div');
    wrap.id = 'e11-oneclick-backup';
    wrap.style.cssText = 'margin:0 0 10px;';

    var btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = '一键备份到手机（含表情图片）';
    btn.style.cssText = 'width:100%;min-height:52px;border-radius:14px;border:0;font-size:15.5px;font-weight:700;'
      + 'color:#fff;background:linear-gradient(135deg,#1E88E5,#42A5F5);box-shadow:0 4px 12px rgba(30,136,229,.28);';
    btn.addEventListener('click', function () {
      try { localStorage.setItem(KEY, String(Date.now())); } catch (e) {}
      render();
      var t = document.getElementById('btn-export');
      if (t) t.click();
    });

    var tip = document.createElement('div');
    tip.id = 'e11-backup-tip';
    tip.style.cssText = 'margin-top:6px;font-size:12px;line-height:1.5;color:#8E8E93;text-align:center;';

    wrap.appendChild(btn);
    wrap.appendChild(tip);
    exp.parentNode.insertBefore(wrap, exp);
    render();
  }

  function render() {
    var tip = document.getElementById('e11-backup-tip');
    if (!tip) return;
    var ts = lastAt();
    var days = ts ? Math.floor((Date.now() - ts) / 86400000) : 999;
    tip.textContent = human(ts) + (days >= 3 ? '　·　建议现在备份一次' : '');
    tip.style.color = days >= 3 ? '#FF3B30' : '#8E8E93';
  }

  setInterval(build, 1500);
  document.addEventListener('DOMContentLoaded', build);
})();
