const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const ts=require('typescript');
function load(relative,overrides={}){
 const filename=path.resolve(__dirname,'../src',relative);
 const compiled=ts.transpileModule(fs.readFileSync(filename,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const module={exports:{}};
 const resolve=name=>overrides[name]||(name.startsWith('.')?load(path.relative(path.resolve(__dirname,'../src'),path.resolve(path.dirname(filename),name+'.ts')),overrides):require(name));
 new Function('module','exports','require',compiled)(module,module.exports,resolve);
 return module.exports;
}

test('suspension and reactivation decode the real API envelope without displaying Zod JSON',async()=>{
 const {decodeApiResponse}=load('shared/services/apiResponse.ts');
 let calls=0;
 const services=load('features/admin/services/accountService.ts',{
  '../../auth/services/sessionService':{authenticatedRequest:async(url,init,envelope)=>{
   calls++;
   const status=JSON.parse(init.body).status;
   const body={success:true,message:status==='SUSPENDED'?'Cuenta suspendida.':'Cuenta reactivada.',data:{userUUID:'00000000-0000-4000-8000-000000000001',displayName:'Test User',roleCode:'USER',previousStatus:status==='ACTIVE'?'SUSPENDED':'ACTIVE',accountStatus:status,verificationStatus:'NOT_REQUIRED',changedAt:'2026-11-24T16:00:00Z'}};
   return decodeApiResponse(Response.json(body),envelope);
  }}
 });
 for(const status of ['SUSPENDED','ACTIVE']){
  const result=await services.updateManagedAccountStatus('00000000-0000-4000-8000-000000000001',status);
  assert.equal(result.data.accountStatus,status);
  assert.match(result.message,/Cuenta/);
 }
 assert.equal(calls,2);
});

test('registration and profile rules agree with server limits and whitespace policy',()=>{
 const frontend=load('features/auth/schemas/authSchema.ts');
 const backend=require('../../backend/src/schemas/authSchema');
 const account={roleCode:'COMPANY',displayName:'Empresa',email:'valid@example.test',password:'ValidPassword123',taxIdentifier:'TEST-1234',contactName:'Contacto',coverageArea:'Centro'};
 for(const patch of [{},{password:'Valid Password123'},{password:'ValidPassword123\u00a0'},{contactName:'x'.repeat(121)},{coverageArea:'x'.repeat(301)},{taxIdentifier:'?'}]){
  const value={...account,...patch};assert.equal(frontend.registrationSchema.safeParse(value).success,backend.registerSchema.safeParse(value).success);
 }
 const profile=load('features/profile/schemas/profileSchema.ts');
 assert.equal(profile.profileInputSchema.safeParse({displayName:'Perfil',contact:'x'.repeat(121),address:''}).success,false);
});

test('ranking accepts approved companies with zero monthly points',()=>{
 const {rankingSchema}=load('features/rankings/schemas/rankingSchema.ts');
 const entry={companyUUID:'00000000-0000-4000-8000-000000000001',companyName:'Empresa sin puntos',points:0,position:1};
 const result=rankingSchema.parse({month:'2026-11',timeZone:'America/La_Paz',items:[entry],ownEntry:entry,meta:{page:1,limit:20,total:1}});
 assert.equal(result.items[0].points,0);
});
