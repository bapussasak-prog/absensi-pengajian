/*
 ABSENSI PENGAJIAN - Google Apps Script backend
 1) Buat Google Spreadsheet kosong.
 2) Extensions > Apps Script, tempel seluruh file ini.
 3) Jalankan setup() sekali dari editor dan izinkan akses.
 4) Deployment > New deployment > Web app; Execute as: Me; Who has access: Anyone.
 5) Salin URL /exec ke app.js pada konstanta API_URL.
 Ganti password admin awal melalui fungsi changeAdminPassword() sebelum dipakai.
*/
const SHEETS = {
  Members:["id","name","gender","birth","category","group","address","family","active","createdAt","updatedAt"],
  FamilyDetails:["memberId","relation","familyId","updatedAt"],
  Attendance:["id","date","memberId","memberName","category","group","status","coordinator","updatedAt"],
  Coordinators:["id","name","username","passwordHash","role","group","active","createdAt"],
  Groups:["name","active"],
  Mutations:["id","date","memberId","memberName","type","fromGroup","toGroup","note","coordinator","createdAt"]
};
const CATEGORIES=["Generus PAUD","Generus TK","Generus SD","Generus SMP","Generus SMA","Pra Nikah","Dewasa","Lansia","Janda","Duda"];
function setup(){
  const ss=SpreadsheetApp.getActiveSpreadsheet();PropertiesService.getScriptProperties().setProperty("SS_ID",ss.getId());
  Object.keys(SHEETS).forEach(n=>{let sh=ss.getSheetByName(n)||ss.insertSheet(n);if(sh.getLastRow()===0){sh.appendRow(SHEETS[n]);}else{let headers=sh.getRange(1,1,1,sh.getLastColumn()).getValues()[0];SHEETS[n].forEach(h=>{if(headers.indexOf(h)<0){sh.getRange(1,sh.getLastColumn()+1).setValue(h);headers.push(h);}});}});
  const sh=ss.getSheetByName("Groups");
  if(sh.getLastRow()===1){
    ["Kelompok 1","Kelompok 2","Kelompok 3","Kelompok 4","Kelompok 5","Kelompok 6","Kelompok 7","Kelompok 8"].forEach(n=>sh.appendRow([n,true]));
  }
  const users=ss.getSheetByName("Coordinators");if(users.getLastRow()===1)users.appendRow([Utilities.getUuid(),"Administrator","admin",hash_("Admin12345!"),"admin","",true,new Date()]);
  SpreadsheetApp.flush();
}
function changeAdminPassword(newPassword){if(!newPassword||newPassword.length<10)throw new Error("Minimal 10 karakter");const sh=sheet_("Coordinators"),data=sh.getDataRange().getValues();for(let i=1;i<data.length;i++)if(data[i][2]==="admin"){sh.getRange(i+1,4).setValue(hash_(newPassword));return "Password admin diperbarui";}throw new Error("Admin tidak ditemukan");}
function doPost(e){try{const p=JSON.parse(e.postData.contents||"{}");const result=route_(p);return json_({ok:true,data:result});}catch(err){return json_({ok:false,error:String(err.message||err)});}}
function route_(p){
  if(p.action==="login")return login_(p);
  const user=auth_(p.token);if(!user)throw new Error("Sesi berakhir. Silakan masuk kembali.");
  if(p.action==="bootstrap")return bootstrap_(user);
  if(p.action==="saveMember")return saveMember_(user,p.member);
  if(p.action==="saveMutation")return saveMutation_(user,p);
  if(p.action==="saveAttendance")return saveAttendance_(user,p);
  if(p.action==="monthlyReport")return monthlyReport_(user,p);
  if(p.action==="createCoordinator"){admin_(user);return createCoordinator_(p);}
  throw new Error("Aksi tidak dikenal");
}
function login_(p){const data=rows_("Coordinators");const u=data.find(x=>String(x.username).toLowerCase()===String(p.username).toLowerCase()&&String(x.active)!=="false");if(!u||u.passwordHash!==hash_(p.password))throw new Error("Username atau password salah");const token=Utilities.getUuid()+Utilities.getUuid();CacheService.getScriptCache().put("sess_"+token,JSON.stringify({id:u.id,name:u.name,username:u.username,role:u.role,group:u.group}),21600);return {token,name:u.name,role:u.role,group:u.group};}
function auth_(token){if(!token)return null;const s=CacheService.getScriptCache().get("sess_"+token);return s?JSON.parse(s):null;}
function bootstrap_(u){let m=rows_("Members").filter(x=>String(x.active)!=="false");const details=rows_("FamilyDetails");m=m.map(x=>{const d=details.find(y=>y.memberId===x.id)||{};x.relation=d.relation||"";x.familyId=d.familyId||"";return x;});if(u.role!=="admin")m=m.filter(x=>x.group===u.group);const groups=rows_("Groups").filter(x=>String(x.active)!=="false").map(x=>x.name);return {members:m,groups:groups,dashboard:dashboard_(m)};}
function dashboard_(m){const today=Utilities.formatDate(new Date(),Session.getScriptTimeZone(),"yyyy-MM-dd");const a=rows_("Attendance").filter(x=>x.date===today);return {totalMembers:m.length,today:{present:a.filter(x=>x.status==="Hadir").length,izin:a.filter(x=>x.status==="Izin").length,sakit:a.filter(x=>x.status==="Sakit").length,alpa:a.filter(x=>x.status==="Alpa").length}};}
function saveMember_(u,m){if(!m||!m.name||!CATEGORIES.includes(m.category))throw new Error("Nama dan kategori wajib diisi");if(u.role!=="admin"&&m.group!==u.group)throw new Error("Koordinator hanya dapat mengelola kelompok sendiri");const sh=sheet_("Members"),data=sh.getDataRange().getValues(),id=m.id||Utilities.getUuid(),now=new Date();if(m.id&&u.role!=="admin"){const existing=rows_("Members").find(x=>x.id===m.id);if(existing&&existing.group!==u.group)throw new Error("Tidak berhak mengubah warga kelompok lain");}let row=[id,m.name,m.gender||"",m.birth||"",m.category,m.group||"",m.address||"",m.family||"",true,now,now],found=0;for(let i=1;i<data.length;i++)if(data[i][0]===id){found=i+1;break;}if(found){row[8]=data[found-1][8];row[9]=data[found-1][9];sh.getRange(found,1,1,row.length).setValues([row]);}else sh.appendRow(row);saveFamilyDetails_(id,m.relation||"",m.familyId||"",now);return {id};}

