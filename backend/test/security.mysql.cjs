// Isolated MySQL regression suite. Never reads or modifies application rows.
const fs = require('node:fs');
const path = require('node:path');
const {randomBytes, randomUUID} = require('node:crypto');
const assert = require('node:assert/strict');
const mysql = require('mysql2/promise');
const request = require('supertest');
const {PDFDocument} = require('pdf-lib');
const databaseName = `ecorecicla_test_${randomBytes(8).toString('hex')}`;
process.env.DB_NAME = databaseName;
process.env.NODE_ENV = 'test';
const app = require('../src/app');
const {pool} = require('../src/config/database');
const {hashPassword} = require('../src/services/passwordService');
let checks = 0;
const passed = label => { checks++; console.log(`PASS ${label}`); };
(async () => {
  const db = await mysql.createConnection({host:process.env.DB_HOST,port:Number(process.env.DB_PORT||3306),user:process.env.DB_USER,password:process.env.DB_PASSWORD,multipleStatements:true});
  let created = false;
  try {
    assert.match(databaseName, /^ecorecicla_test_[a-f0-9]{16}$/);
    await db.query(`CREATE DATABASE ${databaseName} CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci`);
    created = true;
    await db.changeUser({database:databaseName});
    for (const file of fs.readdirSync(path.resolve(__dirname,'../../database')).filter(name=>/^\d{3}.*\.sql$/.test(name)).sort()) {
      await db.query(fs.readFileSync(path.resolve(__dirname,'../../database',file),'utf8'));
    }
    const password = 'SecurityRegression2026';
    const hash = await hashPassword(password);
    async function account(role) {
      const uuid = randomUUID();
      const email = uuid+'@example.test';
      const [row] = await db.execute('INSERT INTO User (internalUUID,displayName,email,passwordHash,roleCode,verificationStatus) VALUES (?,?,?,?,?,?)',[uuid,'Security Test',email,hash,role,'NOT_REQUIRED']);
      const login = await request(app).post('/api/auth/login').send({email,password});
      assert.equal(login.status,200);
      return {id:row.insertId,uuid,token:login.body.data.tokens.accessToken};
    }
    const admin = await account('ADMIN');
    const user = await account('USER');
    const passive = await PDFDocument.create();
    passive.addPage().drawText('Verification');
    const passiveBytes = Buffer.from(await passive.save());
    const active = await PDFDocument.create();
    active.addPage();
    active.addJavaScript('unsafe','app.alert("test")');
    const activeBytes = Buffer.from(await active.save());
    const fields = {displayName:'Company Test',email:'company@example.test',password,roleCode:'COMPANY',taxIdentifier:'TEST-12345',contactName:'Test Contact',coverageArea:'Centro'};
    const rejected = await request(app).post('/api/auth/register').field(fields).attach('document',activeBytes,'verification.pdf');
    assert.equal(rejected.status,422);
    assert.equal(rejected.body.errorCode,'DOCUMENT_INVALID');
    const [rejectedRows] = await db.execute('SELECT COUNT(*) AS count FROM User WHERE email=?',[fields.email]);
    assert.equal(Number(rejectedRows[0].count),0);
    passed('active PDF registration is rejected without persisting an account');
    const company = await request(app).post('/api/auth/register').field(fields).attach('document',passiveBytes,'verification.pdf');
    assert.equal(company.status,201);
    const route = `/api/admin/companies/${company.body.data.userUUID}/document`;
    assert.equal((await request(app).get(route)).status,401);
    assert.equal((await request(app).get(route).auth(user.token,{type:'bearer'})).status,403);
    const document = await request(app).get(route).auth(admin.token,{type:'bearer'});
    assert.equal(document.status,200);
    assert.match(document.headers['content-type'],/application\/pdf/);
    assert.match(document.headers['content-security-policy'],/sandbox/);
    assert.equal(document.headers['x-content-type-options'],'nosniff');
    assert.match(document.headers['cache-control'],/no-store/);
    passed('passive PDF review remains available only to administrators with protective headers');
    await db.execute('UPDATE CompanyProfile SET documentContent=?',[activeBytes]);
    const legacy = await request(app).get(route).auth(admin.token,{type:'bearer'});
    assert.equal(legacy.status,422);
    assert.equal(legacy.body.errorCode,'DOCUMENT_INVALID');
    assert.equal(JSON.stringify(legacy.body).includes('app.alert'),false);
    passed('legacy active PDFs stored before remediation are blocked on retrieval');
    const fallback = await request(app).post('/api/auth/browser-required').type('form').send({email:'private@example.test',password});
    assert.equal(fallback.status,400);
    assert.equal(fallback.body.errorCode,'JAVASCRIPT_REQUIRED');
    assert.equal(JSON.stringify(fallback.body).includes(password),false);
    assert.equal(fallback.headers.location,undefined);
    passed('native POST fallback returns a controlled response without echoing or redirecting credentials');
    console.log(`${checks} security regression scenarios passed.`);
  } finally {
    await pool.end();
    if (created && /^ecorecicla_test_[a-f0-9]{16}$/.test(databaseName)) await db.query(`DROP DATABASE ${databaseName}`);
    await db.end();
  }
})().catch(error=>{ console.error(error); process.exitCode=1; });
