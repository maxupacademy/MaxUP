export default function handler(req,res){
  res.setHeader('Cache-Control','no-store');
  const token=process.env.VERCEL_OIDC_TOKEN||req.headers['x-vercel-oidc-token'];
  if(!token||process.env.VERCEL_ENV!=='production')return res.status(503).json({ready:false});
  const {iss,aud,sub,project_id,owner_id}=JSON.parse(Buffer.from(token.split('.')[1],'base64url'));
  return res.json({iss,aud,sub,project_id,owner_id});
}
