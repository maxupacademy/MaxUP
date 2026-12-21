import React,{useEffect,useState} from 'react';
import {inferSubtopicHierarchy,publishSyllabus,requestSheet,tracks,uniqueRows,type Sheet} from '../../lib/syllabus';
import {MathText} from '../ui/MathText';
import {useApp} from '../../context/AppContext';

type Kind='course'|'topic'|'sub';
type Edit={operation:'add'|'rename',kind:Kind,id:string,name:string};
const labels={course:'คอร์ส',topic:'บทเรียน',sub:'หัวข้อย่อย'};
const button='rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-blue-900 hover:bg-blue-50 disabled:opacity-50';
const primary='rounded-xl bg-[#103d7a] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50';
const field='block w-full rounded-lg border border-slate-300 bg-white p-2 mt-1';
const levelIndent:Record<number,string>={
  1:'ml-0',
  2:'ml-5 pl-3 border-l-2 border-blue-200',
  3:'ml-10 pl-3 border-l-2 border-amber-200',
  4:'ml-14 pl-3 border-l-2 border-slate-300',
};
const levelBadge:Record<number,string>={
  1:'bg-blue-50 text-blue-900 border-blue-200',
  2:'bg-amber-50 text-amber-900 border-amber-200',
  3:'bg-slate-100 text-slate-700 border-slate-300',
  4:'bg-slate-100 text-slate-600 border-slate-200',
};

