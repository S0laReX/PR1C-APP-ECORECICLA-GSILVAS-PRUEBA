const {z}=require('zod');
const emailSchema=z.string().trim().email('Escribe un correo válido.').max(254,'El correo admite hasta 254 caracteres.').transform(value=>value.toLowerCase());
const passwordSchema=z.string().min(12,'Usa al menos 12 caracteres.').max(128,'La contraseña admite hasta 128 caracteres.').regex(/^\S+$/u,'La contraseña no puede contener espacios.').regex(/[A-Za-z]/,'Incluye al menos una letra.').regex(/[0-9]/,'Incluye al menos un número.');
const base={displayName:z.string().trim().min(2,'Escribe un nombre de al menos 2 caracteres.').max(120,'El nombre admite hasta 120 caracteres.'),email:emailSchema,password:passwordSchema};
const registerSchema=z.discriminatedUnion('roleCode',[
 z.object({...base,roleCode:z.literal('USER')}).strict(),
 z.object({...base,roleCode:z.literal('COMPANY'),taxIdentifier:z.string().trim().regex(/^[A-Za-z0-9-]{4,40}$/,'El RUC/NIT requiere de 4 a 40 letras, números o guiones.'),contactName:z.string().trim().min(2,'Escribe un contacto de al menos 2 caracteres.').max(120,'El contacto admite hasta 120 caracteres.'),coverageArea:z.string().trim().min(3,'Escribe una zona de al menos 3 caracteres.').max(300,'La zona admite hasta 300 caracteres.')}).strict()
]);
const loginSchema=z.object({email:emailSchema,password:z.string().min(1).max(128)}).strict();
module.exports={registerSchema,emailSchema,passwordSchema,loginSchema};
