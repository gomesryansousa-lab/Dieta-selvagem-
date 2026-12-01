import {readFile} from 'node:fs/promises';
import {admin,user,db,fail,setup,HttpError,uuid,https,productFields} from '../server/admin-data.js';
const codes=['guia','jornada','receitas','pos','vitalidade','elixires','treinamento','nutrientes'];
const allowedModule=id=>{if(!codes.includes(id)) throw new HttpError(400,'Módulo inválido.');return id;};
const bad=msg=>{throw new HttpError(400,msg);};
const int=(n,max)=>{if(n===null||n===undefined||n==='') return null;const v=Number(n);if(!Number.isInteger(v)||v<0||v>max) bad('Valor numérico fora do limite.');return v;};
async function getContent(id) {
 const [draft,published]=await Promise.all([
 db('ds_content_editions?id=eq.'+id+'&select=draft,updated_at'),
 db('ds_published_content?id=eq.'+id+'&select=content')
 ]);
 const catalog= draft.length ? null : JSON.parse(await readFile(new URL('../content/catalog.json',import.meta.url),'utf8'));
 return {doc:draft[0]?.draft||catalog?.[id]||{title:id,items:[]},revision:draft[0]?.updated_at||'',published:!!published[0]?.content?.items?.length};
}
export default async function handler(req,res) {
 setup(res);
 try {
  const action=String(req.query.action||'orders');
  if(action==='support'&&req.method==='POST'){
   const u=await user(req); const msg=String(req.body?.message||'').trim();
   if(msg.length<5||msg.length>2500) bad('Escreva de 5 a 2.500 caracteres.');
   const recent=await db('ds_support?select=id&user_id=eq.'+encodeURIComponent(u.id)+'&created_at=gte.'+encodeURIComponent(new Date(Date.now()-3600000).toISOString())+'&limit=4');
   if(recent.length>=4) throw new HttpError(429,'Aguarde para abrir outro chamado.');
   await db('ds_support','POST',{user_id:u.id,message:msg});return res.status(201).json({ok:true});
  }
  const u=await admin(req);
  if(req.method==='GET'){
   if(action==='content') return res.json(await getContent(allowedModule(req.query.id)));
   const offset=Math.min(Math.max(0,Number(req.query.offset)||0),10000000);
   if(!Number.isInteger(offset)) bad('Página inválida.');
   const suffix='&limit=50&offset='+offset;
   const lists={
    orders:'ds_orders?select=order_id,email,product_id,status,paid_at&order=paid_at.desc.nullslast'+suffix,
    offers:'ds_products?select=cakto_id,plan,modules,price_cents,checkout_url,ai_limit,ai_days&order=cakto_id.asc'+suffix,
    affiliates:'affiliate_products?select=id,'+productFields.join(',')+'&order=name.asc'+suffix,
    tickets:'ds_support?select=id,user_id,message,status,created_at&order=created_at.desc'+suffix,
    clicks:'rpc/ds_affiliate_totals',audit:'admin_audit_logs?select=created_at,actor,action,resource&order=id.desc'+suffix,
    metrics:'rpc/ds_usage_metrics'
   };
   if(!Object.hasOwn(lists,action)) bad('Consulta inválida.');
   return res.json({rows:await db(lists[action])});
  }
  if(req.method!=='POST') throw new HttpError(405,'Método indisponível.');
  const data=req.body||{}, actor={'x-ds-actor':u.id};
  if(action==='content'){
   const {doc,operation,revision}=data;const id=allowedModule(data.id);
   if(!['draft','publish','unpublish'].includes(operation)||typeof doc?.title!=='string'||!doc.title.trim()||!Array.isArray(doc.items)||doc.items.length>1000) bad('Conteúdo com formato inválido.');
   if(doc.items.some(i=>!i||typeof i.title!=='string'||!i.title.trim())) bad('Cada item precisa de um título.');
   if(operation==='publish'){
    if(data.reviewed!==true||!doc.items.length) bad('Confirme a revisão profissional antes de publicar.');
    doc.items=doc.items.map(i=>({...i,reviewStatus:'approved'}));
   }
   await db('rpc/ds_editorial_save','POST',{p_actor:u.id,p_id:id,p_doc:doc,p_action:operation,p_revision:revision||''});
  }else if(action==='affiliates'){
   const record={};
   for(const k of productFields) record[k]=['image','affiliate_url','alternative_url'].includes(k)?https(data[k]):k==='active'?data[k]===true:data[k]||null;
   for(const k of ['name','category','description']) record[k]=String(record[k]||'').trim();
   if(!record.name) bad('Informe o nome do produto.');
   if(record.active&&(record.affiliate_url||record.alternative_url)&&(!record.verified_at||record.verified_at>new Date().toISOString().slice(0,10))) bad('Verifique o link e informe a data antes de ativar o produto.');
   if(data.id) await db('affiliate_products?id=eq.'+uuid(data.id),'PATCH',record,actor);
   else await db('affiliate_products','POST',record,actor);
  }else if(action==='offers'){
   if(!/^[\w.-]{1,120}$/.test(data.cakto_id)||![null,'essencial','plus'].includes(data.plan)||!Array.isArray(data.modules)||data.modules.some(m=>!codes.includes(m))) bad('Confira o identificador da Cakto, o plano e as permissões.');
   const record={cakto_id:data.cakto_id,plan:data.plan,modules:[...new Set(data.modules)],price_cents:int(data.price_cents,100000000),checkout_url:https(data.checkout_url),ai_limit:int(data.ai_limit,10000),ai_days:int(data.ai_days,3650)};
   await db('ds_products?on_conflict=cakto_id','POST',record,{...actor,Prefer:'resolution=merge-duplicates'});
  }else if(action==='tickets'){
   if(!['aberto','em andamento','resolvido'].includes(data.status)) bad('Situação inválida.');
   await db('ds_support?id=eq.'+uuid(data.id),'PATCH',{status:data.status},actor);
  }else bad('Alteração inválida.');
  return res.json({ok:true});
 } catch(e){return fail(res,e);}
}
