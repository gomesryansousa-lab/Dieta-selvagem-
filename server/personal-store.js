export function problem(status,message){return Object.assign(new Error(message),{status})}
export async function supa(path,opts={}){
 const key=process.env.SUPABASE_SERVICE_ROLE_KEY, url=process.env.SUPABASE_URL;
 if(!key||!url) throw problem(503,'O banco de dados ainda não foi configurado.');
 const response=await fetch(url.replace(/\/$/,'')+path,{...opts,headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json',...opts.headers},signal:AbortSignal.timeout(12000)});
 if(!response.ok)throw problem(503,'Não foi possível acessar seus registros agora.');
 const body=await response.text();
 return body?JSON.parse(body):null;
}
export const rpc=(name,args)=>supa('/rest/v1/rpc/'+name,{method:'POST',body:JSON.stringify(args)});
export const memberQuery=(id)=>'user_id=eq.'+encodeURIComponent(id);
export const rows=(table,filter)=>supa('/rest/v1/'+table+'?'+filter);
export function quota(user){
 const plus=user.plan==='plus'; const since=plus?user.plusStartedAt:'1970-01-01T00:00:00Z';
 const within=!plus||(since&&Date.now()<new Date(since).getTime()+30*86400000);
 return {limit:within?Number(plus?process.env.AI_PLUS_LIMIT||90:process.env.AI_ESSENTIAL_LIMIT||5):0,since:since||'1970-01-01T00:00:00Z'};
}
export async function history(id){
 return rows('mentor_exchanges',memberQuery(id)+'&select=id,conversation_id,question,answer,image_path,created_at&order=created_at.asc');
}
export function sendError(res,e){const status=Number(e.status||e.statusCode)||500;res.status(status).json({error:status===500?'Não foi possível concluir. Tente novamente.':e.message})}
export const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
