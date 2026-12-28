
  // ---------- 启动画面：显示 Mojang Studios，等点击才淡出到主菜单 ----------
  (function(){
    const sp = document.getElementById('splash');
    let done = false;
    function finish(){
      if(done) return; done = true;
      sp.classList.add('hide');
      setTimeout(()=>{ sp.classList.add('gone'); window.__splashDone = true; }, 560);
    }
    // 红屏不再自动计时淡出：不点就一直停在这里，点击/按键才进主界面
    function skip(){ document.removeEventListener('keydown', skip); finish(); if (window.__bgmStart) window.__bgmStart(); }
    sp.addEventListener('pointerdown', skip);
    sp.addEventListener('touchstart', skip, { passive:true });
    document.addEventListener('keydown', skip, { once:true });
    window.__splashSkip = skip;
  })();
