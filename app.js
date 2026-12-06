// Tea Around the Corner — shared Supabase version
const cfg = window.TEA_CONFIG || {};
const client = (window.supabase && cfg.url && cfg.anonKey && !cfg.anonKey.includes("PASTE_"))
  ? window.supabase.createClient(cfg.url, cfg.anonKey) : null;
const form=document.getElementById('story-form'), storyInput=document.getElementById('story'), countryInput=document.getElementById('country');
const list=document.getElementById('story-list'), count=document.getElementById('story-count'), feedback=document.getElementById('form-feedback');
let activeCountry='';
let stories=[];
const clientIdKey='tea-client-id-v1';
let clientId=localStorage.getItem(clientIdKey);
if(!clientId){clientId=crypto.randomUUID?crypto.randomUUID():String(Date.now())+Math.random();localStorage.setItem(clientIdKey,clientId)}
function safeText(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function niceDate(v){return new Date(v).toLocaleString()}
function render(){
 const visible=activeCountry?stories.filter(s=>s.country===activeCountry):stories;
 count.textContent=stories.length;
 document.getElementById('feed-label').textContent=activeCountry?'Stories from '+activeCountry:'Latest approved stories';
 document.getElementById('clear-filter').hidden=!activeCountry;
 if(!visible.length){list.innerHTML='<div class="empty-state"><span>☕</span><h3>The kettle is warming up.</h3><p>'+(activeCountry?'No approved stories from this country yet.':'No approved stories yet. Be the first to share.')+'</p></div>';return}
 list.innerHTML=visible.map(s=>'<article class="story-card"><div class="story-meta"><span>ANONYMOUS STUDENT · '+niceDate(s.created_at)+'</span><span class="story-country">🌍 '+safeText(s.country)+'</span></div><p class="story-text">'+safeText(s.body)+'</p><div class="story-actions"><button data-action="report" data-id="'+s.id+'">⚑ Report</button><button data-action="copy" data-id="'+s.id+'">↗ Share</button></div></article>').join('');
}
async function loadStories(){
 if(!client){document.querySelector('.demo-warning').textContent='Setup required: create a Supabase project, run supabase-schema.sql, and add your project URL and anon key to supabase-config.js. Stories are not shared until this is configured.';stories=[];render();return}
 const {data,error}=await client.from('stories').select('id,body,country,created_at').eq('status','approved').order('created_at',{ascending:false}).limit(100);
 if(error){feedback.textContent='Could not load the shared wall. Check your database setup.';console.error(error);return}
 stories=data||[];document.querySelector('.demo-warning').textContent='Posts are reviewed before appearing publicly. Report anything that breaks the community rules.';render();updateGlobe();
}
storyInput.addEventListener('input',()=>document.getElementById('char-count').textContent=storyInput.value.length+' / 500');
form.addEventListener('submit',async e=>{
 e.preventDefault();const body=storyInput.value.trim(),country=countryInput.value;
 if(body.length<8||!country||!document.getElementById('agree').checked)return;
 if(/(?:\b\d{8,}\b|\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b)/i.test(body)){feedback.textContent='Please remove phone numbers, student numbers and email addresses.';return}
 if(!client){feedback.textContent='The shared database is not configured yet. Follow the setup guide in the repository.';return}
 const last=Number(localStorage.getItem('tea-last-post')||0);
 if(Date.now()-last<60000){feedback.textContent='Please wait one minute before submitting another story.';return}
 const submit=form.querySelector('button[type="submit"]');submit.disabled=true;feedback.textContent='Sending for moderator review…';
 const {error}=await client.from('stories').insert({body,country,client_token:clientId});
 submit.disabled=false;
 if(error){feedback.textContent=error.message.includes('rate')?'Posting limit reached. Please try again later.':'Could not submit your story. Please try again.';console.error(error);return}
 localStorage.setItem('tea-last-post',String(Date.now()));form.reset();document.getElementById('char-count').textContent='0 / 500';feedback.textContent='Submitted! Your story is waiting for moderator approval.';await loadStories();
});
list.addEventListener('click',async e=>{
 const b=e.target.closest('button[data-action]');if(!b)return;const s=stories.find(x=>x.id===b.dataset.id);if(!s)return;
 if(b.dataset.action==='report'){
  if(!client){toast('Reporting requires the database setup');return}
  const reason=prompt('Why are you reporting this story? (privacy, harassment, hate, spam, other)');if(!reason)return;
  const {error}=await client.from('reports').insert({story_id:s.id,reason:reason.slice(0,300)});
  toast(error?'Could not send report. Try again.':'Report sent to moderators. Thank you.');
 }
 if(b.dataset.action==='copy'){try{await navigator.clipboard.writeText(s.body);toast('Story copied')}catch{toast('Copy is not available in this browser')}}
});
document.getElementById('clear-filter').addEventListener('click',()=>{activeCountry='';render()});
function toast(t){const el=document.getElementById('toast');el.textContent=t;el.classList.add('show');setTimeout(()=>el.classList.remove('show'),2500)}
const palette=['#e6a15f','#d96e86','#79a99a','#8e8ac5','#e2bd63','#5d91b7','#bf806f','#86a75e'];
function storyColor(name){let h=0;for(let i=0;i<name.length;i++)h=(h*31+name.charCodeAt(i))>>>0;return palette[h%palette.length]}
function countryFill(feature){const name=feature.properties.name||'';return stories.some(s=>s.country.toLowerCase()===name.toLowerCase())?storyColor(name):'#b8cbbd'}
function updateGlobe(){if(!window.__teaGlobe)return;const counts={};stories.forEach(s=>counts[s.country]=(counts[s.country]||0)+1);document.getElementById('country-count').textContent=Object.keys(counts).length?Object.entries(counts).map(([k,v])=>k+': '+v).join(' · '):'No country activity yet';window.__teaGlobe.polygonCapColor(countryFill)}
async function initGlobe(){
 const el=document.getElementById('globeViz');if(!window.Globe||!window.d3||!window.topojson){el.innerHTML='<p class="muted">The interactive globe could not load.</p>';return}
 try{const world=await d3.json('https://unpkg.com/world-atlas@2/countries-110m.json');const countries=topojson.feature(world,world.objects.countries).features;
 const globe=Globe()(el).width(el.clientWidth).height(360).backgroundColor('rgba(0,0,0,0)').showAtmosphere(true).atmosphereColor('#9dc7b2').atmosphereAltitude(.13).globeMaterial({color:'#dce8d9',roughness:.88}).polygonsData(countries).polygonCapColor(countryFill).polygonSideColor(()=> '#799b87').polygonStrokeColor(()=> '#edf3e9').polygonAltitude(.008).onPolygonClick(d=>{const n=d.properties.name||'';const match=stories.find(s=>s.country.toLowerCase()===n.toLowerCase());if(match){activeCountry=match.country;render();document.getElementById('feed').scrollIntoView({behavior:'smooth'})}else toast('No approved stories tagged to '+n)});
 globe.controls().autoRotate=true;globe.controls().autoRotateSpeed=.45;globe.controls().enableDamping=true;window.__teaGlobe=globe;window.addEventListener('resize',()=>globe.width(el.clientWidth));updateGlobe();
 }catch(e){el.innerHTML='<p class="muted">Globe unavailable right now.</p>'}
}
render();initGlobe();loadStories();
if(client){client.channel('public-stories').on('postgres_changes',{event:'*',schema:'public',table:'stories',filter:'status=eq.approved'},loadStories).subscribe()}
