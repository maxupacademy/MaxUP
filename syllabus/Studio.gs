// Standalone syllabus project. No Quiz handlers in this deployment.
const SHEET_ID = '1gTkKAz62B4-RpExxngYxj1m0vmOY0Vz6AfYejxphPtA';
const KEY_HASH = 'DEPLOYMENT_SHA256';
function digest(value) {
  return Utilities.base64Encode(Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256, value, Utilities.Charset.UTF_8));
}
function reply(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
}
function doPost(e) {
  const input = JSON.parse(e.postData.contents);
  if (!input.key || digest(input.key) !== KEY_HASH) return reply({error:'denied'});
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(8000)) return reply({error:'busy'});
  try {
    const sheet = SpreadsheetApp.openById(SHEET_ID).getSheetByName('Taxonomy_Syllabus');
    const range = sheet.getRange(1,1,sheet.getLastRow(),13);
    const [head,...data] = range.getDisplayValues();
    if (head[3] !== 'courseId' || head[6] !== 'topicId' || head[8] !== 'subtopicId' ||
        (head[12] && head[12] !== 'archivedBy')) return reply({error:'schema'});
    const version = () => digest(JSON.stringify(data));
    const result = () => reply({rows:data.filter(r=>r[3]),version:version()});
    if (input.action === 'read') return result();
    if (input.version !== version()) return reply({error:'conflict'});
    const {action,id,kind} = input;
    const name = String(input.name || '').trim();
    const col = {course:3,topic:6,sub:8}[kind];
    if (![3,6,8].includes(col)) return reply({error:'invalid'});
    const valid = v => typeof v === 'string' && v.trim() && v.length<=400 && !/^\s*[=+@-]/.test(v);
    const matches = data.map((row,i)=>({row,i})).filter(x=>x.row[col]===id && id);
    if (action === 'add') {
      if (!valid(input.sub) || (col<=6 && !valid(input.topic))) return reply({error:'invalid'});
      const parent = data.find(r=>r[col===8?6:3]===id && !r[12]);
      if (col!==3 && !parent) return reply({error:'parent'});
      const next = (index,prefix) => {
        let n=1;
        while(data.some(r=>r[index]===prefix+n)) n++;
        return prefix+n;
      };
      let row;
      if (col===3) {
        const tracks=['คณิตศาสตร์','ฟิสิกส์','เคมี','ชีววิทยา','วิทย์โลกฯ'];
        const key=['MATH','PHYS','CHEM','BIO','EARTH'][tracks.indexOf(input.track)];
        if (!key || !valid(name) || !['ม.ต้น','ม.ปลาย'].includes(input.level)) return reply({error:'invalid'});
        const junior=input.level==='ม.ต้น';
        const cid=next(3,key+(junior?'_JUNIOR_':'_SENIOR_')+'COURSE_');
        row=[input.track,input.level,junior?'ม.1-ม.3':'ม.4-ม.6',cid,name];
      } else row=parent.slice(0,col===8?8:5);
      if(col<=6) {
        const chapter=Math.max(0,...data.filter(r=>r[3]===row[3]).map(r=>Number(r[5])||0))+1;
        const prefix=parent ? parent[6].replace(/_t\d+$/,'') : row[3].toLowerCase();
        row.push(String(chapter),next(6,prefix+'_t'),input.topic.trim());
      }
      row.push(next(8,row[6]+'_s'),input.sub.trim(),'basic','MaxUP Web','');
      if(data.some(r=>r[6]===row[6] && r[9]===row[9] || col<=6 && r[3]===row[3] && r[7]===row[7] || col===3 && r[4]===name))return reply({error:'duplicate'});
      sheet.appendRow(row);
      data.push(row);
    } else {
      if(!matches.length) return reply({error:'missing'});
      let target=12, value='';
      if(action==='rename' && valid(name)){
        target=col+1; value=name;
        const parent=col===8?6:col===6?3:1;
        if(data.some(r=>r[parent]===matches[0].row[parent]&&r[col]!==id&&r[target]===name))return reply({error:'duplicate'});
      } else if(action==='archive')value=id;
      else if(action!=='restore')return reply({error:'invalid'});
      if(target===12 && !head[12])sheet.getRange(1,13).setValue('archivedBy');
      const addresses=[];
      for(const {row,i} of matches){
        if(action==='archive' && row[12] || action==='restore' && row[12]!==id)continue;
        row[target]=value;
        addresses.push(String.fromCharCode(65+target)+(i+2));
      }
      if(!addresses.length)return reply({error:'missing'});
      sheet.getRangeList(addresses).setValue(value);
    }
    SpreadsheetApp.flush();
    return result();
  } finally { lock.releaseLock(); }
}

function authorizeSheet() { SpreadsheetApp.openById(SHEET_ID).getSheetByName("Taxonomy_Syllabus").getLastRow(); }
