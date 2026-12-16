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

// Màn cây thông quà tặng
$('treeTitle').textContent=C.treeTitle;$('treeHint').textContent=C.treeHint;
const openedSet=new Set();
const upd=()=>{$('count').textContent=`Đã mở ${openedSet.size}/${C.gifts.length} món quà`;if(openedSet.size===C.gifts.length)$('toEnd').hidden=false};
window.onGiftClick=i=>{
  const g=C.gifts[i];if(!g)return;
  $('gIcon').textContent=g.icon;$('gTitle').textContent=g.title;$('gText').textContent=g.text;
  $('modal').hidden=false;hearts(12);
  if(!openedSet.has(i)){openedSet.add(i);markOpened(i);upd()}
};
upd();
$('gClose').onclick=()=>$('modal').hidden=true;
$('modal').onclick=e=>{if(e.target===$('modal'))$('modal').hidden=true};
// Xem ảnh treo trên cây ở cỡ lớn
window.onPhotoClick=i=>{
  const m=C.memories[i];if(!m)return;
  const im=document.createElement('img');im.alt='';im.src=m.img;
  im.onerror=()=>{$('pImg').textContent=m.emoji||'💖';$('pImg').classList.add('emo')};
  $('pImg').classList.remove('emo');$('pImg').replaceChildren(im);
  $('pCap').textContent=m.caption;$('photoModal').hidden=false;hearts(10);
};
$('pClose').onclick=()=>$('photoModal').hidden=true;
$('photoModal').onclick=e=>{if(e.target===$('photoModal'))$('photoModal').hidden=true};

// Treo quà + ảnh lên cây (ảnh cây là hình phẳng, các món đặt theo % trên ảnh)
const hangers=$('hangers'),mems=C.memories||[];
const order=[];for(let k=0;k<Math.max(C.gifts.length,mems.length);k++){if(k<mems.length)order.push(['photo',k]);if(k<C.gifts.length)order.push(['gift',k])}
const N=order.length,gcd=(a,b)=>b?gcd(b,a%b):a;
let stepL=Math.max(1,Math.round(N*.38));while(gcd(stepL,N)!==1)stepL++;
const halfW=y=>13+(y-20)/60*25; // nửa bề rộng tán cây (%) theo độ cao
function markOpened(i){const el=hangers.querySelector(`[data-kind=gift][data-i="${i}"]`);if(el){el.classList.add('opened');el.querySelector('.gbox').textContent=C.gifts[i].icon}}
order.forEach(([kind,i],k)=>{
  const rank=(k*stepL)%N, level=rank/Math.max(1,N-1);
  const y=21+level*52, side=rank%2?-1:1, frac=.22+.6*((rank*.618)%1), x=52+side*halfW(y)*frac;
  const b=document.createElement('button');b.className='hang '+kind;b.dataset.kind=kind;b.dataset.i=i;
  b.style.left=x+'%';b.style.top=y+'%';b.style.animationDelay=(-k*.7)+'s';
  if(kind==='gift'){b.innerHTML='<span class="gbox c'+(i%2)+'"></span>';b.setAttribute('aria-label','Mở quà '+(i+1));b.onclick=()=>window.onGiftClick(i)}
  else{const m=mems[i];b.innerHTML='<span class="pol"><span class="pimg"></span></span>';const pi=b.querySelector('.pimg');
    const im=new Image();im.alt='';im.onload=()=>{pi.textContent='';pi.appendChild(im)};im.src=m.img;pi.textContent=m.emoji||'💖';
    b.setAttribute('aria-label','Xem ảnh: '+m.caption);b.onclick=()=>window.onPhotoClick(i)}
  hangers.appendChild(b);
});
// Lấp lánh trên cây
const sp=$('sparkles');for(let n=0;n<26;n++){const y=12+Math.random()*70,w=halfW(Math.max(20,y))*(y<20?.4:1),x=52+(Math.random()*2-1)*w*.9;
  const s=document.createElement('i');s.style.left=x+'%';s.style.top=y+'%';s.style.animationDelay=(-Math.random()*4)+'s';s.style.animationDuration=(2.2+Math.random()*2.5)+'s';sp.appendChild(s)}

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
