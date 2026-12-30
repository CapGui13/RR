const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(process.env.RR_MAIN_JS || 'js/main.js', 'utf8');
function between(start, end) {
  const a = source.indexOf(start), b = source.indexOf(end, a + start.length);
  assert.ok(a >= 0 && b > a, 'Fonctions de test introuvables');
  return source.slice(a, b);
}
function classes() {
  const set = new Set();
  return { contains: c => set.has(c), add: c => set.add(c), remove: c => set.delete(c),
    toggle(c, yes) { if (yes) set.add(c); else set.delete(c); } };
}
function dateElement(date) {
  const badges = [];
  return { date, classList: classes(), style: {}, badges,
    getAttribute: () => date,
    querySelector: () => badges[0] || null,
    querySelectorAll: () => badges.slice(),
    appendChild(badge) { badges.push(badge); badge.remove = () => badges.splice(badges.indexOf(badge), 1); } };
}
test('calendrier : après le changement de jour, un seul badge Prochain par coupe', () => {
  const dates = ['25/11/2026','27/01/2027','24/02/2027','24/03/2027'].map(dateElement);
  const clubs = ['07/10/2026','13/01/2027','17/03/2027'].map(dateElement);
  const event = dateElement('27/01/2027');
  let now = new Date(2026, 11, 23).getTime();
  class Clock extends Date { constructor(...args) { super(...(args.length ? args : [now])); } }
  const block = (name, rows) => ({querySelector: () => ({textContent: name}), querySelectorAll: () => rows});
  const document = { querySelectorAll(selector) {
    if (selector === '[data-date]') return [...dates,...clubs];
    if (selector === '[data-event-date]') return [event];
    if (selector === '.info-block') return [block('Coupe des Clubs', clubs), block('Coupe de Provence', dates)];
    return [];
  }, createElement: () => ({}) };
  const context = {Date: Clock, document, Number}; vm.createContext(context);
  vm.runInContext(between('function formatDate(', '// === SCROLL LOCK ==='), context);
  const assertNext = (rows, expected) => {
    assert.deepEqual(rows.filter(e => e.classList.contains('date-prochaine')).map(e => e.date), expected ? [expected] : []);
    assert.deepEqual(rows.filter(e => e.badges.length).map(e => e.date), expected ? [expected] : []);
    assert.ok(rows.every(e => e.badges.length <= 1));
  };
  context.updateDates(); assertNext(dates,'27/01/2027'); assertNext(clubs,'13/01/2027');
  now = new Date(2027,0,27,23,59).getTime(); context.updateDates(); assertNext(dates,'27/01/2027'); assertNext(clubs,'17/03/2027');
  now = new Date(2027,0,28).getTime(); context.updateDates(); assertNext(dates,'24/02/2027'); assert.ok(event.classList.contains('past'));
  context.updateDates(); assertNext(dates,'24/02/2027');
  now = new Date(2027,3,1).getTime(); context.updateDates(); assertNext(dates,null); assertNext(clubs,null);
  now = new Date(2027,0,26).getTime(); context.updateDates(); assertNext(dates,'27/01/2027'); assert.ok(!event.classList.contains('past'));
});
test('modales imbriquées : restauration du scroll après rotation dans les deux sens', () => {
  for(const [start,end] of [[800,390],[390,800],[800,900],[390,320]]) {
    const style={position:'',top:'',width:'',overflowX:''},listeners=new Map(),restored=[];
    const document={body:{style}};
    const window={innerWidth:start,scrollY:123,addEventListener:(k,fn)=>listeners.set(k,fn),removeEventListener:(k,fn)=>{assert.equal(listeners.get(k),fn);listeners.delete(k);},scrollTo:(x,y)=>restored.push([x,y])};
    const context={window,document};vm.createContext(context);
    vm.runInContext(between('let _scrollY =', '// === MODAL ACCESSIBILITY STATE ==='),context);
    context.lockScroll();context.lockScroll();assert.equal(window._scrollLocked,true);
    assert.equal(style.position,start>480?'fixed':'');window.innerWidth=end;
    context.unlockScroll();assert.equal(window._scrollLocked,true);assert.equal(listeners.size,2);
    context.unlockScroll();assert.equal(window._scrollLocked,false);assert.equal(listeners.size,0);
    assert.deepEqual(style,{position:'',top:'',width:'',overflowX:''});
    assert.deepEqual(restored,start>480?[[0,123]]:[]);
    context.unlockScroll();assert.equal(window._scrollLocked,false);
  }
});
test('affiches : ouverture et fermeture aussi depuis la rubrique Tournois', () => {
  const docListeners = new Map(), actListeners = new Map(), modalListeners = new Map(), closeListeners = new Map();
  const append = (map, event, fn) => map.set(event, [...(map.get(event)||[]),fn]);
  const act = {dataset:{},addEventListener:(event,fn)=>append(actListeners,event,fn)};
  const modal = {classList:classes(), setAttribute(name,value){this[name]=value;}, addEventListener:(event,fn)=>append(modalListeners,event,fn)};
  const image = {}, close = {focus(){},addEventListener:(event,fn)=>append(closeListeners,event,fn)};
  const document = {getElementById:id=>({ 'actualites-container':act,eventPosterModal:modal,eventPosterImg:image,eventPosterClose:close })[id],addEventListener:(event,fn)=>append(docListeners,event,fn)};
  let locked=0,focused=null;
  const context={document,CONFIG:{actualites:[]},visibleNews:()=>[],galleryLoaded:true,releaseThumbnailObservers(){},renderNewsPhotoPreview(){},setModalA11yState:(el,open)=>{el.inert=!open;},lockScroll:()=>locked++,unlockScroll:()=>locked--,getFocusReturnTarget:e=>e,trapFocus:()=>()=>{},setTimeout:()=>1,clearTimeout(){}};
  vm.createContext(context);vm.runInContext(between('function renderNews()', 'function localNewsDay()'),context);
  context.renderNews();context.renderNews();
  const link={getAttribute:k=>({'data-event-poster':'/img/coupe.webp','data-event-poster-alt':'Coupe'})[k],focus(){focused=this;}};
  const click=(listeners,extra={})=>{let e={target:{closest:()=>link},button:0,defaultPrevented:false,preventDefault(){this.defaultPrevented=true;},...extra};for(const fn of listeners)fn(e);return e;};
  // Un clic Tournois remonte à document mais jamais à actualites-container.
  const listeners=docListeners.get('click')||[];
  assert.equal(listeners.length,1);
  assert.equal(click(listeners,{ctrlKey:true}).defaultPrevented,false);assert.equal(locked,0);
  assert.equal(click(listeners).defaultPrevented,true);assert.equal(modal.classList.contains('active'),true);assert.equal(image.src,'/img/coupe.webp');assert.equal(locked,1);
  for(const fn of closeListeners.get('click'))fn();assert.equal(modal.classList.contains('active'),false);assert.equal(modal.inert,true);assert.equal(locked,0);assert.equal(focused,link);
  // Actualités emprunte le même gestionnaire délégué, sans doublon au re-rendu.
  assert.equal(click([...(actListeners.get('click')||[]),...listeners]).defaultPrevented,true);assert.equal(locked,1);
  for(const fn of docListeners.get('keydown'))fn({key:'Escape'});assert.equal(locked,0);assert.equal(modal.inert,true);
});
test('navigation clavier : les boutons de remontée sont exclus tant qu’ils sont cachés', () => {
  const css = fs.readFileSync(process.env.RR_STYLE_CSS || 'css/style.css', 'utf8');
  for(const name of ['modal-scroll-top','back-to-top']) {
    const hidden = css.match(new RegExp('\\.'+name+'\\s*\\{([^}]*)\\}'))[1];
    const visible = css.match(new RegExp('\\.'+name+'\\.visible\\s*\\{([^}]*)\\}'))[1];
    assert.match(hidden,/visibility:\s*hidden/);
    assert.match(visible,/visibility:\s*visible/);
  }
});
