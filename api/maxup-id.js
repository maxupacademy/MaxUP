import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
const cfg=JSON.parse(readFileSync(process.cwd()+'/firebase-applet-config.json','utf8'));
const project=cfg.projectId;
const base='https://identitytoolkit.googleapis.com/v1';
const docs='projects/'+project+'/databases/'+cfg.firestoreDatabaseId+'/documents';
const audience='//iam.googleapis.com/projects/43677193263/locations/global/workloadIdentityPools/maxup-web-prod/providers/vercel';
function fail(status,code){throw Object.assign(Error(code),{status,code})}
async function request(url,token,data,stage){
  const r=await fetch(url,{method:data?'POST':'GET',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:data?JSON.stringify(data):undefined,signal:AbortSignal.timeout(9000)});
  const json=await r.json();
  if(!r.ok){
    if(json?.error?.message==='EMAIL_EXISTS')fail(409,'duplicate');
    if(stage==='session')fail(403,'denied');
    fail(502,stage+'-'+r.status);
  }
  return json;
}
async function authorize(jwt){
  if(!jwt||jwt.length>8192)fail(401,'session');
  const check=await request(base+'/accounts:lookup?key='+cfg.apiKey,null,{idToken:jwt},'session');
  const user=check.users?.[0],claims=JSON.parse(Buffer.from(jwt.split('.')[1],'base64url'));
  if(!user||user.disabled||claims.sub!==user.localId||claims.aud!==project||claims.admin!==true||claims.maxup!==true||claims.auth_time<Number(user.validSince||0))fail(403,'denied');
  const firestore=(path,data)=>request('https://firestore.googleapis.com/v1/'+docs+path,jwt,data,'profile');
  if(!(await firestore('/maxupAccounts/'+encodeURIComponent(user.localId))).fields?.active?.booleanValue)fail(403,'denied');
  return firestore;
}
async function federation(req){
  const token=process.env.VERCEL_OIDC_TOKEN||req.headers['x-vercel-oidc-token'];
  if(process.env.VERCEL_ENV!=='production'||!token)fail(503,'production');
  const result=await request('https://sts.googleapis.com/v1/token',null,{audience,grantType:'urn:ietf:params:oauth:grant-type:token-exchange',requestedTokenType:'urn:ietf:params:oauth:token-type:access_token',scope:'https://www.googleapis.com/auth/cloud-platform',subjectTokenType:'urn:ietf:params:oauth:token-type:jwt',subjectToken:token},'federation');
  if(!result.access_token)fail(503,'federation');
  return (action,data)=>request(base+'/projects/'+project+'/accounts'+action,result.access_token,data,'auth'+action);
}
export default async function handler(req,res){
 res.setHeader('Cache-Control','private, no-store');
 try{
  if(req.method!=='POST')fail(405,'method');
  if(!req.headers['content-type']?.startsWith('application/json'))fail(415,'json');
  const firestore=await authorize(req.headers.authorization?.match(/^Bearer (.+)$/)?.[1]);
  const {action,uid,password,profile}=req.body||{};
  if(action==='syllabus'){
    const {operation,kind,id,version,name,topic,sub,track,level}=req.body;
    if(!['read','add','rename','archive','restore'].includes(operation))fail(400,'invalid');
    const config=await firestore('/privateIntegrations/syllabus');
    const key=config.fields?.key?.stringValue;
    if(!key)fail(503,'configuration');
    const response=await fetch('https://script.google.com/macros/s/AKfycbwoRsqKHR7THL6Vujhm465Ut4vbE_d5ZtguLTfvx84RusyCqwu1k-sSt2xOqQdbI25X/exec',{
      method:'POST',signal:AbortSignal.timeout(25000),
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({action:operation,kind,id,version,name,topic,sub,track,level,key})
    });
    if(!response.ok||!response.headers.get('content-type')?.includes('application/json'))fail(502,'sheet');
    const result=await response.json();
    if(result.error)fail(409,result.error);
    return res.json({rows:result.rows,version:result.version});
  }
  if(!['create','reset'].includes(action)||typeof password!=='string'||password.trim().length<12||password.length>128)fail(400,'invalid');
  if(action==='reset'){
    if(typeof uid!=='string'||!/^[-a-zA-Z0-9_]{1,128}$/.test(uid))fail(400,'invalid');
    const doc=(await firestore('/users/'+uid)).fields;
    if(doc?.role?.stringValue!=='student'||doc.id?.stringValue!==uid)fail(403,'denied');
    const accounts=await federation(req);
    const target=(await accounts(':lookup',{localId:[uid]})).users?.[0];
    const claims=JSON.parse(target?.customAttributes||'{}');
    if(target?.localId!==uid||claims.maxup!==true||claims.admin!==false||target.email!==doc.username?.stringValue?.toLowerCase()+'@id.maxup.invalid')fail(403,'denied');
    await accounts(':update',{localId:uid,password});
    return res.json({ok:true});
  }
  const username=profile?.username?.trim().toLowerCase();
  if(!/^[a-z0-9][a-z0-9_.-]{2,49}$/.test(username||'')||!profile.fullName?.trim()||!profile.nickname?.trim())fail(400,'invalid');
  const courses=profile.enrolledCourseIds;
  if(!Array.isArray(courses)||courses.length>50||courses.some(x=>typeof x!=='string'||!x||x.length>128))fail(400,'invalid');
  const localId='student_'+randomUUID();
  const fields={};
  for(const [k,v] of Object.entries({id:localId,role:'student',username,createdAt:new Date().toISOString(),...Object.fromEntries(['fullName','nickname','grade','school','targetExam','targetFaculty'].map(k=>[k,String(profile[k]||'').trim().slice(0,160)]))}))fields[k]={stringValue:v};
  fields.enrolledCourseIds={arrayValue:{values:courses.map(stringValue=>({stringValue}))}};
  fields.isActive=fields.maxupID={booleanValue:true};
  const accounts=await federation(req);
  const created=await accounts('',{localId,email:username+'@id.maxup.invalid',password,disabled:true});
  if(created.localId!==localId)fail(502,'identity');
  await accounts(':update',{localId,customAttributes:JSON.stringify({maxup:true,admin:false})});
  await firestore(':commit',{writes:[['users',fields],['maxupAccounts',{active:{booleanValue:true},createdAt:{timestampValue:new Date().toISOString()}}]].map(([type,data])=>({update:{name:docs+'/'+type+'/'+localId,fields:data},currentDocument:{exists:false}}))});
  await accounts(':update',{localId,disableUser:false});
  return res.json({ok:true,uid:localId});
 }catch(err){return res.status(err.status||500).json({error:err.status?err.code:'server'})}
}
