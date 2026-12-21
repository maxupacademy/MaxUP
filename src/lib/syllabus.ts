import { doc,runTransaction,serverTimestamp } from 'firebase/firestore';
import {auth,db} from './firebase';

export type Sheet = {rows:string[][], version:string};
export const tracks = ['คณิตศาสตร์','ฟิสิกส์','เคมี','ชีววิทยา','วิทย์โลกฯ'];
const keys = ['math','physics','chemistry','biology','earth'];

export async function requestSheet(operation:string,params:Record<string,string>={}):Promise<Sheet>{
  const token=await auth.currentUser?.getIdToken();
  const response=await fetch('/api/maxup-id',{
    method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
    body:JSON.stringify({...params,action:'syllabus',operation})
  });
  const result=await response.json();
  const messages:Record<string,string>={
    conflict:'ชีตถูกแก้ไขแล้ว กรุณาโหลดใหม่ก่อนบันทึก',
    duplicate:'ชื่อนี้มีอยู่แล้วในหมวดเดียวกัน',
    invalid:'ระบุชื่อให้ครบและตรวจอักขระขึ้นต้น',
    schema:'กรุณาตรวจหัวคอลัมน์ใน Taxonomy_Syllabus',
    busy:'มีการบันทึกอยู่ กรุณาลองอีกครั้ง'
  };
  if(!response.ok||!Array.isArray(result.rows)||!result.version)
    throw Error(messages[result.error]||'เชื่อมต่อชีตไม่ได้ กรุณาตรวจสิทธิ์ Apps Script แล้วโหลดใหม่');
  return result;
}

export const uniqueRows=(rows:string[][],column:number)=>
  [...new Map(rows.map(row=>[row[column],row])).values()];

export function inferSubtopicHierarchy(
  parts: string[][],
  prevSubtopics?: Array<{ id: string; level?: number; parentId?: string }>
): Map<string, { level: 1 | 2 | 3 | 4; parentId?: string }> {
  const result = new Map<string, { level: 1 | 2 | 3 | 4; parentId?: string }>();
  const prefixToId = new Map<string, string>();
  const prevById = new Map((prevSubtopics || []).map((s) => [s.id, s]));

  for (const row of parts) {
    const id = row[8];
    const title = row[9] || '';
    const match = title.match(/^\s*(\d+(?:\.\d+)+)/);
    if (match) {
      prefixToId.set(match[1], id);
    }
  }

  for (const row of parts) {
    const id = row[8];
    const title = row[9] || '';
    const existing = prevById.get(id);
    const match = title.match(/^\s*(\d+(?:\.\d+)+)/);

    let inferredLevel = 1;
    let inferredParentId: string | undefined = undefined;

    if (match) {
      const prefix = match[1];
      const dots = (prefix.match(/\./g) || []).length;
      inferredLevel = Math.min(4, Math.max(1, dots));
      if (dots > 1) {
        const parentPrefix = prefix.slice(0, prefix.lastIndexOf('.'));
        inferredParentId = prefixToId.get(parentPrefix);
      }
    }

    const level = (
      existing?.level && existing.level >= 1 && existing.level <= 4
        ? existing.level
        : inferredLevel
    ) as 1 | 2 | 3 | 4;
    const parentId = existing?.parentId || inferredParentId;

    result.set(id, { level, parentId });
  }

  return result;
}

export async function publishSyllabus(sheet:Sheet){
  const latest=await requestSheet('read');
  if(latest.version!==sheet.version)throw Error('ชีตเปลี่ยนแล้ว กรุณาโหลดข้อมูลล่าสุดก่อนเผยแพร่');
  const rows=latest.rows;
  const courses=uniqueRows(rows,3);
  if(!rows.length||uniqueRows(rows,8).length!==rows.length)throw Error('ตรวจพบรหัสหัวข้อซ้ำหรือชีตว่าง');
  const parents=new Map<string,string>();
  for(const row of rows){
    if(!tracks.includes(row[0])||!['ม.ต้น','ม.ปลาย'].includes(row[1])||![3,4,5,6,7,8,9].every(i=>row[i]?.trim())
      ||![3,6,8].every(i=>/^[a-zA-Z0-9_-]+$/.test(row[i]))||!Number.isInteger(+row[5]))
      throw Error('ตรวจข้อมูลในชีตที่ '+row[8]);
    for(const [id,label] of [[row[3],[row[0],row[1],row[4]]],[row[6],[row[3],row[5],row[7]]]] as const){
      const signature=JSON.stringify(label);
      if(parents.has(id)&&parents.get(id)!==signature)throw Error('ชื่อหรือรหัสแม่ไม่ตรงกันที่ '+id);
      parents.set(id,signature);
    }
  }
  await runTransaction(db,async tx=>{
    const access=doc(db,'settings','quizAccess');
    const permissions=await tx.get(access);
    const refs=courses.map(row=>doc(db,'courses',row[3]));
    const snapshots=await Promise.all(refs.map(ref=>tx.get(ref)));
    const additions:Record<string,string[]>={};
    courses.forEach((course,i)=>{
      const [track,level,grade,id,name]=course;
      const old=snapshots[i].data();
      const group=rows.filter(row=>row[3]===id);
      const topics=uniqueRows(group,6).sort((a,b)=>+a[5]-+b[5]).map(row=>{
        const topicId=row[6];
        const prev=old?.topics?.find((t:{id:string})=>t.id===topicId);
        const parts=group.filter(r=>r[6]===topicId);
        const hierarchy=inferSubtopicHierarchy(parts,prev?.subtopics);
        const subtopics=parts.map((sub,index)=>{
          const existing=prev?.subtopics?.find((s:{id:string})=>s.id===sub[8]);
          const node=hierarchy.get(sub[8]);
          return {...existing,id:sub[8],topicId,name:sub[9],difficulty:sub[10]||'basic',sortOrder:index+1,
            level:node?.level||1,...(node?.parentId?{parentId:node.parentId}:{}),
            archived:!!sub[12]};
        });
        if(prev?.subtopics?.some((s:{id:string})=>!parts.some(r=>r[8]===s.id)))
          throw Error('มีหัวข้อเดิมหายจากชีต กรุณาตรวจ '+topicId);
        return {...prev,id:topicId,subjectId:id,name:row[7],sortOrder:+row[5],subtopics,
          archived:parts.every(r=>!!r[12])};
      });
      if(old?.topics?.some((t:{id:string})=>!topics.some(topic=>topic.id===t.id)))
        throw Error('มีบทเดิมหายจากชีต กรุณาตรวจ '+name);
      tx.set(refs[i],{id,name,topics,gradeLevel:level,archived:group.every(r=>!!r[12]),
        syllabusVersion:sheet.version,...(!old?{code:id,description:grade}:{})},{merge:true});
      if(!old&&!permissions.data()?.courses?.[id])
        additions[id]=[keys[tracks.indexOf(track)]+'_'+(level==='ม.ต้น'?'junior':'senior')];
    });
    if(Object.keys(additions).length)tx.set(access,{courses:additions},{merge:true});
    tx.set(doc(db,'settings','syllabus'),{version:sheet.version,publishedAt:serverTimestamp()});
  });
}
