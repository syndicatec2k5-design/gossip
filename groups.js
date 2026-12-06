// Anonymous public group rooms for Tea Around the Corner
const cfg=window.TEA_CONFIG||{};
const db=(window.supabase&&cfg.url&&cfg.anonKey&&!cfg.anonKey.includes('PASTE_'))?window.supabase.createClient(cfg.url,cfg.anonKey):null;
const $=id=>document.getElementById(id);
const groupList=$('group-list'),createForm=$('group-create-form'),chatPanel=$('group-chat-panel'),emptyChat=$('group-chat-empty'),messagesBox=$('group-messages'),messageForm=$('group-message-form');
let activeGroup=null,roomChannel=null;
const tokenKey='tea-group-visitor-v1';
let visitorToken=localStorage.getItem(tokenKey);
if(!visitorToken){visitorToken=crypto.randomUUID?crypto.randomUUID():String(Date.now())+Math.random();localStorage.setItem(tokenKey,visitorToken)}
function esc(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function time(v){return new Date(v).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})}
async function ownerTokenHash(){const bytes=new TextEncoder().encode(visitorToken);const digest=await crypto.subtle.digest('SHA-256',bytes);return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('')}
function status(id,msg){$(id).textContent=msg}
function showError(msg){groupList.innerHTML='<p class="empty-state">'+esc(msg)+'</p>'}
async function loadGroups(){
 if(!db){showError('The shared database is not connected. Check supabase-config.js.');return}
 const {data,error}=await db.from('public_groups').select('id,title,description,created_at').order('created_at',{ascending:false}).limit(100);
 if(error){console.error(error);showError('Groups are not ready yet. Run group-activity-schema.sql in Supabase SQL Editor.');return}
 if(!data.length){groupList.innerHTML='<p class="empty-state">No groups yet. Be the first to open one.</p>';return}
 groupList.innerHTML=data.map(g=>'<button class="group-room-button '+(activeGroup?.id===g.id?'selected':'')+'" data-group-id="'+esc(g.id)+'"><b>'+esc(g.title)+'</b><span>'+esc(g.description||'Open conversation')+'</span><small>Opened '+esc(new Date(g.created_at).toLocaleDateString())+'</small></button>').join('');
}
async function openGroup(group){
 activeGroup=group;emptyChat.hidden=true;chatPanel.hidden=false;
 $('active-group-title').textContent=group.title;$('active-group-description').textContent=group.description||'An open public conversation';
 await loadMessages();await loadGroups();
 if(roomChannel)await db.removeChannel(roomChannel);
 roomChannel=db.channel('public-group-'+group.id).on('postgres_changes',{event:'INSERT',schema:'public',table:'public_group_messages',filter:'group_id=eq.'+group.id},payload=>appendMessage(payload.new)).subscribe();
}
function appendMessage(m){
 if(!activeGroup||m.group_id!==activeGroup.id||document.querySelector('[data-message-id="'+CSS.escape(m.id)+'"]'))return;
 const blank=messagesBox.querySelector('.empty-state');if(blank)blank.remove();
 const node=document.createElement('article');node.className='group-message';node.dataset.messageId=m.id;
 node.innerHTML='<div class="group-message-meta"><b>'+esc(m.nickname||'Anonymous')+'</b><time>'+esc(time(m.created_at))+'</time></div><p>'+esc(m.body)+'</p>';
 messagesBox.appendChild(node);messagesBox.scrollTop=messagesBox.scrollHeight;
}
async function loadMessages(){
 messagesBox.innerHTML='<p class="empty-state">Loading messages…</p>';
 const {data,error}=await db.from('public_group_messages').select('id,group_id,nickname,body,created_at').eq('group_id',activeGroup.id).order('created_at',{ascending:true}).limit(200);
 if(error){console.error(error);messagesBox.innerHTML='<p class="empty-state">Could not load messages. Check the database setup.</p>';return}
 messagesBox.innerHTML='';if(!data.length)messagesBox.innerHTML='<p class="empty-state">This room is quiet. Start the conversation.</p>';
 data.forEach(m=>{const node=document.createElement('article');node.className='group-message';node.dataset.messageId=m.id;node.innerHTML='<div class="group-message-meta"><b>'+esc(m.nickname||'Anonymous')+'</b><time>'+esc(time(m.created_at))+'</time></div><p>'+esc(m.body)+'</p>';messagesBox.appendChild(node)});
 messagesBox.scrollTop=messagesBox.scrollHeight;
}
createForm.addEventListener('submit',async e=>{
 e.preventDefault();if(!db){status('group-feedback','Database not connected.');return}
 const title=$('group-title').value.trim(),description=$('group-description').value.trim();if(!title)return;
 const button=createForm.querySelector('button');button.disabled=true;status('group-feedback','Opening group…');
 const hashedOwnerToken=await ownerTokenHash();
 const {data,error}=await db.from('public_groups').insert({title,description,created_by:hashedOwnerToken}).select('id,title,description,created_at').single();button.disabled=false;
 if(error){console.error(error);status('group-feedback','Could not open group. Run the SQL setup and try again.');return}
 createForm.reset();status('group-feedback','Your public group is open.');await loadGroups();await openGroup(data);
});
groupList.addEventListener('click',async e=>{const b=e.target.closest('[data-group-id]');if(!b)return;const {data,error}=await db.from('public_groups').select('id,title,description,created_at').eq('id',b.dataset.groupId).single();if(error){status('group-feedback','Could not join this group. Refresh and try again.');return}await openGroup(data)});
const deleteGroupButton=$('delete-group-btn');
deleteGroupButton.addEventListener('click',async()=>{
 if(!activeGroup||!confirm('Delete this group and all its messages? This cannot be undone.'))return;
 deleteGroupButton.disabled=true;status('message-feedback','Deleting group…');
 const {error}=await db.rpc('delete_public_group',{p_group_id:activeGroup.id,p_owner_token:visitorToken});
 deleteGroupButton.disabled=false;
 if(error){console.error(error);status('message-feedback','Only the person who opened this group can delete it. Use the same browser that created it.');return}
 if(roomChannel){await db.removeChannel(roomChannel);roomChannel=null}
 activeGroup=null;chatPanel.hidden=true;emptyChat.hidden=false;await loadGroups();
});
messageForm.addEventListener('submit',async e=>{
 e.preventDefault();if(!activeGroup)return;const body=$('group-message-input').value.trim();if(!body)return;
 const button=messageForm.querySelector('button');button.disabled=true;status('message-feedback','Sending…');
 const nickname=$('group-nickname').value.trim().slice(0,24)||'Anonymous';
 const {data,error}=await db.from('public_group_messages').insert({group_id:activeGroup.id,visitor_token:visitorToken,nickname,body}).select('id,group_id,nickname,body,created_at').single();button.disabled=false;
 if(error){console.error(error);status('message-feedback','Message could not be sent. Please try again.');return}
 $('group-message-input').value='';status('message-feedback','');appendMessage(data);
});
loadGroups();
if(db)db.channel('public-groups-directory').on('postgres_changes',{event:'*',schema:'public',table:'public_groups'},loadGroups).subscribe();
