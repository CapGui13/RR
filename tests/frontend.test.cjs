const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const main = fs.readFileSync('js/main.js','utf8');
const gallery = fs.readFileSync('js/gallery.js','utf8');
const config = JSON.parse(fs.readFileSync('_data/club.json','utf8'));
function between(source,start,end) {
  const a=source.indexOf(start), b=source.indexOf(end,a+start.length);
  assert.ok(a>=0 && b>a, 'Fonctions de test introuvables');
  return source.slice(a,b);
}
const box = {Date,Map,Set,Math,Number,Array,AbortController,setTimeout,clearTimeout,console};
vm.createContext(box);
vm.runInContext(between(main,'function formatDate(','function updateDates(')+
  between(gallery,'function movePhotoOrder(','async function mutateAdminGallery(')+
  between(gallery,'function selectNewsPhotos(','function setNewsSectionLabel(')+
  between(gallery,'async function fetchWithTimeout(','function normalizeGallery('),box);
test('dates : année bissextile et dates impossibles',()=>{
  assert.equal(box.formatDate('29/02/2024').getDate(),29);
  assert.ok(Number.isNaN(box.formatDate('29/02/2027').getTime()));
  assert.ok(Number.isNaN(box.formatDate('31/11/2026').getTime()));
  assert.ok(Number.isNaN(box.formatDate('abc').getTime()));
});
test('actualités : restent visibles exactement 14 jours',()=>{
  assert.equal(box.isNewsExpired('01/12/2026',new Date(2026,11,15)),false);
  assert.equal(box.isNewsExpired('01/12/2026',new Date(2026,11,16)),true);
  assert.equal(box.isNewsExpired('16/12/2026',new Date(2026,11,15)),false);
  assert.equal(box.visibleNews([{type:'ateliers',lignes:[{dateTri:'01/12/2026'},{dateTri:'20/12/2026'}]}],new Date(2026,11,16))[0].lignes.length,1);
});
test('actualités : limite souple de trois, uniquement pour les annonces passées',()=>{
  const today=new Date(2026,11,17,14);
  const event=(day)=>({dateTri:day+'/12/2026'});
  const dates=(news)=>Array.from(box.visibleNews(news,today),a=>a.dateTri);
  assert.deepEqual(dates([event('16'),event('14'),event('18'),event('15'),event('19')]),['16/12/2026','18/12/2026','19/12/2026']);
  assert.deepEqual(dates([event('16'),event('17'),event('18'),event('19'),event('20')]),['17/12/2026','18/12/2026','19/12/2026','20/12/2026']);
  assert.deepEqual(dates([event('14'),event('15'),event('16')]),['14/12/2026','15/12/2026','16/12/2026']);
  assert.deepEqual(dates([event('02'),event('16'),event('18')]),['16/12/2026','18/12/2026']);
  assert.equal(box.visibleNews([event('14'),event('18'),event('19'),{type:'ateliers',lignes:[event('15'),event('20')]}],today).filter(a=>a.type==='ateliers').length,1);
  assert.equal(box.visibleNews([event('18'),event('19'),event('20'),{description:'Sans date'}],today).length,4);
});
test('galerie : ordre, limites et absence de doublons',()=>{
  const photos=Array.from({length:8},(_,i)=>({id:i,url:'/gallery/images/'+i+'.jpg'}));
  assert.equal(JSON.stringify(box.movePhotoOrder(photos,0,2)),JSON.stringify([1,2,0,3,4,5,6,7]));
  assert.equal(box.movePhotoOrder(photos,0,0),null);
  const selection=box.selectNewsPhotos([...photos,photos[0]],[],()=>0);
  assert.equal(selection.length,6);
  assert.equal(new Set(selection.map(p=>p.url)).size,6);
  assert.equal(JSON.stringify(box.selectNewsPhotos(photos,selection.map(p=>p.url))),JSON.stringify(selection));
});
test('configuration : toutes les dates et les liens FFB sont valides',()=>{
  const dates=[...config.coupeDesClubs,...config.coupeDeProvence,...config.ateliersEncheres.lignes,...config.actualites];
  dates.forEach(d=>assert.ok(Number.isFinite(box.formatDate(d.dateTri).getTime()),d.dateTri));
  assert.equal(new URL(config.rondesDeFrance.inscriptionsUrl).hostname,'www.ffbridge.fr');
  for(const a of config.ateliersEncheres.lignes) if(a.inscriptionUrl) assert.equal(new URL(a.inscriptionUrl).hostname,'www.ffbridge.fr');
  assert.equal(config.enseignants.flatMap(t=>t.cours).length>0,true);
});
test('réseau : le délai couvre la lecture du JSON',async()=>{
  box.fetch=async (_url,{signal})=>({ok:true,status:200,json:()=>new Promise((_resolve,reject)=>{
    signal.addEventListener('abort',()=>reject(new Error('abort')),{once:true});
  })});
  await assert.rejects(box.fetchWithTimeout('/test',{},10),/abort/);
});
test('réseau : statut 401 conservé si le corps est illisible',async()=>{
  box.fetch=async()=>({ok:false,status:401,json:async()=>{throw new Error('invalid JSON');}});
  assert.equal((await box.fetchWithTimeout('/test',{},100)).status,401);
});

