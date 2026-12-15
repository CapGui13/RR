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
