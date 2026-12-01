import {body,clientIp,endpoint,env,failure,publicAccess,rate,sameOrigin,session} from '../server/gate.js';
import {requirePrivate} from '../server/private-access.js';
export default endpoint(['GET','POST'],async(req,res)=>{
  if(req.method==='GET'){
    const auth=await requirePrivate(req);
    return res.json({userId:auth.userId,...publicAccess(auth)});
  }
  sameOrigin(req);
  if(body(req).action!=='magicLink')throw failure(400,'Ação inválida.');
  const {email}=await session(req);
  await rate('link-ip',clientIp(req),6,600);
  await rate('link-email',email,3,600);
  const url=new URL('/auth/v1/otp',env('SUPABASE_URL'));
  url.searchParams.set('redirect_to',new URL(env('APP_ORIGIN')).origin+'/');
  const r=await fetch(url,{method:'POST',headers:{apikey:env('SUPABASE_ANON_KEY'),'Content-Type':'application/json'},body:JSON.stringify({email,create_user:true}),signal:AbortSignal.timeout(6500)});
  if(!r.ok)throw failure(r.status===429?429:503,'Não foi possível enviar o link agora. Tente novamente em instantes.');
  return res.json({sent:true});
});
