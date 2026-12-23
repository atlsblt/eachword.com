{
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const root=document.documentElement, body=document.body;
const PLAY='M7 4.5v15l12.5-7.5z', PAUSE='M7 5h3.6v14H7zM13.4 5H17v14h-3.6z';
const fmt=n=>{n=Math.max(0,Math.floor(n));return Math.floor(n/60)+':'+String(n%60).padStart(2,'0')};
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
let A=null, cur=null, last=null, quiet=false, queue=null, likes=[], yt=null, ready=false, drag=false, hold=0, words={}, lines=[], line=-1, touched=0;
const catalog=fetch(root.dataset.catalog).then(r=>r.json()).then(d=>A=d);

/* ---------- pages: links swap the content so the music keeps playing ---------- */
const url=u=>new URL(u,location.href);
history.scrollRestoration='manual';
async function go(href,push=true,y=0){
  const u=url(href);
  let doc;
  try{
    const r=await fetch(u.pathname); if(!r.ok) throw 0;
    doc=new DOMParser().parseFromString(await r.text(),'text/html');
  }catch{location.href=href;return}
  if(isFull()){full(false);history.replaceState(null,'',u)}
  else if(push){history.replaceState({y:scrollY},'');history.pushState(null,'',u)}
  $('main').replaceWith(doc.querySelector('main'));
  document.title=doc.title; root.style.cssText=doc.documentElement.style.cssText;
  $('link[rel=canonical]').href=doc.querySelector('link[rel=canonical]').href;
  $('.top nav').replaceWith(doc.querySelector('.top nav'));
  $$('.tabs a').forEach((l,i)=>{const on=doc.querySelectorAll('.tabs a')[i].hasAttribute('aria-current');on?l.setAttribute('aria-current','page'):l.removeAttribute('aria-current')});
  $('main').focus({preventScroll:true}); wire(); paint(); scrollTo(0,y);
  if(u.hash&&!y) $(u.hash)?.scrollIntoView();
}
function wire(){
  showLikes();
  /* ?t=SECONDS (from search results) makes Play start at that song */
  const at=new URLSearchParams(location.search).get('t'), main=$('.hero .play');
  if(at&&main) catalog.then(()=>{const [m]=main.dataset.play.split('/'), a=A.find(x=>x.slug===m); main.dataset.play=m+'/'+Math.max(0,a.tracks.findLastIndex(x=>x.s<=+at))});
  const q=$('#q'); if(!q) return;
  const items=$$('[data-s]'), tiles=$('.browse');
  const run=()=>{
    const w=q.value.toLowerCase().trim().split(/\s+/).filter(Boolean); let n=0;
    items.forEach(i=>{const ok=(w.length>0||!tiles)&&w.every(x=>i.dataset.s.includes(x));i.hidden=!ok;n+=ok});
    if(tiles) tiles.hidden=$('.latest').hidden=w.length>0;
    $('#none').hidden=n>0||!w.length;
  };
  q.value=new URLSearchParams(location.search).get('q')||'';
  q.oninput=()=>{run();const u=url(location.href);q.value?u.searchParams.set('q',q.value):u.searchParams.delete('q');history.replaceState(null,'',u)};
  run();
}
addEventListener('popstate',e=>isFull()?full(false):go(location.href,false,e.state?.y||0));

/* ---------- full screen player on phones and tablets ---------- */
const dock=matchMedia('(max-width:1100px) and (min-height:501px),(max-width:699px)');
const isFull=()=>root.classList.contains('full');
function full(on){
  root.classList.toggle('full',on); $('.player').style.transform='';
  for(const s of ['.top','main','footer','.tabs']) $(s).inert=on;
  if(on) video(true);
  if(on){lines[line]?.el.classList.remove('cur');line=-1;touched=0;$('#close').focus({preventScroll:true})}
  else $('#pp').focus({preventScroll:true});
  seat();
}
/* The open player has its own history entry, so the phone's back button closes it */
function open(){if(isFull()||!dock.matches) return;history.replaceState({y:scrollY},'');history.pushState({full:1},'');full(true)}
const shut=()=>{if(isFull()) history.back()};
dock.onchange=()=>{if(!dock.matches) shut()};
addEventListener('keydown',e=>{if(e.key==='Escape') shut()});
$('#close').onclick=shut;
$('#share').onclick=()=>{
  const link=$('#song').href, b=$('#from'), was=b.textContent;
  if(navigator.share) return navigator.share({title:$('#song').textContent+' by B4Echo',url:link}).catch(()=>{});
  navigator.clipboard?.writeText(link).then(()=>{b.textContent='Link copied';setTimeout(()=>b.textContent=was,1800)});
};
{ /* swipe down to close, swipe up on the small player to open */
  let y0=null, dy=0; const p=$('.player');
  p.addEventListener('touchstart',e=>{y0=dock.matches&&e.touches.length===1&&!e.target.closest('input,.sing,#grip')?e.touches[0].clientY:null;dy=0},{passive:true});
  p.addEventListener('touchmove',e=>{if(y0===null) return;dy=e.touches[0].clientY-y0;if(isFull()) p.style.transform=dy>0?`translateY(${dy}px)`:''},{passive:true});
  p.addEventListener('touchend',()=>{if(y0===null) return;y0=null;if(isFull()&&dy>90) shut();else{p.style.transform='';if(!isFull()&&dy<-40) open()}});
  p.addEventListener('touchcancel',()=>{y0=null;p.style.transform=''});
}

/* ---------- small player: drag the video by its handle; it settles on the nearer side ---------- */
{ const box=$('.screen'), grip=$('#grip'); let g=null;
  grip.addEventListener('pointerdown',e=>{
    if(e.target.closest('button')||isFull()) return;
    const r=box.getBoundingClientRect(); g={x:e.clientX,y:e.clientY,l:r.left,t:r.top,w:r.width,h:r.height,vx:0,px:e.clientX,at:e.timeStamp};
    grip.setPointerCapture(e.pointerId); box.classList.add('held');
  });
  grip.addEventListener('pointermove',e=>{
    if(!g) return;
    const dt=e.timeStamp-g.at; if(dt>0){g.vx=(e.clientX-g.px)/dt;g.px=e.clientX;g.at=e.timeStamp}
    const l=Math.min(innerWidth-g.w-8,Math.max(8,g.l+e.clientX-g.x)), floor=$('.ctl').getBoundingClientRect().top-8-g.h, t=Math.min(floor,Math.max(8,g.t+e.clientY-g.y));
    g.end=l; box.style.setProperty('--vr',innerWidth-g.w-l+'px'); box.style.setProperty('--vb',innerHeight-g.h-t+'px');
  });
  const drop=()=>{
    if(!g) return; box.classList.remove('held');
    if(g.end!==undefined){box.classList.toggle('left',g.end+g.vx*180+g.w/2<innerWidth/2);box.style.removeProperty('--vr')}
    g=null;
  };
  for(const n of ['pointerup','pointercancel']) grip.addEventListener(n,drop);
}
/* X on the video hides it and pauses: YouTube does not allow sound from a hidden video. Play brings it back. */
const video=on=>{body.classList.toggle('novid',!on);seat()};
$('#stop').onclick=()=>{
  try{sessionStorage.setItem('closed',1)}catch{}
  video(false); if(ready) yt.pauseVideo(); state(false);
};
$('#bye').onclick=()=>{
  if(!body.classList.contains('novid')) return $('#stop').click();
  if(ready) yt.stopVideo();
  try{sessionStorage.setItem('closed',1)}catch{}
  cur=null; body.classList.remove('live','novid'); state(false); paint();
};

/* ---------- phones: the video is part of the page (cover place on its own album, else under the header) and sticks to the top edge on scroll ---------- */
const phone=matchMedia('(max-width:760px) and (min-height:501px)');
function seat(){
  const box=$('.screen'), on=!!(cur&&A&&phone.matches&&!body.classList.contains('novid')), c=on&&location.pathname.split('/')[2]===A[cur.a].slug?$('.album .cover'):null;
  const page=root.clientWidth, full=Math.min(260,Math.max(200,page*9/16)), main=$('main'), before=main.getBoundingClientRect().top;
  let w=page, h=full, top=60;
  root.style.setProperty('--room',Math.round(full)+'px');
  if(body.classList.contains('roomy')!==(on&&!c)){
    body.classList.toggle('roomy',on&&!c);
    if(scrollY>60) scrollBy({top:main.getBoundingClientRect().top-before,behavior:'instant'});
  }
  if(c){
    const r=c.getBoundingClientRect();
    w=Math.min(460,page-2*parseFloat(getComputedStyle($('.album')).paddingLeft)); h=Math.max(200,w*9/16); top=r.top+scrollY+(r.height-h)/2;
  }
  const pin=on&&scrollY>top; if(pin){w=page;h=full}
  if(on) for(const [k,v] of [['--dt',top],['--dl',(page-w)/2],['--dw',w],['--dh',h]]) box.style.setProperty(k,Math.round(v)+'px');
  box.classList.toggle('docked',on); box.classList.toggle('pinned',pin); box.classList.toggle('wide',on&&!c);
  $$('.cover.under').forEach(e=>e!==c&&e.classList.remove('under')); c?.classList.add('under');
}
addEventListener('scroll',seat,{passive:true}); addEventListener('resize',seat);

/* ---------- liked songs: song addresses in this browser's storage, newest first ---------- */
try{likes=JSON.parse(localStorage.getItem('likes'))||[]}catch{}
function showLikes(){
  $$('[data-like]').forEach(b=>{const on=likes.includes(b.dataset.like);b.classList.toggle('yes',on);b.setAttribute('aria-pressed',on)});
  const box=$('#liked'); if(!box) return;
  const rows=new Map($$('li',box).map(li=>[$('[data-like]',li).dataset.like,li])), mine=likes.map(s=>rows.get(s)).filter(Boolean);
  rows.forEach(li=>li.hidden=true); mine.forEach(li=>{li.hidden=false;box.append(li)});
  $('#likedNone').hidden=mine.length>0; $('#likedPlay').hidden=!mine.length; $('#likedPlay').dataset.play=mine[0]?.dataset.song||'';
  $('#likedCount').textContent=mine.length?mine.length+(mine.length===1?' song':' songs')+', kept on this device':'';
}
function like(s){
  if(!s) return;
  likes=likes.includes(s)?likes.filter(x=>x!==s):[s,...likes];
  try{localStorage.setItem('likes',JSON.stringify(likes))}catch{}
  navigator.storage?.persist?.().catch(()=>{}); showLikes();
}

/* ---------- install: Android offers its own prompt, iPhone needs the Share menu ---------- */
{ let ask=null; const sheet=$('#install');
  if(matchMedia('(display-mode:standalone)').matches||navigator.standalone) root.classList.add('app');
  if(/iPhone|iPad|iPod/.test(navigator.userAgent)||(/Mac/.test(navigator.userAgent)&&navigator.maxTouchPoints>1)) root.classList.add('ios');
  addEventListener('beforeinstallprompt',e=>{e.preventDefault();ask=e});
  addEventListener('appinstalled',()=>root.classList.add('app'));
  $('#get').onclick=()=>{if(ask){ask.prompt();ask=null}else sheet.showModal()};
  sheet.onclick=e=>{if(e.target===sheet) sheet.close()};
}

/* ---------- player ---------- */
/* Songs started from the liked list follow that list; everything else follows the mix */
const find=k=>{const [m,n]=k.split('/');return [A.findIndex(a=>a.slug===m),+n]}, spot=()=>queue.indexOf(A[cur.a].slug+'/'+cur.n);
const after=()=>queue?find(queue[(spot()+1)%queue.length]):cur.n<A[cur.a].tracks.length-1?[cur.a,cur.n+1]:[(cur.a+1)%A.length,0];
function paint(){
  seat();
  $$('[data-song]').forEach(el=>el.classList.toggle('on-air',!!cur&&el.dataset.song===A[cur.a].slug+'/'+cur.n));
  $$('[data-mix]').forEach(el=>el.classList.toggle('on-air',!!cur&&el.dataset.mix===A[cur.a].slug));
  if(!cur) return;
  const a=A[cur.a], t=a.tracks[cur.n], p=$('.player');
  $('#song').textContent=t.t; $('#song').href='/songs/'+t.slug; $('#mix').textContent=a.name; $('#from').textContent=queue?'Liked songs':a.name; $$('.player [data-like]').forEach(b=>b.dataset.like=t.slug); showLikes(); $('#mix').href='/mixes/'+a.slug;
  $('#end').textContent=fmt(t.e-t.s); $('#seek').max=t.e-t.s;
  p.style.setProperty('--pbg',a.panel); p.style.setProperty('--pic',`url(/img/${a.slug}-${cur.n+1}-s.webp)`); p.style.setProperty('--pacc',a.acc);
}
function bar(s){
  const t=A[cur.a].tracks[cur.n], d=t.e-t.s, v=Math.min(d,Math.max(0,s)), k=$('#seek');
  $('#at').textContent=fmt(v); k.value=v; k.style.setProperty('--p',v/d*100+'%'); k.setAttribute('aria-valuetext',fmt(v)+' of '+fmt(d));
}
function state(on){body.classList.toggle('playing',on);$('#ppi').setAttribute('d',on?PAUSE:PLAY);$('#pp').setAttribute('aria-label',on?'Pause':'Play')}
function say(m){$('#msg').textContent=m;$('#msg').hidden=!m}

async function sing(){
  const a=A[cur.a], n=cur.n, box=$('#sing'); lines=[]; line=-1; $('#lineNow').hidden=true; box.replaceChildren(); box.scrollTop=0;
  words[a.slug]??=fetch('/data/'+a.slug+'.json').then(r=>r.json()).catch(()=>[]);
  const w=(await words[a.slug])[n]||[];
  if(!cur||A[cur.a]!==a||cur.n!==n) return;
  if(!w.length){const p=document.createElement('p');p.textContent='No words in this one. Just listen.';box.append(p);return}
  lines=w.map(([t,x])=>{const el=document.createElement(t===null?'p':'button');el.textContent=x;if(t!==null)el.onclick=()=>jump(t);box.append(el);return{t,el}});
}
function follow(t){
  if(!lines.length||lines[0].t===null) return;
  let i=-1; while(i+1<lines.length&&lines[i+1].t<=t+.15) i++;
  if(i===line) return;
  lines[line]?.el.classList.remove('cur'); line=i; if(i<0) return;
  const el=lines[i].el, box=$('#sing'), one=$('#lineNow'); el.classList.add('cur');
  one.textContent=el.textContent; one.href=$('#song').href; one.hidden=false;
  if(Date.now()-touched>4000) box.scrollTo({top:el.offsetTop-Math.max(52,box.clientHeight*.3),behavior:calm?'auto':'smooth'});
}
for(const e of ['wheel','touchmove']) $('#sing').addEventListener(e,()=>touched=Date.now(),{passive:true});

async function play(a,n){
  if(!A) await catalog;
  const same=cur&&cur.a===a; cur=last={a,n}; body.classList.add('live'); video(true);
  const s=A[a].tracks[n].s; hold=Date.now()+1500; say(''); paint(); bar(0); sing();
  if(!yt) return boot();
  if(!ready) return;
  if(same){yt.seekTo(s,true);yt.playVideo()} else yt.loadVideoById({videoId:A[a].video,startSeconds:s});
}
/* sound: a song that started by itself is silent until Unmute or until the visitor picks a song */
function showSound(){body.classList.toggle('muted',quiet);$('#mute').setAttribute('aria-label',quiet?'Unmute':'Mute')}
function sound(on){
  quiet=!on; showSound(); if(!ready) return;
  if(!on) return yt.mute();
  const was=body.classList.contains('playing'); yt.unMute();
  /* some phones pause a video that gets its sound back */
  if(was) setTimeout(()=>{if(cur&&!quiet&&yt.getPlayerState()===2) yt.playVideo()},400);
}
$('#mute').onclick=()=>sound(quiet);
/* Phones and tablets: start something quietly. Home and lists get a random song, a mix page one of its own, a song page that song. */
async function greet(){
  let closed; try{closed=sessionStorage.getItem('closed')}catch{}
  if(closed||calm||!dock.matches||navigator.connection?.saveData||/^\/privacy/.test(location.pathname)||$('meta[name=robots][content*=noindex]')&&!/^\/(search|songs|liked)/.test(location.pathname)) return;
  await catalog; if(cur) return;
  const own=location.pathname.match(/^\/(mixes|songs)\/./)&&$('.hero .play')?.dataset.play.split('/'), any=n=>Math.floor(Math.random()*n);
  const a=own?A.findIndex(x=>x.slug===own[0]):any(A.length), n=own&&(/^\/songs/.test(location.pathname)||location.search.includes('t='))?+own[1]:any(A[a].tracks.length);
  quiet=true; showSound(); play(a,n);
}
{ const soon=()=>setTimeout(greet,1200); document.readyState==='complete'?soon():addEventListener('load',soon) }
/* YouTube loads on the first play */
function boot(){
  yt=true;
  const start=()=>A[last.a].tracks[last.n].s;
  window.onYouTubeIframeAPIReady=()=>{
    const v=A[last.a].video, s=start();
    yt=new YT.Player('yt',{videoId:v,playerVars:{autoplay:1,mute:quiet?1:0,start:s,playsinline:1,rel:0},events:{
      onReady(){ready=true;if(!cur) return yt.stopVideo();quiet?yt.mute():yt.unMute();if(body.classList.contains('novid')) return yt.pauseVideo();A[cur.a].video!==v||start()!==s?yt.loadVideoById({videoId:A[cur.a].video,startSeconds:start()}):yt.playVideo()},
      onStateChange(e){
        if(!cur) return;
        if(e.data===1&&body.classList.contains('novid')) return yt.pauseVideo();
        if(e.data===1||e.data===2) state(e.data===1);
        if(e.data===0){state(false);play(...after())}
      },
      onError(){state(false);say('This mix cannot play here right now. Try it on YouTube.')}
    }});
  };
  const s=document.createElement('script'); s.src='https://www.youtube.com/iframe_api';
  s.onerror=()=>{yt=null;s.remove();say('YouTube could not load. Check your connection or ad blocker, then press play again.')};
  document.head.append(s);
}
function jump(t){hold=Date.now()+700;if(ready){yt.seekTo(t,true);yt.playVideo();follow(t);bar(t-A[cur.a].tracks[cur.n].s)}}
/* The mix runs on by itself, so the highlighted song and line follow the clock */
setInterval(()=>{
  if(!cur||!ready||drag||Date.now()<hold) return;
  const t=yt.getCurrentTime(), tr=A[cur.a].tracks;
  let n=tr.findIndex(x=>t<x.e); if(n<0) n=tr.length-1;
  if(n!==cur.n&&queue){const e=tr[cur.n].e; if(t>=e&&t<e+3) return play(...after()); queue=null}
  if(n!==cur.n){cur.n=n;paint();sing()}
  bar(t-tr[n].s); follow(t);
  if(yt.isMuted()!==quiet){quiet=!quiet;showSound()}
},200);

addEventListener('click',async e=>{
  const h=e.target.closest('[data-like]'); if(h) return like(h.dataset.like);
  const p=e.target.closest('[data-play]'), c=e.target.closest('[data-copy]'), l=e.target.closest('a[href^="/"]');
  if(dock.matches&&!isFull()&&e.target.closest('.ctl')&&!e.target.closest('button,input')){e.preventDefault();return open()}
  if(p){
    if(!A) await catalog;
    const [m,n]=p.dataset.play.split('/'); sound(true); queue=p.closest('.likes')?$$('#liked li:not([hidden])').map(li=>li.dataset.song):null; play(A.findIndex(a=>a.slug===m),+n); return open();
  }
  if(c) return navigator.clipboard.writeText(location.origin+location.pathname).then(()=>{c.textContent='Link copied';setTimeout(()=>c.textContent='Copy link',1800)},()=>prompt('Copy this link',location.href));
  if(l&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey){e.preventDefault();go(l.href)}
});
$('#pp').onclick=()=>{video(true);if(!ready){if(!yt) boot();return} body.classList.contains('playing')?yt.pauseVideo():yt.playVideo()};
$('#size').onclick=e=>{if(dock.matches) return open();const on=root.classList.toggle('big');$('#size').setAttribute('aria-pressed',on);$('#size').setAttribute('aria-label',on?'Smaller player':'Larger player')};
$('#next').onclick=()=>play(...after());
$('#prev').onclick=()=>{
  if(+$('#seek').value>3) return play(cur.a,cur.n);
  if(queue) return play(...find(queue[(spot()-1+queue.length)%queue.length]));
  if(cur.n>0) return play(cur.a,cur.n-1);
  const a=(cur.a-1+A.length)%A.length; play(a,A[a].tracks.length-1)};
$('#seek').oninput=e=>{drag=true;bar(+e.target.value)};
$('#seek').onchange=e=>{drag=false;jump(A[cur.a].tracks[cur.n].s+ +e.target.value)};
wire();
}
