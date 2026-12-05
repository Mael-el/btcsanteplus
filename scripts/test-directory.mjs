import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import pg from 'pg';

const dbUrl = process.env.TEST_DATABASE_URL;
const base = process.env.TEST_BASE_URL;
if (!dbUrl || !base || process.env.ALLOW_ISOLATED_TEST_WRITES !== 'yes') throw new Error('Test uniquement sur base locale isolée : TEST_DATABASE_URL, TEST_BASE_URL et ALLOW_ISOLATED_TEST_WRITES=yes requis.');
const dbTarget = new URL(dbUrl), appTarget = new URL(base);
if (!['localhost','127.0.0.1','::1','[::1]'].includes(dbTarget.hostname) || dbTarget.pathname !== '/sante_test' || !['localhost','127.0.0.1','::1','[::1]'].includes(appTarget.hostname)) throw new Error('Le test refuse une base ou application non locale ou une base autre que sante_test.');
const temp = await mkdtemp(join(tmpdir(), 'directory-test-'));
const file = join(temp, 'input.json');
const suffix = `${Date.now()}-${process.pid}`;
const facilityId = `custom:test-facility-${suffix}`, professionalId = `custom:test-person-${suffix}`;
const fixture = { facilities: [{sourceId:facilityId,name:`Structure fictive ${suffix}`,kind:'facility',category:'laboratory',city:'Ville fictive',sourceName:'Source fictive',sourceUrl:'https://example.org/structure',sourceLicense:'Test uniquement',sourceDate:'2025-01-01',publicationAuthorized:true}], professionals: [{sourceId:professionalId,facilitySourceId:facilityId,fullName:`Professionnel fictif ${suffix}`,profession:'nurse',sourceName:'Source fictive',sourceUrl:'https://example.org/professionnel',confirmedOn:'2025-01-01',publicationAuthorized:true,affiliationConfirmed:true}] };
const client = new pg.Client({ connectionString: dbUrl }); await client.connect();
const run = (args, permit = false) => spawnSync(process.execPath,['scripts/import-directory.mjs',`--file=${file}`,...args],{encoding:'utf8',env:{...process.env,DATABASE_URL:dbUrl,MIGRATION_DATABASE_URL:dbUrl,ALLOW_DIRECTORY_IMPORT:permit?'yes':''}});
try {
  await writeFile(file,JSON.stringify(fixture));
  assert.equal(run([]).status,0,'validation à blanc');
  assert.equal((await client.query('SELECT count(*)::int n FROM health_facility_listings WHERE source_id=$1',[facilityId])).rows[0].n,0);
  assert.notEqual(run(['--apply']).status,0,'un accord explicite est requis');
  fixture.professionals[0].publicationAuthorized = false; await writeFile(file,JSON.stringify(fixture)); assert.notEqual(run([],true).status,0,'publication nominative autorisée obligatoire');
  fixture.professionals[0].publicationAuthorized = true; fixture.professionals[0].affiliationConfirmed = false; await writeFile(file,JSON.stringify(fixture)); assert.notEqual(run([],true).status,0,'affectation confirmée obligatoire');
  fixture.professionals[0].affiliationConfirmed = true; fixture.professionals[0].facilitySourceId = 'custom:inexistant'; await writeFile(file,JSON.stringify(fixture)); assert.notEqual(run(['--apply'],true).status,0,'liaison absente refusée');
  assert.equal((await client.query('SELECT count(*)::int n FROM health_facility_listings WHERE source_id=$1',[facilityId])).rows[0].n,0,'le lot doit être annulé');
  fixture.professionals[0].facilitySourceId = facilityId; await writeFile(file,JSON.stringify(fixture));
  let result=run(['--apply'],true); assert.equal(result.status,0,result.stderr); result=run(['--apply'],true); assert.equal(result.status,0,result.stderr);
  const row = (await client.query('SELECT id, latitude, longitude FROM health_facility_listings WHERE source_id=$1',[facilityId])).rows[0]; assert.equal(row.latitude,null); assert.equal(row.longitude,null);
  assert.equal((await client.query('SELECT count(*)::int n FROM directory_professionals WHERE source_id=$1',[professionalId])).rows[0].n,1);
  const html=await (await fetch(`${base}/annuaire?type=professional&q=${encodeURIComponent(suffix)}`)).text(); assert.ok(html.includes('Professionnel fictif')); assert.ok(html.includes('Structure fictive'));
  const detail=await (await fetch(`${base}/annuaire/${row.id}`)).text(); assert.ok(detail.includes('Professionnel fictif')); assert.ok(detail.includes('Téléphone non renseigné'));
  assert.equal((await client.query('SELECT count(*)::int n FROM users WHERE full_name=$1',[`Professionnel fictif ${suffix}`])).rows[0].n,0,'aucun compte créé');
  console.log('Annuaire : validation, autorisations, rollback, réimport et affichage public testés sur base locale isolée.');
} finally {
  await client.query('DELETE FROM directory_professionals WHERE source_id=$1',[professionalId]);
  await client.query('DELETE FROM health_facility_listings WHERE source_id=$1',[facilityId]);
  await client.end(); await rm(temp,{recursive:true,force:true});
}
