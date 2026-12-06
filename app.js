const STORE_KEY='tea-around-corner-stories-v1';
const palette=['#e6a15f','#d96e86','#79a99a','#8e8ac5','#e2bd63','#5d91b7','#bf806f','#86a75e'];
const form=document.getElementById('story-form'), storyInput=document.getElementById('story'), countryInput=document.getElementById('country');
const list=document.getElementById('story-list'), count=document.getElementById('story-count'), feedback=document.getElementById('form-feedback');
let activeCountry='';
let stories=loadStories();
function loadStories(){try{return JSON.parse(localStorage.getItem(STORE_KEY)||'[]')}catch{return []}}
function saveStories(){localStorage.setItem(STORE_KEY,JSON.stringify(stories))}
function safeText(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function render(){
  const visible=activeCountry?stories.filter(s=>s.country===activeCountry):stories;
  count.textContent=stories.length;
  document.getElementById('feed-label').textContent=activeCountry?'Stories from '+activeCountry:'Latest stories';
  document.getElementById('clear-filter').hidden=!activeCountry;
  if(!visible.length){list.innerHTML='<div class="empty-state"><span>☕</span><h3>The kettle is warming up.</h3><p>'+(activeCountry?'No stories from this country on this device yet.':'Be the first to leave a story on this device.')+'</p></div>';return}
  list.innerHTML=visible.slice().reverse().map(s=>'<article class="story-card"><div class="story-meta"><span>ANONYMOUS STUDENT · '+new Date(s.created).toLocaleString()+'</span><span class="story-country">🌍 '+safeText(s.country)+'</span></div><p class="story-text">'+safeText(s.text)+'</p><div class="story-actions"><button data-action="report" data-id="'+s.id+'">⚑ Report</button><button data-action="copy" data-id="'+s.id+'">↗ Share</button></div></article>').join('');
}
storyInput.addEventListener('input',()=>document.getElementById('char-count').textContent=storyInput.value.length+' / 500');
form.addEventListener('submit',e=>{
 e.preventDefault();const text=storyInput.value.trim(),country=countryInput.value;
 if(text.length<8||!country||!document.getElementById('agree').checked)return;
 if(/(?:\b\d{8,}\b|\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b)/i.test(text)){feedback.textContent='Please remove phone numbers, student numbers and email addresses.';return}
 const item={id:crypto.randomUUID?crypto.randomUUID():String(Date.now()),text,country,created:new Date().toISOString()};
 stories.push(item);saveStories();activeCountry='';render();form.reset();document.getElementById('char-count').textContent='0 / 500';feedback.textContent='Your story has been added to this browser preview.';document.getElementById('feed').scrollIntoView({behavior:'smooth'});updateGlobe();
});
list.addEventListener('click',async e=>{
 const b=e.target.closest('button[data-action]');if(!b)return;const s=stories.find(x=>x.id===b.dataset.id);if(!s)return;
 if(b.dataset.action==='report'){alert('Thanks for looking out for the community. In this preview, reporting is not sent to a moderator. A live launch must connect reports to a moderation queue.')}
 if(b.dataset.action==='copy'){try{await navigator.clipboard.writeText(s.text);toast('Story copied')}catch{toast('Copy is not available in this browser')}}
});
document.getElementById('clear-filter').addEventListener('click',()=>{activeCountry='';render()});
function toast(t){const el=document.getElementById('toast');el.textContent=t;el.classList.add('show');setTimeout(()=>el.classList.remove('show'),2200)}
function storyColor(name){let h=0;for(let i=0;i<name.length;i++)h=(h*31+name.charCodeAt(i))>>>0;return palette[h%palette.length]}
function countryFill(feature){const name=feature.properties.name||'';const matching=stories.filter(s=>s.country.toLowerCase()===name.toLowerCase());if(!matching.length)return '#b8cbbd';return storyColor(name)}
function updateGlobe(){
 if(!window.__teaGlobe)return;
 const counts={};stories.forEach(s=>counts[s.country]=(counts[s.country]||0)+1);
 document.getElementById('country-count').textContent=Object.keys(counts).length?Object.entries(counts).map(([k,v])=>k+': '+v).join(' · '):'No country activity yet';
 window.__teaGlobe.polygonCapColor(countryFill);
}
async function initGlobe(){
 const el=document.getElementById('globeViz');if(!window.Globe||!window.d3||!window.topojson){el.innerHTML='<p class="muted">The interactive globe could not load. You can still choose a country when posting.</p>';return}
 try{
  const world=await d3.json('https://unpkg.com/world-atlas@2/countries-110m.json');
  const countries=topojson.feature(world,world.objects.countries).features;
  const globe=Globe()(el).width(el.clientWidth).height(360).backgroundColor('rgba(0,0,0,0)').showAtmosphere(true).atmosphereColor('#9dc7b2').atmosphereAltitude(.13).globeMaterial({color:'#dce8d9',roughness:.88}).polygonsData(countries).polygonCapColor(countryFill).polygonSideColor(()=> '#799b87').polygonStrokeColor(()=> '#edf3e9').polygonAltitude(.008).onPolygonClick(d=>{const n=d.properties.name||'';const match=stories.filter(s=>s.country.toLowerCase()===n.toLowerCase());if(match.length){activeCountry=match[0].country;render();document.getElementById('feed').scrollIntoView({behavior:'smooth'})}else toast('No stories tagged to '+n+' on this device yet')});
  globe.controls().autoRotate=true;globe.controls().autoRotateSpeed=.45;globe.controls().enableDamping=true;window.__teaGlobe=globe;window.addEventListener('resize',()=>globe.width(el.clientWidth));updateGlobe();
 }catch(e){el.innerHTML='<p class="muted">Globe unavailable right now. The rest of the site still works.</p>'}
}
render();initGlobe();