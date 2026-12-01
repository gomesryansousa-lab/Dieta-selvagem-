import {db,setup,fail,HttpError,https,uuid} from '../server/admin-data.js';
export default async function handler(req,res) {
  setup(res);
  try {
    if(req.method!=='GET') throw new HttpError(405,'Método indisponível.');
    if(req.query.id){
      const destination=await db('rpc/ds_affiliate_click','POST',{p_id:uuid(req.query.id)});
      if(!destination) throw new HttpError(404,'Link indisponível no momento.');
      res.setHeader('Location',https(destination));
      return res.status(302).end();
    }
    const list=await db('affiliate_products?active=is.true&select=id,name,category,description,image,packaging,seller,platform,safety_notes,affiliate_url,alternative_url,verified_at&order=name.asc');
    const today=new Date().toISOString().slice(0,10);
    return res.json({products:list.map(({affiliate_url,alternative_url,verified_at,...p})=>({...p,available:!!(verified_at&&verified_at<=today&&(affiliate_url||alternative_url))}))});
  } catch(e){return fail(res,e);}
}
