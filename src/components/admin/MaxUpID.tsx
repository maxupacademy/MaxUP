import React,{useState,useEffect} from 'react';
import {collection,doc,onSnapshot,writeBatch,setDoc} from 'firebase/firestore';
import {auth,db} from '../../lib/firebase';
import type {UserProfile} from '../../types';
import {useApp} from '../../context/AppContext';

export async function manageID(payload:object){
 const token=await auth.currentUser?.getIdToken(true);
 if(!token)throw Error('กรุณาเข้าสู่ระบบใหม่');
 const r=await fetch('/api/maxup-id',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(payload)});
 const result=await r.json();
 if(!r.ok||!result.ok)throw Error(result.error==='duplicate'?'ชื่อผู้ใช้นี้ถูกใช้แล้ว':result.error==='invalid'?'ใช้ชื่อภาษาอังกฤษ ตัวเลข หรือ . _ - จำนวน 3–50 ตัว และรหัสผ่าน 12–128 ตัว':'ทำรายการไม่สำเร็จ กรุณาตรวจสอบสิทธิ์ ('+(result.error||r.status)+')');
 return result.uid as string;
}
const subjects=Object.entries({math:'คณิตศาสตร์',physics:'ฟิสิกส์',chemistry:'เคมี',biology:'ชีววิทยา',earth:'วิทย์โลกฯ'}).flatMap(([key,label])=>['junior','senior'].map((lv,i)=>({key:key+'_'+lv,label:label+(i?' ม.ปลาย':' ม.ต้น')})));
const card='rounded-2xl border border-slate-200 bg-white p-4 text-sm text-slate-800';
const button='rounded-xl bg-[#103969] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-40';
export function CourseAccess(){
 const {courses}=useApp();
 const [map,setMap]=useState<Record<string,string[]>|null>(null),[msg,setMsg]=useState(''),[busy,setBusy]=useState(false);
 const [selected,setSelected]=useState(''),[draft,setDraft]=useState<string[]|null>(null);
 useEffect(()=>onSnapshot(doc(db,'settings','quizAccess'),snap=>setMap(snap.data()?.courses||{}),()=>setMsg('อ่านสิทธิ์ไม่ได้')),[]);
 const course=courses.find(c=>c.id===selected)||courses[0];
 const keys=draft??map?.[course?.id]??[];
 async function save(){
  if(!course||!map||!draft)return;
  setBusy(true);
  try{await setDoc(doc(db,'settings','quizAccess'),{courses:{[course.id]:draft}},{merge:true});setMsg('บันทึกสิทธิ์แล้ว');setDraft(null)}
  catch{setMsg('บันทึกไม่ได้ ลองใหม่อีกครั้ง')}finally{setBusy(false)}
 }
 return <details className={card}><summary className="cursor-pointer font-bold text-blue-950">MaxUp ID · กำหนดสิทธิ์ข้อสอบตามคอร์ส</summary>
 <p className="my-3 text-slate-600">นักเรียนใช้ได้เฉพาะวิชาของทุกคอร์สที่ลงทะเบียนไว้ หากไม่เลือกวิชา คอร์สนี้จะไม่ให้สิทธิ์ทำข้อสอบ</p>
 <select aria-label="คอร์สที่ต้องการตั้งสิทธิ์" disabled={busy} className="w-full rounded-xl border p-3" value={course?.id||''} onChange={e=>{setSelected(e.target.value);setDraft(null);setMsg('')}}>{courses.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select>
 <div className="grid grid-cols-2 gap-2 my-4 sm:grid-cols-4">{subjects.map(s=><label key={s.key} className={'p-2.5 rounded-xl border '+(keys.includes(s.key)?'bg-blue-50 text-blue-900 border-blue-300':'border-slate-200')}><input type="checkbox" disabled={!map||busy} checked={keys.includes(s.key)} onChange={e=>{setMsg('');setDraft(e.target.checked?[...keys,s.key]:keys.filter(k=>k!==s.key))}}/> {s.label}</label>)}</div>
 <button className={button} disabled={!draft||busy} onClick={save}>บันทึกสิทธิ์คอร์ส</button> <span role="status">{msg}</span></details>
}
export function StudentID({student:s}:{student:UserProfile}){
 const [open,setOpen]=useState(false),[rows,setRows]=useState<any[]|null>(null),[msg,setMsg]=useState(''),[busy,setBusy]=useState(false);
 const [reset,setReset]=useState(false);
 useEffect(()=>{
  if(!open)return;
  return onSnapshot(collection(db,'maxupAccounts',s.id,'events'),snapshot=>{
   const all=snapshot.docs.map(d=>({...d.data(),id:d.id} as Record<string,any>));
   const removed=new Set(all.filter(x=>x.kind==='remove').map(x=>x.target));
   setRows(all.filter(x=>x.kind==='exam'&&!removed.has(x.id)).sort((a,b)=>b.time-a.time));
  },()=>setMsg('อ่านประวัติไม่ได้'));
 },[open,s.id]);
 async function run(work:()=>Promise<unknown>,success:string){
  setBusy(true);setMsg('');
  try{await work();setMsg(success);setReset(false)}catch(e){setMsg(e instanceof Error?e.message:'ทำรายการไม่สำเร็จ')}finally{setBusy(false)}
 }
 const active=s.isActive!==false;
 function toggle(){
  if(!confirm((active?'ระงับ':'เปิด')+' MaxUp ID ของ '+s.username+' ทั้ง 3 เว็บ (Web, Quiz, Flashcard)?'))return;
  run(async()=>{const batch=writeBatch(db);batch.update(doc(db,'users',s.id),{isActive:!active});batch.update(doc(db,'maxupAccounts',s.id),{active:!active});await batch.commit()},'อัปเดตสถานะแล้ว');
 }
 return <div className="mt-3">
 <button className="w-full rounded-xl bg-blue-50 py-3 text-xs font-bold text-blue-950" onClick={()=>{setOpen(true);setMsg('')}}>MaxUp ID · คะแนนและบัญชี{active?'':' · ระงับอยู่'}</button>
 {open&&<dialog ref={el=>{if(el&&!el.open)el.showModal()}} onCancel={()=>{setOpen(false);setReset(false)}} className="m-auto w-[min(94vw,600px)] max-h-[88dvh] rounded-3xl p-5 text-left text-sm text-slate-800 backdrop:bg-slate-950/50">
 <button aria-label="ปิด" className="float-right p-2 text-xl" onClick={()=>{setOpen(false);setReset(false)}}>×</button>
 <p className="text-xs font-semibold text-blue-800">MAXUP ID · {s.username}</p><h2 className="text-xl font-bold my-2">{s.fullName}</h2>
 <div className="flex flex-wrap gap-2 my-4"><button className={button} onClick={()=>{setReset(!reset);setMsg('')}}>รีเซ็ตรหัสผ่าน</button><button className="border rounded-xl px-3 py-2" disabled={busy} onClick={toggle}>{active?'ระงับบัญชี':'เปิดบัญชี'}</button></div>
 {reset&&<form className="space-y-2 bg-slate-50 p-3 rounded-xl" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);if(f.get('password')!==f.get('confirm'))return setMsg('รหัสผ่านไม่ตรงกัน');run(()=>manageID({action:'reset',uid:s.id,password:f.get('password')}),'เปลี่ยนรหัสผ่านทั้ง 3 เว็บแล้ว')}}>
 {['password','confirm'].map((n,i)=><input key={n} className="w-full bg-white rounded-lg p-3 border" type="password" name={n} required minLength={12} maxLength={128} autoComplete="new-password" placeholder={i?'ยืนยันรหัสผ่าน':'รหัสใหม่อย่างน้อย 12 ตัวอักษร'}/>)}<button className={button} disabled={busy}>ยืนยันรีเซ็ต</button></form>}
 <p role="status" className="text-blue-800 my-2">{msg}</p>
 <h3 className="font-bold mt-5">ประวัติการสอบ {rows&&'· '+rows.length+' ครั้ง'}</h3>
 {!rows?'กำลังโหลด…':!rows.length?<p className="py-5">ยังไม่มีผลสอบ</p>:rows.map(r=><div className="flex justify-between gap-3 py-3 border-b border-slate-200" key={r.id}><div className="min-w-0 break-words">{String(r.title)}<p className="text-xs text-slate-500">{new Date(r.time).toLocaleString('th-TH')}</p></div><b className="shrink-0 text-blue-900">{r.score}/{r.total} · {Math.round(100*r.score/r.total)}%</b></div>)}
 </dialog>}</div>
}