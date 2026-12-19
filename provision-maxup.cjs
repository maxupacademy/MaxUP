// Run only on a trusted admin workstation with Application Default Credentials.
// Never read a password or choose privileges from the legacy users document.
const {createRequire}=require('node:module');
const ops=createRequire(require('node:path').resolve(__dirname,'node_modules/maxup-ops/package.json'));
const {initializeApp,applicationDefault}=ops('firebase-admin/app');
const {getAuth}=ops('firebase-admin/auth');
const {getFirestore,FieldValue}=ops('firebase-admin/firestore');
const config=require('./firebase-applet-config.json');
const [uid,alias,role]=process.argv.slice(2);
async function main(){
  const username=alias?.normalize('NFKC').trim().toLowerCase();
  if(!/^[A-Za-z0-9_-]{1,128}$/.test(uid||'')||!/^[a-z0-9][a-z0-9_.-]{2,49}$/.test(username||'')||!['student','admin'].includes(role))
    throw Error('Usage: node provision-maxup.cjs <verified-profile-id> <verified-username> <student|admin>');
  const password=process.env.MAXUP_NEW_PASSWORD;
  delete process.env.MAXUP_NEW_PASSWORD;
  if(!password||password.length<14)throw Error('Provide a fresh, unique MAXUP_NEW_PASSWORD of 14+ characters via a password manager.');
  const app=initializeApp({credential:applicationDefault(),projectId:config.projectId});
  const store=getFirestore(app,config.firestoreDatabaseId),auth=getAuth(app);
  const ref=store.doc('users/'+uid),account=store.doc('maxupAccounts/'+uid);
  const snap=await ref.get(),user=snap.data();
  if(!user||user.isActive===false||user.role!==role||user.id!==uid||user.username?.normalize('NFKC').toLowerCase()!==username)
    throw Error('Verify profile ID, username, role and status before provisioning.');
  if((await account.get()).exists)throw Error('Already provisioned');
  const email=username+'@id.maxup.invalid';
  await auth.createUser({uid,email,password,disabled:true,displayName:username});
  await auth.setCustomUserClaims(uid,{maxup:true,admin:role==='admin'});
  const batch=store.batch();
  batch.create(account,{active:true,createdAt:FieldValue.serverTimestamp()});
  batch.update(ref,{password:FieldValue.delete(),maxupID:true},{lastUpdateTime:snap.updateTime});
  await batch.commit();
  await auth.updateUser(uid,{disabled:false});
  console.log('MaxUp ID enabled for verified profile');
}
main().catch(err=>{console.error(err.code||err.message);process.exitCode=1});
