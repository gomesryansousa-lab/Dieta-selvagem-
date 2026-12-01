import {endpoint,env} from '../server/gate.js';
export default endpoint(['GET'],async(_req,res)=>res.json({supabaseUrl:env('SUPABASE_URL'),supabaseAnonKey:env('SUPABASE_ANON_KEY')}));
