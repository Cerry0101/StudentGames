const categories = ['Todos', 'Aventura', 'Ação', 'Raciocínio', 'Outros'];
const defaultTrack = 'games';
const demos = [
  {id:'orbita',title:'Órbita Neon',category:'Ação',theme:0},
  {id:'ilhas',title:'Ilhas Suspensas',category:'Aventura',theme:1},
  {id:'circuito',title:'Circuito Pixel',category:'Raciocínio',theme:2},
  {id:'dunas',title:'Corrida nas Dunas',category:'Ação',theme:3},
].map(game => ({...game,author:'Jogo demonstrativo',demo:true}));
const palettes = [
  ['#1a174b','#764bb6','#39236c','#71eafb','#ffd049'],
  ['#0e4455','#438d73','#245869','#9be88e','#fbda63'],
  ['#281944','#aa48a6','#613076','#f580cc','#8aeeff'],
  ['#45234d','#d8645a','#a64d64','#ffc47e','#fff1a9'],
];
const $ = selector => document.querySelector(selector);
let games = [...demos];
let category = 'Todos';
let track = defaultTrack;
let selected;
const motion = matchMedia('(prefers-reduced-motion: reduce)');
let slides = demos;
let slideIndex = 0;
let rotationPaused = motion.matches;

function paint(canvas, theme, hero = false) {
  const [top,horizon,land,light,gold] = palettes[theme % palettes.length];
  const c = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  c.save();
  c.scale(w/480,h/300);
  const rect = (color,x,y,width,height) => {c.fillStyle=color;c.fillRect(x,y,width,height);};
  const gradient = c.createLinearGradient(0,0,0,300);
  gradient.addColorStop(0,top); gradient.addColorStop(1,horizon);
  rect(gradient,0,0,480,300);
  for(let i=1;i<72;i++){
    const x=(i*137)%480,y=(i*i*37)%215;
    rect(i%4===0?light:'#ffffff70',x,y,i%5===0?4:2,i%5===0?4:2);
  }
  const planetX = hero ? 348 : 350;
  const radius = hero ? 54 : 42;
  for(let y=-radius;y<=radius;y+=4){
    const span = Math.floor(Math.sqrt(radius*radius-y*y)/4)*4;
    rect(y>8?horizon:light,planetX-span,95+y,2*span+4,4);
  }
  rect('#ffffff45',planetX-radius-20,89,2*radius+45,3);
  rect('#ffffff55',planetX-radius-29,101,2*radius+59,3);
  for(let layer=0;layer<3;layer++){
    for(let x=0;x<480;x+=8){
      const peak= Math.round((Math.sin(x/(24+layer*10)+layer)*21 + Math.cos(x/14)*8)/8)*8;
      const y=201+layer*20+peak;
      rect([land,top,'#101333'][layer],x,y,8,300-y);
    }
  }
  for(let i=0;i<18;i++) rect(i%3===0?light:land,(i*89)%480,240+(i*17)%53,5+i%5*3,3);
  if(theme===2){
    for(let x=0;x<5;x++) for(let y=0;y<3;y++){
      rect((x+y)%3===0?gold:light,158+x*31,76+y*31,24,24);
      rect((x+y)%3===0?gold:horizon,163+x*31,81+y*31,14,14);
    }
  } else if(theme===1){
    for(const [x,y] of [[76,175],[187,122],[286,180]]){
      rect(light,x,y,77,9); rect(land,x+6,y+9,65,13);rect(top,x+17,y+22,42,13);
      rect(gold,x+30,y-19,11,11);
    }
  } else {
    const sprite = [
      '......gg......',
      '.....gggg.....',
      '.....wbbw.....',
      '....wwbbww....',
      '..llwwyywwll..',
      '.lllwwyywwlll.',
      'llwwwwwwwwwwll',
      'll.yyy..yyy.ll',
      '...ygy..ygy...',
      '....g....g....',
    ];
    const size = hero ? 10 : 8;
    c.save(); c.translate(hero?225:218,hero?150:145);c.rotate(hero?.42:theme===3?1.15:.25);
    sprite.forEach((row,y)=>[...row].forEach((pixel,x)=>{
      const color={g:gold,w:'#f0f6ff',b:'#394fa5',l:light,y:'#fd8054'}[pixel];
      if(color) rect(color,(x-7)*size,(y-5)*size,size,size);
    }));
    c.restore();
    rect(gold,93,96,10,10);rect(light,107,158,8,8);rect(gold,307,198,9,9);
  }
  c.restore();
}

function node(tag, className, content) {
  const el = document.createElement(tag);
  el.className = className;
  if(content) el.textContent = content;
  return el;
}

