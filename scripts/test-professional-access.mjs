import assert from 'node:assert/strict';
import { Client } from 'pg';
import { hash } from 'bcryptjs';
import { createECDH, randomBytes } from 'node:crypto';
// Creates synthetic accounts and notifications; only run against a disposable,
// empty local test database and a local application connected to that database.
const databaseUrl = process.env.TEST_DATABASE_URL || "";
const baseUrl = process.env.TEST_BASE_URL || "";
const dbUrl = new URL(databaseUrl);
const appUrl = new URL(baseUrl);
if (process.env.ALLOW_ISOLATED_TEST_WRITES !== "yes" || !["localhost", "127.0.0.1"].includes(dbUrl.hostname) || dbUrl.pathname !== "/sante_test" || !["localhost", "127.0.0.1"].includes(appUrl.hostname)) {
  throw new Error("Les tests exigent ALLOW_ISOLATED_TEST_WRITES=yes, une base locale sante_test jetable et une application locale reliée à cette base.");
}
const db = new Client({connectionString: databaseUrl});
await db.connect();
if ((await db.query("select current_database() as name")).rows[0].name !== "sante_test") throw new Error("La base connectée doit être sante_test.");
if (Number((await db.query("select count(*) as n from users")).rows[0].n) !== 0) throw new Error("La base de test doit être vierge.");
const password = 'Soleil!Majuscule782*';
const passwordHash = await hash(password, 10);
await db.query("INSERT INTO users (full_name, email, phone, password_hash, role, must_change_password) VALUES ($1,$2,$3,$4,'admin',false)", ['Admin Test','admin@example.test','+22900000001', passwordHash]);
const client = async (path, body, token) => {
  const response = await fetch(`${baseUrl}${path}`, { method: body === undefined ? 'GET' : 'POST', headers: { ...(body === undefined ? {} : {'content-type':'application/json'}), ...(token ? {'x-sante-session': token} : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const result = await response.json().catch(() => ({}));
  return { status: response.status, result };
};
const admin = await client('/api/auth', {action:'login', identifier:'admin@example.test', password});
assert.equal(admin.status, 200, JSON.stringify(admin));
const adminToken = admin.result.sessionToken;
const sessions = [];
for (const [i, role] of ['nurse','pharmacist','midwife'].entries()) {
  const email = `${role}@example.test`;
  const missing = await client('/api/auth', {action:'requestAccess', role, applicantName:'Personne Test', email});
  assert.equal(missing.status, 400);
  const request = await client('/api/auth', {action:'requestAccess', role, applicantName:'Personne Test', email, phone:`+2291111110${i}`, licenseNumber:'TEST-123'});
  assert.equal(request.status, 201, JSON.stringify(request));
  const row = await db.query('select * from access_requests where email=$1', [email]);
  assert.equal(row.rows[0].role,role);
  assert.equal(row.rows[0].phone,`+2291111110${i}`);
  const approval = await client('/api/actions',{ action:'reviewAccess',id:row.rows[0].id,decision:'approuvé' }, adminToken);
  assert.equal(approval.status,200,JSON.stringify(approval));
  assert.equal(approval.result.emailSent,false);
  assert.ok(approval.result.credentials.password);
  const login = await client('/api/auth',{action:'login', identifier:email,password:approval.result.credentials.password});
  assert.equal(login.result.needsPasswordChange,true,JSON.stringify(login));
  const activated = await client('/api/auth',{action:'completePasswordChange',challenge:login.result.challenge,newPassword:'Paix!Libre90127*',confirmPassword:'Paix!Libre90127*'});
  assert.equal(activated.status,200,JSON.stringify(activated));
  assert.equal(activated.result.user.role,role);
  const token = activated.result.sessionToken; sessions.push(token);
  const bootstrap = await client('/api/bootstrap',undefined,token);
  assert.equal(bootstrap.status,200,JSON.stringify(bootstrap));
  assert.deepEqual(Object.keys(bootstrap.result).sort(),['notifications','serverTime','user']);
  for (const [path,body] of [['/api/actions',{action:'createHospital'}],['/api/identity/search?query=test',undefined],['/api/patient/1',undefined],['/api/documents/1',undefined],['/api/export?type=report',undefined],['/api/assistant',{symptoms:'test symptoms'}],['/api/ayaba',{question:'test'}]]) {
    const result = await client(path,body,token);
    assert.equal(result.status,403,`${role} ${path}: ${JSON.stringify(result)}`);
  }
}
const broadcast = await client('/api/actions', {action:'sendNotification',title:'Annonce de test',message:'Annonce destinée aux comptes de test.',category:'annonce',audience:'all'},adminToken);
assert.equal(broadcast.status,200,JSON.stringify(broadcast));
for (const token of sessions) {
  const own = await client('/api/notifications',undefined,token);
  assert.equal(own.status,200); assert.equal(own.result.notifications.length,1);
  assert.equal((await client('/api/actions',{action:'markNotification',id:own.result.notifications[0].id},token)).status,200);
}
// Fake test endpoint. No external push is delivered by this test.
const endpoint='https://fcm.googleapis.com/fcm/send/isolated-test';
const ecdh=createECDH('prime256v1'); ecdh.generateKeys();
const keys={p256dh:ecdh.getPublicKey().toString('base64url'),auth:randomBytes(16).toString('base64url')};
assert.equal((await client('/api/push',{endpoint:'https://127.0.0.1/private',keys})).status,400);
const sub=await client('/api/push',{endpoint,keys}); assert.equal(sub.status,200,JSON.stringify(sub)); assert.ok(sub.result.secret);
const bad=await client('/api/push',{endpoint,keys,secret:randomBytes(32).toString('base64url')},sessions[0]); assert.equal(bad.status,403);
const linked=await client('/api/push',{endpoint,keys,secret:sub.result.secret},sessions[0]); assert.equal(linked.status,200,JSON.stringify(linked));
let rows=await db.query('select user_id from push_subscriptions where endpoint=$1',[endpoint]);
assert.ok(rows.rows[0].user_id);
const linkedSecond=await client('/api/push',{endpoint,keys,secret:sub.result.secret},sessions[1]); assert.equal(linkedSecond.status,200);
let updated=await db.query('select user_id from push_subscriptions where endpoint=$1',[endpoint]); assert.notEqual(updated.rows[0].user_id,rows.rows[0].user_id);
const del=await fetch(`${baseUrl}/api/push`,{method:'DELETE',headers:{'content-type':'application/json'},body:JSON.stringify({endpoint,secret:sub.result.secret})}); assert.equal(del.status,200);
rows=await db.query('select * from push_subscriptions where endpoint=$1',[endpoint]); assert.equal(rows.rowCount,0);
// A synthetic Mobile Money reference is recorded only in the isolated database;
// no real payment or network call to an operator is made.
const facility = await db.query("INSERT INTO hospitals (name, short_name, city, address, phone, latitude, longitude) VALUES ('Centre test', 'Centre test', 'Test', 'Test', '00000000', 0, 0) RETURNING id");
const trialUntil = new Date(Date.now() + 10 * 86400000);
const doctor = await db.query("INSERT INTO users (full_name, email, phone, password_hash, role, hospital_id, must_change_password) VALUES ('Médecin test', 'doctor@example.test', '+22911111108', $1, 'doctor', $2, false) RETURNING id", [passwordHash, facility.rows[0].id]);
await db.query("INSERT INTO professional_trials (user_id, started_at, valid_until) VALUES ($1, $2, $3)", [doctor.rows[0].id, new Date(), trialUntil]);
const doctorLogin = await client('/api/auth', {action:'login',identifier:'doctor@example.test',password});
assert.equal(doctorLogin.status,200,JSON.stringify(doctorLogin));
const doctorToken = doctorLogin.result.sessionToken;
assert.equal((await client('/api/subscription',undefined)).status,401);
const doctorHistory = await client('/api/subscription',undefined,doctorToken);
assert.equal(doctorHistory.status,200); assert.equal(doctorHistory.result.history.length,0);
assert.equal(doctorHistory.result.subscription.active,true); assert.equal(doctorHistory.result.subscription.isTrial,true);
const payment = await client('/api/actions',{action:'submitSubscriptionPayment',plan:'professionnel',provider:'mtn',senderPhone:'+229 0100000000',transactionReference:'TEST-SUBSCRIPTION-2026'},doctorToken);
assert.equal(payment.status,201,JSON.stringify(payment)); assert.equal(payment.result.subscriptionPayment.status,'en attente'); assert.equal(payment.result.subscriptionPayment.amount,30000);
assert.equal((await client('/api/actions',{action:'submitSubscriptionPayment',plan:'essentiel',provider:'moov',senderPhone:'+229 0100000000',transactionReference:'TEST-SECOND-2026'},doctorToken)).status,409);
const otherHistory = await client('/api/subscription',undefined,sessions[0]);
assert.equal(otherHistory.status,200); assert.deepEqual(otherHistory.result.history,[]);
const validation = await client('/api/actions',{action:'reviewSubscriptionPayment',id:payment.result.subscriptionPayment.id,decision:'validé'},adminToken);
assert.equal(validation.status,200,JSON.stringify(validation));
const verified = await db.query('SELECT status, valid_until FROM subscription_payments WHERE id=$1',[payment.result.subscriptionPayment.id]);
assert.equal(verified.rows[0].status,'validé');
assert.ok(Math.abs(verified.rows[0].valid_until.getTime() - trialUntil.getTime() - 30 * 86400000) < 2000, 'la période payante prolonge l’essai en cours');
const active = await client('/api/subscription',undefined,doctorToken);
assert.equal(active.result.subscription.active,true); assert.equal(active.result.subscription.isTrial,false);
assert.equal(active.result.history[0].status,'validé');
console.log('Parcours isolés : professions limitées, notifications, association push et paiement manuel vérifiés.');
await db.end();
