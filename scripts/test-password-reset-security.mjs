import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { Client } from 'pg';
const dbUrl = new URL(process.env.TEST_DATABASE_URL || 'http://invalid');
const base = new URL(process.env.TEST_BASE_URL || 'http://invalid');
if (process.env.ALLOW_ISOLATED_TEST_WRITES !== 'yes' || !['localhost','127.0.0.1'].includes(dbUrl.hostname) || dbUrl.pathname !== '/sante_test' || !['localhost','127.0.0.1'].includes(base.hostname)) throw new Error('Test limité à une base sante_test locale isolée.');
const db = new Client({connectionString:dbUrl.href}); await db.connect(); const ids=[];
const digest=(s)=>createHash('sha256').update(s).digest('hex');
const make=async (name)=>{const email=`${name.toLowerCase()}.${Date.now()}.${randomBytes(3).toString('hex')}@example.test`, phone=`+229${Math.floor(Math.random()*1e9).toString().padStart(9,'0')}`;const row=(await db.query("insert into users(full_name,email,phone,password_hash,role,must_change_password) values($1,$2,$3,'unused','patient',false) returning id",[name,email,phone])).rows[0];ids.push(row.id);return {id:row.id,email,phone};};
const reset=async(u,code,ip,password='NouveauMot!9876')=>{const r=await fetch(new URL('/api/auth',base),{method:'POST',headers:{'content-type':'application/json','x-real-ip':ip},body:JSON.stringify({action:'resetPassword',identifier:u,code,newPassword:password,confirmPassword:password})});return r.status;};
try {
 const a=await make('aliceTest'), b=await make('brunoTest'), admin=await make('adminTest');
 await db.query("update users set role='admin' where id=$1",[admin.id]);
 const adminToken=randomBytes(32).toString('base64url'); await db.query("insert into sessions(user_id,token_hash,expires_at) values($1,$2,now()+interval '1 day')",[admin.id,digest(adminToken)]);
 const request=await fetch(new URL('/api/auth',base),{method:'POST',headers:{'content-type':'application/json','x-real-ip':'203.0.113.50'},body:JSON.stringify({action:'requestPasswordReset',identifier:a.email})});assert.equal(request.status,200);
 const notices=await fetch(new URL('/api/notifications',base),{headers:{'x-sante-session':adminToken}}); assert.equal(notices.status,200);
 const delivered=(await notices.json()).notifications; assert.ok(delivered.some(x=>x.title==='Demande de réinitialisation' && x.message.includes(a.email)), 'notification admin sans SMTP');
 for(let i=0;i<8;i++) assert.equal(await reset(i%2?a.email:a.phone,`FAUX-${i}`,`192.0.2.${i+1}`),400);
 assert.equal(await reset(a.email,'FAUX-9','192.0.2.100'),429,'limite par compte même avec IP/code/identifiant différents');
 const code='ABCD-EFGH-JKLM'; await db.query("insert into password_resets(user_id,token_hash,expires_at) values($1,$2,now()+interval '30 minutes')",[b.id,digest(code)]);
 const t=randomBytes(32).toString('base64url');await db.query("insert into sessions(user_id,token_hash,expires_at) values($1,$2,now()+interval '1 day')",[b.id,digest(t)]);
 const results=await Promise.all([reset(b.email,code,'198.51.100.1','Personnelle!98765'),reset(b.email,code,'198.51.100.2','Deuxieme!98765')]);
 assert.deepEqual(results.sort(),[200,400]); assert.ok((await db.query('select revoked_at from sessions where user_id=$1',[b.id])).rows[0].revoked_at);
 assert.equal(await reset(b.email,code,'198.51.100.3'),400);
 console.log('Réinitialisation : notification administrative sans SMTP, limite par compte, usage unique concurrent et révocation des sessions vérifiés.');
} finally {await db.query('delete from notifications where user_id=any($1::int[])',[ids]);await db.query('delete from audit_logs where user_id=any($1::int[])',[ids]);await db.query('delete from sessions where user_id=any($1::int[])',[ids]);await db.query('delete from password_resets where user_id=any($1::int[])',[ids]);await db.query('delete from users where id=any($1::int[])',[ids]);await db.end();}
