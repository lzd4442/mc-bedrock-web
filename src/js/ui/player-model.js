
/* ================= TOKEN:PLAYER_MODEL 3D 实现 =================
   真 3D 可旋转方块人：6 个 BoxGeometry 部件，每个面按 Mojang 64×64
   经典皮肤 UV 布局单独裁贴图，MeshLambertMaterial 受光，拖拽 / 滚轮 /
   自动旋转 / 待机摆臂。皮肤按官方布局重建，可换任意 64×64 skin。
   ============================================================== */
(function initSteve(){
  const SKIN_SRC = "{{asset:assets/ui/f879a45c8524.png}}";
  const slot = document.getElementById('player-slot');
  const canvas = document.getElementById('steve-canvas');
  if (!window.THREE) return;

  const W = 260, H = 470;
  const renderer = new THREE.WebGLRenderer({ canvas, alpha:true, antialias:true, preserveDrawingBuffer:true });
  renderer.setPixelRatio(2);
  renderer.setSize(W, H, false);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, W/H, 0.1, 500);
  camera.position.set(0, 0, 82);

  scene.add(new THREE.AmbientLight(0xffffff, .9));
  const key = new THREE.DirectionalLight(0xffffff, .7); key.position.set(30,60,50); scene.add(key);
  const fill = new THREE.DirectionalLight(0x9fc4ff, .28); fill.position.set(-40,10,-30); scene.add(fill);

  const player = new THREE.Group();
  scene.add(player);

  let skinImg = null;
  function faceTex(sx,sy,sw,sh,flip){
    const c = document.createElement('canvas'); c.width=sw; c.height=sh;
    const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    if (skinImg) g.drawImage(skinImg, sx,sy,sw,sh, 0,0,sw,sh);
    const t = new THREE.CanvasTexture(c);
    t.__rect = [sx,sy,sw,sh];
    t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter;
    if ('SRGBColorSpace' in THREE) t.colorSpace = THREE.SRGBColorSpace;
    if (flip){ t.wrapS = THREE.RepeatWrapping; t.repeat.x = -1; t.offset.x = 1; }
    return t;
  }
  // 材质顺序 = [+x右, -x左, +y上, -y下, +z前, -z后]
  function part(w,h,d,rects){
    const mats = rects.map(r => new THREE.MeshLambertMaterial({ map:faceTex(r[0],r[1],r[2],r[3]) }));
    return new THREE.Mesh(new THREE.BoxGeometry(w,h,d), mats);
  }
  function limb(mesh, x, pivotY){
    const g = new THREE.Group();
    g.position.set(x, pivotY, 0);
    mesh.position.y = -6;
    g.add(mesh); player.add(g);
    return g;
  }

  // 肢体之间的暗缝，避免同色面糊成一块（模拟游戏内 AO）
  const seamMat = new THREE.MeshBasicMaterial({ color:0x0b1224, transparent:true, opacity:.62 });
  [[0,-10,.16,4.06],[-4,2,.14,4.06],[4,2,.14,4.06]].forEach(([x,y,w,d])=>{
    const m = new THREE.Mesh(new THREE.BoxGeometry(w,12,d), seamMat);
    m.position.set(x,y,0); player.add(m);
  });

  const head = part(8,8,8, [[0,8,8,8],[16,8,8,8],[8,0,8,8],[16,0,8,8],[8,8,8,8],[24,8,8,8]]);
  head.position.y = 12; player.add(head);
  const body = part(8,12,4, [[16,20,4,12],[28,20,4,12],[20,16,8,4],[28,16,8,4],[20,20,8,12],[32,20,8,12]]);
  body.position.y = 2; player.add(body);
  const armR = limb(part(4,12,4, [[40,20,4,12],[48,20,4,12],[44,16,4,4],[48,16,4,4],[44,20,4,12],[52,20,4,12]]), -6, 8);
  const armL = limb(part(4,12,4, [[32,52,4,12],[40,52,4,12],[36,48,4,4],[40,48,4,4],[36,52,4,12],[44,52,4,12]]),  6, 8);
  const legR = limb(part(4,12,4, [[0,20,4,12],[8,20,4,12],[4,16,4,4],[8,16,4,4],[4,20,4,12],[12,20,4,12]]), -2.15, -4);
  const legL = limb(part(4,12,4, [[16,52,4,12],[24,52,4,12],[20,48,4,4],[24,48,4,4],[20,52,4,12],[28,52,4,12]]),  2.15, -4);

  // 披风：官方 64×32 UV，主面 (0,0)-(22,17) = 背面10 + 边1 + 正面10 + 边1
  const capeGroup = new THREE.Group();
  capeGroup.position.set(0, 0, -2.9);
  capeGroup.visible = false;
  player.add(capeGroup);
  function capeFace(sx,sy,sw,sh){
    const c=document.createElement('canvas'); c.width=sw; c.height=sh;
    const t=new THREE.CanvasTexture(c);
    t.__capeRect=[sx,sy,sw,sh];
    t.magFilter=THREE.NearestFilter; t.minFilter=THREE.NearestFilter;
    if('SRGBColorSpace' in THREE) t.colorSpace=THREE.SRGBColorSpace;
    return t;
  }
  const capeRects=[[10,0,1,16],[21,0,1,16],[0,0,10,1],[0,16,10,1],[11,0,10,16],[0,0,10,16]];
  const capeMesh=new THREE.Mesh(
    new THREE.BoxGeometry(10,16,1),
    capeRects.map(r=>new THREE.MeshLambertMaterial({map:capeFace(...r), side:THREE.DoubleSide}))
  );
  capeMesh.position.y = 0;
  capeGroup.add(capeMesh);

  function paint(img, tag){
    player.traverse(o => {
      if (!o.isMesh) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      mats.forEach(m => {
        const t = m.map, r = t && t[tag];
        if (!r) return;
        const g = t.image.getContext('2d');
        g.imageSmoothingEnabled = false;
        g.clearRect(0,0,t.image.width,t.image.height);
        const k = img.width / 64;   // 兼容 64×64 与 128×128 皮肤
        g.drawImage(img, r[0]*k,r[1]*k,r[2]*k,r[3]*k, 0,0,r[2],r[3]);
        t.needsUpdate = true;
      });
    });
  }
  function applySkin(img){ skinImg = img; paint(img, '__rect'); }
  function applyCape(img){ paint(img, '__capeRect'); }

  function loadImg(src, cb){
    if(!src) return;
    const im = new Image();
    im.onload = () => cb(im);
    im.src = src;
  }
  // 更衣室换皮肤 / 披风时，主界面 3D 模型同步换
  window.setSteveSkin = src => { window.__mainSkin = src; loadImg(src, applySkin); };
  window.setSteveCape = src => {
    window.__mainCape = src;
    if(!src){ capeGroup.visible=false; return; }
    loadImg(src, im => { applyCape(im); capeGroup.visible=true; });
  };
  loadImg(SKIN_SRC, applySkin);
  window.__defaultSkin = SKIN_SRC;   // 主界面默认皮肤（纸娃娃/手臂初始同步用）
  window.__capeTextures = () => capeMesh.material.map(m => m.map.image.toDataURL('image/png'));

  let yaw = -0.38, pitch = 0.04, zoom = 1, dragging = false, lastInteract = -1e9, px=0, py=0;
  const clamp = (v,a,b) => Math.max(a, Math.min(b,v));
  slot.addEventListener('pointerdown', e => { dragging=true; px=e.clientX; py=e.clientY; lastInteract=performance.now(); slot.setPointerCapture(e.pointerId); });
  slot.addEventListener('pointerup',   () => { dragging=false; lastInteract=performance.now(); });
  slot.addEventListener('pointercancel',() => { dragging=false; });
  slot.addEventListener('pointermove', e => {
    if(!dragging) return;
    // 强制横屏（画布顺时针 90°）时，把屏幕位移换算回未旋转的局部坐标
    const sx = e.clientX-px, sy = e.clientY-py;
    const dx = window.__forceLandscape ?  sy : sx;
    const dy = window.__forceLandscape ? -sx : sy;
    yaw   += dx*0.012;
    pitch  = clamp(pitch + dy*0.007, -0.7, 0.7);
    px=e.clientX; py=e.clientY; lastInteract=performance.now();
  });
  slot.addEventListener('wheel', e => {
    e.preventDefault();
    zoom = clamp(zoom - e.deltaY*0.0012, .6, 1.9);
    lastInteract = performance.now();
  }, {passive:false});

  function frame(t){
    requestAnimationFrame(frame);
    // 实机为静止站姿，仅做极轻微左右摆动；拖拽才真正旋转
    const idle = (!dragging && t-lastInteract > 2600) ? Math.sin(t*0.0004)*0.09 : 0;
    player.rotation.set(pitch, yaw + idle, 0);
    player.position.y = Math.sin(t*0.0014)*0.22;
    const s = Math.sin(t*0.0011)*0.055;
    armR.rotation.x = s; armL.rotation.x = -s;
    legR.rotation.x = -s*.35; legL.rotation.x = s*.35;
    head.rotation.y = Math.sin(t*0.0007)*0.07;
    capeGroup.rotation.x = Math.sin(t*0.0009)*0.045;
    camera.position.z += (82/zoom - camera.position.z)*0.12;
    if(!slot.classList.contains('sprite-mode')) renderer.render(scene, camera);
  }
  requestAnimationFrame(frame);

  window.__steveSnapshot = (y, p) => {
    yaw = y; pitch = p; zoom = 1;
    player.rotation.set(pitch, yaw, 0);
    armR.rotation.x = 0; armL.rotation.x = 0;
    legR.rotation.x = 0; legL.rotation.x = 0;
    head.rotation.y = 0; player.position.y = 0;
    camera.position.z = 82;
    renderer.render(scene, camera);
    return canvas.toDataURL('image/png');
  };

  addEventListener('keydown', e => {
    if(e.key==='t'||e.key==='T'){
      slot.classList.toggle('sprite-mode');
    }
  });
})();
