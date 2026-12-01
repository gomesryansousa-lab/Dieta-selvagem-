import {body,clientIp,endpoint,entitlements,failure,issue,noAccess,normalize,publicAccess,rate,sameOrigin,session,signOut,validEmail} from '../server/gate.js';
export default endpoint(['GET','POST','DELETE'],async(req,res)=>{
  if(req.method==='GET')return res.json(publicAccess(await session(req)));
  sameOrigin(req);
  if(req.method==='DELETE'){await signOut(req,res);return res.status(204).end();}
  await rate('lookup-ip',clientIp(req),12,600);
  await rate('lookup-total','total',600,60);
  const email=normalize(body(req).email);
  if(!validEmail(email))throw failure(400,noAccess);
  await rate('lookup-email',email,12,600);
  const permissions=await entitlements(email);
  await issue(email,res);
  return res.json(publicAccess(permissions));
});
