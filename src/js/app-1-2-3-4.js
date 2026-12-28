
  // ---------- 8-bit 中文渲染：任意汉字按 14×14 点阵二值化后最近邻放大 ----------
  // 和官方 Minecraft Seven/Ten 像素字同源的硬边缘；中文不再依赖字体子集里有没有这个字
  (function(){
    const CJK = /[\u2E80-\u9FFF\uF900-\uFAFF\uFE30-\uFE4F]/;
    const GRID = 14;                       // 14×14 点阵，只留 0/255 两级 = 8-bit 位图感
    const cache = new Map();

    function parseColor(c){
      const m = /rgba?\(([^)]+)\)/.exec(c);
      if(!m) return [255,255,255,1];
      const a = m[1].split(',').map(x=>parseFloat(x));
      return [a[0]|0, a[1]|0, a[2]|0, a.length>3 ? a[3] : 1];
    }
    function bitmap(ch, color){
      const key = ch + '|' + color;
      if(cache.has(key)) return cache.get(key);
      const [r,g,b,al] = parseColor(color);
      const c = document.createElement('canvas'); c.width = c.height = GRID;
      const x = c.getContext('2d', {willReadFrequently:true});
      x.fillStyle = '#000'; x.fillRect(0,0,GRID,GRID);
      x.fillStyle = '#fff';
      x.font = GRID + 'px "Noto Sans SC", "WenQuanYi Micro Hei", "Microsoft YaHei", sans-serif';
      x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(ch, GRID/2, GRID/2 + 1);
      const im = x.getImageData(0,0,GRID,GRID), d = im.data;
      for(let i=0;i<d.length;i+=4){
        const on = d[i] > 110;             // 二值化：无抗锯齿灰阶
        d[i]=r; d[i+1]=g; d[i+2]=b;
        d[i+3] = on ? Math.round(al*255) : 0;
      }
      x.putImageData(im,0,0);
      const url = c.toDataURL('image/png');
      cache.set(key, url);
      return url;
    }

    function split(node, p, color){
      const txt = node.nodeValue;
      const frag = document.createDocumentFragment();
      let last = 0;
      for(let i=0;i<txt.length;i++){
        if(!CJK.test(txt[i])) continue;
        if(i>last) frag.appendChild(document.createTextNode(txt.slice(last,i)));
        const sp = document.createElement('span');
        sp.className = 'cjk8';
        sp.textContent = txt[i];           // 保留原字，textContent / 语义不变
        sp.style.setProperty('--cjk-bg', 'url("' + bitmap(txt[i], color) + '")');
        frag.appendChild(sp);
        last = i+1;
      }
      if(!last) return;
      if(last < txt.length) frag.appendChild(document.createTextNode(txt.slice(last)));
      node.parentNode.replaceChild(frag, node);
    }

    function wrap(node){
      const txt = node.nodeValue;
      if(!txt || !CJK.test(txt)) return;
      const p = node.parentElement;
      if(!p || /^(SCRIPT|STYLE|TEXTAREA|OPTION|NOSCRIPT)$/.test(p.tagName)) return;
      if(p.classList.contains('cjk8')) return;
      const cs = getComputedStyle(p);
      const color = cs.color;
      // flex/grid 会把每个子元素（含匿名文本项）变成独立 item。
      // 若在此直接逐字拆 span，一列里 N 个汉字就变 N 行；先整段包成单个 item，
      // 再在它内部（普通 inline 流）逐字拆分，行盒与原来一致。
      if (/flex|grid/.test(cs.display)) {
        const w = document.createElement('span');
        w.className = 'cjk8-wrap';
        w.appendChild(document.createTextNode(txt));
        node.parentNode.replaceChild(w, node);
        split(w.firstChild, w, color);
        return;
      }
      split(node, p, color);
    }

    function scan(root){
      if(!root) return;
      const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
        acceptNode(n){
          if(!n.nodeValue || !CJK.test(n.nodeValue)) return NodeFilter.FILTER_REJECT;
          const p = n.parentElement;
          if(!p || /^(SCRIPT|STYLE|TEXTAREA|OPTION|NOSCRIPT)$/.test(p.tagName)) return NodeFilter.FILTER_REJECT;
          if(p.classList.contains('cjk8')) return NodeFilter.FILTER_REJECT;
          return NodeFilter.FILTER_ACCEPT;
        }
      });
      const arr=[]; while(w.nextNode()) arr.push(w.currentNode);
      arr.forEach(wrap);
    }

    const st = document.createElement('style');
    // 关键：保持 inline，不改成 inline-block。
    // 原字符仍在文本流里占着原本的 advance/letter-spacing/断行位置，
    // 只用透明字色隐藏矢量字形，再拿 1em 见方的点阵位图盖上去；行盒高度不变。
    st.textContent = '.cjk8-wrap{display:block;}\n'
      + '.cjk8{display:inline;font-size:inherit;'
      + 'color:transparent;-webkit-text-fill-color:transparent;text-shadow:none;'
      + 'background-image:var(--cjk-bg);background-size:1em 1em;'
      + 'background-position:center;background-repeat:no-repeat;'
      + 'image-rendering:pixelated;image-rendering:crisp-edges;}';
    document.head.appendChild(st);

    function reset(){
      cache.clear();
      document.querySelectorAll('.cjk8').forEach(sp => {
        sp.parentNode.replaceChild(document.createTextNode(sp.textContent), sp);
      });
      document.querySelectorAll('.cjk8-wrap').forEach(w => {
        w.parentNode.replaceChild(document.createTextNode(w.textContent), w);
      });
    }
    scan(document.body);
    // 内嵌字体就绪后按官方字形重绘一遍；缺字仍由系统中文字体兜底
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => { reset(); scan(document.body); });
    }
    const obs = new MutationObserver(ms => {
      for(const m of ms){
        if(m.type === 'characterData' && m.target.nodeType === 3) wrap(m.target);
        for(const n of m.addedNodes){
          if(n.nodeType === 3) wrap(n);
          else if(n.nodeType === 1 && !n.classList.contains('cjk8')) scan(n);
        }
      }
    });
    obs.observe(document.body, {childList:true, subtree:true, characterData:true});
    // 选中态切换会改变文字颜色，位图是按当时 color 烤进去的，需按新色重绘
    function recolor(root){
      (root||document.body).querySelectorAll('.cjk8').forEach(sp=>{
        const p=sp.parentElement; if(!p) return;
        const color=getComputedStyle(p).color;
        sp.style.setProperty('--cjk-bg','url("'+bitmap(sp.textContent,color)+'")');
      });
    }
    window.__cjk8 = {scan, cache, reset, recolor, GRID};
  })();

  /* ============ 基岩版纸娃娃（右上角，实时跟随皮肤与动作） + 第一人称手臂 ============ */
  (function initPlayerExtras(){
    // 通用方块人：6 个 Box 部件，每面按 Mojang 64×64 皮肤 UV 单独裁贴图
    function makeBody(){
      const player = new THREE.Group();
      const allMeshes = [];
      let skinImg = null;
      function faceTex(sx,sy,sw,sh){
        const c=document.createElement('canvas'); c.width=sw; c.height=sh;
        const g=c.getContext('2d'); g.imageSmoothingEnabled=false;
        if(skinImg) g.drawImage(skinImg,sx,sy,sw,sh,0,0,sw,sh);
        const t=new THREE.CanvasTexture(c);
        t.__rect=[sx,sy,sw,sh];
        t.magFilter=THREE.NearestFilter; t.minFilter=THREE.NearestFilter;
        if('SRGBColorSpace' in THREE) t.colorSpace=THREE.SRGBColorSpace;
        return t;
      }
      function part(w,h,d,rects){
        const mats=rects.map(r=>new THREE.MeshLambertMaterial({map:faceTex(r[0],r[1],r[2],r[3])}));
        const m = new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mats); allMeshes.push(m); return m;
      }
      function limb(mesh,x,pivotY){
        const g=new THREE.Group(); g.position.set(x,pivotY,0);
        mesh.position.y=-6; g.add(mesh); player.add(g); return g;
      }
      const head=part(8,8,8,[[0,8,8,8],[16,8,8,8],[8,0,8,8],[16,0,8,8],[8,8,8,8],[24,8,8,8]]);
      head.position.y=12; player.add(head);
      const body=part(8,12,4,[[16,20,4,12],[28,20,4,12],[20,16,8,4],[28,16,8,4],[20,20,8,12],[32,20,8,12]]);
      body.position.y=2; player.add(body);
      const armR=limb(part(4,12,4,[[40,20,4,12],[48,20,4,12],[44,16,4,4],[48,16,4,4],[44,20,4,12],[52,20,4,12]]),-6,8);
      const armL=limb(part(4,12,4,[[32,52,4,12],[40,52,4,12],[36,48,4,4],[40,48,4,4],[36,52,4,12],[44,52,4,12]]), 6,8);
      // 皮肤第二层（袖子外层）：官方 64×64 布局，外层比本体大半像素；透明像素不显示
      const sleeveRects=[[40,36,4,12],[48,36,4,12],[44,32,4,4],[48,32,4,4],[44,36,4,12],[52,36,4,12]];
      const sleeveR=new THREE.Mesh(new THREE.BoxGeometry(4.5,12.5,4.5),
        sleeveRects.map(r=>new THREE.MeshLambertMaterial({map:faceTex(r[0],r[1],r[2],r[3]),transparent:true,alphaTest:.1})));
      sleeveR.position.y=-6; armR.add(sleeveR); allMeshes.push(sleeveR);
      const legR=limb(part(4,12,4,[[0,20,4,12],[8,20,4,12],[4,16,4,4],[8,16,4,4],[4,20,4,12],[12,20,4,12]]),-2.15,-4);
      const legL=limb(part(4,12,4,[[16,52,4,12],[24,52,4,12],[20,48,4,4],[24,48,4,4],[20,52,4,12],[28,52,4,12]]), 2.15,-4);
      // 披风：官方 64×32 UV
      const capeGroup=new THREE.Group(); capeGroup.position.set(0,0,-2.9); capeGroup.visible=false; player.add(capeGroup);
      function capeFace(sx,sy,sw,sh){
        const c=document.createElement('canvas'); c.width=sw; c.height=sh;
        const t=new THREE.CanvasTexture(c); t.__capeRect=[sx,sy,sw,sh];
        t.magFilter=THREE.NearestFilter; t.minFilter=THREE.NearestFilter;
        if('SRGBColorSpace' in THREE) t.colorSpace=THREE.SRGBColorSpace;
        return t;
      }
      const capeRects=[[10,0,1,16],[21,0,1,16],[0,0,10,1],[0,16,10,1],[11,0,10,16],[0,0,10,16]];
      const capeMesh=new THREE.Mesh(new THREE.BoxGeometry(10,16,1),
        capeRects.map(r=>new THREE.MeshLambertMaterial({map:capeFace(...r),side:THREE.DoubleSide})));
      capeGroup.add(capeMesh); allMeshes.push(capeMesh);
      function paint(img,tag){
        // 旧皮肤/JPEG 转来的皮肤常整张不透明，外层区域填成近黑而非透明。
        // 按官方对老皮肤的处理：外层纯色判为透明，否则袖子层会把整条手臂盖黑。
        let forceOuter=false;
        try{
          const c0=document.createElement('canvas'); c0.width=img.width; c0.height=img.height;
          const g0=c0.getContext('2d',{willReadFrequently:true}); g0.drawImage(img,0,0);
          const k0=img.width/64, d0=g0.getImageData(32*k0,32*k0,32*k0,32*k0).data;
          let hasAlpha=false, n=0, blk=0;
          for(let i=0;i<d0.length;i+=4){
            if(d0[i+3]<250) hasAlpha=true;
            else { n++; if(d0[i]<12&&d0[i+1]<12&&d0[i+2]<12) blk++; }
          }
          forceOuter = !hasAlpha && n>0 && blk/n>.5;
        }catch(_){}
        allMeshes.forEach(o=>{
          const mats=Array.isArray(o.material)?o.material:[o.material];
          mats.forEach(m=>{
            const t=m.map,r=t&&t[tag]; if(!r) return;
            const g=t.image.getContext('2d'); g.imageSmoothingEnabled=false;
            g.clearRect(0,0,t.image.width,t.image.height);
            const k=img.width/64;
            g.drawImage(img,r[0]*k,r[1]*k,r[2]*k,r[3]*k,0,0,r[2],r[3]);
            if(forceOuter && r[1]>=32){
              const im=g.getImageData(0,0,t.image.width,t.image.height), dd=im.data;
              for(let i=0;i<dd.length;i+=4)
                if(dd[i]<40&&dd[i+1]<40&&dd[i+2]<40) dd[i+3]=0;
              g.putImageData(im,0,0);
            }
            t.needsUpdate=true;
          });
        });
      }
      return {player,head,body,armR,armL,legR,legL,capeGroup,capeMesh,
        applySkin:img=>{skinImg=img;paint(img,'__rect');}, applyCape:img=>paint(img,'__capeRect')};
    }
    function loadImg(src,cb){ if(!src)return; const im=new Image(); im.onload=()=>cb(im); im.src=src; }

    /* ---- 纸娃娃：右上角独立小画布 ---- */
    const dc=document.getElementById('doll-canvas');
    const dRenderer=new THREE.WebGLRenderer({canvas:dc,alpha:true,antialias:true,preserveDrawingBuffer:true});
    dRenderer.setPixelRatio(1); dRenderer.setSize(160,200,false);
    const dScene=new THREE.Scene();
    const dCam=new THREE.PerspectiveCamera(30,160/200,.1,500); dCam.position.set(0,1.5,72);
    dScene.add(new THREE.AmbientLight(0xffffff,.92));
    const dKey=new THREE.DirectionalLight(0xffffff,.62); dKey.position.set(30,60,50); dScene.add(dKey);
    const dFill=new THREE.DirectionalLight(0x9fc4ff,.3); dFill.position.set(-40,10,-30); dScene.add(dFill);
    const doll=makeBody(); dScene.add(doll.player);
    function setSkin(src){ loadImg(src,im=>doll.applySkin(im)); }
    let capeSrc=null, tpv=null;
    function setCape(src){
      capeSrc=src;
      if(tpv){ if(!src) tpv.capeGroup.visible=false;
               else loadImg(src,im=>{tpv.applyCape(im);tpv.capeGroup.visible=true;}); }
      if(!src){ doll.capeGroup.visible=false; return; }
      loadImg(src,im=>{ doll.applyCape(im); doll.capeGroup.visible=true; });
    }
    setSkin(window.__defaultSkin);   // 初始与主界面默认 Steve 一致
    let currentSkin=window.__defaultSkin;

    /* ---- 第一人称手臂：挂在游戏相机上，永远绘制在最前 ---- */
    let hand=null, atlasImg=null, handItem=null;
    const atlas=new Image(); atlas.onload=()=>{ atlasImg=atlas; if(handItem!==null) setItem(handItem); }; atlas.src=ATLAS_SRC;
    function tileCanvas(t){
      const c=document.createElement('canvas'); c.width=16; c.height=16;
      const g=c.getContext('2d'); g.imageSmoothingEnabled=false;
      if(atlasImg){ const tc=t%8, tr=Math.floor(t/8); g.drawImage(atlasImg,tc*16,tr*16,16,16,0,0,16,16); }
      const tx=new THREE.CanvasTexture(c);
      tx.magFilter=THREE.NearestFilter; tx.minFilter=THREE.NearestFilter;
      if('SRGBColorSpace' in THREE) tx.colorSpace=THREE.SRGBColorSpace;
      return tx;
    }
    function attachHand(){
      if(hand||!gCamera||!gScene) return;
      const b=makeBody();
      const grp=new THREE.Group();
      // 官方：手臂从屏幕底部角落的「肩部」长出，底端被屏幕底边裁掉，斜向左上伸入视野
      grp.position.set(.58,-.80,-.62);
      b.player.remove(b.head,b.body,b.armL,b.legR,b.legL,b.capeGroup);
      const arm=b.armR;
      arm.position.set(0,0,0);
      arm.rotation.z = Math.PI;          // 官方第一人称：手掌（皮肤臂底面）朝上，袖子在下
      const armMesh=arm.children[0]; armMesh.position.set(0,-6,0);
      arm.scale.set(.055,.055,.055);          // 放大：4×12×4 皮肤像素 → 0.22×0.66×0.22，底端伸出屏幕底边
      b.player.remove(arm); grp.add(arm);
      grp.rotation.set(-.14,0,.22);           // 向右下根部、向左上倾斜，和实机一致
      // 选中物品时「取代空手」，按第三人称手持物品角度摆放，不是悬空自转的小方块
      const held=new THREE.Mesh(new THREE.BoxGeometry(.18,.18,.18),
        [0,1,2,3,4,5].map(f=>new THREE.MeshLambertMaterial({map:tileCanvas(0)})));
      held.position.set(-.07,.68,-.06);       // 物品在手端上方（臂顶），随手臂一起倾斜
      held.rotation.set(-.18,-.62,.16);
      grp.add(held);
      grp.traverse(o=>{ if(o.isMesh){ const ms=Array.isArray(o.material)?o.material:[o.material];
        ms.forEach(m=>{m.depthTest=false;}); o.renderOrder=1000; } });
      gScene.add(gCamera);
      gCamera.add(grp);
      hand={grp,arm,held,body:b};
      loadImg(currentSkin,im=>b.applySkin(im));
      if(handItem!==null) setItem(handItem);
      window.__hand = hand;
    }
    let switchAnim=0;
    function setItem(id){
      const changed = handItem!==id;
      handItem=id;
      if(changed) switchAnim=1;            // 官方：切换手持物品时有下沉再抬起的切换动画
      if(!hand||!atlasImg) return;
      if(id===I.BUCKET){ hand.held.visible=false; return; }   // 水桶没有 3D 模型，显示空手
      hand.held.visible=true;
      const maps=hand.held.material.map(m=>m.map);
      for(let f=0;f<6;f++){
        const t=tileOf(id,f), tc=t%8, tr=Math.floor(t/8);
        const g=maps[f].image.getContext('2d'); g.imageSmoothingEnabled=false;
        g.clearRect(0,0,16,16); g.drawImage(atlasImg,tc*16,tr*16,16,16,0,0,16,16);
        maps[f].needsUpdate=true;
      }
    }
    function setHandSkin(src){ loadImg(src,im=>{ if(hand) hand.body.applySkin(im); }); }

    /* ---- 动作驱动：走路 / 潜行 / 跳跃 / 挖掘，纸娃娃与手臂同步 ---- */
    let phase=0, swing=0, breath=0, dollOff=false;
    // 官方：F8 开关纸娃娃
    addEventListener('keydown', e=>{
      if(e.key==='F8'){ e.preventDefault(); dollOff=!dollOff;
        document.getElementById('stage').classList.toggle('doll-off',dollOff); }
    });
    // 桌面挖掘/攻击是按下-抬起一次调用，触发一次挥手；触屏按住攻击键时持续挥
    window.__extrasSwing = () => { swing=1; };
    const gcEl=document.getElementById('game-canvas');
    if(gcEl) gcEl.addEventListener('pointerdown',e=>{ if(e.button===0) window.__extrasSwing(); });
    window.__extrasFrame = function(dt){
      attachHand();
      const speed=Math.hypot(P.vx,P.vz), moving=Math.min(speed/4.3,1);
      const mining=!!mineTimer;
      breath += dt*1.7;
      phase += dt*(moving?(6+speed*1.4):1.6);
      if(mining) swing=Math.min(1,swing+dt*7); else swing=Math.max(0,swing-dt*3.2);
      switchAnim=Math.max(0,switchAnim-dt*3.6);
      const s=Math.sin(phase);
      // 官方纸娃娃：左上角侧视图，显示皮肤/盔甲/动作姿态；走动、潜行、疾跑、
      // 离地、挖掘等动作时出现，静止时隐藏（F8 可整体关闭）
      const active = moving>.02 || sneakHeld || !P.onGround || mining || swing>.2;
      const covered = window.__hidePaperDoll || window.__settingsOpen ||
        !!document.querySelector('.ore-screen.open, .chat-screen.open, .inv-screen.open')
                   || document.getElementById('stage').classList.contains('inv-open')
                   || document.getElementById('stage').classList.contains('chat-open');
      dc.style.display = (dollOff || covered || !active || !gameRunning) ? 'none' : 'block';
      doll.player.rotation.y = -0.72 + Math.sin(phase*.12)*.06;   // 官方侧视（约 41° 斜侧，能同时看到脸/身正面与四肢侧向动作）
      doll.head.rotation.x = Math.max(-.3,Math.min(.3,P.pitch))*.55;
      doll.armR.rotation.x = -s*.55*moving - swing*1.15 + Math.sin(breath)*.02;
      doll.armL.rotation.x =  s*.55*moving + Math.sin(breath)*.02;
      doll.legR.rotation.x =  s*.62*moving;
      doll.legL.rotation.x = -s*.62*moving;
      if(!P.onGround){ doll.legR.rotation.x-=.35; doll.legL.rotation.x+=.35;
                       doll.armR.rotation.x-=.5; doll.armL.rotation.x-=.5; }
      doll.player.rotation.x = sneakHeld ? .22 : 0;
      doll.player.position.y = sneakHeld ? -1.4 : 0;
      doll.capeGroup.rotation.x = -.12 - Math.min(speed,5)*.02;
      if(dc.style.display!=='none') dRenderer.render(dScene,dCam);
      // 官方：第一人称手带第三人称同源动画（呼吸起伏），切换物品有下沉动画
      if(hand){
        hand.grp.rotation.x = -.14 + s*.07*moving - swing*.7 + Math.sin(breath)*.012;
        hand.grp.rotation.z = .22 - s*.04*moving;
        hand.grp.position.y = -.80 + Math.abs(s)*.009*moving - sneakHeld*.04
                              + Math.sin(breath)*.004 - switchAnim*.10;
        hand.grp.position.x = .58 + switchAnim*.02;
      }
    };
    window.__dollVisible = () => dc.style.display!=='none';
    window.__extrasSetSkin = src => {
      currentSkin=src; setSkin(src); setHandSkin(src);
      if(tpv) loadImg(src,im=>tpv.applySkin(im));
    };

    /* ---- 相机视角：官方三档（第一人称／第三人称背面／第三人称正面）---- */
    function ensureThird(){
      if(tpv || !window.__gameScene) return tpv;
      const b=makeBody();
      b.player.scale.setScalar(.05625);      // 32 皮肤像素高 → 1.8 方块
      b.player.rotation.order='YXZ';
      b.player.visible=false;
      window.__gameScene.add(b.player);
      loadImg(currentSkin,im=>b.applySkin(im));
      if(capeSrc) loadImg(capeSrc,im=>{b.applyCape(im);b.capeGroup.visible=true;});
      tpv=b; return b;
    }
    window.__extrasCamera = function(dt){
      const gCam=window.__gameCamera && window.__gameCamera(), P=window.__P;
      if(!gCam||!P) return;
      const persp=window.__perspective|0;
      const eyeY=P.y+(sneakHeld?1.32:1.62), cp=Math.cos(P.pitch);
      const f=[-Math.sin(P.yaw)*cp, Math.sin(P.pitch), -Math.cos(P.yaw)*cp];
      gCam.rotation.order='YXZ';
      if(persp===0){ gCam.position.set(P.x,eyeY,P.z); gCam.rotation.set(P.pitch,P.yaw,0); }
      else if(persp===1){ gCam.position.set(P.x-f[0]*4,eyeY-f[1]*4,P.z-f[2]*4); gCam.rotation.set(P.pitch,P.yaw,0); }
      else { gCam.position.set(P.x+f[0]*4,eyeY+f[1]*4,P.z+f[2]*4); gCam.rotation.set(P.pitch,P.yaw+Math.PI,0); }
      if(window.__viewBobbing!==false){
        const sp=Math.hypot(P.vx,P.vz);
        gCam.position.y += Math.sin(phase*2)*Math.min(sp/5.3,1)*.035;
      }
      gCam.updateMatrixWorld();
      const b=ensureThird();
      if(b){
        b.player.visible = persp!==0;
        if(b.player.visible){
          b.player.position.set(P.x,P.y+.9,P.z);
          b.player.rotation.y = P.yaw + Math.PI;   // 皮肤正面为 +Z，转到视线方向
          const mv=Math.min(Math.hypot(P.vx,P.vz)/5.3,1), sw=Math.sin(phase);
          b.armR.rotation.x = -sw*.55*mv - swing*1.15;
          b.armL.rotation.x =  sw*.55*mv;
          b.legR.rotation.x =  sw*.62*mv;
          b.legL.rotation.x = -sw*.62*mv;
          b.player.rotation.x = sneakHeld ? .22 : 0;
        }
      }
      if(hand) hand.grp.visible = persp===0;
      // 能见度：按区块数调雾距（水下由 updateWater 控制，不覆盖）
      if(window.__gameScene && window.__gameScene.fog && !window.__inWater){
        const far=60+(window.__renderDist??6)*8;
        window.__gameScene.fog.far=far; window.__gameScene.fog.near=far*.53;
      }
      // 设置项在游戏对象创建后仍然生效：每帧对齐
      const st=window.__setState;
      if(st){
        if(gCam.fov!==st.fov){ gCam.fov=st.fov; gCam.updateProjectionMatrix(); }
        const am=window.__gameAmbient&&window.__gameAmbient();
        if(am){ const want=.36+st.brightness/100*.7+(st.smoothLighting?.1:0)+(st.fancyGraphics?.05:0);
                if(Math.abs(am.intensity-want)>.001) am.intensity=want; }
        const cp=window.__cloudPlane&&window.__cloudPlane();
        if(cp && cp.visible!==st.clouds) cp.visible=st.clouds;
      }
    };
    window.__extrasSetCape = setCape;
    window.__extrasSetItem = setItem;
    window.__dollDebug = () => ({
      skinCanvas: doll.head.material.map(m=>m.map.image.toDataURL('image/png')),
      handCanvas: hand ? hand.arm.children[0].material.map(m=>m.map.image.toDataURL('image/png')) : null,
      heldTiles: hand ? hand.held.material.map(m=>m.map.image.toDataURL('image/png')) : null,
      pose:{armR:doll.armR.rotation.x,legR:doll.legR.rotation.x,y:doll.player.rotation.y},
      handPose: hand ? {x:hand.grp.rotation.x,item:handItem,visible:hand.held.visible} : null
    });
    // 包住原有同步入口：更衣室换装时纸娃娃 / 手臂一起实时换
    const origSkin=window.setSteveSkin, origCape=window.setSteveCape;
    window.setSteveSkin = src => { origSkin(src); window.__extrasSetSkin(src); };
    window.setSteveCape = src => { origCape(src); window.__extrasSetCape(src); };
  })();