const metricsFormatter = new Intl.NumberFormat('pt-BR');
let voter;

function visitorId() {
  if(!voter){
    try {
      voter=localStorage.getItem('arcade-visitor') || crypto.randomUUID();
      localStorage.setItem('arcade-visitor',voter);
    } catch { voter=crypto.randomUUID(); }
  }
  return voter;
}

const localLikes = new Map();
const pendingLikes = new Set();
function isLiked(id) {
  if(localLikes.has(id)) return localLikes.get(id);
  try { return localStorage.getItem('arcade-liked:'+id)==='yes'; }
  catch { return false; }
}

function syncMetrics(game) {
  const liked=isLiked(game.id);
  for(const panel of document.querySelectorAll('[data-metrics="'+game.id+'"]')){
    panel.querySelector('.view-count').textContent=metricsFormatter.format(game.views??0);
    panel.querySelector('.like-count').textContent=metricsFormatter.format(game.likes??0);
    const button=panel.querySelector('.like');
    button.setAttribute('aria-pressed',String(liked));
    button.setAttribute('aria-label',liked?'Retirar curtida de '+game.title:'Curtir '+game.title);
    button.disabled=pendingLikes.has(game.id);
  }
}

function gameMetrics(game) {
  const panel=node('div','game-metrics');
  panel.dataset.metrics=game.id;
  const views=node('span','view-metric');
  views.title='Acessos';
  const eye=node('span','eye-icon');
  eye.setAttribute('aria-hidden','true');
  const count=node('span','view-count',metricsFormatter.format(game.views??0));
  views.append(eye,node('span','metric-label','Acessos: '),count);
  const like=node('button','like');
  like.type='button';
  const heart=node('span','heart-icon','♥');
  heart.setAttribute('aria-hidden','true');
  like.append(heart,node('span','like-count',metricsFormatter.format(game.likes??0)));
  like.setAttribute('aria-pressed',String(isLiked(game.id)));
  like.setAttribute('aria-label',isLiked(game.id)?'Retirar curtida de '+game.title:'Curtir '+game.title);
  like.disabled=pendingLikes.has(game.id);
  const feedback=node('span','metric-feedback');
  feedback.setAttribute('role','status');
  like.onclick=async()=>{
    if(pendingLikes.has(game.id)) return;
    const liked=!isLiked(game.id);
    pendingLikes.add(game.id);
    feedback.textContent='';
    syncMetrics(game);
    try {
      const total=await window.arcadePublication.gameMetric('like',{game:game.id,visitor:visitorId(),liked});
      if(total===null) throw Error();
      game.likes=total;
      localLikes.set(game.id,liked);
      try { localStorage.setItem('arcade-liked:'+game.id,liked?'yes':'no'); } catch {}
    } catch { feedback.textContent='Não foi possível atualizar a curtida.'; }
    finally {
      pendingLikes.delete(game.id);
      syncMetrics(game);
    }
  };
  panel.append(views,like,feedback);
  return panel;
}

function gameCard(game) {
  const card = node('button','card');
  const thumb = node('span','thumb');
  thumb.style.display='block';
  if(game.cover){
    const img = node('img',''); img.src=game.cover; img.alt=''; img.loading='lazy'; thumb.append(img);
  } else {
    const canvas = node('canvas',''); canvas.width=480;canvas.height=292;canvas.setAttribute('aria-hidden','true');paint(canvas, game.theme??0);thumb.append(canvas);
  }
  thumb.append(node('span','badge',game.category));
  const body=node('span','card-body');
  body.append(node('span','card-title',game.title),node('span','credit',game.author),node('span','play-mark','▶'));
  card.append(thumb,body); card.addEventListener('click',()=>openGame(game,true));
  if(game.source!=='supabase') return card;
  const tile=node('article','game-tile');
  tile.append(card,gameMetrics(game));
  return tile;
}

function render() {
  const query = $('#search').value.trim().toLocaleLowerCase('pt-BR');
  const trackGames = games.filter(game => (game.track ?? defaultTrack) === track);
  const visible = trackGames.filter(game => (track!==defaultTrack||category==='Todos'||game.category===category)
    && (game.title+' '+game.author).toLocaleLowerCase('pt-BR').includes(query));
  $('#grid').replaceChildren(...visible.map(gameCard));
  $('#status').textContent = visible.length ? '' : trackGames.length ? 'Nenhum resultado nesta trilha.' : 'Ainda não há projetos nesta trilha.';
}

