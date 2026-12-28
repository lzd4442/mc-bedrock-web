
  // ---------- 全局背景音乐：5 首固定歌单等概率随机循环，只在红屏点击事件后才开始，之后任何界面都不断 ----------
  (function(){
    const a = document.getElementById('menu-bgm');
    const sfx = document.getElementById('sfx-break');
    function toUrl(id){
      const raw = document.getElementById(id).textContent.replace(/\s/g,'');
      const bin = atob(raw), buf = new Uint8Array(bin.length);
      for (let i=0;i<bin.length;i++) buf[i] = bin.charCodeAt(i);
      return URL.createObjectURL(new Blob([buf], {type:'audio/mpeg'}));
    }
    const tracks = [0,1,2,3,4].map(n => toUrl('bgm-data-'+n));
    sfx.src = toUrl('sfx-data');
    sfx.volume = 0.55;
    a.volume = 0.34;
    // 脚步声：官方基岩版 step.* 事件归「玩家」分类，音量 0.3、音高 1.0；
    // 用两个 audio 轮换，连续行走时前后两步能自然衔接，不会互相掐断
    const stepUrl = toUrl('step-data');
    const stepCh = [document.getElementById('sfx-step-a'), document.getElementById('sfx-step-b')];
    stepCh.forEach(ch => { ch.src = stepUrl; ch.volume = 0.3; });
    let stepIdx = 0, stepDist = 0, lastStepT = -1, stepCount = 0;
    window.__stepState = () => ({count:stepCount, dist:stepDist, idx:stepIdx});
    window.__playStepSfx = function(sneaking){
      if (muted || !started || !stepUrl) return;
      const ch = stepCh[stepIdx++ % stepCh.length];
      const st = window.__setState;
      const master = st ? st.masterVolume/100 : 1;
      const players = st ? st.playersVolume/100 : 1;
      // 潜行时脚步更轻（官方 gait 响度约 0.45）；疾跑由更密的触发间隔体现
      const vol = 0.3 * master * players * (sneaking ? .45 : 1);
      stepCh.forEach(c => c.volume = vol);   // 两通道同步，避免上一次音量残留
      try {
        ch.pause(); ch.currentTime = 0;
        const q = ch.play(); if (q && q.catch) q.catch(()=>{});
        stepCount++;
      } catch(e){}
    };
    window.__stepAdvance = function(dist, sneaking, now){
      stepDist += dist;
      // 官方按走过距离触发：约每 1 格一步；加时间下限防止极高速时糊成一片
      if (stepDist >= 1 && now - lastStepT >= 0.18){
        stepDist = 0; lastStepT = now;
        window.__playStepSfx(sneaking);
      }
    };
    window.__stepReset = () => { stepDist = 0; };

    let muted = false, started = false, armed = false;
    let cur = -1;
    const N = tracks.length;
    window.__bgmTracks = N;
    window.__bgmSeq = [];

    // 固定歌单循环：每次都在这 5 首里等概率抽，唯一约束是「下一首不能还是这首」
    // 首次 5 首各 20%；之后排除当前曲，其余 4 首各 25%（不设洗牌袋，不保证一轮内凑齐）
    function pickNext(){
      if (cur < 0) return (Math.random()*N)|0;
      if (N < 2) return cur;
      const k = (Math.random()*(N-1))|0;
      return k < cur ? k : k+1;
    }
    function play(){
      if (muted || !started) return;   // 没点过就绝不尝试播放
      const p = a.play();
      if (p && p.catch) p.catch(err => {
        // 只有自动播放策略被拒才等手势；切歌造成的 AbortError 忽略
        if (err && err.name !== 'NotAllowedError') return;
        if (armed) return; armed = true;
        const kick = () => { armed = false; play(); };
        document.addEventListener('pointerdown', kick, {once:true});
        document.addEventListener('touchstart', kick, {once:true});
        document.addEventListener('keydown', kick, {once:true});
      });
    }
    function next(){
      if(!started) return;
      cur = pickNext();
      a.src = tracks[cur];
      a.currentTime = 0;
      window.__bgmTrack = cur;
      window.__bgmSeq.push(cur);
      play();
    }
    window.__bgmPick = pickNext;   // 供校验抽样分布
    // 唯一入口：由红屏点击/按键的同步调用栈里调，兼容最严的自动播放策略
    function start(){ if (started) return; started = true; window.__bgmStarted = true; next(); }
    window.__bgmStart = start;
    window.__bgmNext = next;

    // 一首播完随机切下一首；不随任何屏幕开合暂停
    a.addEventListener('ended', () => { if (started) next(); });
    // 保险：被系统中断后从原位置续上（不重头、不切歌），没点过不续
    setInterval(() => {
      if (!started || muted || document.hidden) return;
      if (a.ended) { next(); return; }        // ended 事件万一丢失，也保证轮播不断
      if (a.paused && a.currentTime > 0.2) play();
    }, 1500);

    // 方块被破坏时播放专用音效：不管上一次有没有播完，先掐断再从 0 重放
    let sfxToken = 0;
    window.__playBreakSfx = function(){
      if (muted || !sfx.src) return;
      const my = ++sfxToken;           // 抢占令牌：只认最新一次破坏，旧回调一律作废
      try {
        sfx.pause();                   // 先掐断上一次没播完的，不留尾巴、不叠加
        sfx.currentTime = 0;           // 指针归零，本次一定从头播
        const q = sfx.play();
        if (q && q.catch) q.catch(err => {
          // 极快连发时本次 play 可能被下一次 pause 打断；只要还是最新一次就该响，补一次
          if (my === sfxToken && err && err.name === 'AbortError'){
            try { sfx.currentTime = 0; const r = sfx.play(); if (r && r.catch) r.catch(()=>{}); } catch(e){}
          }
        });
      } catch(e){}
    };

    // M 键静音/恢复；切到后台暂停，回来接着放
    document.addEventListener('keydown', e => {
      if (e.key === 'm' || e.key === 'M'){
        muted = !muted; a.muted = muted; sfx.muted = muted; stepCh.forEach(ch=>ch.muted=muted);
        if (!muted) play(); else a.pause();
      }
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) a.pause(); else play();
    });
    // 注意：这里不调用 play()，也不做定时/事件自动起播；没点击前一律静默
  })();