test('galerie : choix des variantes, repli historique et écran adapté',()=>{
  box.GALLERY_API_URL='https://example.test/api/gallery';
  box.window={innerWidth:390,innerHeight:844,devicePixelRatio:1};
  vm.runInContext(between(gallery,'function galleryVariant(','const pendingThumbnailSources')+
    between(gallery,'function lightboxPhotoUrl(','function prepareLightboxImage('),box);
  const old={url:'/gallery/images/123.jpg'};
  const photo={...old,variants:{thumb:'/gallery/variants/123.jpg.thumb.webp',medium:'/gallery/variants/123.jpg.medium.webp',large:'/gallery/variants/123.jpg.large.webp'}};
  assert.equal(box.thumbnailUrl(photo),photo.variants.thumb);
  assert.equal(box.thumbnailUrl(old),'https://example.test/api/gallery?thumb=123.jpg');
  assert.equal(box.lightboxPhotoUrl(photo),photo.variants.medium);
  box.window.innerWidth=1920;
  assert.equal(box.lightboxPhotoUrl(photo),photo.variants.large);
  assert.equal(box.lightboxPhotoUrl(old),old.url);
});

test('démarrage à froid : attendre les scripts defer même si le document est interactif',()=>{
  const html=fs.readFileSync('index.html','utf8');
  const start=html.indexOf('(function() {\n            var img = new Image();');
  const end=html.indexOf('</script>',start);
  assert.ok(start>=0 && end>start);
  const source=html.slice(start,end);
  for(const backgroundFirst of [true,false]){
    const listeners=new Map(), classes=new Set(), bodyClasses=new Set(), frames=[];
    let image, revealCount=0;
    const context={
      window:{innerWidth:1920},
      document:{
        readyState:'loading',
        addEventListener(name,fn){if(!listeners.has(name)) listeners.set(name,[]);listeners.get(name).push(fn);},
        documentElement:{classList:{add:name=>classes.add(name)}},
        body:{classList:{add:name=>bodyClasses.add(name)}},
        getElementById:()=>null
      },
      Image:function(){image=this;},
      setTimeout:()=>1,clearTimeout:()=>{},
      requestAnimationFrame:fn=>frames.push(fn)
    };
    vm.runInNewContext(source,context);
    context.document.readyState='interactive';
    const flush=()=>{while(frames.length) frames.shift()();};
    const domReady=()=>{context.window._startReveal=()=>revealCount++;for(const fn of listeners.get('DOMContentLoaded')||[])fn();};
    if(backgroundFirst){image.onload();flush();assert.equal(classes.has('rr-layout-ready'),false);domReady();}
    else {domReady();image.onload();}
    flush();
    assert.equal(revealCount,1);
    assert.ok(classes.has('rr-layout-ready'));
    assert.equal(classes.has('rr-reveal-fallback'),false);
  }
});
test('menu : le mode de secours ne neutralise pas le centrage CSS',()=>{
  const css=fs.readFileSync('css/style.css','utf8');
  const html=fs.readFileSync('index.html','utf8');
  assert.match(css,/\.nav-card-container\s*\{\s*position:\s*absolute;\s*left:\s*50%;\s*transform:\s*translateX\(-50%\)/);
  assert.match(css,/\.rr-reveal-fallback \.nav-card-container\s*\{\s*opacity:1!important;\s*transition:none!important;\s*animation:none!important;\s*\}/);
  const fallback=css.split('\n').filter(line=>line.startsWith('.rr-reveal-fallback')&&line.includes('transform:none!important'));
  assert.ok(fallback.every(line=>!line.includes('.nav-card-container')));
  const noscript=html.match(/<noscript><style>(.*?)<\/style><\/noscript>/s)[1];
  assert.ok(!noscript.split('}').some(rule=>rule.includes('.nav-card-container')&&rule.includes('transform:none')));
});