function showSlide() {
  const game = slides[slideIndex];
  $('#slide-title').textContent = game.title;
  $('#slide-credit').textContent = game.demo ? 'Demonstração · Os destaques da turma aparecem aqui.' : game.author;
  $('#slide-category').textContent = game.category;
  $('#slide-position').textContent = (slideIndex + 1)+' / '+slides.length;
  $('#slide-controls').hidden = slides.length < 2;
  $('#slide-pause').textContent = rotationPaused ? 'Reproduzir' : 'Pausar';
  const cover = $('#hero-cover');
  const canvas = $('#hero-art');
  cover.hidden = !game.cover;
  canvas.hidden = !!game.cover;
  if(game.cover) cover.src = game.cover;
  else paint(canvas,game.theme??0,true);
}

function renderHighlights() {
  const current = slides[slideIndex]?.id;
  const featured = games.filter(game => game.featured && (game.track ?? defaultTrack) === defaultTrack);
  slides = featured.length ? featured : demos;
  slideIndex = Math.max(0,slides.findIndex(game => game.id === current));
  showSlide();
}

const compactPlayer = matchMedia('(max-width:680px), (pointer:coarse) and (max-height:650px)');

async function openGame(game,fromPlayButton=false) {
  selected=game;
  $('#play-title').textContent=game.title;
  $('#play-credit').textContent=game.author;
  $('#share-status').textContent='';
  $('#play-metrics').replaceChildren(...(game.source==='supabase'?[gameMetrics(game)]:[]));
  const frame=node('iframe','');
  frame.title=game.title;
  frame.setAttribute('sandbox','allow-scripts');
  const screen = $('#screen');
  screen.replaceChildren(node('p','loading-game','Carregando jogo…'));
  if(!$('#play').open) $('#play').showModal();
  if(fromPlayButton && compactPlayer.matches && document.fullscreenEnabled && !document.fullscreenElement){
    $('#play-stage').requestFullscreen?.().then(()=>{
      if($('#play').open) return window.screen.orientation?.lock?.('landscape');
      if(document.fullscreenElement===$('#play-stage')) return document.exitFullscreen();
    }).catch(()=>{});
  }
  const url=new URL(location.href);url.hash='';url.searchParams.set('jogo',game.id);
  history.replaceState(null,'',url);
  try {
    const path=game.demo?'./demos/':'./play/';
    const remoteBase = game.source==='supabase' ? window.arcadePublication.baseFor(game.id) : null;
    const response=await fetch(remoteBase ? remoteBase+'index.json' : path+encodeURIComponent(game.id)+'.json');
    if(!response.ok) throw Error();
    let html=await response.json();
    if(typeof html!=='string') throw Error();
    if(selected!==game || !$('#play').open) return;
    const assetBase = remoteBase ? new URL(remoteBase)
      : game.format==='construct3' ? new URL('./play/'+encodeURIComponent(game.id)+'/',location.href) : null;
    if(assetBase) html=await prepareConstructPlayer(html,assetBase);
    if(selected!==game || !$('#play').open) return;
    const assetSource = assetBase ? ' '+assetBase.href : '';
    const base = assetBase ? '<base href="'+assetBase.href+'">' : '';
    const policy = "default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' blob: data:"+assetSource
      +"; style-src 'unsafe-inline' blob: data:"+assetSource
      +"; img-src blob: data:"+assetSource+"; media-src blob: data:"+assetSource
      +"; font-src blob: data:"+assetSource+"; worker-src blob:; connect-src blob: data:"+assetSource
      +"; form-action 'none'; base-uri "+(assetBase ? assetBase.href : "'none'");
    frame.srcdoc='<!doctype html><meta http-equiv="Content-Security-Policy" content="'+policy+'">'+base+html.replace(/^\s*<!doctype[^>]*>/i,'');
    if(game.source==='supabase') frame.addEventListener('load',async()=>{
      try {
        const total=await window.arcadePublication.gameMetric('view',{game:game.id});
        if(total!==null) game.views=Math.max(game.views??0,total);
        syncMetrics(game);
      } catch {}
    },{once:true});
    screen.replaceChildren(frame);
  } catch {
    if(selected===game && $('#play').open) screen.replaceChildren(node('p','loading-game','Não foi possível abrir este jogo.'));
  }
}

