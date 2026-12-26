export interface Env { DB: D1Database; ASSETS: Fetcher; TEAM_DOMAIN: string; ACCESS_AUD: string; ALLOWED_EMAIL: string; }
type Account = { id:string; email:string; alias:string; created_at:string; status:string; memo:string; };
const json=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store'}});
function decodeBase64Url(value:string):Uint8Array {
  const base64=value.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-value.length%4)%4);
  const binary=atob(base64);
  return Uint8Array.from(binary,c=>c.charCodeAt(0));
}
async function authorized(request:Request,env:Env):Promise<boolean>{
  const token=request.headers.get('Cf-Access-Jwt-Assertion');
  if(!token||!env.TEAM_DOMAIN||!env.ACCESS_AUD||!env.ALLOWED_EMAIL)return false;
  try{
    const parts=token.split('.');if(parts.length!==3)return false;
    const [h,p,s]=parts;
    const header=JSON.parse(new TextDecoder().decode(decodeBase64Url(h)));
    const claims=JSON.parse(new TextDecoder().decode(decodeBase64Url(p)));
    const now=Date.now()/1000;
    if(header.alg!=='RS256'||claims.iss!==`https://${env.TEAM_DOMAIN}.cloudflareaccess.com`||!claims.exp||claims.exp<now||(claims.nbf&&claims.nbf>now))return false;
    const aud=Array.isArray(claims.aud)?claims.aud:[claims.aud];
    if(!aud.includes(env.ACCESS_AUD)||claims.email?.toLowerCase()!==env.ALLOWED_EMAIL.trim().toLowerCase())return false;
    const response=await fetch(`https://${env.TEAM_DOMAIN}.cloudflareaccess.com/cdn-cgi/access/certs`);
    if(!response.ok)return false;
    const jwks=await response.json() as {keys:(JsonWebKey & {kid?:string})[]};
    const jwk=jwks.keys.find(k=>k.kid===header.kid);if(!jwk)return false;
    const key=await crypto.subtle.importKey('jwk',jwk,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
    return await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,decodeBase64Url(s),new TextEncoder().encode(h+'.'+p));
  }catch{return false;}
}
export default { async fetch(request:Request,env:Env):Promise<Response>{
  if(!await authorized(request,env))return json({error:'인증이 필요합니다.'},401);
  const url=new URL(request.url);
  if(!url.pathname.startsWith('/api/'))return env.ASSETS.fetch(request);
  if(request.method==='GET'&&url.pathname==='/api/accounts'){const {results}=await env.DB.prepare('SELECT id,email,alias,created_at,status,memo FROM accounts ORDER BY created_at DESC,email ASC').all<Account>();return json(results);}
  if(request.method==='POST'&&url.pathname==='/api/accounts'){const b=await request.json<Account>();if(!b.email||!b.email.includes('@'))return json({error:'올바른 이메일을 입력하세요.'},400);const id=crypto.randomUUID();await env.DB.prepare('INSERT INTO accounts(id,email,alias,created_at,status,memo) VALUES(?,?,?,?,?,?)').bind(id,b.email.trim(),b.alias||'',b.created_at||new Date().toISOString().slice(0,10),b.status||'active',b.memo||'').run();return json({id},201);}
  const prefix='/api/accounts/';
  const id=url.pathname.startsWith(prefix)?url.pathname.slice(prefix.length):'';
  if(id&&!id.includes('/')){if(request.method==='PUT'){const b=await request.json<Account>();await env.DB.prepare('UPDATE accounts SET alias=?,created_at=?,status=?,memo=? WHERE id=?').bind(b.alias||'',b.created_at||'',b.status||'active',b.memo||'',id).run();return json({ok:true});}if(request.method==='DELETE'){await env.DB.prepare('DELETE FROM accounts WHERE id=?').bind(id).run();return new Response(null,{status:204});}}
  return json({error:'지원하지 않는 요청입니다.'},404);
}};
