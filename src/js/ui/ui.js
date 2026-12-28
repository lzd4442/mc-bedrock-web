
const css  = getComputedStyle(document.documentElement);
const DUR  = parseFloat(css.getPropertyValue('--dur'))  * 1000;
const HOLD = parseFloat(css.getPropertyValue('--hold')) * 1000;
const LEAD = 500;

let timer;
const sheet = document.getElementById('sheet');

function openSheet(){
  sheet.classList.remove('hide');
  void sheet.offsetWidth;
  sheet.classList.add('show');
  clearTimeout(timer);
  timer = setTimeout(closeSheet, LEAD + DUR + HOLD);
}

function closeSheet(){
  if(!sheet.classList.contains('show')) return;
  sheet.classList.remove('show');
  sheet.classList.add('hide');
  clearTimeout(timer);
  setTimeout(()=>sheet.classList.remove('hide'), 400);
}

function handleClick(){
  clearTimeout(timer);
  closeSheet();
  console.log('打开制作人员列表');
  openCredits();
}

/* ===== 制作人员列表：红底，文字随系统明暗模式切换 ===== */
const credits = document.getElementById('credits');
const inkMQ = matchMedia('(prefers-color-scheme: dark)');
function syncInk(){
  credits.dataset.scheme = inkMQ.matches ? 'dark' : 'light';
  window.__creditsInk = getComputedStyle(credits).color;
  // 中文是 8-bit 点阵位图、按当时 color 烤进去的，模式变了要按新色重绘
  if(window.__cjk8 && window.__cjk8.recolor) window.__cjk8.recolor(credits);
}
inkMQ.addEventListener ? inkMQ.addEventListener('change', syncInk) : inkMQ.addListener(syncInk);
function openCredits(){
  credits.classList.add('show');
  syncInk();
}
function closeCredits(){
  credits.classList.remove('show');
}
credits.addEventListener('click', closeCredits);
document.addEventListener('keydown', e => {
  if(e.key === 'Escape' && credits.classList.contains('show')) closeCredits();
});
window.__openSheet = openSheet;
window.__closeSheet = closeSheet;
window.__openCredits = openCredits;
window.__closeCredits = closeCredits;
window.__creditsOpen = () => credits.classList.contains('show');
window.__sheetShown = () => sheet.classList.contains('show');
window.__creditsText = () => credits.innerText.replace(/\s+/g,' ').trim();
syncInk();

/* 红屏点击「开始」的同一个手势里立即弹出提示卡，浮在红屏之上；不点不弹 */
(function armSplashSheet(){
  const sp = document.getElementById('splash');
  const kick = () => openSheet();
  sp.addEventListener('pointerdown', kick);
  sp.addEventListener('touchstart', kick, {passive:true});
  document.addEventListener('keydown', kick, {once:true});
  // 外部直接调用跳过函数时也同步弹出
  const orig = window.__splashSkip;
  if (orig) window.__splashSkip = function(){ orig(); openSheet(); };
})();