export function SyllabusStudio({back,initialCourseId}:{back:()=>void;initialCourseId?:string}){
  const {courses:webCourses}=useApp();
  const [sheet,setSheet]=useState<Sheet>();
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const [course,setCourse]=useState(initialCourseId||'');
  const [edit,setEdit]=useState<Edit>();
  const [archive,setArchive]=useState(false);
  const [search,setSearch]=useState('');
  const [autoPublish,setAutoPublish]=useState(true);
  const rows=sheet?.rows||[];
  const courses=uniqueRows(rows.filter(r=>!r[12]),3);
  const active=courses.find(r=>r[3]===course)||courses[0];
  const activeWebCourse=active?webCourses.find(c=>c.id===active[3]):undefined;
  const isSynced=Boolean(sheet?.version&&activeWebCourse?.syllabusVersion===sheet.version);
  const parts=rows.filter(r=>r[3]===active?.[3]&&!r[12]);
  const topics=uniqueRows(parts,6).sort((a,b)=>+a[5]-+b[5]);
  async function run(operation:string,params:Record<string,string>={}){
    if(busy)return;
    setBusy(true);
    setMessage('');
    try{
      if(operation==='publish'&&sheet){
        await publishSyllabus(sheet);
        setMessage('เผยแพร่หลักสูตรใน MaxUP Web แล้ว');
      }else{
        const next=await requestSheet(operation,{...params,version:sheet?.version||''});
        setSheet(next);
        if(operation==='add')setCourse(next.rows.at(-1)![3]);
        setEdit(undefined);
        setSearch('');
        if(operation!=='read'&&autoPublish){
          await publishSyllabus(next);
          setMessage('บันทึกลง Google Sheet และซิงค์ไปยัง MaxUP Web เรียบร้อยแล้ว');
        }else{
          setMessage(operation==='read'?'โหลดข้อมูลจากชีตแล้ว':'บันทึกในชีตแล้ว กดเผยแพร่เพื่ออัปเดตหน้าเรียน');
        }
      }
    }catch(error){setMessage(error instanceof Error?error.message:'ทำรายการไม่สำเร็จ กรุณาโหลดใหม่')}
    finally{setBusy(false)}
  }
  useEffect(()=>{void run('read')},[]);
  function add(kind:Kind,id=''){
    setArchive(false);
    setEdit({kind,id,name:'',operation:'add'});
  }
  function actions(kind:Kind,row:string[],index:number){
    const id=row[index],name=row[index+1];
    return <div className="flex gap-3 text-xs shrink-0">
      <button type="button" className="text-blue-800 cursor-pointer hover:underline" onClick={()=>setEdit({operation:'rename',id,kind,name})}>เปลี่ยนชื่อ</button>
      <button type="button" className="text-amber-900 cursor-pointer hover:underline" onClick={()=>{
        if(confirm('เก็บ '+name+' และรายการภายในเข้าคลังหรือไม่'))void run('archive',{kind,id});
      }}>เก็บเข้าคลัง</button>
    </div>;
  }
  return <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 space-y-5 leading-7 text-slate-800">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><button disabled={busy} onClick={back} className="text-sm text-blue-800 cursor-pointer hover:underline">← กลับหน้าบทเรียน</button>
        <div className="flex flex-wrap items-center gap-2 mt-1">
          <h2 className="font-bold text-xl">Content Studio · หลักสูตร</h2>
          {sheet&&active&&(
            <span className={`text-xs font-medium px-2.5 py-0.5 rounded-full border ${
              isSynced
                ?'bg-emerald-50 text-emerald-700 border-emerald-200'
                :'bg-amber-50 text-amber-800 border-amber-200'
            }`}>
              {isSynced?'ซิงค์ตรงกับ MaxUP Web แล้ว':'ยังไม่ได้เผยแพร่ขึ้น MaxUP Web'}
            </span>
          )}
        </div>
      </div>
      <div className="flex gap-2 flex-wrap">
        <button className={button} disabled={busy||!!edit} onClick={()=>run('read')}>โหลดจากชีต</button>
        <button className={primary} disabled={busy||!!edit||!sheet} onClick={()=>{
          if(confirm('เผยแพร่หลักสูตรจากชีตไปยัง MaxUP Web ทั้งหมดหรือไม่'))void run('publish');
        }}>เผยแพร่หลักสูตร</button>
      </div>
    </div>
    <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
      <input type="checkbox" checked={autoPublish} onChange={e=>setAutoPublish(e.target.checked)} className="rounded border-slate-300"/>
      <span>เผยแพร่ไป MaxUP Web อัตโนมัติหลังบันทึก</span>
    </label>
    <p role="status" className="rounded-xl bg-blue-50 p-3 text-sm text-blue-900">{busy?'กำลังเชื่อมต่อ…':message}</p>
    {sheet&&<fieldset disabled={busy} className="space-y-4 min-w-0">
      {edit?<form className="grid gap-4 max-w-xl" onSubmit={e=>{
        e.preventDefault();
        const values=Object.fromEntries(new FormData(e.currentTarget)) as Record<string,string>;
        void run(edit.operation,{kind:edit.kind,id:edit.id,...values});
      }}>
        <h3 className="font-bold">{edit.operation==='add'?'เพิ่ม':'เปลี่ยนชื่อ'}{labels[edit.kind]}</h3>
        {edit.operation==='add'&&edit.kind==='course'&&<>
          <label>วิชา<select className={field} name="track">{tracks.map(track=><option key={track}>{track}</option>)}</select></label>
          <label>ระดับ<select className={field} name="level"><option>ม.ต้น</option><option>ม.ปลาย</option></select></label></>}
        {(edit.operation==='rename'||edit.kind==='course')&&<label>ชื่อ{labels[edit.kind]}<input className={field} required name="name" defaultValue={edit.name}/></label>}
        {edit.operation==='add'&&<>
          {edit.kind!=='sub'&&<label>ชื่อบทเรียน<input className={field} required name="topic"/></label>}
          <label>ชื่อหัวข้อย่อย<input className={field} required name="sub"/></label></>}
        <div className="flex gap-2"><button className={primary}>บันทึกลง Google Sheet</button>
          <button className={button} type="button" onClick={()=>setEdit(undefined)}>ยกเลิก</button></div>
      </form>:<>
        <div className="flex flex-wrap gap-2">
          <button className={button} onClick={()=>add('course')}>＋ สร้างคอร์ส</button>
          <button className={button} onClick={()=>setArchive(!archive)}>{archive?'กลับหลักสูตร':'คลังเก็บ'}</button>
        </div>
        {archive?<div>{!rows.some(r=>r[12])&&'คลังเก็บว่าง'}
          {uniqueRows(rows.filter(r=>r[12]),12).map(r=>{
            const id=r[12],index=[3,6,8].find(i=>r[i]===id);
            if(!index)return null;
            return <div className="flex flex-wrap justify-between gap-2 py-3 border-b border-slate-100" key={id}>
              <span><MathText text={r[index+1]}/></span>
              <button className={button} onClick={()=>run('restore',{kind:index===3?'course':index===6?'topic':'sub',id})}>กู้คืน</button></div>
          })}</div>:active&&<>
          <select className={field} aria-label="คอร์ส" value={active[3]} onChange={e=>{setCourse(e.target.value);setSearch('')}}>
            {courses.map(r=><option key={r[3]} value={r[3]}>{r[4]}</option>)}</select>
          <div className="flex flex-wrap justify-between gap-2"><span>{topics.length} บท · {parts.length} หัวข้อย่อย</span>{actions('course',active,3)}</div>
          <button className={button} onClick={()=>add('topic',active[3])}>＋ เพิ่มบทเรียน</button>
          <input className={field} type="search" placeholder="ค้นหาบทเรียนหรือหัวข้อย่อย" value={search} onChange={e=>setSearch(e.target.value)}/>
          {topics.map(t=>{
            const topicParts=parts.filter(r=>r[6]===t[6]);
            const existingTopic=activeWebCourse?.topics?.find(wt=>wt.id===t[6]);
            const hierarchy=inferSubtopicHierarchy(topicParts,existingTopic?.subtopics);
            const subs=topicParts.filter(r=>(r[7]+r[9]).toLowerCase().includes(search.trim().toLowerCase()));
            if(!subs.length)return null;
            return <details key={t[6]} open={search?true:undefined} className="rounded-xl border border-slate-200 p-4">
              <summary className="cursor-pointer font-semibold text-blue-950"><MathText text={t[7]}/> ({subs.length})</summary>
              <div className="flex justify-between flex-wrap gap-3 my-3">{actions('topic',t,6)}
                <button className={button} onClick={()=>add('sub',t[6])}>＋ หัวข้อย่อย</button></div>
              <div className="space-y-1">
                {subs.map(r=>{
                  const level=hierarchy.get(r[8])?.level||1;
                  return <div key={r[8]} className={`flex flex-wrap items-start justify-between gap-3 py-2.5 border-t border-slate-100 text-sm leading-6 ${levelIndent[level]||'ml-0'}`}>
                    <div className="flex items-start gap-2 min-w-0 flex-1">
                      <span className={`shrink-0 mt-1 text-[10px] font-semibold px-1.5 py-0.5 rounded border tabular-nums ${levelBadge[level]||levelBadge[1]}`}>L{level}</span>
                      <span className="min-w-0 break-words"><MathText text={r[9]}/></span>
                    </div>
                    {actions('sub',r,8)}
                  </div>
                })}
              </div>
            </details>
          })}
        </>}
      </>}
    </fieldset>}
  </section>
}