async function prepareConstructPlayer(html,assetBase) {
  const mainTag=/<script\b[^>]*\bsrc=["'](?:\.\/)?scripts\/main\.js["'][^>]*>\s*<\/script>/i;
  if(!mainTag.test(html)) return html;
  const response=await fetch(new URL('scripts/main.js',assetBase));
  if(!response.ok) throw Error('O motor do Construct 3 não está disponível.');
  const source=await response.text();
  if(!source.includes('Generated by Construct')) return html;
  // The embedded document has an about:srcdoc URL. Resolve the engine's files
  // against the actual export folder and keep its main runtime on the page.
  const compatible=source
    .replace(/new URL\(\s*([\w$]+)\s*,\s*location\.href\s*\)/g,'new URL($1,document.baseURI)')
    .replace(/(new\s+self\.RuntimeInterface\(\s*\{)\s*["']?useWorker["']?\s*:\s*[^,]+,/, '$1runtimeBaseUrl:document.baseURI,useWorker:false,')
    .replace(/<\/script/gi,'<\\/script');
  return html
    .replace(/<script\b[^>]*\bsrc=["'](?:\.\/)?scripts\/register-sw\.js["'][^>]*>\s*<\/script>/gi,'')
    .replace(mainTag,()=>'<script>Object.defineProperty(navigator,"gpu",{value:undefined,configurable:true});</script><script type="module">'+compatible+'</script>');
}

async function loadGames() {
  const [legacy,recent] = await Promise.allSettled([
    fetch('./catalog.json',{cache:'no-store'}).then(response=>{
      if(!response.ok) throw Error();
      return response.json();
    }),
    window.arcadePublication.readCatalog(),
  ]);
  if(legacy.status==='rejected' && recent.status==='rejected') throw Error('O catálogo não pôde ser atualizado.');
  const records=[...(recent.value??[]),...(legacy.value??[])];
  records.sort((a,b)=>Date.parse(b.date)-Date.parse(a.date));
  games=[...records,...demos];
  render();
  renderHighlights();
}

function moveSlide(offset) {
  slideIndex=(slideIndex+offset+slides.length)%slides.length;
  showSlide();
}

const carousel = $('#destaques');
const slideArt = $('.hero-art');
let touchStart;

slideArt.addEventListener('touchstart',event=>{
  touchStart = event.touches.length===1 ? event.touches[0] : undefined;
},{passive:true});
slideArt.addEventListener('touchcancel',()=>{touchStart=undefined;},{passive:true});
slideArt.addEventListener('touchend',event=>{
  const start = touchStart;
  touchStart = undefined;
  if(!start || slides.length<2) return;
  const end = event.changedTouches[0];
  const dx = end.clientX-start.clientX;
  const dy = end.clientY-start.clientY;
  if(Math.abs(dx)<42 || Math.abs(dx)<=Math.abs(dy)) return;
  rotationPaused = true;
  $('#slide-caption').setAttribute('aria-live','polite');
  moveSlide(dx<0 ? 1 : -1);
},{passive:true});
carousel.addEventListener('focusin',event=>{
  if(event.target.id === 'slide-pause') return;
  rotationPaused = true;
  $('#slide-caption').setAttribute('aria-live','polite');
  $('#slide-pause').textContent = 'Reproduzir';
});
$('#slide-prev').onclick = () => moveSlide(-1);
$('#slide-next').onclick = () => moveSlide(1);
$('#slide-play').onclick = () => openGame(slides[slideIndex],true);
$('#slide-pause').onclick = () => {
  rotationPaused = !rotationPaused;
  $('#slide-caption').setAttribute('aria-live',rotationPaused?'polite':'off');
  showSlide();
};
motion.addEventListener('change',event=>{
  if(event.matches){
    rotationPaused = true;
    showSlide();
  }
});
setInterval(()=>{
  if(!rotationPaused && slides.length>1 && !document.hidden && !carousel.matches(':hover') && !document.querySelector('dialog[open]')) moveSlide(1);
},7500);
showSlide();
for(const label of categories){
  const button=node('button','filter',label);
  button.setAttribute('aria-pressed',String(label===category));
  button.onclick=()=>{
    category=label;
    for(const filter of $('.filters').children) filter.setAttribute('aria-pressed',String(filter===button));
    render();
  };
  $('.filters').append(button);
}
$('#search').addEventListener('input',render);
const tabs = [...document.querySelectorAll('[role="tab"]')];
function selectTrack(tab) {
  for(const item of tabs){
    item.setAttribute('aria-selected',String(item===tab));
    item.tabIndex = item===tab ? 0 : -1;
  }
  track = tab.dataset.track;
  $('#track-panel').setAttribute('aria-labelledby',tab.id);
  $('.filters').hidden = track!==defaultTrack;
  $('#search').value = '';
  render();
}
tabs.forEach((tab,index)=>{
  tab.onclick = () => selectTrack(tab);
  tab.onkeydown = event => {
    const target = {
      ArrowLeft:tabs[(index+tabs.length-1)%tabs.length],
      ArrowRight:tabs[(index+1)%tabs.length],
      Home:tabs[0],
      End:tabs[tabs.length-1],
    }[event.key];
    if(!target) return;
    event.preventDefault();
    selectTrack(target);
    target.focus();
  };
});

const trackField = $('#form [name="track"]');
function updateTrackFields() {
  const isGame = trackField.value===defaultTrack;
  $('#category-field').hidden = !isGame;
  $('.highlight-choice').hidden = !isGame;
}
trackField.addEventListener('change',updateTrackFields);
for(const button of document.querySelectorAll('.close')) button.onclick=()=>button.closest('dialog').close();
$('#play').addEventListener('close',()=>{
  if(document.fullscreenElement===$('#play-stage')){
    screen.orientation?.unlock?.();
    document.exitFullscreen().catch(()=>{});
  }
  $('#screen').replaceChildren();
  const url=new URL(location.href);url.searchParams.delete('jogo');history.replaceState(null,'',url);
  selected=undefined;
});
$('#share').onclick=async()=>{
  if(!selected) return;
  try {await navigator.clipboard.writeText(location.href);$('#share-status').textContent='Link copiado!';}
  catch {$('#share-status').textContent='Copie o endereço da barra do navegador para compartilhar.';}
};
$('#full').onclick=async()=>{
  try {await $('#screen').requestFullscreen();}
  catch {$('#share-status').textContent='Tela cheia indisponível neste navegador.';}
};
$('#form').onsubmit=async event=>{
  event.preventDefault();
  const form=event.currentTarget;
  const button=form.querySelector('button');
  if(button.disabled) return;
  const feedback=$('#upload-status');
  const data=new FormData(form);
  feedback.textContent='';
  const oversized=[];
  for(const [field,label,limit] of [['game','O ZIP do jogo',50],['cover','A imagem de capa',10]]){
    const size=data.get(field).size/(1024*1024);
    if(size<=limit) continue;
    const actual=size.toLocaleString('pt-BR',{maximumFractionDigits:3});
    oversized.push(label+' tem '+actual+' MB. Limite: '+limit+' MB.');
  }
  if(oversized.length){
    feedback.textContent=oversized.join(' ');
    return;
  }
  button.disabled=true;
  try {
    if (!await window.arcadeTeacherAllowed?.()) return;
    const game=data.get('game');
    const coverFile=data.get('cover');
    const title=data.get('title').trim();
    const author=data.get('author').trim();
    const format=data.get('format');
    if(!title || !author || format!=='construct3' || !game.size || !/\.zip$/i.test(game.name)) throw Error('Preencha o título, a autoria e selecione o ZIP do Construct 3.');
    const signature = new Uint8Array(await game.slice(0,4).arrayBuffer());
    if(![80,75,3,4].every((byte,index)=>signature[index]===byte)) throw Error('O arquivo selecionado não é um ZIP válido.');
    if(coverFile.size && !['image/png','image/jpeg','image/webp'].includes(coverFile.type)) throw Error('Use uma capa PNG, JPEG ou WebP.');
    const projectTrack=data.get('track');
    const isGame=projectTrack===defaultTrack;
    const record={title,author,track:projectTrack,category:isGame?data.get('category'):'Outros',featured:isGame&&data.has('featured')};
    feedback.textContent='Preparando o ZIP para publicar…';
    const published=await window.arcadePublishGame(record,game,coverFile,(sent,total)=>{
      feedback.textContent='Enviando arquivos ('+sent+'/'+total+')…';
    });
    games=[published,...games];
    selectTrack(tabs.find(tab=>tab.dataset.track===projectTrack));
    $('.filter').click();
    renderHighlights();
    if(published.featured){
      slideIndex=slides.findIndex(item=>item.id===published.id);
      rotationPaused=true;
      showSlide();
    }
    form.reset();
    updateTrackFields();
    $('#upload').close();
    if(published.featured) $('#destaques').scrollIntoView();
    else $('#jogos').scrollIntoView();
    $('#status').textContent=published.featured ? 'Jogo publicado e adicionado ao carrossel.' : 'Jogo publicado.';
  } catch(error){feedback.textContent=error.message||'Não foi possível preparar o jogo.';}
  finally {button.disabled=false;}
};
render();
const incoming=new URLSearchParams(location.search).get('jogo');
loadGames().catch(error=>{$('#status').textContent=error.message;}).finally(()=>{
  if(!incoming) return;
  const game=games.find(item=>item.id===incoming);
  if(game) openGame(game);
  else $('#status').textContent='Jogo indisponível.';
});
