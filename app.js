// Tea Around the Corner — instant public story wall
const cfg=window.TEA_CONFIG||{};
const client=(window.supabase&&cfg.url&&cfg.anonKey&&!cfg.anonKey.includes('PASTE_'))?window.supabase.createClient(cfg.url,cfg.anonKey):null;
const form=document.getElementById('story-form'),storyInput=document.getElementById('story');
const list=document.getElementById('story-list'),count=document.getElementById('story-count'),feedback=document.getElementById('form-feedback');
let stories=[];let selectedCategory="All";let composeCategory="Work";let attachedLocation=null;let selectedArea=null;let mapProjection=null;let ratingStats={};let myRatings={};let storyComments={};
const clientIdKey='tea-client-id-v1';
let clientId=localStorage.getItem(clientIdKey);
if(!clientId){clientId=crypto.randomUUID?crypto.randomUUID():String(Date.now())+Math.random();localStorage.setItem(clientIdKey,clientId)}
function safeText(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function niceDate(v){return new Date(v).toLocaleString()}
function renderHeroChat(){
 const panel=document.getElementById('hero-live-chat');if(!panel)return;
 if(!stories.length){panel.innerHTML='<div class="chat-empty">💬<br>Waiting for the first story…</div>';return}
 panel.innerHTML=stories.slice(0,12).map((s,i)=>'<article class="chat-message '+(i===0?'chat-message-new':'')+'"><span class="chat-avatar">'+(i%2?'💜':'💗')+'</span><div class="chat-message-content"><div class="chat-message-meta"><b>Anonymous</b><time>'+safeText(new Date(s.created_at).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'}))+'</time></div><p>'+safeText(s.body)+'</p></div></article>').join('');
}

function commentsMarkup(s){
 const items=storyComments[s.id]||[];
 const entries=items.length?items.map(c=>'<div class="comment-item"><b>Anonymous</b><p>'+safeText(c.body)+'</p><time>'+safeText(niceDate(c.created_at))+'</time></div>').join(''):'<p class="no-comments">No comments yet. Start the conversation.</p>';
 return '<section class="comments-section"><div class="comments-heading">💬 Comments <span>'+items.length+'</span></div><div class="comments-body comments-open" id="comments-'+s.id+'"><div class="comments-list">'+entries+'</div><form class="comment-form" data-story-id="'+s.id+'"><input name="comment" maxlength="500" required placeholder="Write a comment…" aria-label="Write a comment"><button type="submit">Send</button></form></div></section>';
}
function starsMarkup(s){
 const stats=ratingStats[s.id]||{sum:0,count:0};const avg=stats.count?stats.sum/stats.count:0;const mine=myRatings[s.id]||0;
 return '<div class="story-rating"><div class="rating-stars" role="group" aria-label="Rate this story">'+[1,2,3,4,5].map(n=>'<button type="button" class="rating-star '+(n<=mine?'selected':'')+'" data-action="rate" data-id="'+s.id+'" data-rating="'+n+'" aria-label="Rate '+n+' out of 5 stars" title="Rate '+n+' out of 5">★</button>').join('')+'</div><span class="rating-summary">'+(stats.count?avg.toFixed(1)+' / 5 · '+stats.count+' '+(stats.count===1?'rating':'ratings'):'Be the first to rate')+'</span></div>';
}
function renderTrending(){
 const target=document.getElementById('trending-list');if(!target)return;
 const top=stories.filter(s=>(ratingStats[s.id]||{}).count>0).sort((a,b)=>{const x=ratingStats[a.id],y=ratingStats[b.id];return y.count-x.count||(y.sum/y.count)-(x.sum/x.count)}).slice(0,5);
 if(!top.length){target.innerHTML='<p class="trending-empty">No ratings yet. Be the first to give a story some stars!</p>';return}
 target.innerHTML=top.map((s,i)=>'<article class="trending-story"><span class="trending-rank">#'+(i+1)+'</span><div class="trending-story-copy"><p>'+safeText(s.body)+'</p><span>Anonymous · '+(ratingStats[s.id].sum/ratingStats[s.id].count).toFixed(1)+' ★ · '+ratingStats[s.id].count+' ratings</span></div></article>').join('');
}
function render(){
 if(count)count.textContent=stories.length;
 renderHeroChat();renderTrending();
 const areaStories=selectedArea?stories.filter(s=>s.latitude!=null&&s.longitude!=null&&distanceKm(Number(s.latitude),Number(s.longitude),selectedArea.lat,selectedArea.lon)<=20):stories;const visible=selectedCategory==='All'?areaStories:areaStories.filter(s=>(s.category||'Other')===selectedCategory);
 const feedLabel=document.getElementById('feed-label'),clearFilter=document.getElementById('clear-filter');if(feedLabel)feedLabel.textContent=(selectedCategory==='All'?'Latest public stories':selectedCategory+' stories')+(selectedArea?' · near selected map point':'');if(clearFilter)clearFilter.hidden=!selectedArea;
 if(!list)return;
 if(!visible.length){list.innerHTML='<div class="empty-state"><span>💌</span><h3>The kettle is warming up.</h3><p>Be the first to share some tea with everyone.</p></div>';return}
 list.innerHTML=visible.map((s,i)=>'<article id="story-'+s.id+'" class="story-card"><div class="story-card-top"><span class="story-mini-logo">T</span><span class="story-card-label">'+safeText(s.category||'Other').toUpperCase()+'</span><span class="story-card-dots">•••</span></div><div class="story-quote-mark">“</div><div class="story-card-body"><p class="story-text">'+safeText(s.body)+'</p></div><div class="story-card-footer"><span>Just someone, somewhere · '+safeText(niceDate(s.created_at))+'</span><span class="story-public-tag">✦ PUBLIC</span></div>'+starsMarkup(s)+commentsMarkup(s)+'<div class="story-actions"><button data-action="report" data-id="'+s.id+'">⚑ Report</button><button data-action="copy" data-id="'+s.id+'">↗ Share</button></div><span class="story-matters-sticker">YOUR<br>STORY<br>MATTERS</span></article>').join('');
 if(location.hash.startsWith('#story-')){const target=document.getElementById(decodeURIComponent(location.hash.slice(1)));if(target)setTimeout(()=>target.scrollIntoView({behavior:'smooth',block:'center'}),80)}
}
async function loadStories(){
 if(!client){const warning=document.querySelector('.demo-warning');if(warning)warning.textContent='Connect Supabase to make the public wall shared across devices. See README.md for setup.';stories=[];render();return}
 const {data,error}=await client.from('stories').select('id,body,category,created_at,latitude,longitude').order('created_at',{ascending:false}).limit(200);
 if(error){if(feedback)feedback.textContent='Could not load the public wall. Check the database setup.';console.error(error);return}
 stories=data||[];
 const [ratingResult,commentResult]=await Promise.all([client.from('story_ratings').select('story_id,client_token,rating'),client.from('story_comments').select('id,story_id,body,created_at').order('created_at',{ascending:true})]);
 if(ratingResult.error){if(feedback)feedback.textContent='Stories loaded, but ratings need the database update in supabase-schema.sql.';console.error(ratingResult.error);ratingStats={};myRatings={}}
 else{ratingStats={};myRatings={};(ratingResult.data||[]).forEach(row=>{if(!ratingStats[row.story_id])ratingStats[row.story_id]={sum:0,count:0};ratingStats[row.story_id].sum+=Number(row.rating);ratingStats[row.story_id].count++;if(row.client_token===clientId)myRatings[row.story_id]=Number(row.rating)})}
 storyComments={};if(!commentResult.error)(commentResult.data||[]).forEach(c=>{(storyComments[c.story_id]||(storyComments[c.story_id]=[])).push(c)});else console.error(commentResult.error);
 const warning=document.querySelector('.demo-warning');if(warning)warning.textContent='Posts appear publicly as soon as they are submitted. Use Report if you see harmful or private information.';render();updateStoryDots();
}
const composeCategoryBar=document.getElementById('compose-category');
if(composeCategoryBar)composeCategoryBar.addEventListener('click',e=>{const b=e.target.closest('button[data-category]');if(!b)return;composeCategory=b.dataset.category;document.getElementById('story-category').value=composeCategory;composeCategoryBar.querySelectorAll('.category-chip').forEach(x=>x.classList.toggle('active',x===b));});
const categoryFilter=document.getElementById('category-filter');
if(categoryFilter)categoryFilter.addEventListener('click',e=>{const b=e.target.closest('button[data-category]');if(!b)return;selectedCategory=b.dataset.category;categoryFilter.querySelectorAll('.category-chip').forEach(x=>x.classList.toggle('active',x===b));render();});
if(storyInput&&form){
storyInput.addEventListener('input',()=>document.getElementById('char-count').textContent=storyInput.value.length+' characters');
form.addEventListener('submit',async e=>{
 e.preventDefault();const body=storyInput.value.trim();
 if(!body||!document.getElementById('agree').checked){feedback.textContent='Write a message and accept the community rules.';return}
 if(!client){feedback.textContent='The shared database is not connected yet. Follow the Supabase setup in README.md.';return}
 const submit=form.querySelector('button[type="submit"]');submit.disabled=true;feedback.textContent='Publishing…';
 const {data,error}=await client.from('stories').insert({body,category:composeCategory,client_token:clientId,latitude:attachedLocation?attachedLocation.latitude:null,longitude:attachedLocation?attachedLocation.longitude:null}).select('id,body,category,created_at,latitude,longitude').single();
 submit.disabled=false;
 if(error){feedback.textContent='Could not publish. Please try again.';console.error(error);return}
 stories.unshift(data);attachedLocation=null;document.getElementById('location-status').textContent='Location is optional and off.';document.getElementById('attach-location').textContent='◎ Attach my approximate location';render();updateStoryDots();form.reset();document.getElementById('char-count').textContent='0 characters';feedback.textContent='Your story is now public for everyone to read.';const feedTarget=document.getElementById('feed');if(feedTarget)feedTarget.scrollIntoView({behavior:'smooth'});else window.location.href='index.html#feed';
});
}

if(list)list.addEventListener('submit',async e=>{
 const form=e.target.closest('.comment-form');if(!form)return;e.preventDefault();
 if(!client){toast('Comments need the shared database');return}
 const input=form.elements.comment;const body=input.value.trim();if(!body)return;
 const button=form.querySelector('button');button.disabled=true;
 const {data,error}=await client.from('story_comments').insert({story_id:form.dataset.storyId,client_token:clientId,body}).select('id,story_id,body,created_at').single();
 button.disabled=false;if(error){toast('Could not post comment. Check the database setup.');console.error(error);return}
 (storyComments[data.story_id]||(storyComments[data.story_id]=[])).push(data);render();toast('Comment posted.');
});

if(list)list.addEventListener('click',async e=>{
 const b=e.target.closest('button[data-action]');if(!b)return;const s=stories.find(x=>x.id===b.dataset.id);if(!s)return;
 if(b.dataset.action==='toggle-comments'){const panel=document.getElementById('comments-'+s.id);if(panel)panel.classList.toggle('comments-open');return}
 if(b.dataset.action==='rate'){
  if(!client){toast('Ratings need the shared database');return}
  const value=Number(b.dataset.rating);
  b.disabled=true;
  const {error}=await client.from('story_ratings').upsert({story_id:s.id,client_token:clientId,rating:value},{onConflict:'story_id,client_token'});
  b.disabled=false;
  if(error){toast('Could not save your rating. Check the database setup.');console.error(error);return}
  myRatings[s.id]=value;await loadStories();toast('Your '+value+'-star rating was saved.');
 }
 if(b.dataset.action==='report'){
  if(!client){toast('Reporting needs the shared database');return}
  const reason=prompt('Why are you reporting this story? (privacy, harassment, hate, spam, other)');if(!reason)return;
  const {error}=await client.from('reports').insert({story_id:s.id,reason:reason.slice(0,300)});
  toast(error?'Could not send report. Try again.':'Report sent. Thank you.');
 }
 if(b.dataset.action==='copy'){try{await navigator.clipboard.writeText(s.body);toast('Story copied')}catch{toast('Copy is not available in this browser')}}
});
function toast(t){const el=document.getElementById('toast');el.textContent=t;el.classList.add('show');setTimeout(()=>el.classList.remove('show'),2500)}
function distanceKm(lat1,lon1,lat2,lon2){
 const rad=x=>x*Math.PI/180;const dLat=rad(lat2-lat1),dLon=rad(lon2-lon1);
 const a=Math.sin(dLat/2)**2+Math.cos(rad(lat1))*Math.cos(rad(lat2))*Math.sin(dLon/2)**2;
 return 6371*2*Math.atan2(Math.sqrt(a),Math.sqrt(1-a));
}
let mapSvg=null;
const attachLocationButton=document.getElementById('attach-location');
if(attachLocationButton)attachLocationButton.addEventListener('click',()=>{
 if(attachedLocation){attachedLocation=null;document.getElementById('location-status').textContent='Location removed. Your story will not be mapped.';document.getElementById('attach-location').textContent='◎ Attach my approximate location';return}
 if(!navigator.geolocation){document.getElementById('location-status').textContent='Location is not supported by this browser.';return}
 const status=document.getElementById('location-status');status.textContent='Waiting for your permission…';
 navigator.geolocation.getCurrentPosition(pos=>{
  attachedLocation={latitude:Math.round(pos.coords.latitude*100)/100,longitude:Math.round(pos.coords.longitude*100)/100};
  status.textContent='Approximate location attached. Tap the button again to remove it.';document.getElementById('attach-location').textContent='✓ Location attached · remove';
 },err=>{status.textContent=err.code===1?'Location permission was denied. You can still post without it.':'Could not get location. You can still post without it.';},{enableHighAccuracy:false,timeout:10000,maximumAge:300000});
});
const clearFilterButton=document.getElementById('clear-filter');
if(clearFilterButton)clearFilterButton.addEventListener('click',()=>{selectedArea=null;render()});
function stableMapPoint(story){
 // Stable pseudo-random display position for stories without a shared location.
 // These coordinates are illustrative only and never saved to the database.
 const landPoints=[[-122.3,37.8],[-74,40.7],[-99.1,19.4],[-46.6,-23.5],[-70.7,-33.4],[-3.7,40.4],[2.35,48.8],[13.4,52.5],[12.5,41.9],[31.2,30],[3.4,6.5],[28,-26.2],[36.8,-1.3],[18.4,-33.9],[55.3,25.2],[72.9,19.1],[77.2,28.6],[100.5,13.7],[103.8,1.35],[116.4,39.9],[121.5,25],[139.7,35.7],[151.2,-33.9],[-0.1,51.5],[-9.1,38.7],[18.1,59.3],[24.9,60.2],[27.6,-29.3],[30,-1.9],[-3.9,5.6]];
 let hash=2166136261;
 for(const ch of String(story.id||story.created_at||story.body||"story")){hash^=ch.charCodeAt(0);hash=Math.imul(hash,16777619)}
 const point=landPoints[(hash>>>0)%landPoints.length];
 return {longitude:point[0],latitude:point[1]};
}
function updateStoryDots(){
 if(!mapProjection||!mapSvg||mapSvg.empty()||!document.getElementById('map-status'))return;
 const mapped=stories.map(s=>{
  const hasLocation=s.latitude!==null&&s.latitude!==undefined&&s.longitude!==null&&s.longitude!==undefined&&Number.isFinite(Number(s.latitude))&&Number.isFinite(Number(s.longitude));
  const point=hasLocation?{longitude:Number(s.longitude),latitude:Number(s.latitude)}:stableMapPoint(s);
  return {...s,mapLongitude:point.longitude,mapLatitude:point.latitude,random:!hasLocation};
 });
 const randomCount=mapped.filter(s=>s.random).length;
 document.getElementById('map-status').textContent=mapped.length+' stories on map · '+randomCount+' randomly placed';
 const dots=mapSvg.selectAll('circle.story-dot').data(mapped,s=>s.id);
 dots.exit().remove();
 const merged=dots.enter().append('circle').attr('class','story-dot').attr('r',4.2).attr('stroke','#fff').attr('stroke-width','.8').attr('filter','url(#dotGlow)').style('cursor','pointer').merge(dots);
 merged.attr('fill',s=>s.random?'#ffb45e':'#82baff')
  .attr('cx',s=>mapProjection([s.mapLongitude,s.mapLatitude])[0])
  .attr('cy',s=>mapProjection([s.mapLongitude,s.mapLatitude])[1])
  .on('click',(event,s)=>{event.stopPropagation();window.location.href='stories.html#story-'+encodeURIComponent(s.id)});
 merged.selectAll('title').data(s=>[s]).join('title').text(s=>s.random?'Random display position — not the author real location. Click to read this story.':'Approximate location shared by the author. Click to read this story.');
}
async function drawWorldMap(){
 const node=document.getElementById('worldMap');if(!node)return;
 const svg=window.d3?d3.select(node):null;
 if(!window.d3||!window.topojson||!svg){
  node.innerHTML='<text x="50%" y="50%" fill="#aab6c7" text-anchor="middle">The map could not load. Please refresh the page.</text>';
  const status=document.getElementById('map-status');if(status)status.textContent='Map library unavailable';
  return;
 }
 try{
  const w=760,h=360;
  svg.selectAll('*').remove();
  svg.attr('viewBox','0 0 '+w+' '+h).attr('preserveAspectRatio','xMidYMid meet');
  const world=await d3.json('https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json');
  if(!world||!world.objects||!world.objects.countries)throw new Error('World map data unavailable');
  const features=topojson.feature(world,world.objects.countries);
  mapProjection=d3.geoNaturalEarth1().fitExtent([[12,12],[w-12,h-12]],features);
  const path=d3.geoPath(mapProjection);mapSvg=svg;
  svg.append('rect').attr('width',w).attr('height',h).attr('fill','#171b21');
  svg.append('path').datum(d3.geoGraticule10()).attr('d',path).attr('fill','none').attr('stroke','#303741').attr('stroke-width','.45').attr('opacity','.55');
  svg.append('g').selectAll('path').data(features.features).join('path').attr('d',path).attr('fill','#252b33').attr('stroke','#46505c').attr('stroke-width','.65');
  const defs=svg.append('defs');const glow=defs.append('filter').attr('id','dotGlow');glow.append('feGaussianBlur').attr('stdDeviation','2.1').attr('result','blur');const merge=glow.append('feMerge');merge.append('feMergeNode').attr('in','blur');merge.append('feMergeNode').attr('in','SourceGraphic');
  updateStoryDots();
 }catch(e){
  console.error('World map failed to load:',e);
  mapProjection=null;mapSvg=null;
  svg.selectAll('*').remove();
  svg.append('text').attr('x','50%').attr('y','50%').attr('fill','#aab6c7').attr('text-anchor','middle').text('World map unavailable — refresh to try again');
  const status=document.getElementById('map-status');if(status)status.textContent='Could not load world map data';
 }
}
render();if(document.getElementById('worldMap'))drawWorldMap();loadStories();
if(client){client.channel('public-stories').on('postgres_changes',{event:'*',schema:'public',table:'stories'},loadStories).on('postgres_changes',{event:'*',schema:'public',table:'story_comments'},loadStories).subscribe()}
