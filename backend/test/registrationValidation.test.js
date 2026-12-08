const {test}=require('node:test');
const assert=require('node:assert/strict');
const request=require('supertest');
const {passwordSchema}=require('../src/schemas/authSchema');
const {profileInputSchema}=require('../src/schemas/profileSchema');
const app=require('../src/app');

test('new passwords reject spaces, tabs, line breaks and Unicode whitespace without trimming',()=>{
 for(const whitespace of [' ','\t','\n','\r','\u00a0','\u2003']){
  for(const password of [`${whitespace}ValidPassword123`,`Valid${whitespace}Password123`,`ValidPassword123${whitespace}`])assert.equal(passwordSchema.safeParse(password).success,false);
 }
 assert.equal(passwordSchema.safeParse('ValidPassword123!').success,true);
});

test('invalid registration identifies every field without returning submitted values',async()=>{
 const response=await request(app).post('/api/auth/register').field({roleCode:'COMPANY',displayName:' ',email:'invalid',password:'Valid Password123',taxIdentifier:'?',contactName:'x'.repeat(121),coverageArea:'x'.repeat(301)});
 assert.equal(response.status,422);
 for(const field of ['displayName','email','password','taxIdentifier','contactName','coverageArea'])assert.ok(response.body.fieldErrors[field]?.length,field);
 assert.match(response.body.fieldErrors.password[0],/espacios/);
 assert.equal(JSON.stringify(response.body).includes('Valid Password123'),false);
});

test('contact and address enforce raw length at the API boundary',()=>{
 const values={displayName:'Perfil válido',contact:'x'.repeat(120),address:'x'.repeat(300)};
 assert.equal(profileInputSchema.safeParse(values).success,true);
 for(const patch of [{contact:'x'.repeat(121)},{contact:'x'.repeat(120)+' '},{address:'x'.repeat(301)}])assert.equal(profileInputSchema.safeParse({...values,...patch}).success,false);
});
