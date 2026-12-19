import { EmailAuthProvider, reauthenticateWithCredential, updatePassword, browserSessionPersistence, getIdTokenResult, setPersistence, signInWithEmailAndPassword, signOut, type User } from 'firebase/auth';
import { collection, doc, getDocFromServer, onSnapshot, setDoc, type DocumentData } from 'firebase/firestore';
import {auth, db} from './firebase';

// Usernames are aliases only. The Firebase UID is the stable, case-sensitive account key.
export function loginAlias(input:string) {
  const name=input.normalize('NFKC').trim().toLowerCase();
  if(!name || name.length>100)throw Error('invalid-id');
  return name.includes('@') ? name : name+'@id.maxup.invalid';
}
async function profile(user:User){
  const token=await getIdTokenResult(user);
  if(token.claims.maxup !== true) throw Error('not-provisioned');
  const account=await getDocFromServer(doc(db,'maxupAccounts',user.uid));
  if(account.data()?.active!==true)throw Error('inactive');
  return {uid:user.uid, displayName:user.displayName || user.email?.split('@')[0] || 'MaxUp',
    admin:token.claims.admin===true};
}
export async function login(name:string,password:string){
  await setPersistence(auth,browserSessionPersistence);
  const result=await signInWithEmailAndPassword(auth,loginAlias(name),password);
  try{return await profile(result.user)}catch(e){await signOut(auth);throw e}
}
export async function restore(){
  await auth.authStateReady();
  if(!auth.currentUser)return null;
  return profile(auth.currentUser);
}
export const logout=()=>signOut(auth);
function events(uid:string){
  if(!uid || auth.currentUser?.uid!==uid)throw Error('wrong-session');
  return collection(db,'maxupAccounts',uid,'events');
}
export function watch(uid:string,receive:(rows:DocumentData[])=>void,fail:(err:Error)=>void){
  return onSnapshot(events(uid),{includeMetadataChanges:true},snap=>{
    if(!snap.metadata.fromCache && !snap.metadata.hasPendingWrites)
      receive(snap.docs.map(e=>({...e.data(),eventId:e.id})));
  },fail);
}
export function put(uid:string,id:string,data:DocumentData){
  return setDoc(doc(events(uid),id),data);
}

// Unlisted paper manifests contain ordered question IDs only, never scores or user information.
export async function publishPaper(ids:string[]){
  if(!auth.currentUser || !(await profile(auth.currentUser)).admin) throw Error('not-admin');
  const key=crypto.randomUUID();
  await setDoc(doc(db,'maxupPapers',key),{ids,active:true});
  return key;
}
export async function readPaper(key:string):Promise<string[]>{
  if(!/^[a-f0-9-]{36}$/.test(key))throw Error('invalid-link');
  const snap=await getDocFromServer(doc(db,'maxupPapers',key));
  const ids=snap.data()?.ids;
  if(!Array.isArray(ids)||!ids.every(id=>typeof id==='string')) throw Error('invalid-paper');
  return ids;
}

export async function changePassword(current:string,next:string){
  const user=auth.currentUser;
  if(!user?.email||!current||next.length<12||current===next)throw Error('password');
  await reauthenticateWithCredential(user,EmailAuthProvider.credential(user.email,current));
  await updatePassword(user,next);
}

export async function access(uid:string){
  if(auth.currentUser?.uid!==uid)throw Error('session');
  const refs=[doc(db,'users',uid),doc(db,'settings','quizAccess'),doc(db,'maxupAccounts',uid)];
  const [user,policy,account]=await Promise.all(refs.map(ref=>getDocFromServer(ref)));
  const profile=user.data();
  if(!profile||profile.isActive===false||!account.data()?.active)throw Error('inactive');
  const map=policy.data()?.courses??{};
  const enrolled=Array.isArray(profile.enrolledCourseIds)?profile.enrolledCourseIds:[];
  const subjects=[...new Set(enrolled.flatMap((id:string)=>Array.isArray(map[id])?map[id]:[]))];
  return {subjects,monitor:(changed:()=>void)=>{
    const key=(v:any,i:number)=>JSON.stringify(i===0?[v?.isActive,v?.enrolledCourseIds]:i===1?v?.courses:v?.active);
    const values=[user,policy,account].map((s,i)=>key(s.data(),i));
    const stops=refs.map((ref,i)=>onSnapshot(ref,s=>{
      if(!s.metadata.fromCache && key(s.data(),i)!==values[i])changed();
    },changed));
    return ()=>stops.forEach(stop=>stop());
  }};
}

// Used only for same-origin, authenticated question requests on Cloudflare.
export async function bankToken(){
  if(!auth.currentUser)throw Error('session');
  return auth.currentUser.getIdToken();
}
