// Tea Around the Corner — instant public story wall
const cfg=window.TEA_CONFIG||{};
const client=(window.supabase&&cfg.url&&cfg.anonKey&&!cfg.anonKey.includes('PASTE_'))?window.supabase.createClient(cfg.url,cfg.anonKey):null;
const form=document.getElementById('story-form'),storyInput=document.getElementById('story');
const list=document.getElementById('story-list'),count=document.getElementById('story-count'),feedback=document.getElementById('form-feedback');
let stories=[];
const clientIdKey='tea-client-id-v1';
let clientId=localStorage.getItem(clientIdKey);
if(!clientId){clientId=crypto.randomUUID?crypto.randomUUID():String(Date.now())+Math.random();localStorage.setItem(clientIdKey,clientId)}
function safeText(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function niceDate(v){return new Date(v).toLocaleString()}
function render(){
 count.textContent=stories.length;
 if(!stories.length){list.innerHTML='<div class="empty-state"><span>☕</span><h3>The kettle is warming up.</h3><p>Be the first to share some tea with everyone.</p></div>';return}
 list.innerHTML=stories.map(s=>'<article class="story-card"><div class="story-meta"><span>ANONYMOUS · '+niceDate(s.created_at)+'</span><span class="story-country">✦ PUBLIC</span></div><p class="story-text">'+safeText(s.body)+'</p><div class="story-actions"><button data-action="report" data-id="'+s.id+'">⚑ Report</button><button data-action="copy" data-id="'+s.id+'">↗ Share</button></div></article>').join('');
}
async function loadStories(){
 if(!client){document.querySelector('.demo-warning').textContent='Connect Supabase to make the public wall shared across devices. See README.md for setup.';stories=[];render();return}
 const {data,error}=await client.from('stories').select('id,body,created_at').order('created_at',{ascending:false}).limit(200);
 if(error){feedback.textContent='Could not load the public wall. Check the database setup.';console.error(error);return}
 stories=data||[];document.querySelector('.demo-warning').textContent='Posts appear publicly as soon as they are submitted. Use Report if you see harmful or private information.';render();
}
storyInput.addEventListener('input',()=>document.getElementById('char-count').textContent=storyInput.value.length+' characters');
form.addEventListener('submit',async e=>{
 e.preventDefault();const body=storyInput.value.trim();
 if(!body||!document.getElementById('agree').checked){feedback.textContent='Write a message and accept the community rules.';return}
 if(!client){feedback.textContent='The shared database is not connected yet. Follow the Supabase setup in README.md.';return}
 const submit=form.querySelector('button[type="submit"]');submit.disabled=true;feedback.textContent='Publishing…';
 const {data,error}=await client.from('stories').insert({body,client_token:clientId}).select('id,body,created_at').single();
 submit.disabled=false;
 if(error){feedback.textContent='Could not publish. Please try again.';console.error(error);return}
 stories.unshift(data);render();form.reset();document.getElementById('char-count').textContent='0 characters';feedback.textContent='Your story is now public for everyone to read.';document.getElementById('feed').scrollIntoView({behavior:'smooth'});
});
list.addEventListener('click',async e=>{
 const b=e.target.closest('button[data-action]');if(!b)return;const s=stories.find(x=>x.id===b.dataset.id);if(!s)return;
 if(b.dataset.action==='report'){
  if(!client){toast('Reporting needs the shared database');return}
  const reason=prompt('Why are you reporting this story? (privacy, harassment, hate, spam, other)');if(!reason)return;
  const {error}=await client.from('reports').insert({story_id:s.id,reason:reason.slice(0,300)});
  toast(error?'Could not send report. Try again.':'Report sent. Thank you.');
 }
 if(b.dataset.action==='copy'){try{await navigator.clipboard.writeText(s.body);toast('Story copied')}catch{toast('Copy is not available in this browser')}}
});
function toast(t){const el=document.getElementById('toast');el.textContent=t;el.classList.add('show');setTimeout(()=>el.classList.remove('show'),2500)}
async function drawWorldMap(){
 const svg=d3.select('#worldMap');if(!window.d3||!window.topojson){svg.html('<text x="50%" y="50%" fill="#aab6c7" text-anchor="middle">Map could not load</text>');return}
 try{
  const w=760,h=360;svg.attr('viewBox',`0 0 ${w} ${h}`).attr('preserveAspectRatio','xMidYMid meet');
  const world=await d3.json('https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json');
  const features=topojson.feature(world,world.objects.countries);
  const projection=d3.geoNaturalEarth1().fitExtent([[12,12],[w-12,h-12]],features);
  const path=d3.geoPath(projection);
  svg.append('rect').attr('width',w).attr('height',h).attr('fill','#171b21');
  svg.append('path').datum(d3.geoGraticule10()).attr('d',path).attr('fill','none').attr('stroke','#303741').attr('stroke-width','.45').attr('opacity','.55');
  svg.append('g').selectAll('path').data(features.features).join('path').attr('d',path).attr('fill','#252b33').attr('stroke','#46505c').attr('stroke-width','.65');
  const clusters=[[-122,38,13],[-74,41,12],[-99,19,4],[-3,52,17],[10,50,18],[2,48,8],[31,30,5],[37,-1,4],[28,-26,5],[77,20,9],[121,31,13],[139,36,10],[103,1,7],[151,-34,5],[-46,-23,3]];
  const points=[];clusters.forEach(([lon,lat,n])=>{for(let i=0;i<n;i++){const a=i*2.39996,r=1.4+Math.sqrt(i)*1.7;points.push([lon+Math.cos(a)*r,lat+Math.sin(a)*r*.72])}});
  const defs=svg.append('defs');const glow=defs.append('filter').attr('id','dotGlow');glow.append('feGaussianBlur').attr('stdDeviation','2.1').attr('result','blur');const merge=glow.append('feMerge');merge.append('feMergeNode').attr('in','blur');merge.append('feMergeNode').attr('in','SourceGraphic');
  svg.append('g').selectAll('circle').data(points).join('circle').attr('cx',d=>projection(d)[0]).attr('cy',d=>projection(d)[1]).attr('r',2.7).attr('fill','#82baff').attr('opacity','.94').attr('filter','url(#dotGlow)');
 }catch(e){svg.html('<text x="50%" y="50%" fill="#aab6c7" text-anchor="middle">Map unavailable</text>')}
}
render();drawWorldMap();loadStories();
if(client){client.channel('public-stories').on('postgres_changes',{event:'*',schema:'public',table:'stories'},loadStories).subscribe()}