function saveFamilyDetails_(id,relation,familyId,now){const sh=sheet_("FamilyDetails"),v=sh.getDataRange().getValues();for(let i=1;i<v.length;i++)if(v[i][0]===id){sh.getRange(i+1,1,1,4).setValues([[id,relation,familyId,now]]);return;}sh.appendRow([id,relation,familyId,now]);}
function saveMutation_(u,p){
  const m=rows_("Members").find(x=>x.id===p.memberId);
  if(!m)throw new Error("Warga tidak ditemukan");
  if(u.role!=="admin"&&m.group!==u.group)throw new Error("Tidak berhak mengubah warga kelompok lain");
  if(!["Pindah masuk","Pindah keluar","Pindah kelompok"].includes(p.type))throw new Error("Jenis mutasi tidak valid");if(u.role!=="admin"&&p.type!=="Pindah keluar")throw new Error("Pindah masuk dan pindah kelompok hanya dapat diproses admin desa");
  if(!p.date)throw new Error("Tanggal mutasi wajib diisi");
  const from=m.group||"",to=p.type==="Pindah kelompok"?(p.toGroup||""):p.type==="Pindah masuk"?(p.toGroup||from):"";
  sheet_("Mutations").appendRow([Utilities.getUuid(),p.date,m.id,m.name,p.type,from,to,p.note||"",u.name,new Date()]);
  const sh=sheet_("Members"),data=sh.getDataRange().getValues();
  for(let i=1;i<data.length;i++)if(data[i][0]===m.id){
    if(p.type==="Pindah keluar")sh.getRange(i+1,9).setValue(false);
    else if(p.type==="Pindah masuk"){sh.getRange(i+1,9).setValue(true);if(to)sh.getRange(i+1,6).setValue(to);}
    else if(p.type==="Pindah kelompok"){if(!to)throw new Error("Pilih kelompok tujuan");sh.getRange(i+1,6).setValue(to);}
    sh.getRange(i+1,11).setValue(new Date());break;
  }
  return {saved:true};
}

