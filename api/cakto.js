import {verifyCakto,eventRows} from '../server/cakto.js';
import {env,rpc,failure} from '../server/gate.js';
export default {
  async fetch(request) {
    if(request.method!=='POST')return new Response(null,{status:405,headers:{Allow:'POST'}});
    try {
      if(Number(request.headers.get('content-length'))>500000)throw failure(413,'Evento muito grande.');
      const raw=Buffer.from(await request.arrayBuffer());
      if(raw.length>500000)throw failure(413,'Evento muito grande.');
      if(!verifyCakto(raw,request.headers.get('x-cakto-timestamp'),request.headers.get('x-cakto-signature'),env('CAKTO_WEBHOOK_SECRET')))throw failure(401,'Assinatura inválida.');
      let payload;
      try{payload=JSON.parse(raw.toString('utf8'));}catch{throw failure(400,'JSON inválido.');}
      const rows=eventRows(payload);
      if(rows.length)await rpc('ds_process_event',{p_event:payload.event,p_rows:rows});
      return Response.json({received:true},{headers:{'Cache-Control':'no-store'}});
    } catch(e) {
      return Response.json({error:e.status?e.message:'Falha temporária.'},{status:e.status||503,headers:{'Cache-Control':'no-store'}});
    }
  }
};
