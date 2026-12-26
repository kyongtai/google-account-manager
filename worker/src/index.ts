export interface Env { DB: D1Database; ASSETS: Fetcher; }
type Account = { id:string; email:string; alias:string; created_at:string; status:string; memo:string; };
const json=(data:unknown,status=200,headers:Record<string,string>={})=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store',...headers}});
function sameOrigin(request:Request):boolean{const origin=request.headers.get('Origin');return !origin||origin===new URL(request.url).origin;}
export default { async fetch(request:Request,env:Env):Promise<Response>{
  const url=new URL(request.url);
  if(!url.pathname.startsWith('/api/'))return env.ASSETS.fetch(request);
  if(['POST','PUT','DELETE'].includes(request.method)&&!sameOrigin(request))return json({error:'잘못된 요청입니다.'},403);
  if(request.method==='GET'&&url.pathname==='/api/accounts'){const {results}=await env.DB.prepare('SELECT id,email,alias,created_at,status,memo FROM accounts ORDER BY created_at DESC,email ASC').all<Account>();return json(results);}
  if(request.method==='POST'&&url.pathname==='/api/accounts'){const b=await request.json<Account>();if(!b.email||!b.email.includes('@'))return json({error:'올바른 이메일을 입력하세요.'},400);const id=crypto.randomUUID();await env.DB.prepare('INSERT INTO accounts(id,email,alias,created_at,status,memo) VALUES(?,?,?,?,?,?)').bind(id,b.email.trim(),b.alias||'',b.created_at||new Date().toISOString().slice(0,10),b.status||'active',b.memo||'').run();return json({id},201);}
  const prefix='/api/accounts/';const id=url.pathname.startsWith(prefix)?url.pathname.slice(prefix.length):'';
  if(id&&!id.includes('/')){if(request.method==='PUT'){const b=await request.json<Account>();await env.DB.prepare('UPDATE accounts SET alias=?,created_at=?,status=?,memo=? WHERE id=?').bind(b.alias||'',b.created_at||'',b.status||'active',b.memo||'',id).run();return json({ok:true});}if(request.method==='DELETE'){await env.DB.prepare('DELETE FROM accounts WHERE id=?').bind(id).run();return new Response(null,{status:204,headers:{'cache-control':'no-store'}});}}
  return json({error:'지원하지 않는 요청입니다.'},404);
}};