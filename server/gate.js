import {createHash,createHmac,randomBytes} from 'node:crypto';

export const noAccess='Não encontramos um acesso válido. Confira o e-mail utilizado na compra ou entre em contato com nosso suporte.';
export function failure(status,message) {return Object.assign(new Error(message),{status});}
export function env(name) {
  const value=process.env[name];
  if(!value) throw failure(503,'O serviço de acesso ainda está em configuração.');
  return value;
}
export function normalize(email) {
  return typeof email==='string'?email.trim().toLowerCase():'';
}
export function validEmail(email) {
  return email.length<=254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}
export async function db(path,options={}) {
  const key=env('SUPABASE_SERVICE_ROLE_KEY');
  const response=await fetch(env('SUPABASE_URL')+'/rest/v1/'+path,{
    ...options, headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json',...options.headers},signal:AbortSignal.timeout(6500)
  });
  if(!response.ok) throw failure(503,'Não foi possível consultar os dados agora. Tente novamente em instantes.');
  const result=await response.text();
  return result?JSON.parse(result):null;
}
export function rpc(name,args) {return db('rpc/'+name,{method:'POST',body:JSON.stringify(args)});}
export async function rate(scope,value,limit,seconds) {
  const key=createHmac('sha256',env('RATE_LIMIT_SECRET')).update(scope+'|'+value).digest('hex');
  if(!await rpc('ds_take_attempt',{p_key:key,p_limit:limit,p_seconds:seconds})) throw failure(429,'Muitas tentativas. Aguarde alguns minutos e tente novamente.');
}
export function clientIp(req) {
  // This header is overwritten by Vercel. A shared bucket is safer than an untrusted proxy chain.
  return String(process.env.VERCEL?req.headers['x-vercel-forwarded-for']||'unknown':req.socket?.remoteAddress||'unknown').split(',')[0].trim();
}
export function sameOrigin(req) {
  const origin=req.headers.origin;
  if((origin && origin!==new URL(env('APP_ORIGIN')).origin) || req.headers['sec-fetch-site']==='cross-site') throw failure(403,'Origem não permitida.');
}
export function body(req) {
  if(!req.headers['content-type']?.startsWith('application/json')) throw failure(415,'Use uma requisição JSON.');
  try {return (typeof req.body==='string'?JSON.parse(req.body):req.body)||{};} catch {throw failure(400,'Dados inválidos.');}
}
export function endpoint(methods,fn) {
  return async (req,res)=>{
    res.setHeader('Cache-Control','no-store, private');
    res.setHeader('X-Content-Type-Options','nosniff');
    try {
      if(!methods.includes(req.method)){res.setHeader('Allow',methods.join(', '));throw failure(405,'Método não permitido.');}
      return await fn(req,res);
    } catch(error) {
      const status=error.status||503;
      if(status===429)res.setHeader('Retry-After','600');
      const message=error.status?error.message:'Serviço temporariamente indisponível. Tente novamente.';
      return res.status(status).json({error:message,message});
    }
  };
}
const cookieName='__Host-ds_educacao';
const digest=value=>createHash('sha256').update(value).digest('hex');
function readToken(req){
  const match=String(req.headers.cookie||'').split(';').map(p=>p.trim()).find(p=>p.startsWith(cookieName+'='));
  const value=match?.slice(cookieName.length+1)||'';
  return /^[a-f0-9]{64}$/.test(value)?value:null;
}
function cookie(res,token,seconds) {
  res.setHeader('Set-Cookie',cookieName+'='+token+'; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age='+seconds);
}
export async function signOut(req,res) {
  cookie(res,'',0);
  const token=readToken(req);
  if(token) await db('ds_access_sessions?digest=eq.'+digest(token),{method:'DELETE'});
}
export async function issue(email,res){
  const token=randomBytes(32).toString('hex'),seconds=60*60*12;
  await db('ds_access_sessions',{method:'POST',body:JSON.stringify({digest:digest(token),email,expires_at:new Date(Date.now()+seconds*1000).toISOString()})});
  cookie(res,token,seconds);
}
export async function entitlements(email) {
  const access=await rpc('ds_entitlements',{p_email:email});
  if(!access?.plan)throw failure(403,noAccess);
  return access;
}
export async function session(req) {
  const token=readToken(req);
  if(!token)throw failure(401,'Informe seu e-mail de compra para entrar.');
  const rows=await db('ds_access_sessions?select=email&digest=eq.'+digest(token)+'&expires_at=gt.'+encodeURIComponent(new Date().toISOString()));
  if(!rows.length)throw failure(401,'Sua sessão terminou. Informe o e-mail de compra novamente.');
  const email=rows[0].email;
  return {email,...await entitlements(email)};
}
export function publicAccess({plan,modules}) {return {plan,modules};}
