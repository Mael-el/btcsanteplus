import assert from 'node:assert/strict';
import { createCipheriv, createHash, randomBytes } from 'node:crypto';
import { Client } from 'pg';

const dbUrl = new URL(process.env.TEST_DATABASE_URL || 'http://invalid');
const base = new URL(process.env.TEST_BASE_URL || 'http://invalid');
if (process.env.ALLOW_ISOLATED_TEST_WRITES !== 'yes' || !['localhost', '127.0.0.1'].includes(dbUrl.hostname) || dbUrl.pathname !== '/sante_test' || !['localhost', '127.0.0.1'].includes(base.hostname)) throw new Error('Réservé à une base locale sante_test isolée.');
const db = new Client({ connectionString: dbUrl.href });
await db.connect();
const uid = [], hid = [], did = [];
const suffix = `${Date.now()}${process.pid}`;
const query = (sql, args=[]) => db.query(sql,args);
const tokenFor = async (id) => { const token = randomBytes(32).toString('base64url'); await query("insert into sessions(user_id,token_hash,expires_at) values($1,$2,now()+interval '1 day')",[id,createHash('sha256').update(token).digest('hex')]); return token; };
const req = async (url,token,body) => { const r=await fetch(new URL(url,base),{method:body ? 'POST':'GET',headers:{'x-sante-session':token,...(body?{'content-type':'application/json'}:{})},body:body?JSON.stringify(body):undefined}); return {status:r.status, text:await r.text()}; };
const encrypted = (value) => { const iv=randomBytes(12), c=createCipheriv('aes-256-gcm', Buffer.from('0123456789abcdef'.repeat(4),'hex'),iv); const data=Buffer.concat([c.update(Buffer.from(value).toString('base64'),'utf8'),c.final()]); return `enc:v1:${iv.toString('base64url')}:${c.getAuthTag().toString('base64url')}:${data.toString('base64url')}`; };
try {
 const hospital=async (name)=>{const id=(await query('insert into hospitals(name,short_name,city,address,phone,latitude,longitude) values($1,$1,\'test\',\'test\',\'00000000\',0,0) returning id',[name+suffix])).rows[0].id; hid.push(id); return id;};
 const user=async (name,role,hospitalId=null)=>{ const id=(await query("insert into users(full_name,email,password_hash,role,hospital_id,must_change_password,npi) values($1,$2,'unused',$3,$4,false,$5) returning id",[name,`${name}.${suffix}@example.test`,role,hospitalId,`SP-${name.toUpperCase()}-${suffix}`])).rows[0].id; uid.push(id); return id; };
 const a=await hospital('A'), b=await hospital('B'), patient=await user('patient','patient'), patient2=await user('autre','patient'), doctor=await user('doctor','doctor',a), staff=await user('hospital','hospital',a), other=await user('other','doctor',b), admin=await user('admin','admin');
 const doctorProfile=async (id,h)=>{const d=(await query("insert into doctors(user_id,hospital_id,specialty,license_number) values($1,$2,'test',$3) returning id",[id,h,`LIC-${id}-${suffix}`])).rows[0].id;did.push(d);return d;};
 const da=await doctorProfile(doctor,a), dbb=await doctorProfile(other,b);
 for (const id of [doctor,staff,other]) await query("insert into professional_trials(user_id,started_at,valid_until) values($1,now(),now()+interval '1 day')",[id]);
 const t=await tokenFor(doctor), p=await tokenFor(patient), h=await tokenFor(staff), otherToken=await tokenFor(other), adminToken=await tokenFor(admin);
 await query("insert into care_consents(patient_id,doctor_id,hospital_id,status,can_view,can_modify,can_view_documents,expires_at) values($1,$2,$3,'accordé',true,false,false,now()+interval '1 day')",[patient,da,a]);
 assert.equal((await req(`/api/patient/${patient}`,t)).status,403,'un accord nominatif seul ne suffit pas sans prise en charge active');
 assert.equal((await req(`/api/patient/${patient}`,h)).status,403);
 const admissionGrant=(await query("insert into care_consents(patient_id,doctor_id,hospital_id,status,can_view,can_modify,can_view_documents,expires_at) values($1,null,$2,'accordé',true,false,false,now()+interval '1 day') returning id",[patient,a])).rows[0].id;
 await query('insert into hospital_admissions(patient_id,hospital_id,consent_id,registered_by) values($1,$2,$3,$4)',[patient,a,admissionGrant,staff]);
 await query("insert into medical_records(patient_id,doctor_id,hospital_id,category,title,description) values($1,$2,$3,'test','SOIN-A','A'),($1,$4,$5,'test','SOIN-B','B')",[patient,da,a,dbb,b]);
 await query("insert into prescriptions(patient_id,doctor_id,hospital_id,diagnosis) values($1,$2,$3,'ORDO-A'),($1,$4,$5,'ORDO-B')",[patient,da,a,dbb,b]);
 // Données historiques d'un médecin transféré depuis B vers A.
 await query("insert into prescriptions(patient_id,doctor_id,hospital_id,diagnosis) values($1,$2,$3,'ORDO-ANCIEN-HOPITAL')",[patient,da,b]);
 const oldAppointment=(await query("insert into appointments(patient_id,doctor_id,hospital_id,scheduled_at,reason,type,status) values($1,$2,$3,now()+interval '2 days','MOTIF-ANCIEN-HOPITAL','TYPE-ANCIEN','confirmé') returning id",[patient,da,b])).rows[0].id;
 await query("insert into appointments(patient_id,doctor_id,hospital_id,scheduled_at,reason,type,status) values($1,$2,$3,now()+interval '3 days','MOTIF-SANS-ACCORD','TYPE-PRIVE','confirmé')",[patient2,da,a]);
 await query("insert into payments(patient_id,hospital_id,title,amount,status) values($1,$2,'FACTURE-MOTIF-SENSIBLE',100,'en attente')",[patient2,a]);
 const docs=(await query("insert into medical_documents(patient_id,doctor_id,hospital_id,title,file_name,mime_type,data) values($1,$2,$3,'DOC-A','a.txt','text/plain',$6),($1,$4,$5,'DOC-B','b.txt','text/plain',$6),($1,$2,null,'DOC-ANCIEN','old.txt','text/plain',$6) returning id",[patient,da,a,dbb,b,encrypted('sample')])).rows.map(x=>x.id);
 await query("insert into audit_logs(user_id,action,resource,details) values($1,'test','test','DETAIL-SENSIBLE')",[doctor]);
 let adminResult=await req('/api/bootstrap',adminToken); assert.equal(adminResult.status,200);assert.ok(!adminResult.text.includes('FACTURE-MOTIF-SENSIBLE'));assert.ok(!adminResult.text.includes('DETAIL-SENSIBLE'));
 for (const kind of ['paiements','audit','consentements']) {const csv=await req(`/api/export/csv?kind=${kind}`,adminToken);assert.equal(csv.status,200,csv.text);assert.ok(!csv.text.includes('FACTURE-MOTIF-SENSIBLE'));assert.ok(!csv.text.includes('DETAIL-SENSIBLE'));}
 assert.equal((await req('/api/health?deep=1',t)).status,403); assert.equal((await req('/api/health?deep=1',adminToken)).status,200);
 let res=await req(`/api/patient/${patient}`,t); assert.equal(res.status,200,res.text); assert.ok(res.text.includes('SOIN-A')); assert.ok(!res.text.includes('SOIN-B')); assert.ok(!res.text.includes('ORDO-B')); assert.ok(!res.text.includes('DOC-A'));
 assert.equal((await req(`/api/documents/${docs[0]}`,t)).status,403);
 assert.equal((await req('/api/actions',t,{action:'saveConsultation',patientId:patient,diagnosis:'Test diagnostic',reason:'Test motif'})).status,403);
 assert.equal((await req(`/api/patient/${patient2}`,t)).status,403);
 assert.equal((await req('/api/identity/search?q=patient',t)).status,400);
 const identity=await req(`/api/identity/search?q=SP-PATIENT-${suffix}`,t); assert.equal(identity.status,200); assert.equal(JSON.parse(identity.text).results.length,1);
 const remoteScript=(await query("select id from prescriptions where patient_id=$1 and hospital_id=$2",[patient,b])).rows[0].id;
 assert.equal((await req(`/api/export?type=prescription&id=${remoteScript}`,t)).status,403);
 assert.equal((await req(`/api/export?type=dossier&patientId=${patient}`,t)).status,200);
 assert.equal((await req(`/api/patient/${patient}`,otherToken)).status,403);
 res=await req('/api/bootstrap',t); assert.equal(res.status,200,res.text); assert.ok(!res.text.includes('DOC-A')); assert.ok(!res.text.includes('DOC-B')); assert.ok(!res.text.includes('ORDO-ANCIEN-HOPITAL')); assert.ok(!res.text.includes('MOTIF-ANCIEN-HOPITAL')); assert.ok(!res.text.includes('MOTIF-SANS-ACCORD')); assert.ok(!res.text.includes('TYPE-PRIVE'));
 assert.equal((await req('/api/actions',t,{action:'updateAppointment',id:oldAppointment,status:'annulé'})).status,403);
 await query('update care_consents set can_view_documents=true where patient_id=$1',[patient]);
 res=await req(`/api/patient/${patient}`,t); assert.equal(res.status,200,res.text); assert.ok(res.text.includes('DOC-A')); assert.ok(!res.text.includes('DOC-B')); assert.ok(!res.text.includes('DOC-ANCIEN'));
 assert.equal((await req(`/api/documents/${docs[0]}`,t)).status,200); assert.equal((await req(`/api/documents/${docs[1]}`,t)).status,403); assert.equal((await req(`/api/documents/${docs[2]}`,t)).status,403);

 res=await req('/api/bootstrap',h); assert.equal(res.status,200,res.text); assert.ok(res.text.includes('DOC-A')); assert.ok(!res.text.includes('DOC-B')); assert.ok(!res.text.includes('FACTURE-MOTIF-SENSIBLE')); assert.ok(!res.text.includes('MOTIF-SANS-ACCORD'));
 res=await req(`/api/patient/${patient}`,p); assert.equal(res.status,200,res.text); assert.ok(res.text.includes('SOIN-B')); assert.ok(res.text.includes('DOC-ANCIEN'));
 assert.equal((await req(`/api/documents/${docs[2]}`,p)).status,200);
 const grant=(await query('select id from care_consents where patient_id=$1 and doctor_id=$2',[patient,da])).rows[0].id;
 await query('update care_consents set can_view_documents=false where id=$1',[grant]);
 assert.equal((await req('/api/actions',p,{action:'updateConsentPermissions',id:grant,canModify:true})).status,200);
 assert.equal((await query('select can_view_documents from care_consents where id=$1',[grant])).rows[0].can_view_documents,false,'changer la modification ne réactive pas les documents');
 const pending=(await query("insert into care_consents(patient_id,doctor_id,hospital_id,status,expires_at) values($1,$2,$3,'en attente',now()+interval '1 day') returning id",[patient,dbb,b])).rows[0].id;
 assert.equal((await req('/api/actions',p,{action:'decideConsent',id:pending})).status,400);
 assert.equal((await query('select status from care_consents where id=$1',[pending])).rows[0].status,'en attente');
 await query('update care_consents set revoked_at=now() where patient_id=$1',[patient]);
 assert.equal((await req(`/api/patient/${patient}`,t)).status,403); assert.equal((await req(`/api/documents/${docs[0]}`,t)).status,403);
 console.log('Isolation : droits de consultation et documents, autre patient, autre hôpital, ancien document, révocation et patient propriétaire vérifiés.');
} finally {
 await query('delete from payments where patient_id=any($1::int[])',[uid]); await query('delete from appointments where patient_id=any($1::int[])',[uid]);
 await query('delete from audit_logs where user_id=any($1::int[])',[uid]); await query('delete from sessions where user_id=any($1::int[])',[uid]); await query('delete from professional_trials where user_id=any($1::int[])',[uid]); await query('delete from hospital_admissions where patient_id=any($1::int[])',[uid]); await query('delete from care_consents where patient_id=any($1::int[])',[uid]); await query('delete from medical_documents where patient_id=any($1::int[])',[uid]); await query('delete from medical_records where patient_id=any($1::int[])',[uid]); await query('delete from prescriptions where patient_id=any($1::int[])',[uid]); await query('delete from doctors where id=any($1::int[])',[did]); await query('delete from users where id=any($1::int[])',[uid]); await query('delete from hospitals where id=any($1::int[])',[hid]); await db.end();
}
