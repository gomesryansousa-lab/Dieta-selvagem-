import {env,failure,normalize,session} from './gate.js';
export async function requirePrivate(req) {
  const educational=await session(req);
  const auth=req.headers.authorization;
  if(typeof auth!=='string'||!/^Bearer [\w.-]+$/i.test(auth))throw failure(401,'Confirme seu acesso pessoal pelo link enviado ao e-mail de compra.');
  const response=await fetch(env('SUPABASE_URL')+'/auth/v1/user',{headers:{apikey:env('SUPABASE_ANON_KEY'),Authorization:auth},signal:AbortSignal.timeout(6000)});
  if(!response.ok)throw failure(response.status>=500?503:401,'Não foi possível confirmar a sessão pessoal.');
  const user=await response.json();
  if(!user.id||!user.email_confirmed_at||normalize(user.email)!==educational.email)throw failure(403,'Entre com o mesmo e-mail utilizado na compra.');
  return {...educational,userId:user.id};
}
