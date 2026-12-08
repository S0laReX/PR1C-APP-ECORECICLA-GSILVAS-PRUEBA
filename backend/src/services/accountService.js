const {randomUUID}=require('node:crypto');
const {sanitizeVerificationPdf}=require('./verificationDocumentService');
const {pool}=require('../config/database');
const {registerSchema}=require('../schemas/authSchema');
const {hashPassword}=require('./passwordService');
const {normalizePhoto}=require('./publicationService');
const User=require('../models/User');
const CompanyProfile=require('../models/CompanyProfile');
const CustomModelError=require('../utils/customModelError');
const fieldValidationError=require('../utils/fieldValidationError');
/** PROJECT PUBLIC ACCOUNT @param {import('../models/User').UserContext} user */
function publicUser(user){return {userUUID:user.userUUID,displayName:user.userDisplayName,email:user.userEmail,roleCode:user.userRoleCode,accountStatus:user.userAccountStatus,verificationStatus:user.userVerificationStatus};}
/** VALIDATE PRIVATE VERIFICATION DOCUMENT @param {Express.Multer.File|undefined} file @returns {Promise<{documentContent:Buffer,documentMime:'application/pdf'|'image/jpeg'}>} */
async function validateDocument(file){
 if(!file||file.size<4||file.size>5242880)throw new CustomModelError('CompanyProfile','Adjunta un documento PDF o imagen de hasta 5 MiB.','DOCUMENT_INVALID');
 if(file.buffer.subarray(0,5).toString()==='%PDF-'){
  return {documentContent:await sanitizeVerificationPdf(file.buffer),documentMime:'application/pdf'};
 }
 try{return {documentContent:await normalizePhoto(file),documentMime:'image/jpeg'};}
 catch{throw new CustomModelError('CompanyProfile','Usa un PDF válido o una imagen JPEG, PNG o WebP.','DOCUMENT_INVALID');}
}
/** REGISTER USER OR COMPANY @param {unknown} body @param {Express.Multer.File|undefined} file */
async function registerAccount(body,file){
 const parsed=registerSchema.safeParse(body);if(!parsed.success)throw fieldValidationError('User',parsed.error);
 const data=parsed.data;
 if(data.roleCode==='USER'&&file)throw new CustomModelError('User','El documento solo corresponde al registro de empresas.');
 const document=data.roleCode==='COMPANY'?await validateDocument(file):null;
 const passwordHash=await hashPassword(data.password);const connection=await pool.getConnection();
 try{
  await connection.beginTransaction();
  const user=await User.create({userUUID:randomUUID(),displayName:data.displayName,email:data.email,passwordHash,roleCode:data.roleCode,verificationDocumentKey:document?randomUUID():null},connection);
  if(data.roleCode==='COMPANY'&&document)await CompanyProfile.create({userId:user.userId,taxIdentifier:data.taxIdentifier,contactName:data.contactName,coverageArea:data.coverageArea,...document},connection);
  await connection.commit();return publicUser(user);
 }catch(error){await connection.rollback();if(error&&typeof error==='object'&&'code'in error&&error.code==='ER_DUP_ENTRY'){
  const taxConflict='sqlMessage'in error&&String(error.sqlMessage).includes('uq_company_tax');
  const field=taxConflict?'taxIdentifier':'email';const message=taxConflict?'Este RUC/NIT ya está registrado.':'Este correo ya está registrado.';
  throw new CustomModelError('User',message,'ACCOUNT_EXISTS',409,{[field]:[message]});
 }throw error;}
 finally{connection.release();}
}
module.exports={registerAccount,publicUser,validateDocument};
