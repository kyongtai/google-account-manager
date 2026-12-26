const $ = (id) => document.getElementById(id);
let accounts = [];
const today = () => new Date().toISOString().slice(0,10);
async function api(path, options={}) {
  const response = await fetch('/api'+path,{...options,headers:{'content-type':'application/json',...(options.headers||{})}});
  if(!response.ok){const body=await response.json().catch(()=>({}));throw new Error(body.error||'요청을 처리하지 못했습니다.');}
  return response.status===204?null:response.json();
}
function resetForm(){ $('account-form').reset();$('account-id').value='';$('created').value=today();$('editor-title').textContent='계정 추가';$('editor').classList.add('hidden'); }
function openForm(item){$('editor').classList.remove('hidden');$('account-id').value=item?.id||'';$('email').value=item?.email||'';$('email').disabled=!!item;$('alias').value=item?.alias||'';$('created').value=item?.created_at||today();$('status').value=item?.status||'active';$('memo').value=item?.memo||'';$('editor-title').textContent=item?'계정 수정':'계정 추가';window.scrollTo({top:0,behavior:'smooth'});}
function render(){const query=$('search').value.trim().toLowerCase();const filtered=accounts.filter(a=>[a.email,a.alias,a.memo].join(' ').toLowerCase().includes(query));$('total').textContent=accounts.length;$('active').textContent=accounts.filter(a=>a.status==='active').length;$('list').innerHTML=filtered.length?filtered.map(a=>`<article class="account"><div><h3>${escapeHtml(a.alias||a.email)}</h3><p>${escapeHtml(a.email)}</p><div class="meta"><span class="pill">${a.status==='active'?'사용 중':a.status==='paused'?'보류':'사용 종료'}</span><span class="pill">${escapeHtml(a.created_at||'등록일 미정')}</span></div>${a.memo?`<p style="margin-top:9px">${escapeHtml(a.memo)}</p>`:''}</div><div class="account-actions"><button class="secondary" data-edit="${a.id}">수정</button><button class="secondary" data-delete="${a.id}">삭제</button></div></article>`).join(''):'<p class="empty">등록된 계정이 없습니다.</p>'; }
function escapeHtml(v=''){return String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
async function load(){try{accounts=await api('/accounts');$('connection').textContent='서버 연결됨';render();}catch(e){$('connection').textContent='연결 오류';$('list').innerHTML='<p class="empty">'+escapeHtml(e.message)+'</p>';}}
$('add').onclick=()=>openForm();$('cancel').onclick=resetForm;$('search').oninput=render;
$('account-form').onsubmit=async e=>{e.preventDefault();const id=$('account-id').value;const payload={email:$('email').value.trim(),alias:$('alias').value.trim(),created_at:$('created').value,status:$('status').value,memo:$('memo').value.trim()};try{await api(id?'/accounts/'+id:'/accounts',{method:id?'PUT':'POST',body:JSON.stringify(payload)});resetForm();await load();}catch(err){alert(err.message);}};
$('list').onclick=async e=>{const edit=e.target.dataset.edit,del=e.target.dataset.delete;if(edit){const item=accounts.find(a=>a.id===edit);if(item)openForm(item);}if(del&&confirm('이 계정을 삭제할까요?')){try{await api('/accounts/'+del,{method:'DELETE'});await load();}catch(err){alert(err.message);}}};
load();