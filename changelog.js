/* 更新日志 + 强制拉取最新（设置页底部两个原生样式的行） */
(function () {
  var LOGS = [
    {
      v: 'r171', d: '2026-12-19',
      items: ['支持 ?view=music 直接从外部打开音乐主页（Mirror 里的「音乐 · 一起听」入口用）', '嵌入模式点左上角返回时自动回到 Mirror']
    },
    {
      v: 'r170', d: '2026-12-19',
      items: ['字卡导入支持按「# 标题」自动分组：标题行后面跟的字卡进对应分组，标题行本身不再被当成字卡', '已导入过的 # 标题 行会在下次导入时自动清理掉']
    },
    {
      v: 'r169', d: '2026-12-19',
      items: ['点语音真能出声了：修掉读不到聊天记录的根因（页面把记录藏在别处，补了一层读取）',
              '老语音只有字幕没音频时，用字幕现合成，不用删了重发',
              '密钥也加锁定：页面再把密钥清空会自动补回，诊断行显示密钥位数']
    },
    {
      v: 'r168', d: '2026-12-19',
      items: ['音色和概率加了锁定，页面想改回默认会被自动改回来', '「让 TA 说一句」固定用你练好的音色']
    },
    {
      v: 'r167', d: '2026-12-19',
      items: ['语音点击播放修好：不再提示“这条语音没有数据”', '找不到对应语音时也能退一步播最近那条']
    },
    {
      v: 'r166', d: '2026-12-19',
      items: ['补上密钥/Voice ID 输入框的保存监听，填了立刻存下来', '音色显示以输入框实际内容为准，不再误报“空的”']
    },
    {
      v: 'r165', d: '2026-12-19',
      items: ['语音质检那行直接显示当前版本号，一眼看出有没有更新到']
    },
    {
      v: 'r164', d: '2026-12-19',
      items: ['语音配置改存到不受空间限制的仓库，本地存储满了也能保存', '密钥粘进去不会再“显示已填但实际为空”']
    },
    {
      v: 'r163', d: '2026-12-19',
      items: ['AI 与语音页顶部新增「一键修好语音」按钮', '点一下自动清空间、设好概率 100%、语音开关和音色', '只剩「粘密钥」一步要自己动手']
    },
    {
      v: 'r162', d: '2026-12-19',
      items: ['自动检查本地存储是否已满，满了会直接提示并给清理按钮', '修掉“填了密钥却提示还没填”的根源']
    },
    {
      v: 'r161', d: '2026-12-19',
      items: ['填了 Voice ID 但没点别处时，也会自动存进配置', '质检行不再误报“Voice ID 是空的”']
    },
    {
      v: 'r160', d: '2026-12-19',
      items: ['语音配置自动镜像备份，被清掉会自动补回来', '新增「备份语音配置」，把密钥和音色存成一段文字', '新增「从文字恢复配置」，丢了粘回来就能用']
    },
    {
      v: 'r159', d: '2026-12-19',
      items: ['修掉点语音提示“这条语音没有数据”', '记住练好的音色，配置丢了可以一键填回']
    },
    {
      v: 'r158', d: '2026-12-19',
      items: ['新增「让 TA 发一条语音（马上能听）」，不用等概率抽中', '显示当前生效的发语音概率/开关，哪一项关了会红字提示', '新增一键把发语音概率设成 100%']
    },
    {
      v: 'r156', d: '2026-12-19',
      items: ['声音克隆的 Group ID 改为直接从密钥里读，修掉练声报 invalid api key']
    },
    {
      v: 'r155', d: '2026-12-19',
      items: ['修掉底部红字报错（守卫脚本少一个括号）', '版本号常量和线上对齐，不再提示“发现新版本”']
    },
    {
      v: 'r154', d: '2026-12-19',
      items: ['去掉指向原作者站点的更新检查，改成本地相对地址', '云备份加了防呆：本机数据异常时不覆盖云端']
    },
    {
      v: 'r153', d: '2026-12-19',
      items: ['新增这个“更新日志”和“强制拉取最新版本”']
    },
    {
      v: 'r152', d: '2026-12-19',
      items: ['新增一键修复入口（buji.html?fix=1），能绕开卡住的旧缓存', '更新循环彻底修好，不再反复提示“发现新版本”']
    },
    {
      v: 'r151', d: '2026-12-19',
      items: ['页面发现自己在旧版本时，愿意多等几秒去取线上最新页面', '拿到新页面后强制走一次网络，不再回落到旧文件']
    },
    {
      v: 'r150', d: '2026-12-19',
      items: ['声音克隆上传改成四个域名依次尝试，兼容国内密钥']
    },
    {
      v: 'r149', d: '2026-12-19',
      items: ['克隆接口的 Group ID 不填也能试']
    },
    {
      v: 'r148', d: '2026-12-19',
      items: ['没填语音密钥时，直接提示去哪儿领', '修正“示例文字被当成已填密钥”的误会']
    },
    {
      v: 'r147', d: '2026-12-19',
      items: ['内置沈星回样本（除夕电话 78 秒），一键练声不用自己找素材']
    },
    {
      v: 'r146', d: '2026-12-19',
      items: ['新增“练一个专属音色（声音克隆）”面板', '练好后自动填进 Voice ID 并试听']
    },
    {
      v: 'r145', d: '2026-12-19',
      items: ['填了 MiniMax 密钥却选错服务时自动纠正', '设置页新增“测试语音（出错会显示原因）”']
    },
    {
      v: 'r144', d: '2026-12-18',
      items: ['“退出快照”重新划入受保护，避免启动变慢']
    },
    {
      v: 'r140 ~ r143', d: '2026-12-18',
      items: ['存储体检：单位修正为 KB/MB，清理前会保护关键键', '表情体检不再误报“0 个”']
    },
    {
      v: 'r132 ~ r139', d: '2026-12-18',
      items: ['根治“退出再进表情变灰框”：不再用去图快照覆盖完整数据', '云备份上线：GitHub 私有仓库每日自动备份', '一键备份到手机（含表情图片）']
    }
  ];

  function esc(s) { return String(s).replace(/[<>&]/g, function (c) { return { '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c]; }); }

  function showLog() {
    var old = document.getElementById('e11-log-mask');
    if (old) { old.remove(); return; }
    var mask = document.createElement('div');
    mask.id = 'e11-log-mask';
    mask.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.42);z-index:99999;display:flex;align-items:flex-end;';
    var body = LOGS.map(function (g) {
      return '<div style="margin-bottom:16px;">' +
        '<div style="font-size:13px;font-weight:700;color:#111;margin-bottom:6px;">' +
        esc(g.v) + '<span style="font-weight:400;color:#8E8E93;font-size:11px;margin-left:8px;">' + esc(g.d) + '</span></div>' +
        g.items.map(function (t) {
          return '<div style="font-size:12.5px;color:#3C3C43;line-height:1.65;padding-left:12px;position:relative;">' +
            '<span style="position:absolute;left:0;color:#007AFF;">·</span>' + esc(t) + '</div>';
        }).join('') +
        '</div>';
    }).join('');
    mask.innerHTML =
      '<div style="width:100%;max-height:82vh;background:#fff;border-radius:18px 18px 0 0;padding:18px 20px 26px;overflow:auto;">' +
      '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px;">' +
      '<div style="font-size:16px;font-weight:700;">更新日志' +
      '<div id="e11-curver" style="font-size:11px;font-weight:400;color:#8E8E93;margin-top:3px;">当前版本：检测中…</div></div>' +
      '<button id="e11-log-close" style="border:none;background:#F2F2F7;color:#007AFF;border-radius:999px;padding:6px 14px;font-size:13px;">关闭</button>' +
      '</div>' + body + '</div>';
    document.body.appendChild(mask);
    (function () {
      var el = mask.querySelector('#e11-curver');
      if (!el) return;
      var local = String(window.__E11_BUILD || '');
      el.textContent = '当前版本：' + (local ? local.replace(/^\d{4}-\d{2}-\d{2}/, '') : '未知');
      fetch('./version.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) {
        var remote = String((j && j.build) || '');
        if (!remote) return;
        el.textContent = '当前版本：' + local.replace(/^\d{4}-\d{2}-\d{2}/, '') +
          '　线上最新：' + remote.replace(/^\d{4}-\d{2}-\d{2}/, '') +
          (remote === local ? '　✓ 已是最新' : '　⚠ 点下面的“强制拉取”');
      }).catch(function () {});
    })();
    mask.addEventListener('click', function (e) { if (e.target === mask) mask.remove(); });
    mask.querySelector('#e11-log-close').addEventListener('click', function () { mask.remove(); });
  }

  function forceFresh() {
    var tip = '正在强制拉取最新版本…';
    try { toast(tip); } catch (e) {}
    var go = function () {
      try {
        var u = new URL(location.href);
        u.searchParams.set('__e11fresh', '1');
        u.searchParams.set('t', Date.now().toString(36));
        location.replace(u.href);
      } catch (e) { try { location.reload(); } catch (_) {} }
    };
    try {
      if (navigator.serviceWorker && navigator.serviceWorker.getRegistrations) {
        navigator.serviceWorker.getRegistrations().then(function (rs) {
          return Promise.all(rs.map(function (r) { try { return r.unregister(); } catch (e) { return null; } }));
        }).then(function () {
          return (window.caches && caches.keys) ? caches.keys() : [];
        }).then(function (ks) {
          ks = (ks || []).filter(function (k) { return String(k).indexOf('e11-shell-') === 0; });
          return Promise.all(ks.map(function (k) { try { return caches.delete(k); } catch (e) { return null; } }));
        }).then(go, go);
        setTimeout(go, 4000);
        return;
      }
    } catch (e) {}
    go();
  }

  function mkRow(label, sub, onClick) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'ios-row';
    b.style.cssText = 'display:flex;align-items:center;width:100%;background:transparent;border:none;padding:14px 16px;text-align:left;';
    b.innerHTML = '<span class="ios-row-label" style="flex:1;font-size:15px;">' + esc(label) +
      (sub ? '<span style="display:block;font-size:11px;color:#8E8E93;margin-top:2px;">' + esc(sub) + '</span>' : '') +
      '</span><span class="ios-chev">›</span>';
    b.addEventListener('click', onClick);
    return b;
  }

  function inject() {
    if (document.getElementById('e11-log-row')) return;
    var anchor = document.querySelector('[data-ios-val="general"]');
    if (!anchor) return;
    var list = anchor.closest('.ios-list') || anchor.parentNode;
    if (!list) return;
    var wrap = document.createElement('div');
    wrap.id = 'e11-log-row';
    wrap.style.cssText = 'margin-top:10px;background:#fff;border-radius:12px;overflow:hidden;';
    wrap.appendChild(mkRow('更新日志', '每次更新改了什么，都在这里', showLog));
    var line = document.createElement('div');
    line.style.cssText = 'height:1px;background:#F2F2F7;margin-left:16px;';
    wrap.appendChild(line);
    wrap.appendChild(mkRow('强制拉取最新版本', '卡在旧版本时点这里，不会丢数据', forceFresh));
    list.parentNode.insertBefore(wrap, list.nextSibling);
  }

  setInterval(inject, 1500);
})();
