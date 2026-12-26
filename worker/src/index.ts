export interface Env { DB: D1Database; ASSETS: Fetcher; MASTER_PIN: string; ACCOUNT_ENCRYPTION_KEY: string; }
type Account = { id:string; email:string; alias:string; created_at:string; status:string; memo:string; password?:string; };
const json=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store'}});
function sameOrigin(request:Request):boolean{const origin=request.headers.get('Origin');return !origin||origin===new URL(request.url).origin;}
function fromB64(value:string):Uint8Array{return Uint8Array.from(atob(value),c=>c.charCodeAt(0));}
function toB64(value:ArrayBuffer|Uint8Array):string{const bytes=value instanceof Uint8Array?value:new Uint8Array(value);let s='';for(const b of bytes)s+=String.fromCharCode(b);return btoa(s);}
async function ensureSecurityTables(env:Env){await env.DB.batch([
  env.DB.prepare('CREATE TABLE IF NOT EXISTS account_credentials (account_id TEXT PRIMARY KEY, iv TEXT NOT NULL, ciphertext TEXT NOT NULL, updated_at TEXT NOT NULL, FOREIGN KEY(account_id) REFERENCES accounts(id) ON DELETE CASCADE)'),
  env.DB.prepare('CREATE TABLE IF NOT EXISTS pin_attempts (ip TEXT NOT NULL, attempted_at INTEGER NOT NULL)')
]);}
function constantTimeEqual(a:string,b:string):boolean{const aa=new TextEncoder().encode(a),bb=new TextEncoder().encode(b);let diff=aa.length^bb.length;for(let i=0;i<Math.max(aa.length,bb.length);i++)diff|=(aa[i%Math.max(aa.length,1)]||0)^(bb[i%Math.max(bb.length,1)]||0);return diff===0;}
async function checkPin(request:Request,env:Env):Promise<string|null>{
  if(!env.MASTER_PIN||!env.ACCOUNT_ENCRYPTION_KEY)return '서버 보안 설정이 완료되지 않았습니다.';
  const ip=request.headers.get('CF-Connecting-IP')||'unknown';
  await ensureSecurityTables(env);
  const now=Math.floor(Date.now()/1000);
  await env.DB.prepare('DELETE FROM pin_attempts WHERE attempted_at < ?').bind(now-900).run();
  const row=await env.DB.prepare('SELECT COUNT(*) AS n FROM pin_attempts WHERE ip=? AND attempted_at>?').bind(ip,now-900).first<{n:number}>();
  if((row?.n||0)>=8)return 'PIN 입력 횟수를 초과했습니다. 15분 후 다시 시도하세요.';
  const supplied=request.headers.get('X-Master-Pin')||'';
  if(!constantTimeEqual(supplied,env.MASTER_PIN)){
    await env.DB.prepare('INSERT INTO pin_attempts(ip,attempted_at) VALUES(?,?)').bind(ip,now).run();
    return '관리자 PIN이 올바르지 않습니다.';
  }
  await env.DB.prepare('DELETE FROM pin_attempts WHERE ip=?').bind(ip).run();
  return null;
}
async function encryptPassword(password:string,env:Env):Promise<{iv:string,ciphertext:string}>{
  const raw=fromB64(env.ACCOUNT_ENCRYPTION_KEY);
  if(raw.length!==32)throw new Error('ACCOUNT_ENCRYPTION_KEY는 32바이트 Base64 값이어야 합니다.');
  const key=await crypto.subtle.importKey('raw',raw,{name:'AES-GCM'},false,['encrypt']);
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,new TextEncoder().encode(password));
  return {iv:toB64(iv),ciphertext:toB64(encrypted)};
}
async function decryptPassword(ivText:string,cipherText:string,env:Env):Promise<string>{
  const raw=fromB64(env.ACCOUNT_ENCRYPTION_KEY);
  if(raw.length!==32)throw new Error('ACCOUNT_ENCRYPTION_KEY는 32바이트 Base64 값이어야 합니다.');
  const key=await crypto.subtle.importKey('raw',raw,{name:'AES-GCM'},false,['decrypt']);
  const decrypted=await crypto.subtle.decrypt({name:'AES-GCM',iv:fromB64(ivText)},key,fromB64(cipherText));
  return new TextDecoder().decode(decrypted);
}
export default { async fetch(request:Request,env:Env):Promise<Response>{
  const url=new URL(request.url);
  if(!url.pathname.startsWith('/api/'))return env.ASSETS.fetch(request);
  if(['POST','PUT','DELETE'].includes(request.method)&&!sameOrigin(request))return json({error:'잘못된 요청입니다.'},403);
  if(request.method==='GET'&&url.pathname==='/api/accounts'){const {results}=await env.DB.prepare('SELECT id,email,alias,created_at,status,memo FROM accounts ORDER BY created_at DESC,email ASC').all<Account>();return json(results);}
  if(request.method==='POST'&&url.pathname==='/api/accounts'){
    const b=await request.json<Account>();
    if(!b.email||!b.email.includes('@'))return json({error:'올바른 이메일을 입력하세요.'},400);
    if(b.password){const error=await checkPin(request,env);if(error)return json({error},error.includes('15분')?429:401);}
    const id=crypto.randomUUID();
    await env.DB.prepare('INSERT INTO accounts(id,email,alias,created_at,status,memo) VALUES(?,?,?,?,?,?)').bind(id,b.email.trim(),b.alias||'',b.created_at||new Date().toISOString().slice(0,10),b.status||'active',b.memo||'').run();
    if(b.password){const encrypted=await encryptPassword(b.password,env);await ensureSecurityTables(env);await env.DB.prepare('INSERT INTO account_credentials(account_id,iv,ciphertext,updated_at) VALUES(?,?,?,?)').bind(id,encrypted.iv,encrypted.ciphertext,new Date().toISOString()).run();}
    return json({id},201);
  }
  const prefix='/api/accounts/';const tail=url.pathname.startsWith(prefix)?url.pathname.slice(prefix.length):'';
  const passwordMatch=tail.match(/^([^/]+)\/password$/);
  if(passwordMatch){
    const id=passwordMatch[1];
    if(request.method==='PUT'){
      const error=await checkPin(request,env);if(error)return json({error},error.includes('15분')?429:401);
      const b=await request.json<{password:string}>();if(!b.password)return json({error:'비밀번호를 입력하세요.'},400);
      const exists=await env.DB.prepare('SELECT id FROM accounts WHERE id=?').bind(id).first();if(!exists)return json({error:'계정을 찾을 수 없습니다.'},404);
      const encrypted=await encryptPassword(b.password,env);await ensureSecurityTables(env);
      await env.DB.prepare('INSERT INTO account_credentials(account_id,iv,ciphertext,updated_at) VALUES(?,?,?,?) ON CONFLICT(account_id) DO UPDATE SET iv=excluded.iv,ciphertext=excluded.ciphertext,updated_at=excluded.updated_at').bind(id,encrypted.iv,encrypted.ciphertext,new Date().toISOString()).run();
      return json({ok:true});
    }
    if(request.method==='GET'){
      const error=await checkPin(request,env);if(error)return json({error},error.includes('15분')?429:401);
      await ensureSecurityTables(env);const row=await env.DB.prepare('SELECT iv,ciphertext FROM account_credentials WHERE account_id=?').bind(id).first<{iv:string,ciphertext:string}>();
      if(!row)return json({error:'저장된 비밀번호가 없습니다.'},404);
      try{return json({password:await decryptPassword(row.iv,row.ciphertext,env)});}catch{return json({error:'비밀번호 복호화에 실패했습니다. 암호화 키 설정을 확인하세요.'},500);}
    }
  }
  const id=tail;
  if(id&&!id.includes('/')){if(request.method==='PUT'){const b=await request.json<Account>();await env.DB.prepare('UPDATE accounts SET alias=?,created_at=?,status=?,memo=? WHERE id=?').bind(b.alias||'',b.created_at||'',b.status||'active',b.memo||'',id).run();return json({ok:true});}if(request.method==='DELETE'){await env.DB.prepare('DELETE FROM accounts WHERE id=?').bind(id).run();await env.DB.prepare('DELETE FROM account_credentials WHERE account_id=?').bind(id).run();return new Response(null,{status:204,headers:{'cache-control':'no-store'}});}}
  return json({error:'지원하지 않는 요청입니다.'},404);
}};