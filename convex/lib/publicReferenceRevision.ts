// Only public recommendation fields. This fingerprint is a change detector,
// not a secret, proof of verification, or a replacement for source approval.
const fields={
 service:['name','organizationName','servicePointType','classification','region','district','ward','physicalLocation','latitude','longitude','serviceCoverageRegions','issueCategories','serviceTypes','jurisdiction','referralCapability','eligibility','openingHours','walkIn','appointmentRequired','remoteSupport','phoneSupport','phone','currentIntakeState','emergencyCapability','languages','disabilityAccess','privacyAvailable','genderSensitive'],
 paralegal:['fullName','phone','region','district','ward','bio','photoUrl','specializations','languages','availabilityStatus'],
 research:['scope','titleEn','titleSw','bodyEn','bodySw','phone','email','address','region','district','sourceUrls','reviewDueAt','reviewedAt'],
} as const;
export async function publicReferenceRevision(kind:keyof typeof fields,record:Record<string,unknown>){
 const arrayFields=new Set(['serviceCoverageRegions','issueCategories','serviceTypes','languages','specializations','sourceUrls']);
 const value=fields[kind].map(key=>[key,record[key]??(arrayFields.has(key)?[]:key==='availabilityStatus'?'unknown':null)]);
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify([kind,value])));
 return Array.from(new Uint8Array(hash),byte=>byte.toString(16).padStart(2,'0')).join('');
}
