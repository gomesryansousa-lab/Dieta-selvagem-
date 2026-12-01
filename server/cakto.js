import {createHmac,timingSafeEqual} from 'node:crypto';
import {failure,normalize,validEmail} from './gate.js';
export function verifyCakto(raw,timestamp,signature,secret,now=Date.now()) {
  if(!/^\d{10,11}$/.test(timestamp||'')||Math.abs(now/1000-Number(timestamp))>300)return false;
  const expected=createHmac('sha256',secret).update(timestamp+'.').update(raw).digest();
  return String(signature||'').split(',').some(value=>{
    const match=/^v1=([a-f\d]{64})$/i.exec(value.trim());
    return !!match && timingSafeEqual(Buffer.from(match[1],'hex'),expected);
  });
}
export function eventRows(payload) {
  const event=payload?.event;
  const approved=['purchase_approved','subscription_renewed'].includes(event);
  const revoked=['refund','chargeback','subscription_canceled','purchase_canceled','purchase_cancelled'].includes(event);
  if(!approved&&!revoked)return [];
  const orders=Array.isArray(payload.data)?payload.data:[payload.data];
  if(orders.length===0||orders.length>100)throw failure(400,'Lista de pedidos inválida.');
  return orders.flatMap(o=>{
    const email=normalize(o?.customer?.email);
    if(!o?.id||!validEmail(email)||!o?.product?.id)throw failure(400,'Pedido incompleto.');
    // Na versão agrupada, um item pode ainda estar pendente de pagamento.
    if(approved && o.status!=='paid')return [];
    if(revoked && orders.length>1 && o.status==='paid' && event!=='subscription_canceled')return [];
    const paidAt=o.paidAt||o.createdAt;
    if(approved&&!Number.isFinite(Date.parse(paidAt)))throw failure(400,'Data do pagamento ausente.');
    return [{order_id:String(o.id),ref_id:o.refId||null,parent_id:o.parent_order||null,subscription_id:o.subscription?.id?String(o.subscription.id):null,email,
      offer_id:o.offer?.id?String(o.offer.id):null,product_id:String(o.product.id),status:approved?'approved':'revoked',paid_at:paidAt||null}];
  });
}
