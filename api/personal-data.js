import {requirePrivate} from '../server/private-access.js';
import {supa,rows,history,quota,problem,memberQuery,sendError} from '../server/personal-store.js';
const text=(s,max)=>typeof s==='string'&&s.length<=max;
function check(kind,key,v){
 if(!text(key,120)||!key||!v||typeof v!=='object')return false;
 switch(kind){
 case 'water':return Number.isInteger(v.ml)&&v.ml>0&&v.ml<=5000&&/^\d{4}-\d{2}-\d{2}$/.test(v.date);
 case 'goal':return key==='water'&&Number.isInteger(v.ml)&&v.ml>0&&v.ml<=10000;
 case 'profile':return key==='me'&&text(v.name,80)&&text(v.objective,120)&&text(v.availability||'',120);
 case 'complete':return /^(day:([1-9]|[12][0-9]|30)|lesson:[\w:-]{1,75})$/.test(key)&&typeof v.skipped==='boolean';
 case 'favorite':return text(v.title,160);
 case 'shopping':return text(v.name,120)&&v.name.trim()&&text(v.amount,80)&&typeof v.checked==='boolean'&&text(v.group||'',80);
 case 'note':return text(v.text,2000);
 default:return false;
 }
}
export default async function handler(req,res){
 res.setHeader('Cache-Control','private, no-store');
 try{
 const user=await requirePrivate(req), filter=memberQuery(user.userId);
 if(req.method==='GET'){
 const config=quota(user);
 const [entries,exchanges,usage]=await Promise.all([rows('habit_entries',filter+'&select=kind,key,value,created_at&order=created_at.asc'),history(user.userId),rows('ai_usage',filter+'&state=eq.succeeded&created_at=gte.'+encodeURIComponent(config.since)+'&select=id')]);
 return res.json({entries,exchanges:exchanges.map(({image_path,...exchange})=>({...exchange,hasPhoto:Boolean(image_path)})),remaining:Math.max(0,config.limit-usage.length),plan:user.plan});
 }
 if(req.method!=='POST')throw problem(405,'Método inválido.');
 const {action,kind,key,value,id}=req.body||{};
 if(action==='photo'){
 const exchanges=await history(user.userId),item=exchanges.find(x=>x.id===id);
 if(!item?.image_path)throw problem(404,'Fotografia indisponível.');
 const result=await supa('/storage/v1/object/sign/meal-photos/'+item.image_path,{method:'POST',body:JSON.stringify({expiresIn:60})});
 return res.json({url:process.env.SUPABASE_URL+'/storage/v1'+result.signedURL});
 }
 if(action==='erase'){
 if(req.body.confirm!=='APAGAR')throw problem(400,'Confirme a exclusão.');
 const exchanges=await history(user.userId),paths=exchanges.map(x=>x.image_path).filter(Boolean);
 if(paths.length)await supa('/storage/v1/object/meal-photos',{method:'DELETE',body:JSON.stringify({prefixes:paths})});
 await supa('/rest/v1/mentor_exchanges?'+filter,{method:'DELETE'});
 await supa('/rest/v1/habit_entries?'+filter,{method:'DELETE'});
 return res.json({ok:true});
 }
 if(!['remove','save'].includes(action)||!text(key,120)||!['water','goal','profile','complete','favorite','shopping','note'].includes(kind))throw problem(400,'Registro inválido.');
 if(action==='remove')await supa('/rest/v1/habit_entries?'+filter+'&kind=eq.'+encodeURIComponent(kind)+'&key=eq.'+encodeURIComponent(key),{method:'DELETE'});
 else{
 if(JSON.stringify(value||{}).length>6000||!check(kind,key,value))throw problem(400,'Confira os campos do registro.');
 await supa('/rest/v1/habit_entries?on_conflict=user_id,kind,key',{method:'POST',headers:{Prefer:'resolution=merge-duplicates'},body:JSON.stringify({user_id:user.userId,kind,key,value})});
 }
 res.json({ok:true});
 }catch(e){sendError(res,e)}
}
