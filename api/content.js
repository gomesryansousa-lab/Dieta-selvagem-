import {db,endpoint,failure,session} from '../server/gate.js';
import {readFile} from 'node:fs/promises';
let fallback;
export default endpoint(['GET'],async(req,res)=>{
  const {modules}=await session(req);
  const id=req.query?.id||new URL(req.url,'https://local').searchParams.get('id');
  if(typeof id!=='string'||!modules.includes(id))throw failure(403,'Este módulo não faz parte do seu acesso.');
  const rows=await db('ds_published_content?select=content&id=eq.'+encodeURIComponent(id));
  if(rows.length)return res.json({id,content:rows[0].content});
  fallback ||= await readFile(new URL('../content/catalog.json',import.meta.url),'utf8').then(JSON.parse);
  if(!Object.hasOwn(fallback,id))throw failure(404,'Conteúdo indisponível.');
  const {title,items}=fallback[id];
  return res.json({id,content:{title,items:items.filter(item=>item.reviewStatus==='approved')}});
});
