
/* ============ 设置：基岩版 Ore UI 两栏结构、全中文、可实际调节 ============ */
(function(){
  const scr = document.getElementById('set-screen');
  const side = document.getElementById('set-side');
  const main = document.getElementById('set-main');
  const titleEl = document.getElementById('set-title');
  if(!scr) return;

  const bgm = document.getElementById('menu-bgm');
  const sfx = document.getElementById('sfx-break');

  // 官方相机视角：第一人称 → 第三人称背面 → 第三人称正面（F5 循环），无"第二人称"
  const PERSPECTIVES = ['第一人称','第三人称背面','第三人称正面'];
  const GAMEMODES = ['survival','creative','adventure','spectator'];
  const MODE_ZH = ['生存','创造','冒险','旁观'];
  const DIFF_ZH = ['和平','简单','普通','困难'];

  const DEFAULTS = {
    perspective:0, hidePaperDoll:false, fov:75, viewBobbing:true,
    outlineSelection:true, guiScale:1, renderDistance:6, maxFps:6,
    antiAliasing:0, fancyGraphics:true, smoothLighting:true, clouds:true,
    particles:true, brightness:50, vsync:true, mipmap:4, fullscreen:false,
    musicVolume:34, soundVolume:55, masterVolume:100,
    ambientVolume:100, blocksVolume:100, hostileVolume:100,
    friendlyVolume:100, playersVolume:100, jukeboxVolume:100,
    weatherVolume:100, ttsVolume:100,
    cameraSensitivity:60, spyglassSensitivity:50, invertY:false,
    autoJump:false, fullKeyboard:false, controllerCursor:100,
    hideControllerHints:false, hideControllerCursor:false,
    touchMode:0, splitControls:false, swapJumpSneak:false,
    leftHanded:false, buttonSize:50, joystickOpacity:60, breakVibration:true,
    showCoordinates:true, showAutosaveIcon:true, showDaysPlayed:false,
    defaultGameMode:0, personalGameMode:-1, cheats:false, difficulty:2,
    hardcore:false, startingMap:false, bonusChest:false,
    keepInventory:false, daylightCycle:true, alwaysDay:false,
    mobSpawning:true, spectatorExperiment:false,
    lanVisible:true, playerPermission:0,
    ttsDevice:false, ttsUi:false, ttsChat:false,
    closedCaptions:false, cameraShake:true, hideSkyFlashes:false,
    darknessEffect:100, glintStrength:75, glintSpeed:50,
    actionBarOpacity:60, chatOpacity:75, textOpacity:60,
    uiLanguage:0, username:'Steve'
  };
  const S = window.__setState = Object.assign({}, DEFAULTS);
  const TOUCH_MODES = ['摇杆并点击进行互动','方向键并点击进行互动','摇杆并瞄准十字线'];
  const AA = [1,2,4,8,16], FPS = [30,35,40,45,50,55,60,120], MIP = [0,1,2,3,4];

  // 每项 apply：只把「能真正生效」的接到游戏里，其余保留中文细调项与状态
  function A(k,v){
    switch(k){
      case 'perspective': window.__perspective=v; break;
      case 'hidePaperDoll': window.__hidePaperDoll=v; break;
      case 'fov': if(window.__gameCamera) window.__gameCamera().fov=v, window.__gameCamera().updateProjectionMatrix(); break;
      case 'viewBobbing': window.__viewBobbing=v; break;
      case 'outlineSelection': window.__outlineSel=v; break;
      case 'renderDistance': window.__renderDist=v; break;
      case 'brightness': case 'smoothLighting': case 'fancyGraphics': {
        const am=window.__gameAmbient && window.__gameAmbient();
        if(am) am.intensity = .36 + S.brightness/100*.7 + (S.smoothLighting?.1:0) + (S.fancyGraphics?.05:0);
        break; }
      case 'clouds': { const c=window.__cloudPlane && window.__cloudPlane(); if(c) c.visible=v; break; }
      case 'particles': window.__particles=v; break;
      case 'cameraSensitivity': window.__lookSens = Math.max(.05,v/60); break;
      case 'invertY': window.__invertY=v; break;
      case 'autoJump': window.__autoJump=v; break;
      case 'showCoordinates': window.__showCoords=v; break;
      case 'musicVolume': if(bgm) bgm.volume=v/100*S.masterVolume/100; break;
      case 'soundVolume': if(sfx) sfx.volume=v/100*S.masterVolume/100; break;
      case 'masterVolume':
        if(bgm) bgm.volume=S.musicVolume/100*v/100;
        if(sfx) sfx.volume=S.soundVolume/100*v/100; break;
      case 'playersVolume':
        document.querySelectorAll('[id^=sfx-step-]').forEach(ch=>ch.volume=0.3*S.masterVolume/100*v/100); break;
      case 'personalGameMode':
        window.__gameMode = v<0 ? GAMEMODES[S.defaultGameMode] : GAMEMODES[v]; break;
      case 'defaultGameMode':
        if(window.__worldState) window.__worldState.mode=['Survival','Creative','Adventure','Spectator'][v];
        if(S.personalGameMode<0) window.__gameMode=GAMEMODES[v]; break;
      case 'difficulty': window.__difficulty=v; break;
      case 'cheats': case 'spectatorExperiment': syncModeRow(); break;
      case 'uiLanguage': break;
    }
  }

  const R = (k,label,t,extra={}) => Object.assign({k,label,t},extra);
  const PAGES = {
    accessibility:{title:'可访问性设置', rows:[
      {h:'文字转语音输出'},
      R('ttsDevice','设备设置文本转语音输出','toggle',{desc:'切换系统语音设置'}),
      R('ttsUi','界面文字转语音输出','toggle'),
      R('ttsChat','聊天文字转语音输出','toggle'),
      R('ttsVolume','文本转语音输出音量','range',{min:0,max:100,unit:'%'}),
      {h:'游戏'},
      R('closedCaptions','字幕','toggle',{desc:'在 HUD 上描述所有声音'}),
      R('cameraShake','镜头摇晃','toggle',{desc:'是否允许镜头视觉抖动'}),
      R('hideSkyFlashes','隐藏天空闪光','toggle'),
      R('darknessEffect','黑暗效果强度','range',{min:0,max:100,unit:'%'}),
      R('glintStrength','闪烁效果强度','range',{min:0,max:100,unit:'%'}),
      R('glintSpeed','闪烁效果速度','range',{min:0,max:100,unit:'%'}),
      {h:'用户界面'},
      R('actionBarOpacity','动作栏背景不透明度','range',{min:0,max:100,unit:'%'}),
      R('chatOpacity','聊天背景不透明度','range',{min:0,max:100,unit:'%'}),
      R('textOpacity','文本背景不透明度','range',{min:0,max:100,unit:'%'})
    ]},
    game:{title:'游戏设置', rows:[
      R('defaultGameMode','默认游戏模式','cycle',{vals:MODE_ZH}),
      R('personalGameMode','个人游戏模式','cycle',{vals:['默认'].concat(MODE_ZH),def:-1,
        desc:'作弊开启后才可更改；只影响当前玩家'}),
      R('cheats','激活作弊','toggle',{desc:'开启后本世界成就将被永久禁用'}),
      R('hardcore','硬核模式','toggle'),
      R('difficulty','难度','cycle',{vals:DIFF_ZH}),
      {h:'世界选项'},
      R('startingMap','起始地图','toggle'),
      R('bonusChest','奖励箱','toggle'),
      R('keepInventory','保留物品栏','toggle'),
      R('daylightCycle','开启昼夜更替','toggle'),
      R('alwaysDay','始终为白日','toggle'),
      R('mobSpawning','生物生成','toggle'),
      {h:'实验性游戏内容'},
      R('spectatorExperiment','旁观模式','toggle',{desc:'实验性内容，开启后个人游戏模式可选旁观'})
    ]},
    multiplayer:{title:'多人游戏设置', rows:[
      R('lanVisible','对局域网内玩家可见','toggle'),
      R('playerPermission','通过邀请加入时的玩家权限','cycle',{vals:['访客','成员','操作员']}),
      {h:'说明'},
      {info:'部分多人游戏选项只能由世界主机在世界中修改。'}
    ]},
    keyboard:{title:'键盘和鼠标', rows:[
      R('cameraSensitivity','相机灵敏度','range',{min:0,max:100,unit:'%',desc:'修改转动视角时的灵敏度'}),
      R('spyglassSensitivity','望远镜移动速度','range',{min:0,max:100,unit:'%'}),
      R('invertY','反转Y轴','toggle',{desc:'切换是否在向上或向下看时反转视角'}),
      R('autoJump','自动跳跃','toggle'),
      R('fullKeyboard','全键盘玩法','toggle'),
      {info:'键盘布局、组合键与宏在此演示中不提供改键。'}
    ]},
    controller:{title:'控制器', rows:[
      R('controllerCursor','控制器光标灵敏度','range',{min:0,max:100,unit:'%'}),
      R('hideControllerHints','隐藏控制器提示','toggle'),
      R('hideControllerCursor','隐藏控制器光标','toggle'),
      {info:'按钮映射与清除热键在此演示中不提供改键。'}
    ]},
    touch:{title:'轻触', rows:[
      R('touchMode','更改控制模式','cycle',{vals:TOUCH_MODES,cols:1,desc:'修改所使用的触控设计'}),
      R('splitControls','分离控制','toggle',{desc:'启用准星进行交互'}),
      R('swapJumpSneak','交换跳跃和潜行','toggle'),
      R('leftHanded','惯用左手者','toggle',{desc:'互换 HUD 位置'}),
      R('buttonSize','按钮尺寸','range',{min:0,max:100,unit:'%'}),
      R('joystickOpacity','摇杆透明度','range',{min:0,max:100,unit:'%'}),
      R('breakVibration','摧毁方块震动','toggle')
    ]},
    general:{title:'通用设置', rows:[
      R('showCoordinates','显示坐标','toggle'),
      R('showDaysPlayed','显示游戏天数','toggle'),
      R('showAutosaveIcon','显示自动保存图标','toggle'),
      {info:'网络设置、教程与杂项选项在此演示中保持默认。'}
    ]},
    video:{title:'视频设置', rows:[
      R('perspective','相机视角','cycle',{vals:PERSPECTIVES,desc:'也可按 F5 循环切换；退出世界后保留设置'}),
      R('hidePaperDoll','隐藏纸娃娃','toggle',{desc:'关闭后左上角会在疾跑、潜行、飞行时显示纸娃娃'}),
      R('fov','视场角（FOV）','range',{min:30,max:110,step:5,unit:'°'}),
      R('viewBobbing','视角摇晃','toggle'),
      R('outlineSelection','轮廓选择','toggle',{desc:'方块选中时的细黑线框'}),
      R('guiScale','界面尺寸','range',{min:0,max:3,step:1,unit:'档'}),
      R('renderDistance','能见度（渲染距离）','range',{min:2,max:16,unit:' 个区块'}),
      R('maxFps','最大帧率','cycle',{vals:FPS.map(x=>x===120?'不受限':x+' FPS'),def:6}),
      R('antiAliasing','抗锯齿','cycle',{vals:AA.map(String),def:0}),
      R('fancyGraphics','精美图像','toggle'),
      R('smoothLighting','平滑光照','toggle'),
      R('brightness','亮度','range',{min:0,max:100,unit:'%'}),
      R('clouds','云朵','toggle'),
      R('particles','粒子效果','toggle'),
      R('vsync','垂直同步','toggle'),
      R('mipmap','Mipmap 等级','cycle',{vals:MIP.map(String),def:4}),
      R('fullscreen','全屏','toggle')
    ]},
    audio:{title:'音频设置', rows:[
      R('masterVolume','主音量','range',{min:0,max:100,unit:'%'}),
      R('musicVolume','音乐','range',{min:0,max:100,unit:'%',desc:'背景音乐音量，实际生效'}),
      R('soundVolume','声音','range',{min:0,max:100,unit:'%',desc:'方块破坏等游戏音效音量，实际生效'}),
      R('ambientVolume','环境／环境音','range',{min:0,max:100,unit:'%'}),
      R('blocksVolume','方块','range',{min:0,max:100,unit:'%'}),
      R('hostileVolume','敌对生物','range',{min:0,max:100,unit:'%'}),
      R('friendlyVolume','友好生物','range',{min:0,max:100,unit:'%'}),
      R('playersVolume','玩家','range',{min:0,max:100,unit:'%'}),
      R('jukeboxVolume','唱片机／音符盒','range',{min:0,max:100,unit:'%'}),
      R('weatherVolume','天气','range',{min:0,max:100,unit:'%'}),
      R('ttsVolume','文本转语音输出','range',{min:0,max:100,unit:'%'})
    ]},
    account:{title:'帐户', rows:[
      R('username','用户名','info'),
      {info:'更改玩家名、管理帐户、隐私与在线安全、Realms 邀请等需登录微软帐户。'}
    ]},
    subscriptions:{title:'订阅', rows:[{info:'Realms Plus 与 Marketplace Pass 订阅需登录帐户后查看。'}]},
    resources:{title:'全局资源', rows:[{info:'全局资源包在此演示中由官方 ore-ui/assets 内嵌提供。'}]},
    storage:{title:'存储', rows:[{info:'存储设置仅在游戏主菜单可用，此演示使用单文件内嵌资源。'}]},
    language:{title:'语言', rows:[
      R('uiLanguage','语言','cycle',{vals:['简体中文','English']}),
      {info:'本演示界面文本固定为简体中文。'}
    ]},
    creator:{title:'创建者', rows:[{info:'内容日志、脚本调试器、编辑器与文本筛选等创建者选项保持默认。'}]},
    packs:{title:'附加内容', rows:[{info:'资源包与行为包：本演示使用已内嵌的官方资产，不加载外部包。'}]}
  };

  const GROUPS = [
    ['常规', [['accessibility','可访问性']]],
    ['世界', [['game','游戏'],['multiplayer','多人游戏']]],
    ['控制', [['keyboard','键盘和鼠标'],['controller','控制器'],['touch','轻触']]],
    ['通用', [['general','通用'],['video','视频'],['audio','音频设置'],['account','帐户'],
              ['subscriptions','订阅'],['resources','全局资源'],['storage','存储'],
              ['language','语言'],['creator','创建者']]],
    ['附加内容', [['packs','资源包／行为包']]]
  ];

  let current='video', liveRows=[];
  function addText(el,txt){ const d=document.createElement('div'); d.textContent=txt; el.appendChild(d); }

  function syncModeRow(){
    const row=liveRows.find(r=>r.k==='personalGameMode');
    if(row){ const locked=!S.cheats && !S.spectatorExperiment;
      row.el.classList.toggle('disabled',locked);
      row.desc.textContent = locked ? '开启「激活作弊」或「旁观模式」后才可更改' : '只影响当前玩家'; }
  }
  function valText(r){
    const v=S[r.k];
    if(r.t==='toggle') return v?'开':'关';
    if(r.t==='cycle') return r.vals[Math.max(0,v+ (r.def===-1?1:0))] ?? r.vals[0];
    if(r.t==='range') return v+(r.unit||'');
    return '';
  }
  function applyRow(r){ if(A) A(r.k,S[r.k]); }

  function render(tab){
    current = tab; const page=PAGES[tab]; if(!page) return;
    titleEl.textContent=page.title; liveRows=[];
    side.innerHTML=''; main.innerHTML='';
    GROUPS.forEach(([g,items])=>{
      const h=document.createElement('div'); h.className='set-group'; h.textContent=g; side.appendChild(h);
      items.forEach(([k,label])=>{
        const b=document.createElement('div'); b.className='set-tab'+(k===tab?' sel':'');
        b.textContent=label;
        b.addEventListener('click',()=>render(k));
        side.appendChild(b);
      });
    });
    const hh=document.createElement('div'); hh.className='set-h'; hh.textContent=page.title; main.appendChild(hh);
    page.rows.forEach(r=>{
      if(r.h){ const h=document.createElement('div'); h.className='set-group'; h.textContent=r.h; main.appendChild(h); return; }
      const row=document.createElement('div'); row.className='set-row';
      const label=document.createElement('div'); label.className='set-label'; label.textContent=r.label||r.info;
      row.appendChild(label);
      if(!r.info){
        const ctrl=document.createElement('div');
        let el;
        if(r.t==='toggle'){
          el=document.createElement('button'); el.className='st-toggle ore-switch';
          el.setAttribute('aria-label',r.label);
          const knob=document.createElement('span'); knob.className='ore-sw-knob'; el.appendChild(knob);
          if(S[r.k]) el.classList.add('on');
          el.addEventListener('click',()=>{ S[r.k]=!S[r.k];
            el.classList.toggle('on',S[r.k]); applyRow(r); syncModeRow(); });
        } else if(r.t==='cycle'){
          // 官方 Ore UI「切换按钮组」：所有选项同时摆在面前，选中的那颗常驻压下（pressed 态），
          // 不是点一下切到下一个的下拉/循环按钮。
          const base=(r.def===-1?-1:0);
          const box=document.createElement('div'); box.className='ore-seg';
          const cols=r.cols || (r.vals.length<=5?r.vals.length:4);
          box.style.setProperty('--seg-cols',cols);
          const btns=[];
          function paintSeg(){
            btns.forEach((b,i)=>{
              const on=(S[r.k]-base)===i;
              b.classList.toggle('pressed',on);
              b.setAttribute('aria-pressed',on?'true':'false');
            });
            if(window.__cjk8 && window.__cjk8.recolor) window.__cjk8.recolor(box);
          }
          r.vals.forEach((label,i)=>{
            const b=document.createElement('button');
            b.className='st-btn ore-seg-btn'; b.textContent=label;
            b.addEventListener('click',()=>{ S[r.k]=base+i; paintSeg(); applyRow(r); syncModeRow(); });
            box.appendChild(b); btns.push(b);
          });
          el=box; r.repaint=paintSeg; paintSeg();
        } else if(r.t==='range'){
          // 官方 Ore UI 滑块：灰轨道 + 绿填充 + 白色方形手柄（9-slice 贴图），不用原生圆滑块
          el=document.createElement('div'); el.className='ore-slider';
          const track=document.createElement('div'); track.className='ore-slider-track';
          const fill=document.createElement('div'); fill.className='ore-slider-fill';
          const thumb=document.createElement('div'); thumb.className='ore-slider-thumb';
          const num=document.createElement('span'); num.className='st-num';
          track.appendChild(fill); track.appendChild(thumb);
          el.appendChild(track); el.appendChild(num);
          const lo=r.min??0, hi=r.max??100, stp=r.step??1;
          function paint(){
            const t=(S[r.k]-lo)/(hi-lo), w=track.clientWidth||320;
            fill.style.width=Math.max(0,Math.min(1,t))*w+'px';
            thumb.style.left=Math.max(0,Math.min(1,t))*w+'px';
            num.textContent=S[r.k]+(r.unit||'');
          }
          function setFromXY(cx,cy){
            const rc=track.getBoundingClientRect();
            // 手机竖屏被强制旋成横屏（rotate 90deg）时，轨道在屏幕上是竖直的，
            // 局部 x 轴对应屏幕 +y，必须按 clientY 取比例，否则横向拖动无效
            const rot=document.getElementById('stage').dataset.rotated==='90';
            let t=rot ? (cy-rc.top)/(rc.height||1) : (cx-rc.left-4)/(rc.width-8);
            t=Math.max(0,Math.min(1,t));
            let val=lo+t*(hi-lo); val=lo+Math.round((val-lo)/stp)*stp;
            S[r.k]=Math.max(lo,Math.min(hi,+val.toFixed(4)));
            paint(); applyRow(r);
          }
          track.addEventListener('pointerdown',e=>{
            el.classList.add('dragging');
            try{track.setPointerCapture(e.pointerId);}catch(_){ }
            setFromXY(e.clientX,e.clientY);
          });
          track.addEventListener('pointermove',e=>{ if(el.classList.contains('dragging')) setFromXY(e.clientX,e.clientY); });
          const stop=()=>el.classList.remove('dragging');
          track.addEventListener('pointerup',stop); track.addEventListener('pointercancel',stop);
          el.__oreSet=v=>{ S[r.k]=v; paint(); applyRow(r); };
          requestAnimationFrame(paint);
          r.repaint=paint;
        } else { el=document.createElement('div'); }
        ctrl.appendChild(el); row.appendChild(ctrl);
        if(r.desc){ const d=document.createElement('div'); d.className='set-desc'; d.textContent=r.desc; row.appendChild(d); r.descEl=d; }
        r.el=row; liveRows.push(r); applyRow(r);
      }
      main.appendChild(row);
    });
    syncModeRow();
    document.getElementById('set-exit').style.display =
      document.getElementById('game-layer').classList.contains('open') ? '' : 'none';
  }

  function open(tab){
    if(tab) current=tab;
    window.__settingsOpen=true;
    scr.classList.add('open');
    render(current);
  }
  function close(){ scr.classList.remove('open'); window.__settingsOpen=false; }
  window.__openSettings=open; window.__closeSettings=close;
  window.__setCyclePerspective=()=>{
    S.perspective=(S.perspective+1)%3; A('perspective',S.perspective);
    if(scr.classList.contains('open')) render(current);
  };
  window.__setToast = null;

  document.getElementById('set-back').addEventListener('click',close);
  document.getElementById('set-resume').addEventListener('click',close);
  document.getElementById('set-exit').addEventListener('click',()=>{
    close(); if(window.__exitGame) window.__exitGame();
  });
  document.getElementById('set-reset').addEventListener('click',()=>{
    Object.assign(S,DEFAULTS); render(current);
  });
  // 设置打开时吃掉键盘输入，避免世界继续移动；Esc 关闭、F5 仍按官方循环视角
  addEventListener('keydown',e=>{
    if(!scr.classList.contains('open')) return;
    if(e.key==='Escape'){ e.preventDefault(); e.stopImmediatePropagation(); close(); return; }
    if(e.key==='F5'){ e.preventDefault(); e.stopImmediatePropagation(); window.__setCyclePerspective(); return; }
    e.stopImmediatePropagation();
  },true);
  // 官方：F5 循环第一人称 → 第三人称背面 → 第三人称正面
  addEventListener('keydown',e=>{
    if(e.key!=='F5' || scr.classList.contains('open')) return;
    if(!document.getElementById('game-layer').classList.contains('open')) return;
    e.preventDefault(); window.__setCyclePerspective();
  });
  // 初始把默认值同步进游戏
  Object.keys(DEFAULTS).forEach(k=>A(k,S[k]));
})();
