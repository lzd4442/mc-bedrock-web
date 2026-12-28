
  const stage = document.getElementById('stage');

  // ---------- 界面转场：颜色显现 + 左进 / 慢慢褪去 + 左出 ----------
  const ORE_OUT = 280;
  function oreShow(el){
    if (el._oreTimer) { clearTimeout(el._oreTimer); el._oreTimer = null; }
    const wasClosing = el.classList.contains('closing');
    el.classList.remove('closing');
    el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
    if (!el.classList.contains('open')) el.classList.add('open');
    else if (!wasClosing) { /* 已显示，不重播 */ }
  }
  function oreHide(el){
    if (!el.classList.contains('open')) return;
    if (el._oreTimer) clearTimeout(el._oreTimer);
    el.classList.remove('closing');
    void el.offsetWidth;
    el.classList.add('closing');
    el._oreTimer = setTimeout(() => {
      el.classList.remove('open','closing');
      el._oreTimer = null;
    }, ORE_OUT);
  }

  // ---------- 所有按钮短摁即深压，不依赖长按 ----------
  const PRESS_SEL = 'button, .btn, .icon-btn, .inbox-row, .world-card, .side-tab, ' +
                    '.play-tab, .social-tab, .card, .del, .checkbox, .grid-toggle, ' +
                    '.friend-row, .inbox-tab, .social-close, .shelf-close, .scroll-hint' +
                    ', .touch-btn, .top-btn, .hot-slot, .hot-dots, .inv-cell, .inv-hslot, .inv-tab' +
                    ', .dr-tab, .dr-slot, .dr-skin-card, .dr-empty-slot, .dr-subtab, .dr-group-head, .dr-item';
  document.addEventListener('pointerdown', e => {
    const el = e.target.closest && e.target.closest(PRESS_SEL);
    if (!el) return;
    el.classList.add('pressed');
    clearTimeout(el._pressTimer);
    el._pressTimer = setTimeout(() => el.classList.remove('pressed'), 170);
  }, true);
  document.addEventListener('pointercancel', () => {
    document.querySelectorAll('.pressed').forEach(x => { clearTimeout(x._pressTimer); x.classList.remove('pressed'); });
  }, true);

  function fit() {
    const w = innerWidth, h = innerHeight;
    // 移动端：粗指针 或 移动 UA；竖屏时由 CSS transform 强制旋成横屏，无需用户转屏
    const mobile = matchMedia('(pointer: coarse)').matches
                || /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
    const rot = mobile && h > w;
    window.__forceLandscape = rot;
    // 旋转后视觉尺寸变成 788×1400，按这个口径重新等比缩放，自动铺满
    const s = rot ? Math.min(w / 788, h / 1400) : Math.min(w / 1400, h / 788);
    // 桌面大屏单独补偿：手机维持 1.05（上次定好的值），桌面按大屏放大，
    // 并给小字一个「物理像素保底」——大屏 s>1 时 CSS 下限按 s 反推，避免字号被画布缩放吃掉。
    // 嫌桌面字还小/还大，只改这一处：DESKTOP_FONT_SCALE 与 DESKTOP_MIN_PHYSICAL
    const DESKTOP_FONT_SCALE = 1.30, DESKTOP_MIN_PHYSICAL = 12;
    document.documentElement.style.setProperty('--font-scale',
      mobile ? '1.05' : String(DESKTOP_FONT_SCALE));
    document.documentElement.style.setProperty('--font-min',
      mobile ? '18px' : (DESKTOP_MIN_PHYSICAL / Math.max(s, .5)).toFixed(2) + 'px');
    stage.style.transform = `translate(-50%, -50%) rotate(${rot ? 90 : 0}deg) scale(${s})`;
    stage.dataset.rotated = rot ? '90' : '0';
  }
  addEventListener('resize', fit);
  addEventListener('orientationchange', fit);
  matchMedia('(orientation: portrait)').addEventListener?.('change', fit);
  fit();

  let toastTimer;
  function toast(msg) {
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 1600);
  }
  document.querySelectorAll('[data-open]').forEach(el => {
    el.addEventListener('click', () => {
      if (el.id === 'btn-settings'){ if(window.__openSettings) window.__openSettings('video'); return; }
      toast('打开：' + el.dataset.open);
    });
  });

  const shelf = document.getElementById('shelf');
  function setShelf(open){ shelf.classList.toggle('open', open); stage.classList.toggle('shelf-open', open); }
  document.getElementById('scroll-hint').addEventListener('click', () => setShelf(true));
  document.getElementById('shelf-close').addEventListener('click', () => setShelf(false));
  document.addEventListener('wheel', e => {
    if (e.deltaY > 20) setShelf(true);
    if (e.deltaY < -20) setShelf(false);
  }, {passive:true});
  addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') setShelf(true);
    if (e.key === 'Escape') setShelf(false);
  });

  // ---------- 收件箱 ----------
  const inbox = document.getElementById('inbox-screen');
  const inboxDetail = document.getElementById('inbox-detail');
  const MAILS = [
    { id:'friends', group:'recent', unread:true,
      title:'关于这个好友列表', from:'Minecraft', date:'24-12-2026',
      hero:'{{asset:assets/ui/829b97f47c17.jpg}}',
      body:'好友列表功能已更新完成。这里是主菜单右上角的社交抽屉：SOCIAL 顶栏、World / People / Party 三个标签、搜索框、按在线与离线分组的好友、不同模样的头像、像素状态方块，以及图标旁的在线人数。' },
    { id:'main', group:'history', unread:false,
      title:'关于这个主菜单', from:'Minecraft', date:'23-12-2026',
      hero:'{{asset:assets/ui/dfd67eca1e1f.webp}}',
      body:'这里是 MinecraftBedrock Edition 主菜单：左侧的四个按钮、右上角的图标、Steve 与他的名牌、至深寒意的全景背景，以及向下滚动后的世界列表和收件箱。' }
  ];
  function closeInbox(){ oreHide(inbox); oreHide(inboxDetail); stage.classList.remove('inbox-open'); }
  function renderInbox(){
    ['recent','history'].forEach(g => {
      const box = document.getElementById('inbox-' + g);
      box.innerHTML = '';
      MAILS.filter(m => m.group === g).forEach(m => {
        const row = document.createElement('div');
        row.className = 'inbox-row';
        row.innerHTML =
          `<div class="body">` +
            `<span class="dot"${m.unread ? '' : ' style="visibility:hidden"'}></span>` +
            `<div class="text"><div class="title">${m.title}</div><div class="from">${m.from}</div></div>` +
            `<div class="date">${m.date}</div>` +
          `</div>` +
          `<div class="del"><img src="{{asset:assets/ui/143759bd03b0.png}}" alt=""><span>Delete</span></div>`;
        row.addEventListener('click', () => openMail(m));
        row.querySelector('.del').addEventListener('click', e => {
          e.stopPropagation();
          MAILS.splice(MAILS.indexOf(m), 1);
          oreHide(inboxDetail);
          renderInbox();
        });
        box.appendChild(row);
      });
    });
    const badge = document.getElementById('inbox-badge');
    const unread = MAILS.filter(m => m.unread).length;
    badge.textContent = unread;
    badge.style.display = unread ? '' : 'none';
    document.getElementById('inbox-history-group').hidden = !MAILS.some(m => m.group === 'history');
    document.getElementById('inbox-empty').hidden = MAILS.length > 0;
  }
  function openMail(m){
    m.unread = false;
    document.getElementById('inbox-hero').src = m.hero;
    document.getElementById('inbox-hero').alt = m.title;
    document.getElementById('inbox-detail-title').textContent = m.title;
    document.getElementById('inbox-detail-meta').textContent = m.from + ' · ' + m.date;
    document.getElementById('inbox-detail-body').textContent = m.body;
    oreShow(inboxDetail);
    renderInbox();
  }
  renderInbox();
  document.getElementById('btn-inbox').addEventListener('click', () => {
    oreShow(inbox);
    oreHide(inboxDetail);
    setShelf(false);
    stage.classList.add('inbox-open');
  });
  document.getElementById('inbox-back').addEventListener('click', closeInbox);
  document.getElementById('inbox-detail-back').addEventListener('click', () => oreHide(inboxDetail));
  document.getElementById('inbox-settings').addEventListener('click', () => toast('打开：收件箱设置'));
  addEventListener('keydown', e => { if (e.key === 'Escape') closeInbox(); });

  // ---------- 社交抽屉 / 好友列表 ----------
  const socialDrawer = document.getElementById('social-drawer');
  const socialScrim  = document.getElementById('social-scrim');
  const socialBody   = document.getElementById('social-body');
  const socialFilter = document.getElementById('social-filter');
  // 在线好友显示彩色头像，离线好友显示同角色的灰度头像
  const AV = {
    steve:'{{rawb64:assets/ui/5fc25f983d08.png}}', makena:'{{rawb64:assets/ui/67f56564757b.png}}', noor:'{{rawb64:assets/ui/011651820b1a.png}}',
    sunny:'{{rawb64:assets/ui/9fccbbd381b4.png}}', ari:'{{rawb64:assets/ui/ec912e599fef.png}}', kai:'{{rawb64:assets/ui/3b699fa365ec.png}}'
  };
  const AV_GRAY = {
    steve:'{{rawb64:assets/ui/5922389f10da.png}}', makena:'{{rawb64:assets/ui/0f17e2919834.png}}', noor:'{{rawb64:assets/ui/2fcb7f487518.png}}',
    sunny:'{{rawb64:assets/ui/a092c427b217.png}}', ari:'{{rawb64:assets/ui/6d18acff3358.png}}', kai:'{{rawb64:assets/ui/abaf36b5e482.png}}'
  };
  const STATUS = { on:'iVBORw0KGgoAAAANSUhEUgAAAAwAAAAMCAYAAABWdVznAAAANklEQVR4nGOU8uX7z0ACYGFgYGBImRxDlOI5uUsgGpDBxQcPCNtASBEyYCJa5agGEgAjqUkDANG6CycMkj3wAAAAAElFTkSuQmCC', off:'iVBORw0KGgoAAAANSUhEUgAAAAwAAAAMCAYAAABWdVznAAAALUlEQVR4nGPs6pr0n4EEwESKYgYGBgYWGKOsLI8Rn0KYS0i2YVQDMYCR5jENAFMGCWP5j/dKAAAAAElFTkSuQmCC' };
  const FRIENDS = [
    { gt:'filex',  av:'steve',  act:'线上', on:true  },
    { gt:'Makena', av:'makena', act:'线上', on:true  },
    { gt:'Noor',   av:'noor',   act:'离线', on:false },
    { gt:'Sunny',  av:'sunny',  act:'离线', on:false },
    { gt:'Ari',    av:'ari',    act:'离线', on:false },
    { gt:'Kai',    av:'kai',    act:'离线', on:false }
  ];
  let socialTab = 'people';

  function friendRow(f){
    const row = document.createElement('div');
    row.className = 'friend-row';
    row.innerHTML =
      `<img class="face" src="data:image/png;base64,${f.on ? AV[f.av] : AV_GRAY[f.av]}" alt="">` +
      `<div class="who"><div class="gt">${f.gt}</div><div class="act">${f.act}</div></div>` +
      `<img class="status" src="data:image/png;base64,${f.on ? STATUS.on : STATUS.off}" alt="${f.on?'在线':'离线'}">`;
    row.addEventListener('click', () => toast('查看：' + f.gt + ' 的个人资料'));
    return row;
  }
  function renderSocial(){
    socialBody.innerHTML = '';
    const q = socialFilter.value.trim().toLowerCase();
    if (socialTab === 'party'){
      const empty = document.createElement('div');
      empty.className = 'social-empty';
      empty.innerHTML = `<div>还没有队伍。<br>创建队伍就能和好友一起游玩。</div><button class="create">Create party</button>`;
      empty.querySelector('.create').addEventListener('click', () => toast('打开：创建队伍'));
      socialBody.appendChild(empty);
      return;
    }
    if (socialTab === 'world'){
      const empty = document.createElement('div');
      empty.className = 'social-empty';
      empty.innerHTML = `<div>你还没有加入世界。<br>进入多人游戏后，这里会显示世界中的玩家。</div>`;
      socialBody.appendChild(empty);
      return;
    }
    const list = FRIENDS.filter(f => !q || f.gt.toLowerCase().includes(q));
    const groups = [['在线好友', list.filter(f=>f.on)], ['离线好友', list.filter(f=>!f.on)]];
    let shown = 0;
    groups.forEach(([label, items]) => {
      if (!items.length) return;
      shown += items.length;
      const h = document.createElement('div');
      h.className = 'social-group';
      h.textContent = `${label} (${items.length})`;
      socialBody.appendChild(h);
      items.forEach(f => socialBody.appendChild(friendRow(f)));
    });
    if (!shown){
      const empty = document.createElement('div');
      empty.className = 'social-empty';
      empty.innerHTML = `<div>没有找到匹配的玩家。</div>`;
      socialBody.appendChild(empty);
    }
  }
  function openSocial(){
    closeInbox(); setShelf(false);
    socialDrawer.classList.add('open');
    socialScrim.classList.add('open');
    renderSocial();
  }
  function closeSocial(){
    socialDrawer.classList.remove('open');
    socialScrim.classList.remove('open');
    socialFilter.value = '';
  }
  document.getElementById('btn-social').addEventListener('click', openSocial);
  document.getElementById('social-close').addEventListener('click', closeSocial);
  socialScrim.addEventListener('click', closeSocial);
  socialFilter.addEventListener('input', renderSocial);
  document.querySelectorAll('.social-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.social-tab').forEach(b => b.classList.remove('selected'));
      btn.classList.add('selected');
      socialTab = btn.dataset.tab;
      renderSocial();
    });
  });
  addEventListener('keydown', e => { if (e.key === 'Escape') closeSocial(); });

  // ---------- 假的 Play / 创建世界（Ore UI） ----------
  const playScreen  = document.getElementById('play-screen');
  const createScreen= document.getElementById('create-screen');
  const loadingScreen = document.getElementById('loading-screen');
  const loadDialog = document.getElementById('load-dialog');
  const loadFill   = document.getElementById('load-fill');
  const playGrid   = document.getElementById('play-grid');
  const settingsBox= document.getElementById('create-settings');
  const THUMBS = [
    '{{asset:assets/ui/6c3565624999.png}}',
    '{{asset:assets/ui/1dd6b76390cd.png}}',
    '{{asset:assets/ui/17707eb98176.png}}',
    '{{asset:assets/ui/9600499e41f1.png}}',
    '{{asset:assets/ui/4e8b55362d03.png}}',
    '{{asset:assets/ui/3977064d31a5.png}}'
  ];
  const TEST_SEED = '20261224';        // 唯一的预置世界固定用这个测试种子
  const WORLDS = [
    { name:'Grassy Hill', mode:'Survival', date:'12/14/26', tag:'', tagCls:'',
      thumb:3, players:'', fav:false, seed:TEST_SEED }
  ];
  const worldState = { name:'My World', mode:'Survival', difficulty:'Normal', map:false, chest:false, seed:'' };
  window.__worldState = worldState;
  let activeSeed = TEST_SEED;
  function makeRandomSeed(){
    // 19 位十进制数，首位不为 0
    let out = String(1 + Math.floor(Math.random()*9));
    for (let i=1;i<19;i++) out += Math.floor(Math.random()*10);
    return out;
  }
  let currentTab = 'general';
  let loadingFromCreate = false;

  function worldCard(w){
    const el = document.createElement('div');
    el.className = 'world-card';
    el.innerHTML =
      `<img class="thumb" src="${THUMBS[w.thumb]}" alt="">` +
      (w.tag ? `<span class="tag ${w.tagCls}">${w.tag}</span>` : '') +
      (w.fav ? `<img class="fav" src="{{asset:assets/ui/36a7d6f8207f.png}}" alt="收藏">` : '') +
      `<span class="mode">${w.mode}</span>` +
      `<div class="info"><div class="name">${w.name}</div>` +
        `<div class="sub">${w.date}</div>` +
        (w.players ? `<div class="players">${w.players}</div>` : '') +
        `<button class="edit"><img src="{{asset:assets/ui/8c816f14ad45.png}}" alt="编辑"></button>` +
      `</div>`;
    el.addEventListener('click', e => {
      if (e.target.closest('.edit')) { toast('打开：编辑世界'); return; }
      startLoading(false, w.seed || TEST_SEED);
    });
    return el;
  }
  function renderPlay(){
    playGrid.innerHTML = '';
    WORLDS.forEach(w => playGrid.appendChild(worldCard(w)));
    document.querySelector('.play-tab[data-ptab="worlds"]').innerHTML =
      `<img src="{{asset:assets/ui/49a1dd3fb598.png}}" alt="">Worlds (${WORLDS.length})`;
    document.getElementById('play-pager').textContent = `1 / ${Math.ceil(WORLDS.length/6)}`;
  }
  renderPlay();

  function openPlay(){
    closeInbox(); closeSocial(); setShelf(false);
    oreHide(createScreen);
    oreShow(playScreen);
  }
  function closePlay(){ oreHide(playScreen); }

  function segBind(sel, key){
    const seg = settingsBox.querySelector(sel);
    if (!seg) return;
    seg.querySelectorAll('button').forEach(b => {
      b.addEventListener('click', () => {
        seg.querySelectorAll('button').forEach(x => x.classList.remove('on'));
        b.classList.add('on');
        worldState[key] = b.dataset.v;
      });
    });
  }
  function cbBind(){
    settingsBox.querySelectorAll('.checkbox').forEach(cb => {
      cb.addEventListener('click', () => {
        const k = cb.dataset.cb;
        worldState[k] = !worldState[k];
        cb.classList.toggle('checked', worldState[k]);
      });
    });
  }
  function checkRow(label, key){
    return `<div class="toggle-row">${label}<span class="checkbox ${worldState[key]?'checked':''}" data-cb="${key}"><img src="{{asset:assets/ui/b5b7e0c7415e.png}}" alt=""></span></div>`;
  }
  function simpleTab(rows){
    settingsBox.innerHTML = rows.map(r => `<div class="setting-row">${r}</div>`).join('');
    cbBind();
  }
  function renderSettings(tab){
    currentTab = tab;
    if (tab !== 'general'){
      const map = {
        advanced: ['<div class="setting-label">World Type</div><div class="seg" id="seg-type"><button class="on" data-v="Infinite">Infinite</button><button data-v="Flat">Flat</button><button data-v="Old">Old</button></div>',
                   `<div class="setting-label">Seed</div><input class="setting-input" id="world-seed" maxlength="32" value="${worldState.seed}" placeholder="Leave empty for random">`],
        multiplayer: [checkRow('Multiplayer Game','mp'), checkRow('Visible to LAN Players','lan')],
        cheats: [checkRow('Daylight cycle','day'), checkRow('Keep inventory','keep'), checkRow('Mob spawning','mob')],
        resource: ['<div class="setting-label">My Packs</div><div class="setting-desc">No resource packs activated.</div>'],
        behavior: ['<div class="setting-label">My Packs</div><div class="setting-desc">No behavior packs activated.</div>'],
        experiments: [checkRow('Experimental Gameplay','exp')]
      };
      simpleTab(map[tab] || []);
      segBind('#seg-type','type');
      const seedInput = document.getElementById('world-seed');
      if (seedInput) seedInput.addEventListener('input', e => { worldState.seed = e.target.value; });
      return;
    }
    settingsBox.innerHTML =
      `<div class="setting-row">
        <div class="setting-label">World Name</div>
        <input class="setting-input" id="world-name" maxlength="30" value="${worldState.name}">
      </div>
      <div class="setting-row">
        <div class="setting-label">Game Mode</div>
        <div class="seg" id="seg-mode"><button class="${worldState.mode==='Survival'?'on':''}" data-v="Survival">Survival</button><button class="${worldState.mode==='Creative'?'on':''}" data-v="Creative">Creative</button></div>
        <div class="setting-desc">Explore a mysterious world where you build, collect, craft, and fight monsters.</div>
      </div>
      <div class="setting-row">
        <div class="setting-label">Difficulty</div>
        <div class="seg" id="seg-diff">${['Peaceful','Easy','Normal','Hard'].map(d=>`<button class="${worldState.difficulty===d?'on':''}" data-v="${d}">${d}</button>`).join('')}</div>
        <div class="setting-desc">Hostile mobs spawn and deal standard damage. Hunger depletes and health drains down to half a heart.</div>
      </div>
      <div class="setting-row">
        ${checkRow('Starting Map','map')}
        ${checkRow('Bonus Chest','chest')}
      </div>
      <div class="achv-warn">You can't earn achievements. <u>Read more</u></div>`;
    document.getElementById('world-name').addEventListener('input', e => { worldState.name = e.target.value; });
    segBind('#seg-mode','mode');
    segBind('#seg-diff','difficulty');
    cbBind();
    settingsBox.querySelector('.achv-warn u').addEventListener('click', () => toast('打开：成就说明'));
  }
  renderSettings('general');

  function openCreate(){
    closeSocial(); closeInbox();
    worldState.seed = '';
    if (currentTab !== 'general') renderSettings(currentTab);
    oreHide(playScreen);
    oreShow(createScreen);
  }
  function closeCreate(){
    oreHide(createScreen);
    openPlay();
  }
  document.getElementById('btn-play').addEventListener('click', openPlay);
  document.getElementById('play-back').addEventListener('click', closePlay);
  document.getElementById('play-social').addEventListener('click', openSocial);
  document.getElementById('play-create').addEventListener('click', openCreate);
  document.getElementById('play-import').addEventListener('click', () => toast('打开：导入世界'));
  document.getElementById('play-grid-toggle').addEventListener('click', () => toast('切换：列表视图'));
  const EMPTY_TABS = {
    realms:  { big:'NO REALMS FOUND',  small:"You don't have any Realms yet." },
    servers: { big:'NO SERVERS FOUND', small:'Nothing to show here.' }
  };
  function showPlayTab(tab){
    const empty = tab !== 'worlds';
    document.getElementById('play-tools').hidden = empty;
    playGrid.hidden = empty;
    document.getElementById('play-pager').hidden = empty;
    document.getElementById('play-scrollbar').hidden = empty;
    document.getElementById('play-empty').classList.toggle('show', empty);
    if (empty){
      document.getElementById('play-empty-big').textContent = EMPTY_TABS[tab].big;
      document.getElementById('play-empty-small').textContent = EMPTY_TABS[tab].small;
    } else renderPlay();
  }
  document.querySelectorAll('.play-tab').forEach(b => {
    b.addEventListener('click', () => {
      document.querySelectorAll('.play-tab').forEach(x => x.classList.remove('selected'));
      b.classList.add('selected');
      showPlayTab(b.dataset.ptab);
    });
  });
  document.getElementById('create-back').addEventListener('click', closeCreate);
  document.getElementById('world-create-realms').addEventListener('click', () => toast('打开：在 Realm 上创建'));
  document.querySelectorAll('.side-tab').forEach(b => {
    b.addEventListener('click', () => {
      document.querySelectorAll('.side-tab').forEach(x => x.classList.remove('selected'));
      b.classList.add('selected');
      renderSettings(b.dataset.stab);
    });
  });
  document.getElementById('world-create').addEventListener('click', () => startLoading(true));

  const loadStage = document.getElementById('load-stage');
  const loadNum   = document.getElementById('load-num');
  const loadTip   = document.getElementById('load-tip');
  const loadTitle = document.getElementById('load-title');
  const loadStatus= document.getElementById('load-status');
  const LOAD_TIPS = [
    'Sleep in a bed to set your spawn point.',
    "Don't dig straight down!",
    'Torches keep monsters from spawning.',
    'Diamonds are found deep underground.'
  ];
  let loadTimers = [];
  function setProgress(p){
    loadFill.style.width = p + '%';
    loadNum.textContent = p + '%';
  }
  function startLoading(fromCreate, worldSeed){
    loadingFromCreate = fromCreate;
    // 创建时：填了种子就用填的，否则随机 19 位；点已有世界：用它的种子，预置世界恒为测试种子
    activeSeed = fromCreate
      ? ((worldState.seed || '').trim() || makeRandomSeed())
      : (worldSeed || TEST_SEED);
    applyWorldSeed(activeSeed);
    closeSocial();
    loadTimers.forEach(clearTimeout); loadTimers = [];
    loadFill.style.transition = 'width .3s linear';
    setProgress(0);
    loadTitle.textContent = fromCreate ? 'GENERATING WORLD' : 'LOADING WORLD';
    loadStatus.textContent = fromCreate ? 'GENERATING WORLD' : 'LOADING WORLD';
    loadStage.textContent = 'LOADING RESOURCES';
    loadTip.textContent = 'TIP: ' + LOAD_TIPS[Math.floor(Math.random()*LOAD_TIPS.length)];
    oreHide(loadDialog);
    document.querySelector('.dlg-body').innerHTML = fromCreate
      ? "The world was created,<br>but couldn't be opened."
      : "The world couldn't be opened.";
    oreShow(loadingScreen);
    [[180,12,'LOADING RESOURCES'],[480,32,'BUILDING TERRAIN'],[820,55,'BUILDING TERRAIN'],
     [1150,74,'GENERATING STRUCTURES'],[1500,88,'GENERATING STRUCTURES'],[1900,100,'LOADING...']]
      .forEach(([t,p,s]) => loadTimers.push(setTimeout(() => {
        if (!loadingScreen.classList.contains('open')) return;
        setProgress(p); loadStage.textContent = s;
      }, t)));
    // 加载完成直接进真实世界，不再弹「进不去」
    loadTimers.push(setTimeout(() => {
      if (!loadingScreen.classList.contains('open')) return;
      enterGame();
    }, 2350));
  }
  document.getElementById('load-ok').addEventListener('click', () => {
    loadTimers.forEach(clearTimeout); loadTimers = [];
    oreHide(loadDialog);
    oreHide(loadingScreen);
    if (loadingFromCreate){
      const name = (worldState.name || 'My World').trim() || 'My World';
      WORLDS.unshift({ name, mode:worldState.mode, date:'24-12-2026',
        tag:'', tagCls:'', thumb:0, players:'', fav:false, seed:activeSeed });
      renderPlay();
      closeCreate();
    }
  });
  addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (document.getElementById('chat-screen').classList.contains('open')) { closeChat(); return; }
    if (document.getElementById('inv-screen').classList.contains('open')) { closeInventory(); return; }
    if (gameLayer.classList.contains('open')) { exitGame(); return; }
    if (loadingScreen.classList.contains('open')) return;
    if (createScreen.classList.contains('open')) closeCreate();
    else if (playScreen.classList.contains('open')) closePlay();
  });
























































  // ================= 真实可玩世界：区块化无限地形 =================
  // 贴图取自用户提供的原生资源包（旧版目录名，新版纹理），灰度遮罩已按新版生物群系色着色
  const gameLayer = document.getElementById('game-layer');
  const ATLAS_SRC = "{{asset:assets/ui/0efba95d9e6c.png}}";
  const CLOUD_SRC = "{{asset:assets/ui/7a3567d38389.png}}";
  const CLOUD_Y = 148;   // 相对地表 ~60 格，正常平视时落在视野上缘
  const AC = 8, AR = 3;
  const T = { GTOP:0, GSIDE:1, GSNOW:2, DIRT:3, STONE:4, COBBLE:5, BEDROCK:6,
    SAND:7, GRAVEL:8, SNOW:9, ICE:10, PICE:11, BICE:12, WATER:13,
    LOG:14, LOGTOP:15, PLANKS:16, COAL:17, GLASS:18, SBRICK:19, LEAVES:20 };
  const B = { AIR:0, GRASS:1, DIRT:2, STONE:3, SAND:4, GRAVEL:5, SNOW:6, ICE:7,
    PICE:8, BICE:9, WATER:10, LOG:11, LEAVES:12, BEDROCK:13, COBBLE:14,
    COAL:15, GLASS:16, PLANKS:17, SBRICK:18 };
  const CH = 16, H = 215, SEA = 76;   // 每区块 16×16×215，世界高度 215
  // 物品 id 与方块 id 错开：B 最大 18，19 = 水桶（背包里再没有可直接拿出的水方块）
  const I = { BUCKET:19 };
  const WATER_BUCKET_ICON = "{{asset:assets/ui/1d067180b376.png}}";
  // 快捷栏 9 格：放什么由选中格决定；采集到的方块会进当前选中格
  let hotItems = [B.GRASS, B.DIRT, B.STONE, B.COBBLE, B.SAND, B.PLANKS, B.GLASS, B.LOG, B.SBRICK];
  let selected = 0;
  const TILE_ICON = ["{{rawb64:assets/ui/75264692cb5b.png}}", "{{rawb64:assets/ui/bd915fe05ab4.png}}", "{{rawb64:assets/ui/69ef0225cf02.png}}", "{{rawb64:assets/ui/7bf734d55bd3.png}}", "{{rawb64:assets/ui/30da5219e321.png}}", "{{rawb64:assets/ui/59be0999a419.png}}", "{{rawb64:assets/ui/378f379cd45c.png}}", "{{rawb64:assets/ui/3121c3ca430a.png}}", "{{rawb64:assets/ui/34732419f08c.png}}", "{{rawb64:assets/ui/79face1bd4d8.png}}", "{{rawb64:assets/ui/29a638d32943.png}}", "{{rawb64:assets/ui/8a3fa5ecd58d.png}}", "{{rawb64:assets/ui/be2703ba7a2a.png}}", "{{rawb64:assets/ui/2a4f632261de.png}}", "{{rawb64:assets/ui/1a606f09522a.png}}", "{{rawb64:assets/ui/994180a52291.png}}", "{{rawb64:assets/ui/8e023c406bfa.png}}", "{{rawb64:assets/ui/2782c7ef7d5d.png}}", "{{rawb64:assets/ui/c8a4dcc72f46.png}}", "{{rawb64:assets/ui/1be7fdfbe9ea.png}}", "{{rawb64:assets/ui/c2a448380598.png}}"];
  const iconFor = b => b===I.BUCKET ? WATER_BUCKET_ICON : 'data:image/png;base64,' + TILE_ICON[tileOf(b,1)];
  const ci = (lx,y,lz) => (y*CH + lz)*CH + lx;
  const key = (cx,cz) => cx + ',' + cz;
  const voxels = new Map();            // 体素缓存，按区块惰性生成，天然无限
  const edits = new Map();             // seed -> Map<"x,y,z",id>，记录采集/放置，重进世界时恢复
  function editMap(){
    let m=edits.get(seedLabel);
    if(!m){ m=new Map(); edits.set(seedLabel,m); }
    return m;
  }


  // ================= 动态水：水桶放出的水源 + 会传播/扩散的流动水 =================
  // 体素里仍只有 B.WATER 一种方块；水的变体（水位）存在独立表里：
  // 0=水源(满)、1..7=离源的水平距离(越远越浅)、8=下落水柱；自然生成的海洋静水视作源
  const W_SRC=0, W_MAX=7, W_FALL=8, W_TICK=.25, W_LIMIT=24000;   // 每 5 游戏刻一方块 = 每秒 4 方块；总水格上限防失控
  const DIRS=[[1,0],[-1,0],[0,1],[0,-1]];
  const waterWorlds = new Map();                  // seed -> {cells, frontier, dirty, ticks}
  function waterWorld(){
    let w=waterWorlds.get(seedLabel);
    if(!w){ w={cells:new Map(), frontier:new Set(), dirty:false, ticks:0,
               layers:new Map(), falls:new Map()}; waterWorlds.set(seedLabel,w); }
    return w;
  }
  const wkey=(x,y,z)=>x+','+y+','+z;
  const waterH = l => .75*(8-l)/8;         // 源 .75 → 7 级 .094
  function waterLevelAt(x,y,z){
    const l=waterWorld().cells.get(wkey(x,y,z));
    if(l!==undefined) return l===W_FALL ? 0 : l;
    return blk(x,y,z)===B.WATER ? 0 : -1; // 海洋静水视作源；空气/固体返回 -1
  }
  // 顶面 4 个角各自取周围 2×2 格水位的平均高度。
  // 相邻水格共享的角，参与平均的 4 格完全相同 → 顶点高度一致，水面连成连续坡度而非一格一台阶
  function waterCorner(x,y,z,vx,vz){
    let sum=0,n=0;
    for(const ax of [vx-1,vx]) for(const az of [vz-1,vz]){
      const l=waterLevelAt(x+ax,y,z+az);
      if(l>=0){ sum+=waterH(l); n++; }
    }
    if(n) return sum/n;
    const own=waterLevelAt(x,y,z);
    return own>=0 ? waterH(own) : .75;
  }
  function waterCorners(x,y,z){
    return [waterCorner(x,y,z,0,0), waterCorner(x,y,z,1,0),
            waterCorner(x,y,z,0,1), waterCorner(x,y,z,1,1)];  // 索引 vz*2+vx
  }
  function waterHeight(x,y,z){
    const l=waterWorld().cells.get(wkey(x,y,z));
    if(l===undefined) return .75;          // 海洋静水
    if(l===W_FALL) return .875;            // 下落水柱
    return .75*(8-l)/8;
  }
  // Wiki「液体 § 扩散」：每个方向初始权重 999，寻找 4 格内到达低洼(需要流向的方块)的最短路
  function flowWeight(sx,sy,sz){
    const q=[[sx,sy,sz,0]], seen=new Set([wkey(sx,sy,sz)]);
    let head=0;
    while(head<q.length){
      const [x,y,z,d]=q[head++];
      if(d>0 && y>0 && blk(x,y,z)===B.AIR && blk(x,y-1,z)===B.AIR) return d;
      if(d>=4) continue;
      for(const [dx,dz] of DIRS){
        const nx=x+dx, nz=z+dz, k=wkey(nx,y,nz);
        if(seen.has(k) || blk(nx,y,nz)!==B.AIR) continue;
        seen.add(k); q.push([nx,y,nz,d+1]);
      }
    }
    return 999;
  }
  // 受影响区块排队重建：水铺得很开时，避免一 tick 内重建十几个区块造成明显卡顿
  let pendingRebuild = new Set();
  function flushRebuilds(limit){
    if(!pendingRebuild.size) return;
    const pcx=Math.floor(P.x/CH), pcz=Math.floor(P.z/CH);
    const arr=[...pendingRebuild].map(k=>{
      const [a,b]=k.split(',').map(Number);
      return {k,a,b,d:(a-pcx)*(a-pcx)+(b-pcz)*(b-pcz)};
    }).sort((x,y)=>x.d-y.d);   // 玩家附近的先刷新
    let n=0;
    for(const o of arr){
      if(n>=limit) break;
      pendingRebuild.delete(o.k);
      if(!meshes.has(o.k)) continue;
      dropMesh(o.k); buildChunkMesh(o.a,o.b); n++;
    }
  }
  // 批量写体素/编辑记录/水位，最后只重建一次受影响区块的网格
  function applyWaterChanges(changes){
    if(!changes.size) return;
    const w=waterWorld(), fm=w.cells, em=editMap(), ks=new Set();
    for(const [k,l] of changes){
      const [x,y,z]=k.split(',').map(Number);
      if(y<0||y>=H) continue;
      const cx=Math.floor(x/CH), cz=Math.floor(z/CH), lx=x-cx*CH, lz=z-cz*CH;
      getVox(cx,cz)[ci(lx,y,lz)] = l<0 ? B.AIR : B.WATER;
      em.set(k, l<0?B.AIR:B.WATER);
      if(l<0){ fm.delete(k); w.frontier.delete(k); w.layers.delete(k); w.falls.delete(k); }
      else fm.set(k,l);
      ks.add(key(cx,cz));
      if(lx===0) ks.add(key(cx-1,cz));
      if(lx===CH-1) ks.add(key(cx+1,cz));
      if(lz===0) ks.add(key(cx,cz-1));
      if(lz===CH-1) ks.add(key(cx,cz+1));
    }
    for(const k of ks) pendingRebuild.add(k);
    flushRebuilds(5);
    window.__waterCells=fm.size;
  }
  function placeWaterSource(x,y,z){
    if(y<0||y>=H) return false;
    const w=waterWorld(), k=wkey(x,y,z);
    w.frontier.add(k); w.dirty=true;
    w.layers.set(k,0); w.falls.set(k,y);
    applyWaterChanges(new Map([[k,W_SRC]]));
    window.__waterSources=(window.__waterSources||0)+1;
    return true;
  }
  let waterClock=0;
  function waterTick(){
    const w=waterWorld(), fm=w.cells;
    w.ticks++; window.__waterTicks=(window.__waterTicks||0)+1;
    const changes=new Map(), next=new Set();
    let quota = Math.max(0, W_LIMIT - fm.size);   // 本 tick 最多新增这么多水格
    const room=()=> quota>0;
    const grow=(k,l)=>{ if(changes.has(k)) return; changes.set(k,l); next.add(k); quota--; };
    const canFlow=(x,y,z)=> y>=0 && y<H && blk(x,y,z)===B.AIR;
    const solid=id=> id!==B.AIR && id!==B.WATER;
    // 1) 只有完整水源方块（W_SRC，0.75 高）能向外扩散水。
    //    铺出来的 1~7 级子块、下落水柱只是结果，不进扩散前沿、不再接力扩散，
    //    因此每个源最多铺出水平 7 格半径的一片水，绝不会连锁无限扩张。
    const sources=[];
    for(const [k,l] of fm) if(l===W_SRC) sources.push(k);
    const SBUDGET=64;                  // 源数量极少，正常只有几个
    let budget=0;
    const spread=(k)=>{
      const [x,y,z]=k.split(',').map(Number);
      next.add(k);                     // 源常驻前沿：地形被挖开后由它补回
      // 向下：由源逐 tick 推进一格水柱，直到接触方块或世界底部（水柱自身不扩散）
      let fy=w.falls.get(k);
      if(fy===undefined){ fy=y; w.falls.set(k,fy); }
      if(fy-1>=0 && blk(x,fy-1,z)===B.AIR){
        const bk=wkey(x,fy-1,z);
        if(room()){ grow(bk,W_FALL); w.falls.set(k,fy-1); }
      }
      // 水平：每 tick 推进一层（每 5 游戏刻一方块），最多 7 层；只走最低流动权重方向
      let layer=w.layers.get(k);
      if(layer===undefined){ layer=0; w.layers.set(k,0); }
      if(layer<W_MAX){
        const nl=layer+1, cand=[];
        for(let dx=-nl;dx<=nl;dx++) for(let dz=-nl;dz<=nl;dz++){
          if(Math.abs(dx)+Math.abs(dz)!==nl) continue;
          const nx=x+dx, nz=z+dz, nk=wkey(nx,y,nz);
          if(!canFlow(nx,y,nz)) continue;
          const cur=fm.get(nk);
          if(cur!==undefined && cur<=nl) continue;
          cand.push({nk, w:flowWeight(nx,y,nz)});
        }
        if(cand.length){
          const min=Math.min(...cand.map(o=>o.w));
          for(const o of cand) if(o.w===min && room()) grow(o.nk,nl);
        }
        w.layers.set(k,nl);
      } else {
        // 已铺满 7 层：只补回被挖开/填掉而缺失的格，不向外新扩一格
        for(let d=1;d<=W_MAX;d++) for(let dx=-d;dx<=d;dx++) for(let dz=-d;dz<=d;dz++){
          if(Math.abs(dx)+Math.abs(dz)!==d) continue;
          const nx=x+dx, nz=z+dz, nk=wkey(nx,y,nz);
          if(!canFlow(nx,y,nz)) continue;
          if(fm.get(nk)===undefined && room()) grow(nk,d);
        }
      }
    };
    for(const k of sources){ if(++budget>SBUDGET) break; spread(k); }
    // 2) 水源方块：水平紧挨 2+ 源，且下方是固体或另一个源 → 自己也变源
    for(const [k,l] of fm){
      if(l<=W_SRC || l===W_FALL || changes.has(k)) continue;
      const [x,y,z]=k.split(',').map(Number);
      let src=0;
      for(const [dx,dz] of DIRS){
        if(blk(x+dx,y,z+dz)!==B.WATER) continue;
        const nl=fm.get(wkey(x+dx,y,z+dz));
        if(nl===undefined || nl===W_SRC) src++;
      }
      const under=blk(x,y-1,z), ul=fm.get(wkey(x,y-1,z));
      if(src>=2 && (solid(under) || (under===B.WATER && (ul===undefined||ul===W_SRC)))){
        changes.set(k,W_SRC); next.add(k);   // 改已有格不占新增配额
      }
    }
    // 3) 消退：失去入流的流动水逐 tick 变回空气（挖掉源/填掉水后不留死水）
    if(w.dirty || w.ticks%4===0){
      let drained=0;
      for(const [k,l] of fm){
        if(l<=W_SRC || changes.has(k) || drained>=600) continue;
        const [x,y,z]=k.split(',').map(Number);
        let inflow=false;
        const up=fm.get(wkey(x,y+1,z));
        if(blk(x,y+1,z)===B.WATER && (up===W_FALL || up===undefined || up<l)) inflow=true;
        if(!inflow) for(const [dx,dz] of DIRS){
          if(blk(x+dx,y,z+dz)!==B.WATER) continue;
          const nl=fm.get(wkey(x+dx,y,z+dz));
          if(nl===undefined || nl<l){ inflow=true; break; }
        }
        if(!inflow){ changes.set(k,-1); drained++; }
      }
      w.dirty=false;
    }
    applyWaterChanges(changes);
    flushRebuilds(2);              // 没有新变化时也继续消化排队
    w.frontier=next;
    const dist={}; for(const l of fm.values()) dist[l]=(dist[l]||0)+1;
    window.__waterLevels=dist; window.__waterFrontier=next.size;
  }
  window.__waterDebug = { waterWorld, waterHeight, waterCorner, waterCorners, waterLevelAt, flowWeight, placeWaterSource, waterTick,
                          applyWaterChanges, blk, setBlock, getMeshes:()=>meshes, buildChunkMesh, dropMesh,
                          W_SRC, W_MAX, W_FALL, W_TICK, wkey };

  // ---- 柏林噪声（梯度噪声 + fBm），频率放低让群系与山丘更绵长 ----
  function makePerlin(seed){
    let s = seed >>> 0;
    const rnd = () => { s = (s*1664525 + 1013904223) >>> 0; return s/4294967296; };
    const perm = Array.from({length:256}, (_,i)=>i);
    for (let i=255; i>0; i--){ const j = Math.floor(rnd()*(i+1)); [perm[i],perm[j]]=[perm[j],perm[i]]; }
    const p = new Uint8Array(512);
    for (let i=0;i<512;i++) p[i] = perm[i & 255];
    const fade = t => t*t*t*(t*(t*6-15)+10);
    const lerp = (a,b,t) => a+(b-a)*t;
    const grad = (h,x,y) => { switch(h&3){case 0:return x+y;case 1:return -x+y;case 2:return x-y;default:return -x-y;} };
    return (x,y) => {
      const X = Math.floor(x)&255, Y = Math.floor(y)&255;
      x -= Math.floor(x); y -= Math.floor(y);
      const u = fade(x), v = fade(y);
      const aa=p[p[X]+Y], ab=p[p[X]+Y+1], ba=p[p[X+1]+Y], bb=p[p[X+1]+Y+1];
      return lerp(lerp(grad(aa,x,y),grad(ba,x-1,y),u),
                  lerp(grad(ab,x,y-1),grad(bb,x-1,y-1),u), v);
    };
  }
  // 噪声由当前世界种子派生；TEST_SEED 沿用最初那组常数，保证预置测试世界不变
  let nH = makePerlin(20261224), nB = makePerlin(778899), nT = makePerlin(4242);
  let seedMix = 0, seedLabel = TEST_SEED;
  function hashString(str){
    let h = 2166136261 >>> 0;
    for (let i=0;i<str.length;i++){ h ^= str.charCodeAt(i); h = Math.imul(h,16777619) >>> 0; }
    return h >>> 0;
  }
  // 非测试种子给噪声加坐标偏移，避免整数原点处梯度噪声恒为 0 导致不同种子起点雷同
  function withOffset(raw, ox, oz){ return (x,z) => raw(x+ox, z+oz); }
  function fbm(x,z){
    let a=0, amp=1, f=.0065, sum=0;
    for(let o=0;o<4;o++){ a += nH(x*f,z*f)*amp; sum+=amp; amp*=.5; f*=2; }
    return a/sum;
  }
  function heightAt(x,z){
    const h = 84 + fbm(x,z)*40 + (nB(x*.0025,z*.0025)-.25)*14;
    return Math.max(SEA-9, Math.min(H-10, Math.round(h)));
  }
  function biome(x,z,h){
    const cold = nB(x*.004+31,z*.004+17) > .22 || h > 94;   // 群系范围拉长
    const wet  = nT(x*.006,z*.006);
    let surf = B.GRASS;
    if (h <= SEA-2) surf = (wet>.1 ? B.SAND : B.GRAVEL);
    else if (cold) surf = (h>94 ? B.SNOW : (wet>.15 ? B.BICE : (wet>-.15 ? B.ICE : B.PICE)));
    else if (h < SEA+2) surf = B.SAND;
    return { surf, cold };
  }
  function hash2(x,z){
    let h = ((Math.imul(x,374761393) + Math.imul(z,668265263)) ^ 0x9e3779b9 ^ seedMix) >>> 0;
    h = ((h ^ (h>>>13)) * 1274126177) >>> 0;
    return ((h ^ (h>>>16)) >>> 0) / 4294967296;
  }

  // ---- 区块体素：纯局部生成，不查邻块，避免递归 ----
  function getVox(cx,cz){
    const k = key(cx,cz);
    let c = voxels.get(k);
    if (c) return c;
    c = new Uint8Array(CH*H*CH);
    voxels.set(k, c);                       // 先登记，后续写入不再触发生成
    const set = (lx,y,lz,id) => { if(lx>=0&&lx<CH&&lz>=0&&lz<CH&&y>=0&&y<H) c[ci(lx,y,lz)]=id; };
    const get = (lx,y,lz) => (lx>=0&&lx<CH&&lz>=0&&lz<CH&&y>=0&&y<H) ? c[ci(lx,y,lz)] : B.AIR;
    const heights = new Int16Array(CH*CH), surfs = new Uint8Array(CH*CH);
    for(let lx=0;lx<CH;lx++) for(let lz=0;lz<CH;lz++){
      const x=cx*CH+lx, z=cz*CH+lz;
      const h=heightAt(x,z), bi=biome(x,z,h);
      heights[lz*CH+lx]=h; surfs[lz*CH+lx]=bi.surf;
      for(let y=0;y<=h;y++){
        let id;
        if (y===0) id=B.BEDROCK;
        else if (y===h) id=bi.surf;
        else if (y>=h-3) id=(bi.surf===B.SAND||bi.surf===B.GRAVEL)?bi.surf:B.DIRT;
        else id = (nT(x*.1+y*.3,z*.1) > .74 && y>6 && y<h-5) ? B.COAL :
                  (nB(x*.07+y*.2,z*.07) > .81 && y>h-14) ? B.COBBLE : B.STONE;
        set(lx,y,lz,id);
      }
      if (h<SEA) for(let y=h+1;y<=SEA;y++) set(lx,y,lz,B.WATER);
    }
    // 树完全落在区块内（留 3 格边），无跨块写入，确定性哈希可重放
    for(let lx=3;lx<CH-3;lx++) for(let lz=3;lz<CH-3;lz++){
      const x=cx*CH+lx, z=cz*CH+lz, h=heights[lz*CH+lx];
      if (h<=SEA+1 || surfs[lz*CH+lx]!==B.GRASS) continue;
      if (hash2(x,z) <= .988) continue;
      const th = 4 + Math.floor(hash2(x+91,z+57)*3);
      for(let k2=1;k2<=th;k2++) if(get(lx,h+k2,lz)===B.AIR) set(lx,h+k2,lz,B.LOG);
      const cy=h+th;
      for(let dy=-2;dy<=2;dy++) for(let dx=-3;dx<=3;dx++) for(let dz=-3;dz<=3;dz++){
        if (dx*dx+dz*dz+dy*dy*1.6>9.5) continue;
        if (get(lx+dx,cy+dy,lz+dz)===B.AIR) set(lx+dx,cy+dy,lz+dz,B.LEAVES);
      }
    }
    return c;
  }
  function blk(x,y,z){
    if (y<0 || y>=H) return B.AIR;
    const cx=Math.floor(x/CH), cz=Math.floor(z/CH);
    return getVox(cx,cz)[ci(x-cx*CH, y, z-cz*CH)];
  }

  function tileOf(b, f){
    switch(b){
      case B.GRASS: return f===2 ? T.GTOP : (f===3 ? T.DIRT : T.GSIDE);
      case B.SNOW:  return f===2 ? T.SNOW : (f===3 ? T.DIRT : T.GSNOW);
      case B.LOG:   return (f===2||f===3) ? T.LOGTOP : T.LOG;
      case B.DIRT: return T.DIRT;      case B.STONE: return T.STONE;
      case B.SAND: return T.SAND;      case B.GRAVEL: return T.GRAVEL;
      case B.ICE: return T.ICE;        case B.PICE: return T.PICE;
      case B.BICE: return T.BICE;      case B.WATER: return T.WATER;
      case B.LEAVES: return T.LEAVES; case B.BEDROCK: return T.BEDROCK;
      case B.COBBLE: return T.COBBLE; case B.COAL: return T.COAL;
      case B.GLASS: return T.GLASS;   case B.PLANKS: return T.PLANKS;
      case B.SBRICK: return T.SBRICK;
    }
    return T.STONE;
  }
  // ---- 纹理旋转：按世界坐标确定性哈希，只做横向变化（0°/180° + 水平镜像）----
  // 不做 90°/270° 竖向旋转：那会把纹理的上下轴转成左右，横纹躺倒显得很怪
  // 排除带上下/方向语义的贴图（草边在上、雪草、原木竖纹），其余各向同性贴图都可横向变化
  const ROTABLE = new Set([
    T.GTOP, T.DIRT, T.STONE, T.COBBLE, T.BEDROCK, T.SAND, T.GRAVEL,
    T.SNOW, T.ICE, T.PICE, T.BICE, T.WATER, T.LOGTOP, T.PLANKS,
    T.COAL, T.GLASS, T.SBRICK, T.LEAVES
  ]);
  function rotHash(x,y,z,f){
    let h = (Math.imul(x,374761393) ^ Math.imul(y,668265263) ^ Math.imul(z,2246822519)
             ^ Math.imul(f+1,3266489917) ^ seedMix) >>> 0;
    h = Math.imul(h ^ (h>>>15), 2246822519) >>> 0;
    h = Math.imul(h ^ (h>>>13), 3266489917) >>> 0;
    return (h ^ (h>>>16)) >>> 0;
  }
  function rotatedUV(U,t,x,y,z,f){
    if(!ROTABLE.has(t)) return U;
    const h = rotHash(x,y,z,f);
    const half = (h >>> 1) & 1, flip = (h & 1) === 1;   // half=0/1 → 0°/180°，均为横向；flip 为水平镜像
    let A = half ? [U[2], U[3], U[0], U[1]] : [U[0], U[1], U[2], U[3]];
    if(flip) A = [A[1], A[0], A[3], A[2]];
    return A;
  }
  const opaque = id => id!==B.AIR && id!==B.WATER && id!==B.GLASS;
  const FACES = [
    { d:[ 1,0,0], v:[[1,0,1],[1,0,0],[1,1,0],[1,1,1]], s:.82 },
    { d:[-1,0,0], v:[[0,0,0],[0,0,1],[0,1,1],[0,1,0]], s:.82 },
    { d:[0, 1,0], v:[[0,1,1],[1,1,1],[1,1,0],[0,1,0]], s:1.0 },
    { d:[0,-1,0], v:[[0,0,0],[1,0,0],[1,0,1],[0,0,1]], s:.56 },
    { d:[0,0, 1], v:[[0,0,1],[1,0,1],[1,1,1],[0,1,1]], s:.70 },
    { d:[0,0,-1], v:[[1,0,0],[0,0,0],[0,1,0],[1,1,0]], s:.70 }
  ];
  let gRenderer, gScene, gCamera, gTex, cloudTex, cloudPlane, gAmbient=null, gameRunning=false, gameReady=false;
  const waterFilter = document.getElementById('water-filter');
  const FOG_SKY = new THREE.Color(0xa9ccef), FOG_WATER = new THREE.Color(0x1b5fb0);
  let fogMix = 0;   // 0=空气，1=水下，平滑过渡
  const meshes = new Map();               // key -> {mesh, faces}
  const R = 3, LOAD_PER_FRAME = 2;
  window.__faces = 0;
  const P = { x:8.5, y:90, z:8.5, vx:0, vz:0, vy:0, yaw:-.7, pitch:-.08, onGround:false };
  const keys = new Set();
  let jx=0, jy=0, jumpHeld=false, sneakHeld=false, lookDrag=false, lxLast=0, lyLast=0;
  let outline=null, particleGeo=null, colorMats=null, mineTimer=null, currentTarget=null;
  const particles=[];
  // 每种方块贴图中占比最多的颜色（自动从官方贴图统计，透明像素不计）
  const TILE_COLOR = [0x477135, 0x79553a, 0x79553a, 0x79553a, 0x7f7f7f, 0x888788, 0x333333, 0xdacfa3, 0x817f7f, 0xffffff, 0x92b9fe, 0x92b9fe, 0x6ca3fd, 0x516ca0, 0x745a36, 0xaf8f55, 0xb8945f, 0x7f7f7f, 0xd0eae9, 0x7f7f7f, 0x000000];
  function particleMat(col){
    let m=colorMats.get(col);
    if(!m){ m=new THREE.MeshLambertMaterial({color:col}); colorMats.set(col,m); }
    return m;
  }

  function buildChunkMesh(cx,cz){
    const c=getVox(cx,cz);
    const pos=[], nor=[], uv=[], col=[], ind=[];
    const du=.5/(AC*16), dv=.5/(AR*16);
    const ox=cx*CH, oz=cz*CH;
    let n=0;
    let maxY=0;
    for(let y=H-1;y>=0;y--){
      let any=false;
      for(let lz=0;lz<CH && !any;lz++) for(let lx=0;lx<CH;lx++)
        if(c[ci(lx,y,lz)]!==B.AIR){ any=true; break; }
      if(any){ maxY=y; break; }
    }
    for(let y=0;y<=maxY;y++) for(let lz=0;lz<CH;lz++) for(let lx=0;lx<CH;lx++){
      const b=c[ci(lx,y,lz)];
      if (b===B.AIR) continue;
      const isWater = b===B.WATER;       // 水不是完整方块，高度由动态水位决定
      const x=ox+lx, z=oz+lz;
      const wh = isWater ? waterCorners(x,y,z) : null;   // 4 个角高度，构成过渡坡度
      for(let f=0;f<6;f++){
        const F=FACES[f];
        const nb=blk(x+F.d[0], y+F.d[1], z+F.d[2]);
        if (opaque(nb)) continue;
        if (isWater && nb===B.WATER) continue;   // 水内部不生成面：相邻格顶面共享角高度，自然连成一片坡
        if (b===B.GLASS && nb===B.GLASS) continue; // 玻璃连成片时只留外表面
        const t=tileOf(b,f), tc=t%AC, tr=Math.floor(t/AC);
        const u0=tc/AC+du, u1=(tc+1)/AC-du;
        const v0=1-(tr+1)/AR+dv, v1=1-tr/AR-dv;
        const U=rotatedUV([[u0,v0],[u1,v0],[u1,v1],[u0,v1]], t, x,y,z,f);
        for(let k=0;k<4;k++){
          const V=F.v[k];
          const vy = (isWater && V[1]===1) ? wh[V[2]*2+V[0]] : V[1];
          pos.push(x+V[0], y+vy, z+V[2]);
          nor.push(F.d[0],F.d[1],F.d[2]);
          uv.push(U[k][0],U[k][1]);
          col.push(F.s,F.s,F.s);
        }
        ind.push(n,n+1,n+2, n,n+2,n+3); n+=4;
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos,3));
    g.setAttribute('normal',   new THREE.Float32BufferAttribute(nor,3));
    g.setAttribute('uv',       new THREE.Float32BufferAttribute(uv,2));
    g.setAttribute('color',    new THREE.Float32BufferAttribute(col,3));
    g.setIndex(ind);
    // alphaTest 丢弃玻璃中心透明片元（不写深度），后面的方块能透出来
    const mesh = new THREE.Mesh(g, new THREE.MeshLambertMaterial({
      map:gTex, vertexColors:true, alphaTest:.5
    }));
    gScene.add(mesh);
    const faces=Math.floor(n/4);
    meshes.set(key(cx,cz), {mesh, faces});
    window.__faces += faces;
    return faces;
  }
  function dropMesh(k){
    const m=meshes.get(k);
    if(!m) return;
    gScene.remove(m.mesh); m.mesh.geometry.dispose(); m.mesh.material.dispose();
    window.__faces -= m.faces; meshes.delete(k);
  }
  // 换种子：重算噪声、清体素与网格，世界立刻按新种子重新铺开
  function applyWorldSeed(seed){
    seedLabel = String(seed);
    if (seedLabel === TEST_SEED){
      nH = makePerlin(20261224); nB = makePerlin(778899); nT = makePerlin(4242); seedMix = 0;
    } else {
      const base = hashString(seedLabel);
      const ox = (base % 4093) + .317, oz = ((base>>>11) % 4093) + .731;
      nH = withOffset(makePerlin(base ^ 0x9e3779b9), ox, oz);
      nB = withOffset(makePerlin(base ^ 0x85ebca6b), ox*.7+13.1, oz*.7+7.3);
      nT = withOffset(makePerlin(base ^ 0xc2b2ae35), ox*1.3+31.7, oz*1.3+19.9);
      seedMix = base;
    }
    voxels.clear();
    if (gScene) for (const k of Array.from(meshes.keys())) dropMesh(k);
    window.__faces = 0;
    // 重放这个世界此前的采集/放置，换世界则按种子隔离互不串味
    const em = edits.get(seedLabel);
    if (em) for (const [k,id] of em){
      const [x,y,z]=k.split(',').map(Number);
      if(y<0||y>=H) continue;
      const cx=Math.floor(x/CH), cz=Math.floor(z/CH);
      getVox(cx,cz)[ci(x-cx*CH,y,z-cz*CH)] = id;
    }
  }
  function syncChunks(){
    const pcx=Math.floor(P.x/CH), pcz=Math.floor(P.z/CH);
    const want=[];
    for(let dx=-R;dx<=R;dx++) for(let dz=-R;dz<=R;dz++){
      const cx=pcx+dx, cz=pcz+dz, k=key(cx,cz);
      if(!meshes.has(k)) want.push({cx,cz,k,d:dx*dx+dz*dz});
    }
    want.sort((a,b)=>a.d-b.d);
    let made=0;
    for(const w of want){
      if(made>=LOAD_PER_FRAME) break;
      buildChunkMesh(w.cx,w.cz); made++;
    }
    for(const k of meshes.keys()){
      const [cx,cz]=k.split(',').map(Number);
      if (Math.abs(cx-pcx)>R+1 || Math.abs(cz-pcz)>R+1) dropMesh(k);
    }
  }
  // ---- 方块编辑：写体素缓存并重建受影响区块的网格 ----
  function setBlock(x,y,z,id){
    if (y<0 || y>=H) return false;
    const cx=Math.floor(x/CH), cz=Math.floor(z/CH);
    getVox(cx,cz)[ci(x-cx*CH, y, z-cz*CH)] = id;
    editMap().set(x+','+y+','+z, id);
    if (id!==B.WATER){ const w=waterWorld(); w.cells.delete(wkey(x,y,z)); w.frontier.delete(wkey(x,y,z)); w.dirty=true; }
    const ks=new Set([key(cx,cz)]);
    const lx=x-cx*CH, lz=z-cz*CH;
    if(lx===0) ks.add(key(cx-1,cz));
    if(lx===CH-1) ks.add(key(cx+1,cz));
    if(lz===0) ks.add(key(cx,cz-1));
    if(lz===CH-1) ks.add(key(cx,cz+1));
    for(const k of ks){
      if(!meshes.has(k)) continue;
      dropMesh(k);
      const [a,b]=k.split(',').map(Number);
      buildChunkMesh(a,b);
    }
    return true;
  }

  // ---- 体素 DDA：从相机沿视线找第一个可交互方块 ----
  const _dir = new THREE.Vector3(), _org = new THREE.Vector3();
  function raycastBlock(maxT){
    if(!gCamera) return null;
    gCamera.updateMatrixWorld();
    gCamera.getWorldDirection(_dir);
    _org.copy(gCamera.position);
    const d=[_dir.x,_dir.y,_dir.z];
    let ix=Math.floor(_org.x), iy=Math.floor(_org.y), iz=Math.floor(_org.z);
    const st=[0,0,0], tD=[0,0,0], tM=[0,0,0], o=[_org.x,_org.y,_org.z];
    for(let a=0;a<3;a++){
      st[a] = d[a]>0 ? 1 : -1;
      tD[a] = Math.abs(d[a])<1e-8 ? Infinity : Math.abs(1/d[a]);
      tM[a] = Math.abs(d[a])<1e-8 ? Infinity :
              ((d[a]>0 ? (a===0?ix:a===1?iy:iz)+1-o[a] : o[a]-(a===0?ix:a===1?iy:iz)) / Math.abs(d[a]));
    }
    let t=0, n=[0,0,0];
    while(t <= (maxT||6)){
      const b=blk(ix,iy,iz);
      if(b!==B.AIR && b!==B.WATER) return {x:ix,y:iy,z:iz,b,normal:n};
      if(tM[0]<tM[1] && tM[0]<tM[2]){ ix+=st[0]; t=tM[0]; tM[0]+=tD[0]; n=[-st[0],0,0]; }
      else if(tM[1]<tM[2]){ iy+=st[1]; t=tM[1]; tM[1]+=tD[1]; n=[0,-st[1],0]; }
      else { iz+=st[2]; t=tM[2]; tM[2]+=tD[2]; n=[0,0,-st[2]]; }
      if(!isFinite(t)) break;
    }
    return null;
  }
  function updateTarget(){
    currentTarget = raycastBlock(6);
    if(outline){
      outline.visible = !!currentTarget && gameLayer.classList.contains('open') && window.__outlineSel!==false;
      if(currentTarget) outline.position.set(currentTarget.x+.5, currentTarget.y+.5, currentTarget.z+.5);
    }
    window.__target = currentTarget ? [currentTarget.x,currentTarget.y,currentTarget.z,currentTarget.b] : null;
    return currentTarget;
  }

  // ---- 采集碎屑：取方块贴图占比最多的颜色，染到飞散的小粒子上 ----
  // 运动轨迹与此前一致：9 粒、初速、重力 14、旋转、寿命 .55
  function spawnBreakFx(x,y,z,b){
    if(window.__particles===false) return;
    if(!particleGeo || !gScene) return;
    const mat = particleMat(TILE_COLOR[tileOf(b,0)]);
    for(let i=0;i<9;i++){
      const m=new THREE.Mesh(particleGeo, mat);
      m.position.set(x+.5+(Math.random()-.5)*.7, y+.5+(Math.random()-.5)*.7, z+.5+(Math.random()-.5)*.7);
      gScene.add(m);
      particles.push({ m,
        vx:(Math.random()-.5)*3.2, vy:1.6+Math.random()*2.2, vz:(Math.random()-.5)*3.2, life:.55 });
    }
    window.__breakFx = (window.__breakFx||0)+1;
    window.__breakColor = '#'+mat.color.getHexString();
  }
  function updateParticles(dt){
    for(let i=particles.length-1;i>=0;i--){
      const p=particles[i]; p.life-=dt;
      if(p.life<=0){ gScene.remove(p.m); particles.splice(i,1); continue; }
      p.vy-=14*dt;
      p.m.position.x+=p.vx*dt; p.m.position.y+=p.vy*dt; p.m.position.z+=p.vz*dt;
      p.m.rotation.x+=dt*5; p.m.rotation.y+=dt*4;
    }
  }
  function clearParticles(){
    for(const p of particles){ gScene.remove(p.m); }
    particles.length=0;
    if(outline) outline.visible=false;
  }

  // ---- 采集与放置 ----
  function mineOnce(){
    if(window.__gameMode==='adventure'||window.__gameMode==='spectator') return;
    const t=updateTarget();
    if(!t || t.b===B.BEDROCK) return;
    if(setBlock(t.x,t.y,t.z,B.AIR)){
      if (window.__playBreakSfx) window.__playBreakSfx();
      spawnBreakFx(t.x,t.y,t.z,t.b);
      hotItems[selected]=t.b;          // 采到什么，手里就变成什么
      renderHotbar();
      window.__mined=(window.__mined||0)+1;
    }
  }
  function playerBlocked(x,y,z){
    return P.x+.3>x && P.x-.3<x+1 && P.y+1.8>y && P.y<y+1 && P.z+.3>z && P.z-.3<z+1;
  }
  function placeOnce(){
    if(window.__gameMode==='adventure'||window.__gameMode==='spectator') return;
    const t=updateTarget();
    if(!t) return;
    const x=t.x+t.normal[0], y=t.y+t.normal[1], z=t.z+t.normal[2];
    if(y<0 || y>=H) return;
    const cur=blk(x,y,z);
    if(cur!==B.AIR && cur!==B.WATER) return;
    if(playerBlocked(x,y,z)) return;
    const b=hotItems[selected];
    if(b===I.BUCKET){
      if(cur!==B.AIR && cur!==B.WATER) return;
      if(placeWaterSource(x,y,z)){
        window.__placed=(window.__placed||0)+1;
        window.__bucketPlaced=(window.__bucketPlaced||0)+1;
      }
      return;
    }
    if(setBlock(x,y,z,b)) window.__placed=(window.__placed||0)+1;
  }
  function renderHotbar(){
    const bar=document.getElementById('hotbar');
    if(!bar) return;
    [...bar.querySelectorAll('.hot-slot')].forEach((d,i)=>{
      d.classList.toggle('sel', i===selected);
      let img=d.querySelector('img');
      if(!img){ img=document.createElement('img'); d.appendChild(img); }
      img.src=iconFor(hotItems[i]);
    });
    if (window.__extrasSetItem) window.__extrasSetItem(hotItems[selected]);
  }

  function initGameOnce(){
    if (gameReady) return;
    gameReady = true;
    gRenderer = new THREE.WebGLRenderer({ canvas:document.getElementById('game-canvas'), antialias:false });
    gRenderer.setPixelRatio(1);
    gRenderer.setSize(1400,788,false);
    gScene = new THREE.Scene();
    gScene.background = new THREE.Color(0xa9ccef);
    gScene.fog = new THREE.Fog(0xa9ccef, 58, 108);
    gCamera = new THREE.PerspectiveCamera(75, 1400/788, .1, 700);
    window.__gameScene=gScene; window.__gameCamera=()=>gCamera; window.__P=P;
    window.__gameAmbient=()=>gAmbient; window.__cloudPlane=()=>cloudPlane;
    gCamera.rotation.order='YXZ';
    gAmbient = new THREE.AmbientLight(0xffffff, .86); gScene.add(gAmbient);
    const sun=new THREE.DirectionalLight(0xffffff,.52); sun.position.set(35,80,20); gScene.add(sun);
    gTex = new THREE.TextureLoader().load(ATLAS_SRC);
    gTex.magFilter = THREE.NearestFilter; gTex.minFilter = THREE.NearestFilter;
    gTex.generateMipmaps = false;
    if (THREE.SRGBColorSpace) gTex.colorSpace = THREE.SRGBColorSpace;

    // 天空云层：官方 clouds.png（灰度转 alpha）铺成水平面，不吃地形雾
    cloudTex = new THREE.TextureLoader().load(CLOUD_SRC);
    cloudTex.magFilter = THREE.NearestFilter;
    cloudTex.minFilter = THREE.NearestFilter;
    cloudTex.generateMipmaps = false;
    cloudTex.wrapS = cloudTex.wrapT = THREE.RepeatWrapping;
    cloudTex.repeat.set(8,8);
    if (THREE.SRGBColorSpace) cloudTex.colorSpace = THREE.SRGBColorSpace;
    const cg = new THREE.PlaneGeometry(2400,2400);
    cg.rotateX(-Math.PI/2);
    cloudPlane = new THREE.Mesh(cg, new THREE.MeshBasicMaterial({
      map:cloudTex, transparent:true, depthWrite:false,
      fog:false, side:THREE.DoubleSide, opacity:.94, alphaTest:.03
    }));
    cloudPlane.position.set(0, CLOUD_Y, 0);
    cloudPlane.renderOrder = -1;
    gScene.add(cloudPlane);

    // 准星指向的方块轮廓（基岩版细黑线框）
    outline = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(1.012,1.012,1.012)),
      new THREE.LineBasicMaterial({ color:0x14171c, depthTest:true, transparent:true, opacity:.9 })
    );
    outline.renderOrder = 1;
    outline.visible = false;
    gScene.add(outline);
    particleGeo = new THREE.BoxGeometry(.15,.15,.15);
    colorMats = new Map();
  }

  // 云一来一去：整层往复漂移叠缓慢单向流，跟随玩家保证走到哪都有云
  function updateClouds(t, dt){
    if (!cloudPlane) return;
    cloudPlane.position.x = P.x;
    cloudPlane.position.z = P.z;
    cloudTex.offset.x = t*0.0000042 + 0.085*Math.sin(t/6000);
    cloudTex.offset.y = 0.018*Math.sin(t/17000);
    const op = Math.max(0, 1 - fogMix*1.6);
    cloudPlane.material.opacity = 0.94*op;
    cloudPlane.visible = op > .02;
    window.__cloudOffset = cloudTex.offset.x;
  }

  function resetPlayer(){
    // 在原点附近挑连片草地开阔处，朝向地形延伸方向
    let sx=0, sz=0, h=SEA+2, best=-1e9;
    for(let x=-24;x<=24;x++) for(let z=-24;z<=24;z++){
      for(let y=Math.min(H-3, heightAt(x,z)+8); y>SEA; y--){
        if (blk(x,y,z)!==B.GRASS) continue;
        if (blk(x,y+1,z)!==B.AIR || blk(x,y+2,z)!==B.AIR || blk(x,y+3,z)!==B.AIR) break;
        let score=0;
        for(let dx=-4;dx<=4;dx++) for(let dz=-4;dz<=4;dz++){
          const b=blk(x+dx,y,z+dz);
          if(b===B.GRASS) score+=2;
          else if(b===B.AIR) score+=1;
          else if(b===B.WATER||b===B.ICE||b===B.BICE||b===B.PICE) score-=2;
        }
        score -= (Math.abs(x)+Math.abs(z))*.05;
        if(score>best){ best=score; sx=x; sz=z; h=y+1; }
        break;
      }
    }
    // 找不到连片草地（低地/冰原种子）时，退到任意干燥地表，避免出生在半空
    if (best === -1e9){
      for(let x=-24;x<=24 && best===-1e9;x++) for(let z=-24;z<=24;z++){
        const y=heightAt(x,z), b=blk(x,y,z);
        if(b!==B.AIR && b!==B.WATER && blk(x,y+1,z)===B.AIR && blk(x,y+2,z)===B.AIR){
          sx=x; sz=z; h=y+1; best=1; break;
        }
      }
    }
    // 最终校正：脚一定踩在该点地表上，任何种子都能立刻对准方块采集/放置
    const gy=heightAt(sx,sz);
    if (blk(sx,gy,sz)!==B.AIR) h=gy+1;
    P.x=sx+.5; P.z=sz+.5; P.y=h;
    P.vx=0; P.vz=0; P.vy=0; P.onGround=false; P.yaw=-.7; P.pitch=-.10;
    // 清掉旧区块的网格，让视野立刻按新位置铺开
    for(const k of meshes.keys()) dropMesh(k);
  }
  const solidForPlayer = id => id!==B.AIR && id!==B.WATER && id!==B.GLASS;
  function collides(x,y,z){
    if (window.__gameMode==='spectator') return false;   // 旁观模式穿墙
    const r=.3, hh=1.8;
    for(const yy of [Math.floor(y), Math.floor(y+hh-.001)])
      for(const xx of [Math.floor(x-r), Math.floor(x+r)])
        for(const zz of [Math.floor(z-r), Math.floor(z+r)])
          if (solidForPlayer(blk(xx,yy,zz))) return true;
    return false;
  }
  // 脚下踩到什么：取玩家碰撞盒四角下方一格，冰类取最滑的一种
  function surfaceUnder(){
    const y = Math.floor(P.y - .06), r = .3;
    let best = 0; // 越大越滑
    for(const xx of [Math.floor(P.x-r), Math.floor(P.x+r)])
      for(const zz of [Math.floor(P.z-r), Math.floor(P.z+r)]){
        const b = blk(xx,y,zz);
        const slip = b===B.ICE ? 1 : b===B.PICE ? 2 : b===B.BICE ? 3 : 0;
        if (slip > best) best = slip;
      }
    return best;
  }
  //  accel = 加速/转向能力， drag = 松手后的阻尼， top = 最高速度
  const PHYS = {
    ground: { accel:36, drag:14,  top:5.3 },
    ice:    { accel:4.2, drag:.75, top:6.6 },
    pice:   { accel:3.4, drag:.55, top:7.3 },
    bice:   { accel:2.6, drag:.35, top:8.2 },
    air:    { accel:6.5, drag:.35, top:5.3 }
  };
  function physics(){
    if (!P.onGround) return PHYS.air;
    return [PHYS.ground, PHYS.ice, PHYS.pice, PHYS.bice][surfaceUnder()];
  }
  // 眼睛所在格是水，且高度落在 0.75 格水面之下，才算真正水下
  function headInWater(){
    const ey = P.y + 1.62;
    const f = ey - Math.floor(ey);
    return blk(Math.floor(P.x), Math.floor(ey), Math.floor(P.z)) === B.WATER && f < .80;
  }
  function updateWater(dt){
    waterClock += dt;
    let guard=0;
    while(waterClock>=W_TICK && guard++<2){ waterClock-=W_TICK; if(!window.__waterPaused) waterTick(); }
    const wet = headInWater();
    waterFilter.classList.toggle('on', wet);
    fogMix += ((wet ? 1 : 0) - fogMix) * (1 - Math.exp(-7*dt));
    const c = FOG_SKY.clone().lerp(FOG_WATER, fogMix);
    gScene.fog.color.copy(c);
    gScene.background.copy(c);
    gScene.fog.near = 58 + (1.2 - 58)*fogMix;
    gScene.fog.far  = 108 + (24 - 108)*fogMix;
    window.__inWater = wet;
  }
  function resetAtmosphere(){
    fogMix = 0;
    waterFilter.classList.remove('on');
    gScene.fog.color.copy(FOG_SKY);
    gScene.background.copy(FOG_SKY);
    gScene.fog.near = 58; gScene.fog.far = 108;
  }
  function step(dt){
    let fw = (keys.has('w')?1:0) - (keys.has('s')?1:0) - jy;
    let sd = (keys.has('d')?1:0) - (keys.has('a')?1:0) + jx;
    const len=Math.hypot(fw,sd);
    if(len>1e-4){ fw/=len; sd/=len; }
    const mag=Math.min(1,len);          // 摇杆推到底即全速，不需要额外加速键
    const fx=-Math.sin(P.yaw), fz=-Math.cos(P.yaw);
    const rx=Math.cos(P.yaw), rz=-Math.sin(P.yaw);
    const ph0 = physics();
    const ph = { accel:ph0.accel, drag:ph0.drag, top:ph0.top * (sneakHeld ? .32 : 1) };
    window.__surface = ['GROUND','ICE','PACKED ICE','BLUE ICE','AIR'][
      P.onGround ? surfaceUnder() : 4];
    window.__stance = sneakHeld ? 'SNEAK' : 'WALK';
    if (len > .01){
      // 朝目标速度缓慢逼近：加速度越小，越难起步也越难刹车/转向
      const tx=(fx*fw+rx*sd)*ph.top*mag, tz=(fz*fw+rz*sd)*ph.top*mag;
      const dvx=tx-P.vx, dvz=tz-P.vz, dl=Math.hypot(dvx,dvz);
      if (dl>1e-4){
        const m=Math.min(ph.accel*dt, dl);
        P.vx += dvx/dl*m; P.vz += dvz/dl*m;
      }
    } else {
      // 松手靠阻尼衰减，冰上阻尼极低所以会一直滑
      const k=Math.exp(-ph.drag*dt);
      P.vx*=k; P.vz*=k;
      if(Math.abs(P.vx)<.015)P.vx=0;
      if(Math.abs(P.vz)<.015)P.vz=0;
    }
    const dx=P.vx*dt, dz=P.vz*dt;
    const flown = window.__gameMode==='creative' || window.__gameMode==='spectator';
    if (P.onGround && !flown && (Math.abs(dx)+Math.abs(dz)) > 1e-5){
      if (window.__stepAdvance) window.__stepAdvance(Math.hypot(dx,dz), sneakHeld, performance.now()/1000);
    } else if (window.__stepReset) window.__stepReset();
    let blockedX=false, blockedZ=false;
    if(!collides(P.x+dx,P.y,P.z)) P.x+=dx; else { P.vx=0; blockedX=Math.abs(dx)>1e-4; }
    if(!collides(P.x,P.y,P.z+dz)) P.z+=dz; else { P.vz=0; blockedZ=Math.abs(dz)>1e-4; }
    const fly = window.__gameMode==='creative' || window.__gameMode==='spectator';
    if (fly){
      // 创造 / 旁观：空格上升、潜行下降，无重力
      P.vy = (jumpHeld?8:0) - (sneakHeld?8:0);
      P.onGround=false;
      const dy=P.vy*dt;
      if(!collides(P.x,P.y+dy,P.z)) P.y+=dy;
    } else {
      if (window.__autoJump && (blockedX||blockedZ) && P.onGround && (keys.has('w')||jy<-.2)){
        P.vy=9.4; P.onGround=false;
      }
      if (jumpHeld && P.onGround){ P.vy=9.4; P.onGround=false; }
      P.vy -= 27*dt;
      if(P.vy>22)P.vy=22; if(P.vy<-40)P.vy=-40;
      const dy=P.vy*dt;
      if(!collides(P.x,P.y+dy,P.z)) P.y+=dy;
      else { if(dy<0) P.onGround=true; P.vy=0; }
      if (dy<0 && !collides(P.x,P.y-.02,P.z)) P.onGround=false;
    }
    if (P.y<2) resetPlayer();
  }
  let hudTick=0;
  function loop(t){
    if(!gameRunning) return;
    requestAnimationFrame(loop);
    const dt=Math.min(.05,(t-(loop.last||t))/1000); loop.last=t;
    step(dt);
    updateWater(dt);
    updateClouds(t, dt);
    syncChunks();
    if (window.__extrasCamera) window.__extrasCamera(dt);
    else {
      gCamera.position.set(P.x, P.y + (sneakHeld ? 1.32 : 1.62), P.z);
      gCamera.rotation.set(P.pitch,P.yaw,0);
      gCamera.updateMatrixWorld();
    }
    updateTarget();
    updateParticles(dt);
    if (window.__extrasFrame) window.__extrasFrame(dt);
    gRenderer.render(gScene,gCamera);
    if(++hudTick%3===0){
      document.getElementById('game-info').textContent =
        (window.__showCoords===false ? '' : `XYZ ${P.x.toFixed(1)} / ${P.y.toFixed(1)} / ${P.z.toFixed(1)}\n`) +
        `CHUNKS ${meshes.size}  FACES ${window.__faces}\nSEED ${seedLabel}`;
    }
  }
  function enterGame(){
    initGameOnce();
    resetAtmosphere();
    if (loadingFromCreate){
      const name=(worldState.name || 'My World').trim() || 'My World';
      WORLDS.unshift({ name, mode:worldState.mode, date:'24-12-2026',
        tag:'', tagCls:'', thumb:0, players:'', fav:false, seed:activeSeed });
      renderPlay();
      loadingFromCreate=false;
    }
    loadTimers.forEach(clearTimeout); loadTimers=[];
    oreHide(loadDialog); oreHide(loadingScreen);
    oreHide(createScreen); oreHide(playScreen); oreHide(inbox);
    closeSocial(); setShelf(false);
    oreShow(gameLayer);
    resetPlayer();
    clearParticles();
    renderHotbar();
    for(let i=0;i<6;i++) syncChunks();   // 进世界前先铺一批，避免空屏
    if(!gameRunning){ gameRunning=true; loop.last=0; requestAnimationFrame(loop); }
  }
  function exitGame(){
    if (document.getElementById('chat-screen').classList.contains('open')) closeChat();
    if (document.getElementById('inv-screen').classList.contains('open')) closeInventory();
    oreHide(gameLayer);
    resetAtmosphere();
    gameRunning=false; keys.clear(); jx=0; jy=0;
    jumpHeld=false; sneakHeld=false;
    if(mineTimer){ clearInterval(mineTimer); mineTimer=null; }
    clearParticles();
    P.vx=0; P.vz=0;
    document.querySelectorAll('.touch-btn.holding').forEach(b => b.classList.remove('holding'));
    document.getElementById('joystick').classList.remove('active');
    document.getElementById('knob').style.transform='';
  }
  window.__exitGame = exitGame;
  document.getElementById('game-exit').addEventListener('click', () => { if(window.__openSettings) window.__openSettings('video'); });

  // ---- 输入：键盘 ----
  addEventListener('keydown', e => {
    if(!gameLayer.classList.contains('open')) return;
    if(chatScreen.classList.contains('open')) return;   // 聊天输入框独占键盘
    const invOpen = document.getElementById('inv-screen').classList.contains('open');
    if(e.key.toLowerCase()==='e'){ e.preventDefault(); invOpen ? closeInventory() : openInventory(); return; }
    if(invOpen) return;                                  // 背包打开时不接受移动键
    const k=e.key.toLowerCase();
    if(['w','a','s','d',' '].includes(k)) e.preventDefault();
    keys.add(k===' '?'space':k);
    if(k===' ') jumpHeld=true;
    if(k==='shift') sneakHeld=true;
  });
  addEventListener('keyup', e => {
    const k=e.key.toLowerCase();
    keys.delete(k===' '?'space':k);
    if(k===' ') jumpHeld=false;
    if(k==='shift') sneakHeld=false;
  });
  // 屏幕位移换算回强制横屏前的局部坐标
  function localDelta(sx,sy){ return window.__forceLandscape ? [sy,-sx] : [sx,sy]; }
  function applyLook(sx,sy){
    const [dx,dy]=localDelta(sx,sy);
    const sens = .0028 * (window.__lookSens ?? 1);
    P.yaw -= dx*sens; P.pitch = Math.max(-1.5,Math.min(1.5,P.pitch - dy*sens*(window.__invertY?-1:1)));
  }
  // ---- 输入：视角（桌面 canvas 拖拽 + 新版触控全屏拖拽区） ----
  const gc=document.getElementById('game-canvas');
  let downX=0, downY=0, clickMoved=false;
  gc.addEventListener('pointerdown', e => {
    if(document.getElementById('inv-screen').classList.contains('open')) return;
    lookDrag=true; lxLast=e.clientX; lyLast=e.clientY;
    downX=e.clientX; downY=e.clientY; clickMoved=false;
    if(e.button===2) placeOnce();                  // 右键放置
    try{gc.setPointerCapture(e.pointerId);}catch(_){}
  });
  gc.addEventListener('pointerup', e => {
    lookDrag=false;
    if(e.button===0 && !clickMoved && gameLayer.classList.contains('open')) mineOnce();
  });
  gc.addEventListener('pointercancel',() => lookDrag=false);
  gc.addEventListener('contextmenu', e => e.preventDefault());
  gc.addEventListener('wheel', e => {
    if(!gameLayer.classList.contains('open')) return;
    e.preventDefault();
    selected = (selected + (e.deltaY>0?1:8)) % 9;
    renderHotbar();
  }, {passive:false});
  gc.addEventListener('pointermove', e => {
    if(!lookDrag || !gameLayer.classList.contains('open')) return;
    if(Math.hypot(e.clientX-downX,e.clientY-downY)>6) clickMoved=true;
    applyLook(e.clientX-lxLast, e.clientY-lyLast);
    lxLast=e.clientX; lyLast=e.clientY;
  });
  addEventListener('keydown', e => {
    if(!gameLayer.classList.contains('open') || document.getElementById('chat-screen').classList.contains('open')
       || document.getElementById('inv-screen').classList.contains('open')) return;
    const n=parseInt(e.key,10);
    if(n>=1 && n<=9){ selected=n-1; renderHotbar(); }
  });
  const lookZone=document.getElementById('look-zone');
  let lzActive=false, lzx=0, lzy=0;
  lookZone.addEventListener('pointerdown', e => { if(document.getElementById('inv-screen').classList.contains('open')) return; lzActive=true; lzx=e.clientX; lzy=e.clientY; try{lookZone.setPointerCapture(e.pointerId);}catch(_){} });
  lookZone.addEventListener('pointerup',   () => lzActive=false);
  lookZone.addEventListener('pointercancel',() => lzActive=false);
  lookZone.addEventListener('pointermove', e => {
    if(!lzActive) return;
    applyLook(e.clientX-lzx, e.clientY-lzy); lzx=e.clientX; lzy=e.clientY;
  });

  // ---- 新版触控：左下摇杆 ----
  const joy=document.getElementById('joystick'), knob=document.getElementById('knob');
  let joyActive=false, jcx=0, jcy=0;
  function joyMove(e){
    if(!joyActive) return;
    const [dx,dy]=localDelta(e.clientX-jcx, e.clientY-jcy);
    jx=Math.max(-1,Math.min(1,dx/52)); jy=Math.max(-1,Math.min(1,dy/52));
    knob.style.transform=`translate(${jx*46}px,${jy*46}px)`;
  }
  joy.addEventListener('pointerdown', e => {
    joyActive=true; jcx=e.clientX; jcy=e.clientY;
    joy.classList.add('active');
    try{joy.setPointerCapture(e.pointerId);}catch(_){}
  });
  joy.addEventListener('pointermove', joyMove);
  const joyEnd=()=>{ joyActive=false; jx=0; jy=0; knob.style.transform=''; joy.classList.remove('active'); };
  joy.addEventListener('pointerup',joyEnd); joy.addEventListener('pointercancel',joyEnd);

  // ---- 新版触控：动作按钮（按住类 + 点击类） ----
  function holdButton(id, on, off){
    const el=document.getElementById(id);
    el.addEventListener('pointerdown', e => {
      e.preventDefault(); el.classList.add('holding'); on();
      try{el.setPointerCapture(e.pointerId);}catch(_){}
    });
    const rel=()=>{ el.classList.remove('holding'); off(); };
    el.addEventListener('pointerup',rel);
    el.addEventListener('pointercancel',rel);
    el.addEventListener('lostpointercapture',rel);
  }
  holdButton('tb-jump',  () => jumpHeld=true,  () => jumpHeld=false);
  holdButton('tb-sneak', () => sneakHeld=true, () => sneakHeld=false);
  holdButton('tb-attack',
    () => { mineOnce(); if(mineTimer) clearInterval(mineTimer); mineTimer=setInterval(mineOnce, 240); },
    () => { if(mineTimer){ clearInterval(mineTimer); mineTimer=null; } });
  document.getElementById('tb-use').addEventListener('click', placeOnce);
  document.getElementById('tb-chat').addEventListener('click', openChat);
  document.getElementById('tb-menu').addEventListener('click', () => { if(window.__openSettings) window.__openSettings('video'); });

  // ---- 新版触控：底部 9 格快捷栏，点哪格就拿哪种方块 ----
  const hotbar=document.getElementById('hotbar');
  for(let i=0;i<9;i++){
    const d=document.createElement('div');
    d.className='hot-slot';
    d.dataset.slot=i;
    d.addEventListener('click', () => { selected=i; renderHotbar(); });
    hotbar.insertBefore(d, hotbar.querySelector('.hot-dots'));
  }
  renderHotbar();

  // ---- 聊天界面 ----
  const chatScreen = document.getElementById('chat-screen');
  const chatList = document.getElementById('chat-list');
  const chatInput = document.getElementById('chat-input');
  const CHAT_SEED = [
    { who:'Steve', text:'Nice view up here' },
    { who:'Alex',  text:'Found some ice over the hill' },
    { who:'Steve', text:'Lets head back before dark' }
  ];
  function addChatMsg(who, text, sys){
    const d=document.createElement('div');
    d.className='chat-msg'+(sys?' sys':'');
    d.innerHTML=`<span class="who">&lt;${who}&gt;</span> ${text}`;
    chatList.appendChild(d);
    chatList.scrollTop=chatList.scrollHeight;
  }
  function renderChatSeed(){
    chatList.innerHTML='';
    CHAT_SEED.forEach(m => addChatMsg(m.who,m.text));
  }
  function openChat(){
    if(mineTimer){ clearInterval(mineTimer); mineTimer=null; }
    keys.clear(); jx=0; jy=0;
    jumpHeld=false; sneakHeld=false;
    document.querySelectorAll('.touch-btn.holding').forEach(b => b.classList.remove('holding'));
    document.getElementById('joystick').classList.remove('active');
    document.getElementById('knob').style.transform='';
    document.getElementById('stage').classList.add('chat-open');
    renderChatSeed();
    oreShow(chatScreen);
  }
  function closeChat(){
    oreHide(chatScreen);
    document.getElementById('stage').classList.remove('chat-open');
    chatInput.value='';
  }
  function sendChat(){
    const t=chatInput.value.trim();
    if(!t) return;
    addChatMsg('You', t.replace(/</g,'&lt;').replace(/>/g,'&gt;'));
    chatInput.value='';
    chatInput.focus();
  }
  document.getElementById('chat-send').addEventListener('click', sendChat);
  document.getElementById('chat-back').addEventListener('click', closeChat);
  document.getElementById('chat-hide').addEventListener('click', closeChat);
  chatInput.addEventListener('keydown', e => {
    if(e.key==='Enter'){ e.preventDefault(); sendChat(); }
  });

  // ================= 背包：Pocket UI 骨架 + 材质包真实方块图标 =================
  const INV_BLOCKS = [{id:1,name:'草方块',en:'Grass Block',cat:'nature',icon:"{{asset:assets/ui/3edfb0ed2d28.png}}"},{id:2,name:'泥土',en:'Dirt',cat:'nature',icon:"{{asset:assets/ui/23ac4b5e04e6.png}}"},{id:3,name:'石头',en:'Stone',cat:'nature',icon:"{{asset:assets/ui/861668141df5.png}}"},{id:4,name:'沙子',en:'Sand',cat:'nature',icon:"{{asset:assets/ui/ad8d4ac1ab5d.png}}"},{id:5,name:'砂砾',en:'Gravel',cat:'nature',icon:"{{asset:assets/ui/c1779a91c24c.png}}"},{id:6,name:'雪块',en:'Snow Block',cat:'nature',icon:"{{asset:assets/ui/268dbe4ebd7f.png}}"},{id:7,name:'冰',en:'Ice',cat:'nature',icon:"{{asset:assets/ui/c7f861a563c4.png}}"},{id:8,name:'浮冰',en:'Packed Ice',cat:'nature',icon:"{{asset:assets/ui/d3dded443d95.png}}"},{id:9,name:'蓝冰',en:'Blue Ice',cat:'nature',icon:"{{asset:assets/ui/539dfc5ab13b.png}}"},{id:19,name:'水桶',en:'Water Bucket',cat:'items',icon:"{{asset:assets/ui/1d067180b376.png}}"},{id:11,name:'橡木原木',en:'Oak Log',cat:'nature',icon:"{{asset:assets/ui/3e573e58b2be.png}}"},{id:12,name:'橡树树叶',en:'Oak Leaves',cat:'nature',icon:"{{asset:assets/ui/b0eba8b00449.png}}"},{id:13,name:'基岩',en:'Bedrock',cat:'nature',icon:"{{asset:assets/ui/45705fbe1c6e.png}}"},{id:14,name:'圆石',en:'Cobblestone',cat:'construction',icon:"{{asset:assets/ui/bd08c8870bed.png}}"},{id:15,name:'煤矿石',en:'Coal Ore',cat:'nature',icon:"{{asset:assets/ui/05f4cf2a8709.png}}"},{id:16,name:'玻璃',en:'Glass',cat:'construction',icon:"{{asset:assets/ui/271a1bf59f99.png}}"},{id:17,name:'橡木木板',en:'Oak Planks',cat:'construction',icon:"{{asset:assets/ui/72e5542d8f52.png}}"},{id:18,name:'石砖',en:'Stone Bricks',cat:'construction',icon:"{{asset:assets/ui/521e7397bb60.png}}"}];
  const invScreen = document.getElementById('inv-screen');
  const invGrid = document.getElementById('inv-grid');
  const invHotbarEl = document.getElementById('inv-hotbar');
  const invInput = document.getElementById('inv-search-input');
  const INV_CELLS = 98;                       // 14 列 × 7 行（16:9 面板）
  let invTab = 'all';
  const titles={all:'全部',construction:'建筑',equipment:'装备',items:'物品',nature:'自然'};

  function renderInvGrid(){
    const q = invInput.value.trim().toLowerCase();
    const list = INV_BLOCKS.filter(b =>
      (!q || b.name.includes(q) || b.en.toLowerCase().includes(q)) &&
      (invTab==='all' || b.cat===invTab));
    document.getElementById('inv-empty-hint').classList.toggle('show', list.length===0);
    invGrid.innerHTML='';
    for(let i=0;i<INV_CELLS;i++){
      const d=document.createElement('div');
      d.className='inv-cell'+(i<list.length?'':' empty');
      if(i<list.length){
        const b=list[i];
        const img=document.createElement('img'); img.src=b.icon; img.title=b.name;
        d.appendChild(img); d.dataset.bid=b.id;
        d.addEventListener('click', () => pickBlock(b.id));
      }
      invGrid.appendChild(d);
    }
    window.__invCount = list.length;
  }
  function renderInvHotbar(){
    invHotbarEl.innerHTML='';
    for(let i=0;i<9;i++){
      const d=document.createElement('div');
      d.className='inv-hslot'+(i===selected?' sel':'');
      const img=document.createElement('img');
      img.src=iconFor(hotItems[i]);
      d.appendChild(img);
      d.addEventListener('click', () => { selected=i; renderHotbar(); renderInvHotbar(); });
      invHotbarEl.appendChild(d);
    }
  }
  function openInventory(){
    if(!gameLayer.classList.contains('open') || chatScreen.classList.contains('open')) return;
    if(invScreen.classList.contains('open')) return;
    keys.clear(); jx=0; jy=0; jumpHeld=false; sneakHeld=false;
    lookDrag=false; lzActive=false;
    if(mineTimer){ clearInterval(mineTimer); mineTimer=null; }
    document.querySelectorAll('.touch-btn.holding').forEach(b => b.classList.remove('holding'));
    document.getElementById('joystick').classList.remove('active');
    document.getElementById('knob').style.transform='';
    document.getElementById('stage').classList.add('inv-open');
    invInput.value='';
    renderInvGrid(); renderInvHotbar();
    oreShow(invScreen);
    window.__invOpens=(window.__invOpens||0)+1;
  }
  function closeInventory(){
    oreHide(invScreen);
    document.getElementById('stage').classList.remove('inv-open');
    invInput.value='';
  }
  // 点方块 -> 送入当前激活快捷栏格，背包保持打开（不淡出）
  function pickBlock(id){
    hotItems[selected]=id;
    renderHotbar(); renderInvHotbar();
    [...invGrid.children].forEach(d=>d.classList.toggle('picked', d.dataset.bid===String(id)));
    window.__invPicked=id;
  }
  document.getElementById('hot-dots').addEventListener('click', openInventory);
  document.getElementById('inv-close').addEventListener('click', closeInventory);
  document.getElementById('inv-help').addEventListener('click', () => {
    invInput.value=''; renderInvGrid();
    const t=document.querySelector('.inv-title');
    t.textContent='点击方块放入选中的快捷栏';
    setTimeout(()=>{ t.textContent=titles[invTab]||'全部'; }, 1400);
  });
  invInput.addEventListener('input', renderInvGrid);
  // 左 4 分类 + 中间「全部」
  document.querySelectorAll('.inv-tab[data-itab]').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.inv-tab[data-itab]').forEach(x=>x.classList.remove('sel'));
      tab.classList.add('sel');
      invTab=tab.dataset.itab;
      document.querySelector('.inv-title').textContent=titles[invTab]||'全部';
      renderInvGrid();
    });
  });
  // 右上三视图：绿书(全屏创造) / 绿橙(创造+生存) / 箱子(仅生存)
  document.querySelectorAll('.inv-tab.view').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.inv-tab.view').forEach(x=>x.classList.remove('sel'));
      tab.classList.add('sel');
      invScreen.dataset.view=tab.dataset.view;
      window.__invView=tab.dataset.view;
    });
  });
  // 生存物品栏静态槽位：4 装备 + 2×2 合成 + 27 格存储
  function fillSlots(id, n){
    const box=document.getElementById(id);
    for(let i=0;i<n;i++){
      const d=document.createElement('div'); d.className='inv-slot'; box.appendChild(d);
    }
  }
  fillSlots('inv-armor',4); fillSlots('inv-craft-grid',4); fillSlots('inv-storage',27);
  renderInvGrid(); renderInvHotbar();

  // ---------- 更衣室（Dressing Room） ----------
  (function initDressing(){
    const D = "data:image/png;base64,";
    const FIG_0 = D + '{{rawb64:assets/ui/aaf207462893.png}}';
    const FIG_1 = D + '{{rawb64:assets/ui/7a3050d17a40.png}}';
    const FIG_2 = D + '{{rawb64:assets/ui/e8457f428b0c.png}}';
    const FIG_3 = D + '{{rawb64:assets/ui/912064c1e650.png}}';
    const FIG_4 = D + '{{rawb64:assets/ui/7c269324c536.png}}';
    const FIG_5 = D + '{{rawb64:assets/ui/d3c93ce3a985.png}}';
    const FIG_6 = D + '{{rawb64:assets/ui/db54d1511e53.png}}';
    const FIG_7 = D + '{{rawb64:assets/ui/d54760e1fe1d.png}}';
    const SKIN_0 = D + '{{rawb64:assets/ui/f879a45c8524.png}}';
    const SKIN_1 = D + '{{rawb64:assets/ui/269eb44b8372.png}}';
    const SKIN_2 = D + '{{rawb64:assets/ui/ee0272d8ee51.png}}';
    const SKIN_3 = D + '{{rawb64:assets/ui/87b18252088b.png}}';
    const SKIN_4 = D + '{{rawb64:assets/ui/aba1fe6f5c86.png}}';
    const SKIN_5 = D + '{{rawb64:assets/ui/6bb8ad8415dd.png}}';
    const SKIN_6 = D + '{{rawb64:assets/ui/5bd45c4c256e.png}}';
    const SKIN_7 = D + '{{rawb64:assets/ui/76a9a4fd7bba.png}}';
    const CAPE_0 = D + '{{rawb64:assets/ui/8531f7066ebd.png}}';
    const CAPEPREV_0 = D + '{{rawb64:assets/ui/6571ae555e0b.png}}';
    const CAPE_1 = D + '{{rawb64:assets/ui/160bc45c7a67.png}}';
    const CAPEPREV_1 = D + '{{rawb64:assets/ui/cfc8ab8c905c.png}}';
    const FIG = [FIG_0,FIG_1,FIG_2,FIG_3,FIG_4,FIG_5,FIG_6,FIG_7];
    const SKINS = [SKIN_0,SKIN_1,SKIN_2,SKIN_3,SKIN_4,SKIN_5,SKIN_6,SKIN_7];
    const NAMES = ['Steve','parrotX2','温布','Grox','村民掠夺者','Skin 5','Skin 6','Skin 7'];
    const CAPE_2 = D + '{{rawb64:assets/ui/bb0cc9c3df15.png}}';
    const CAPEPREV_2 = D + '{{rawb64:assets/ui/92c922ace607.png}}';
    const CAPE_3 = D + '{{rawb64:assets/ui/da2ea8211092.png}}';
    const CAPEPREV_3 = D + '{{rawb64:assets/ui/910e64f24bf7.png}}';
    const CAPE_4 = D + '{{rawb64:assets/ui/4c8fe77f50ec.png}}';
    const CAPEPREV_4 = D + '{{rawb64:assets/ui/c1666ac40e5d.png}}';
    const CAPE_5 = D + '{{rawb64:assets/ui/1265725f4661.png}}';
    const CAPEPREV_5 = D + '{{rawb64:assets/ui/879bc4f97c21.png}}';
    const CAPE_6 = D + '{{rawb64:assets/ui/a660d3471e8b.png}}';
    const CAPEPREV_6 = D + '{{rawb64:assets/ui/c405b050a3df.png}}';
    const CAPE_7 = D + '{{rawb64:assets/ui/d1494de8366b.png}}';
    const CAPEPREV_7 = D + '{{rawb64:assets/ui/4e3310c0a40b.png}}';
    const CAPE_8 = D + '{{rawb64:assets/ui/6de5718502b3.png}}';
    const CAPEPREV_8 = D + '{{rawb64:assets/ui/45f5eb65cfb6.png}}';
    const CAPE_9 = D + '{{rawb64:assets/ui/0ce4bdb5010c.png}}';
    const CAPEPREV_9 = D + '{{rawb64:assets/ui/774d1e294e92.png}}';
    const CAPES = [CAPE_0,CAPE_1,CAPE_2,CAPE_3,CAPE_4,CAPE_5,CAPE_6,CAPE_7,CAPE_8,CAPE_9];
    const CAPE_PREV = [CAPEPREV_0,CAPEPREV_1,CAPEPREV_2,CAPEPREV_3,CAPEPREV_4,CAPEPREV_5,CAPEPREV_6,CAPEPREV_7,CAPEPREV_8,CAPEPREV_9];
    const screen = document.getElementById('dressing-screen');
    const sidebar = document.getElementById('dr-sidebar');
    const slotsEl = document.getElementById('dr-slots');
    const skinGrid = document.getElementById('dr-skin-grid');
    const creatorImg = document.getElementById('dr-creator-img');
    const itemName = document.getElementById('dr-item-name');
    const hint = document.getElementById('dr-hint');
    // 五个角色槽：官方逻辑里「当前角色」永远在正中间，两侧是候选角色
    const CENTER = 2;
    let slots = [3,4,0,1,2];       // null 表示空角色槽
    let subTab = 'owned';
    let capeOn = -1;
    // 点左/右槽或箭头时，整排角色轮转，把目标角色送到正中间
    function rotateTo(i){
      const off = (i - CENTER + 5) % 5;
      slots = Array.from({length:5}, (_,k) => slots[(k + off) % 5]);
      renderSlots();
      window.__drActive = CENTER;
      window.__drCenter = slots[CENTER];
    }

    function renderSlots(){
      slotsEl.innerHTML = '';
      slots.forEach((v,i) => {
        const d = document.createElement('div');
        d.className = 'dr-slot' + (i===CENTER ? ' active' : '') + (v===null ? ' empty' : '');
        d.dataset.i = i;
        if (v !== null) { const im = document.createElement('img'); im.src = FIG[v]; im.alt = NAMES[v]; d.appendChild(im); }
        slotsEl.appendChild(d);
      });
      const cur = slots[CENTER];
      creatorImg.src = FIG[cur === null ? 2 : cur];
      itemName.textContent = cur === null ? 'Empty Character' : NAMES[cur];
      hint.textContent = cur === null ? 'This Character slot is empty' : 'This is your current Character';
      syncMain();
      renderSkinGrid();
    }
    function renderSkinGrid(){
      skinGrid.innerHTML = '';
      if (subTab !== 'owned'){
        const n = document.createElement('div');
        n.className = 'dr-center-note'; n.style.top = '240px';
        n.textContent = subTab === 'more' ? 'No skins in this section.' : 'Marketplace Pass items are not available.';
        skinGrid.appendChild(n); return;
      }
      FIG.forEach((src,i) => {
        const c = document.createElement('div');
        c.className = 'dr-skin-card' + (slots[CENTER]===i ? ' sel' : '');
        c.dataset.skin = i;
        const im = document.createElement('img'); im.src = src; im.alt = NAMES[i];
        const cap = document.createElement('div'); cap.className='cap'; cap.textContent = NAMES[i] || 'Imported Skin';
        c.appendChild(im); c.appendChild(cap); skinGrid.appendChild(c);
      });
    }
    // 更衣室换皮肤 → 主界面 3D Steve 同步换（披风同理）
    function syncMain(){
      const cur = slots[CENTER];
      const name = cur === null ? 'Empty Character' : (NAMES[cur] || 'Imported Skin');
      window.__mainSkin = cur;
      if (window.setSteveSkin) window.setSteveSkin(cur === null ? SKINS[0] : (SKINS[cur] || cur));
      if (window.setSteveCape) window.setSteveCape(capeOn >= 0 ? CAPES[capeOn] : null);
      // 主界面名牌与背包里的玩家名都跟着当前角色走
      const np = document.getElementById('nameplate');
      if (np) np.textContent = cur === null ? 'Steve' : name;
      const ipn = document.querySelector('.inv-player-name');
      if (ipn) ipn.textContent = cur === null ? 'Steve' : name;
      window.__drName = name;
      window.__drCape = capeOn;
    }
    function renderCapes(){
      const box = document.getElementById('dr-cape-grid');
      box.innerHTML = '';
      const none = document.createElement('div');
      none.className = 'dr-cape-card' + (capeOn === -1 ? ' sel' : '');
      none.innerHTML = '<div class="cap">No Cape</div>';
      none.addEventListener('click', () => { capeOn = -1; renderCapes(); syncMain(); });
      box.appendChild(none);
      CAPE_PREV.forEach((src,i) => {
        const c = document.createElement('div');
        c.className = 'dr-cape-card' + (capeOn === i ? ' sel' : '');
        const im = document.createElement('img'); im.src = src;
        const cap = document.createElement('div'); cap.className = 'cap'; cap.textContent = 'Cape ' + (i+1);
        c.appendChild(im); c.appendChild(cap); box.appendChild(c);
        c.addEventListener('click', () => { capeOn = i; renderCapes(); syncMain(); });
      });
    }
    function setTab(tab){
      document.querySelectorAll('.dr-tab').forEach(t => t.classList.toggle('sel', t.dataset.tab===tab));
      document.querySelectorAll('.dr-page').forEach(p => p.classList.toggle('active', p.dataset.page===tab));
      window.__drTab = tab;
    }
    function openDressing(){ oreShow(screen); stage.classList.add('dressing-open'); window.__drOpen = true; }
    function closeDressing(){ oreHide(screen); stage.classList.remove('dressing-open'); window.__drOpen = false; }

    document.getElementById('btn-dressing').addEventListener('click', openDressing);
    document.getElementById('dr-back').addEventListener('click', closeDressing);
    addEventListener('keydown', e => {
      if (e.key === 'Escape' && screen.classList.contains('open')){
        e.stopImmediatePropagation(); closeDressing();
      }
    }, true);

    document.getElementById('dr-hamburger').addEventListener('click', () => {
      sidebar.classList.toggle('expanded');
      screen.classList.toggle('dr-wide', sidebar.classList.contains('expanded'));
      window.__drExpanded = sidebar.classList.contains('expanded');
    });
    document.querySelectorAll('.dr-tab').forEach(t => t.addEventListener('click', () => setTab(t.dataset.tab)));

    slotsEl.addEventListener('click', e => {
      const d = e.target.closest('.dr-slot'); if (!d) return;
      const i = +d.dataset.i;
      if (slots[i] === null){
        // 空槽：从尚未使用的皮肤里取一个建立新角色
        const next = FIG.findIndex((_,k) => !slots.includes(k));
        slots[i] = next < 0 ? 0 : next;
      }
      rotateTo(i);   // 被点的角色轮转到正中间
    });
    function step(dir){ rotateTo(CENTER + dir); }
    document.getElementById('dr-prev').addEventListener('click', () => step(-1));
    document.getElementById('dr-next').addEventListener('click', () => step(1));
    document.getElementById('dr-edit').addEventListener('click', () => setTab('creator'));
    document.getElementById('dr-trash').addEventListener('click', () => {
      if (slots[CENTER] === null) return;
      slots[CENTER] = null;
      const order = [CENTER-1, CENTER+1, CENTER-2, CENTER+2]
        .map(i => (i+5)%5);
      const nxt = order.find(i => slots[i] !== null);
      if (nxt !== undefined) rotateTo(nxt);
      else renderSlots();
      toast('角色已移除');
    });
    document.getElementById('dr-info').addEventListener('click', () => toast('角色与皮肤：共 5 个角色槽'));
    document.getElementById('dr-coins').addEventListener('click', () => toast('Minecoins：前往市场'));

    // 角色创建器：Body / Style 各八个子项（官方结构）
    const BODY = ['Head','Eyes','Hair','Mouth','Facial Hair','Arms','Legs','Body Size'];
    const STYLE = ['Top','Bottoms','Footwear','Gloves','Outerwear','Headwear','Capes','Wings'];
    function fillItems(id, list){
      const box = document.getElementById(id);
      box.style.display = 'none';
      list.forEach(name => {
        const d = document.createElement('div'); d.className='dr-item'; d.textContent=name;
        d.addEventListener('click', () => {
          document.querySelectorAll('.dr-item').forEach(x => x.classList.remove('sel'));
          d.classList.add('sel'); itemName.textContent = name; window.__drItem = name;
        });
        box.appendChild(d);
      });
    }
    fillItems('dr-body-items', BODY); fillItems('dr-style-items', STYLE);
    document.querySelectorAll('.dr-group-head').forEach(h => h.addEventListener('click', () => {
      const box = document.getElementById('dr-'+h.dataset.group+'-items');
      const open = box.style.display !== 'none';
      box.style.display = open ? 'none' : 'block';
    }));

    // 经典外观：三个子栏 + 导入真实 PNG 皮肤（按官方 UV 裁正面立绘）
    document.querySelectorAll('.dr-subtab').forEach(t => t.addEventListener('click', () => {
      document.querySelectorAll('.dr-subtab').forEach(x => x.classList.remove('sel'));
      t.classList.add('sel'); subTab = t.dataset.sub; renderSkinGrid();
    }));
    skinGrid.addEventListener('click', e => {
      const c = e.target.closest('.dr-skin-card'); if (!c) return;
      slots[CENTER] = +c.dataset.skin; renderSlots();
      toast('已装备：' + (NAMES[slots[CENTER]] || 'Imported Skin'));
      window.__drEquipped = slots[CENTER]; window.__drCenter = slots[CENTER];
    });
    const file = document.createElement('input');
    file.type='file'; file.accept='image/png'; file.style.display='none'; document.body.appendChild(file);
    document.getElementById('dr-import').addEventListener('click', () => file.click());
    file.addEventListener('change', () => {
      const f = file.files && file.files[0]; if(!f) return;
      const url = URL.createObjectURL(f);
      const img = new Image();
      img.onload = () => {
        const s = img.width / 64;
        if (![1,2].includes(s) || ![32*s, 64*s].includes(img.height)){
          toast('需要 64×32 / 64×64 / 128×128 的皮肤 PNG'); URL.revokeObjectURL(url); return;
        }
        const c = document.createElement('canvas'); c.width=16; c.height=32;
        const g = c.getContext('2d'); g.imageSmoothingEnabled=false;
        const parts = [[8,8,8,8,4,0],[20,20,8,12,4,8],[44,20,4,12,0,8],
                       [36,52,4,12,12,8],[4,20,4,12,4,20],[20,52,4,12,8,20]];
        const mirror = [[44,20,4,12,12,8],[4,20,4,12,8,20]];
        parts.forEach(([sx,sy,sw,sh,dx,dy]) => {
          if ((sy+sh)*s <= img.height) g.drawImage(img, sx*s,sy*s,sw*s,sh*s, dx,dy,sw,sh);
        });
        if (img.height < 64*s) mirror.forEach(([sx,sy,sw,sh,dx,dy]) => {
          const t=document.createElement('canvas'); t.width=sw*s; t.height=sh*s;
          const q=t.getContext('2d'); q.translate(sw*s,0); q.scale(-1,1);
          q.drawImage(img, sx*s,sy*s,sw*s,sh*s, 0,0,sw*s,sh*s);
          g.drawImage(t, 0,0,t.width,t.height, dx,dy,sw,sh);
        });
        const data = c.toDataURL('image/png');
        FIG.push(data); SKINS.push(url);
        NAMES.push(f.name.replace(/\.png$/i,'').slice(0,14));
        slots[CENTER] = FIG.length-1; subTab='owned';
        document.querySelectorAll('.dr-subtab').forEach(x=>x.classList.toggle('sel', x.dataset.sub==='owned'));
        renderSlots(); toast('已导入并装备：' + NAMES[slots[CENTER]]);
        window.__drImported = FIG.length-1;
        file.value='';
      };
      img.onerror = () => { toast('无法读取该图片'); URL.revokeObjectURL(url); };
      img.src = url;
    });

    // 表情：六个空位
    const emo = document.getElementById('dr-emote-slots');
    for(let i=0;i<6;i++){ const d=document.createElement('div'); d.className='dr-empty-slot';
      d.addEventListener('click', () => toast('选择要装备的表情')); emo.appendChild(d); }

    renderSlots(); renderCapes();
    window.__drActive = CENTER; window.__drCenter = slots[CENTER];
    window.__drState = () => ({slots, center:CENTER, character:slots[CENTER], name:window.__drName, cape:capeOn, tab:window.__drTab||'characters'});
    window.__drOpenFn = openDressing; window.__drCloseFn = closeDressing;
  })();

