'use client';
import {useState,type FormEvent} from 'react';
import {useDispatch} from 'react-redux';
import {useAuth} from '../../../auth/hooks/useAuth';
import {setUser} from '../../../auth/store/authSlice';
import {profileInputSchema,type Profile} from '../../schemas/profileSchema';
import {updateProfile} from '../../services/profileService';
import {Button} from '../../../../shared/components/atoms/Button';
import {Input} from '../../../../shared/components/atoms/Input';
import {FormField} from '../../../../shared/components/molecules/FormField';
import {Alert} from '../../../../shared/components/molecules/Alert';
import {fieldErrorsFromIssues} from '../../../../shared/utils/fieldErrors';
import {ApiRequestError} from '../../../auth/services/sessionService';
export function ProfileEditor({profile,onSaved,onCancel}:{profile:Profile;onSaved:(value:Profile)=>void;onCancel:()=>void}){
 const [name,setName]=useState(profile.displayName);const [contact,setContact]=useState(profile.contact);const [address,setAddress]=useState(profile.address);const [busy,setBusy]=useState(false);const [error,setError]=useState('');const {user}=useAuth();const dispatch=useDispatch();
 const [fields,setFields]=useState<Record<string,string[]>>({});
 async function submit(event:FormEvent){event.preventDefault();if(busy)return;setError('');setFields({});const parsed=profileInputSchema.safeParse({displayName:name,contact,address});if(!parsed.success){setFields(fieldErrorsFromIssues(parsed.error.issues));setError('Revisa los campos señalados.');return;}
  setBusy(true);try{const updated=await updateProfile(parsed.data);if(user)dispatch(setUser({...user,displayName:updated.displayName}));onSaved(updated);}catch(cause){if(cause instanceof ApiRequestError)setFields(cause.fieldErrors);setError(cause instanceof Error?cause.message:'No se pudo guardar el perfil.');}finally{setBusy(false);}
 }
 return <form className="profile-editor" onSubmit={submit} noValidate><h2>Editar perfil</h2><FormField id="profile-name" label={profile.roleCode==='COMPANY'?'Nombre de la empresa':'Nombre'} error={fields.displayName?.[0]}><Input id="profile-name" required minLength={2} maxLength={120} autoComplete="name" disabled={busy} value={name} onChange={e=>setName(e.target.value.slice(0,120))} aria-invalid={!!fields.displayName} aria-describedby={fields.displayName?'profile-name-error':undefined}/></FormField>
 <FormField id="profile-contact" label="Contacto" error={fields.contact?.[0]}><Input id="profile-contact" maxLength={120} disabled={busy} value={contact} onChange={e=>setContact(e.target.value.slice(0,120))} placeholder="Teléfono u otro dato de contacto" aria-invalid={!!fields.contact} aria-describedby={`profile-contact-help${fields.contact?' profile-contact-error':''}`}/><small id="profile-contact-help">{contact.length}/120 caracteres</small></FormField>
 <FormField id="profile-address" label="Dirección o zona" error={fields.address?.[0]}><Input id="profile-address" maxLength={300} autoComplete="street-address" disabled={busy} value={address} onChange={e=>setAddress(e.target.value.slice(0,300))} aria-invalid={!!fields.address} aria-describedby={`profile-address-help${fields.address?' profile-address-error':''}`}/><small id="profile-address-help">{address.length}/300 caracteres</small></FormField>
 <p>Contacto y dirección son opcionales. El correo de acceso se conserva.</p>{error&&<Alert isError>{error}</Alert>}<div className="actions"><Button type="submit" disabled={busy}>{busy?'Guardando…':'Guardar perfil'}</Button><Button className="button-secondary" disabled={busy} onClick={onCancel}>Cancelar</Button></div></form>;
}
