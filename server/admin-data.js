export class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
export function setup(res) {
  res.setHeader('Cache-Control','private, no-store, max-age=0');
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('X-Content-Type-Options','nosniff');
}
export function fail(res, error) {
  return res.status(error instanceof HttpError ? error.status : 503).json({error: error instanceof HttpError ? error.message : 'Serviço indisponível. Tente novamente em instantes.'});
}
function configuration() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new HttpError(503,'A integração com o banco ainda precisa ser configurada.');
  return {url:url.replace(/\/$/,''),key};
}
export async function db(path, method='GET', body, extra={}) {
  const {url,key}=configuration();
  const result=await fetch(url+'/rest/v1/'+path,{method,headers:{
    apikey:key, Authorization:'Bearer '+key,'Content-Type':'application/json',...extra
  },body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(12000)});
  if (!result.ok) throw new HttpError(result.status === 409 ? 409 : 503, result.status === 409 ? 'O registro já existe ou sofreu uma alteração.' : 'O banco não conseguiu concluir a operação.');
  const raw=await result.text();
  return raw ? JSON.parse(raw) : null;
}
export async function user(req) {
  const token=/^Bearer ([^\s]+)$/.exec(req.headers.authorization || '')?.[1];
  if (!token) throw new HttpError(401,'Entre com seu e-mail para continuar.');
  const {url,key}=configuration();
  const r=await fetch(url+'/auth/v1/user',{headers:{apikey:key,Authorization:'Bearer '+token},signal:AbortSignal.timeout(12000)});
  if (!r.ok) throw new HttpError(r.status<500?401:503,'Não foi possível validar a sessão.');
  return r.json();
}
export async function admin(req) {
  const u=await user(req);
  const rows=await db('ds_administrators?select=user_id&user_id=eq.'+encodeURIComponent(u.id));
  if (!rows.length) throw new HttpError(403,'Esta conta não tem permissão administrativa.');
  return u;
}
export const productFields=['name','category','description','image','packaging','seller','platform','affiliate_url','alternative_url','active','verified_at','safety_notes'];
export function https(value) {
  if(!value) return null;
  try { const u=new URL(value); if(u.protocol==='https:'&&!u.username&&!u.password) return u.href; } catch {}
  throw new HttpError(400,'Informe um endereço HTTPS válido.');
}
export function uuid(value) {
  if(!/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(String(value))) throw new HttpError(400,'Identificador inválido.');
  return value;
}