function saveAttendance_(u,p){if(!p.date||!Array.isArray(p.rows)||!p.rows.length)throw new Error("Tanggal dan daftar warga wajib diisi");const ms=rows_("Members"),sh=sheet_("Attendance"),old=sh.getDataRange().getValues(),now=new Date();p.rows.forEach(r=>{const m=ms.find(x=>x.id===r.memberId);if(!m)throw new Error("Warga tidak ditemukan");if(u.role!=="admin"&&m.group!==u.group)throw new Error("Akses kelompok tidak sesuai");if(!["Hadir","Izin","Sakit","Alpa"].includes(r.status))throw new Error("Status tidak valid");let found=0;for(let i=1;i<old.length;i++)if(old[i][1]===p.date&&old[i][2]===m.id){found=i+1;break;}const row=[Utilities.getUuid(),p.date,m.id,m.name,m.category,m.group,r.status,u.name,now];if(found)sh.getRange(found,1,1,row.length).setValues([row]);else sh.appendRow(row);});return {saved:p.rows.length};}
function monthlyReport_(u,p){if(!/^\d{4}-\d{2}$/.test(p.month))throw new Error("Bulan tidak valid");let a=rows_("Attendance").filter(x=>String(x.date).slice(0,7)===p.month);if(u.role!=="admin")a=a.filter(x=>x.group===u.group);if(p.group)a=a.filter(x=>x.group===p.group);const ids=[...new Set(a.map(x=>x.memberId))],byMember=ids.map(id=>{const x=a.filter(y=>y.memberId===id),present=x.filter(y=>y.status==="Hadir").length;return {name:x[0].memberName,present,meetings:x.length,rate:x.length?Math.round(present/x.length*100):0};});const present=a.filter(x=>x.status==="Hadir").length,excused=a.filter(x=>["Izin","Sakit"].includes(x.status)).length,absent=a.filter(x=>x.status==="Alpa").length;return {month:p.month,present,excused,absent,total:a.length,rate:a.length?Math.round(present/a.length*100):0,byMember};}
function createCoordinator_(p){if(!p.name||!p.username||!p.password||p.password.length<8||!p.group)throw new Error("Lengkapi data; password minimal 8 karakter");const users=rows_("Coordinators");if(users.some(x=>String(x.username).toLowerCase()===p.username.toLowerCase()))throw new Error("Username sudah digunakan");sheet_("Coordinators").appendRow([Utilities.getUuid(),p.name,p.username,hash_(p.password),"coordinator",p.group,true,new Date()]);return {created:true};}
function admin_(u){if(u.role!=="admin")throw new Error("Khusus administrator");}
function rows_(name){const v=sheet_(name).getDataRange().getValues();if(v.length<2)return [];const h=v[0];return v.slice(1).filter(r=>r.some(c=>c!=="")).map(r=>Object.fromEntries(h.map((k,i)=>[k,r[i]])));}
function sheet_(n){const id=PropertiesService.getScriptProperties().getProperty("SS_ID");if(!id)throw new Error("Jalankan setup() terlebih dahulu");return SpreadsheetApp.openById(id).getSheetByName(n);}
function hash_(s){const bytes=Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,String(s||""),Utilities.Charset.UTF_8);return bytes.map(b=>("0"+((b+256)%256).toString(16)).slice(-2)).join("");}
function json_(o){return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);}

