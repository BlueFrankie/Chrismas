const $=id=>document.getElementById(id), C=CONFIG;

// Đổ nội dung từ config
$('hint').textContent=C.envelopeHint;
$('greet').textContent=`Gửi ${C.her},`;
$('letter').innerHTML=C.letter.map((t,i)=>`<p style="animation-delay:${.5+i*1.2}s"></p>`).join('');
[...$('letter').children].forEach((p,i)=>p.textContent=C.letter[i]);
$('sign').textContent=`— ${C.me}`;
if(C.together){
  const d=Math.floor((Date.now()-new Date(C.together))/864e5);
  if(d>0)$('days').textContent=`Mình đã yêu nhau ${d} ngày 💕`;
}
$('memories').innerHTML=C.memories.map(m=>`<div class="mem"><div class="ph"><img src="${m.img}" alt="" onerror="this.replaceWith(document.createTextNode('${m.emoji||'💖'}'))"></div><p></p></div>`).join('');
[...document.querySelectorAll('.mem p')].forEach((p,i)=>p.textContent=C.memories[i].caption);
$('reasons').innerHTML=C.reasons.map((r,i)=>`<li style="animation-delay:${i*.6}s"></li>`).join('');
[...$('reasons').children].forEach((li,i)=>li.textContent=C.reasons[i]);
$('question').textContent=C.finalQuestion;
$('yes').textContent=C.yesText;$('no').textContent=C.noText;

// Cây thông 3D quà tặng (cảnh dựng trong tree3d.js)
$('treeTitle').textContent=C.treeTitle;$('treeHint').textContent=C.treeHint;
const openedSet=new Set();
const upd=()=>{$('count').textContent=`Đã mở ${openedSet.size}/${C.gifts.length} món quà`;if(openedSet.size===C.gifts.length)$('toEnd').hidden=false};
window.onGiftClick=i=>{
  const g=C.gifts[i];if(!g)return;
  $('gIcon').textContent=g.icon;$('gTitle').textContent=g.title;$('gText').textContent=g.text;
  $('modal').hidden=false;openedAt=performance.now();hearts(12);
  if(!openedSet.has(i)){openedSet.add(i);window.Tree3D&&Tree3D.markOpened(i);upd()}
};
upd();
$('gClose').onclick=()=>$('modal').hidden=true;
let openedAt=0;const justOpened=()=>performance.now()-openedAt<450; // bỏ qua cú click ảo ngay sau khi chạm mở
$('modal').onclick=e=>{if(e.target===$('modal')&&!justOpened())$('modal').hidden=true};
// Xem ảnh treo trên cây ở cỡ lớn
window.onPhotoClick=i=>{
  const m=C.memories[i];if(!m)return;
  const im=document.createElement('img');im.alt='';im.src=m.img;
  im.onerror=()=>{$('pImg').textContent=m.emoji||'💖';$('pImg').classList.add('emo')};
  $('pImg').classList.remove('emo');$('pImg').replaceChildren(im);
  $('pCap').textContent=m.caption;$('photoModal').hidden=false;openedAt=performance.now();hearts(10);
};
$('pClose').onclick=()=>$('photoModal').hidden=true;
$('photoModal').onclick=e=>{if(e.target===$('photoModal')&&!justOpened())$('photoModal').hidden=true};

// Chuyển màn
function go(id){document.querySelectorAll('.screen').forEach(s=>s.classList.remove('active'));$(id).classList.add('active');scrollTo(0,0)}
$('envelope').onclick=()=>{$('envelope').classList.add('open');hearts(25);setTimeout(()=>go('s-letter'),900)};
document.querySelectorAll('[data-next]').forEach(b=>b.onclick=()=>go(b.dataset.next));

// Nút "Để em nghĩ đã" né chuột
const no=$('no');
function dodge(){const a=$('answers').getBoundingClientRect();no.style.position='relative';
 no.style.left=(Math.random()*160-80)+'px';no.style.top=(Math.random()*120-60)+'px'}
no.onmouseenter=dodge;no.ontouchstart=e=>{e.preventDefault();dodge()};no.onclick=dodge;
$('yes').onclick=()=>{$('answers').style.display='none';$('question').textContent='💖';$('final').textContent=C.finalMessage;hearts(80)};

// Tuyết nhẹ + tim bay
const cv=$('fx'),ctx=cv.getContext('2d');let items=[];
function size(){cv.width=innerWidth;cv.height=innerHeight}size();addEventListener('resize',size);
for(let i=0;i<50;i++)items.push({x:Math.random()*innerWidth,y:Math.random()*innerHeight,r:Math.random()*2.2+.8,v:Math.random()*.8+.3,t:'s'});
function hearts(n){for(let i=0;i<n;i++)items.push({x:Math.random()*cv.width,y:cv.height+Math.random()*200,s:Math.random()*18+14,v:-(Math.random()*2+1),t:'h',life:1})}
(function loop(){
  ctx.clearRect(0,0,cv.width,cv.height);
  items=items.filter(o=>o.t==='s'||o.y>-40);
  for(const o of items){
    o.y+=o.v;
    if(o.t==='s'){if(o.y>cv.height){o.y=-5;o.x=Math.random()*cv.width}ctx.fillStyle='rgba(255,255,255,.75)';ctx.beginPath();ctx.arc(o.x,o.y,o.r,0,7);ctx.fill()}
    else{ctx.font=o.s+'px serif';ctx.fillText('❤️',o.x,o.y)}
  }
  requestAnimationFrame(loop);
})();
