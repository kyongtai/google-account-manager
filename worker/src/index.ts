export interface Env { DB: D1Database; ASSETS: Fetcher; APP_PASSWORD: string; SESSION_SECRET: string; }
type Account = { id:string; email:string; alias:string; created_at:string; status:string; memo:string; };
const json=(data:unknown,status=200,headers:Record<string,string>={})=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store',...headers}});
const encoder=new TextEncoder();
function bytesToBase64Url(bytes:Uint8Array):string { let s=''; for(const b of bytes)s+=String.fromCharCode(b); return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''); }
function base64UrlToBytes(value:string):Uint8Array { const b=value.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-value.length%4)%4); const s=atob(b); return Uint8Array.from(s,c=>c.charCodeAt(0)); }
async function signature(payload:string,secret:string):Promise<Uint8Array>{const key=await crypto.subtle.importKey('raw',encoder.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);return new Uint8Array(await crypto.subtle.sign('HMAC',key,encoder.encode(payload)));}
async function validSession(request:Request,env:Env):Promise<boolean>{
  const cookie=request.headers.get('Cookie')||'';const match=cookie.match(/(?:^|;\\s*)gam_session=([A-Za-z0-9_.-]+)/);if(!match||!env.SESSION_SECRET)return false;
  try{const [payload,sig,...extra]=match[1].split('.');if(!payload||!sig||extra.length)return false;const expected=await signature(payload,env.SESSION_SECRET);const actual=base64UrlToBytes(sig);if(expected.length!==actual.length)return false;let diff=0;for(let i=0;i<expected.length;i++)diff|=expected[i]^actual[i];if(diff!==0)return false;const data=JSON.parse(new TextDecoder().decode(base64UrlToBytes(payload)));return data.exp>Date.now()/1000;}catch{return false;}
}
function cookie(value:string,maxAge:number){return `gam_session=${value}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${maxAge}`;}
function sameOrigin(request:Request):boolean{const origin=request.headers.get('Origin');return !origin||origin===new URL(request.url).origin;}
export default { async fetch(request:Request,env:Env):Promise<Response>{
  const url=new URL(request.url);
  if(!env.APP_PASSWORD||!env.SESSION_SECRET||env.SESSION_SECRET.length<32)return json({error:'서버 인증 설정이 필요합니다.'},503);
  if(request.method==='POST'&&url.pathname==='/api/login'){
    if(!sameOrigin(request))return json({error:'잘못된 요청입니다.'},403);
    const body=await request.json<{password?:string}>().catch(()=>({}));
    const supplied=encoder.encode(body.password||''),expected=encoder.encode(env.APP_PASSWORD);
    let diff=supplied.length^expected.length;for(let i=0;i<Math.min(supplied.length,expected.length);i++)diff|=supplied[i]^expected[i];
    if(diff!==0)return json({error:'비밀번호가 올바르지 않습니다.'},401);
    const payload=bytesToBase64Url(encoder.encode(JSON.stringify({exp:Math.floor(Date.now()/1000)+7*24*60*60})));
    const token=payload+'.'+bytesToBase64Url(await signature(payload,env.SESSION_SECRET));
    return json({ok:true},200,{ 'set-cookie':cookie(token,7*24*60*60) });
  }
  if(request.method==='POST'&&url.pathname==='/api/logout')return json({ok:true},200,{'set-cookie':cookie('',0)});
  if(request.method==='GET'&&url.pathname==='/api/session')return json({authenticated:await validSession(request,env)});
  if(!await validSession(request,env))return json({error:'로그인이 필요합니다.'},401);
  if(!url.pathname.startsWith('/api/'))return env.ASSETS.fetch(request);
  if(['POST','PUT','DELETE'].includes(request.method)&&!sameOrigin(request))return json({error:'잘못된 요청입니다.'},403);
  if(request.method==='GET'&&url.pathname==='/api/accounts'){const {results}=await env.DB.prepare('SELECT id,email,alias,created_at,status,memo FROM accounts ORDER BY created_at DESC,email ASC').all<Account>();return json(results);}
  if(request.method==='POST'&&url.pathname==='/api/accounts'){const b=await request.json<Account>();if(!b.email||!b.email.includes('@'))return json({error:'올바른 이메일을 입력하세요.'},400);const id=crypto.randomUUID();await env.DB.prepare('INSERT INTO accounts(id,email,alias,created_at,status,memo) VALUES(?,?,?,?,?,?)').bind(id,b.email.trim(),b.alias||'',b.created_at||new Date().toISOString().slice(0,10),b.status||'active',b.memo||'').run();return json({id},201);}
  const prefix='/api/accounts/';const id=url.pathname.startsWith(prefix)?url.pathname.slice(prefix.length):'';
  if(id&&!id.includes('/')){if(request.method==='PUT'){const b=await request.json<Account>();await env.DB.prepare('UPDATE accounts SET alias=?,created_at=?,status=?,memo=? WHERE id=?').bind(b.alias||'',b.created_at||'',b.status||'active',b.memo||'',id).run();return json({ok:true});}if(request.method==='DELETE'){await env.DB.prepare('DELETE FROM accounts WHERE id=?').bind(id).run();return new Response(null,{status:204,headers:{'cache-control':'no-store'}});}}
  return json({error:'지원하지 않는 요청입니다.'},404);
}};
