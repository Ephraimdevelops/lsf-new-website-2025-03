import { useAuth } from "../src/auth";
import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useAction, useMutation, useQuery } from 'convex/react';
import { useEffect, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import type { FunctionReturnType } from 'convex/server';
import type { Id } from '../../convex/_generated/dataModel';
import { api } from '../src/backend/api';
import { usePublicDirectoryQuery } from '../src/backend/usePublicDirectoryQuery';
import { withRequestDeadline } from '../src/backend/requestDeadline';
import { Screen } from '../src/components/Screen';
import { CivicPageHeader } from '../src/components/CivicPageHeader';
import { ProviderThumbnail } from '../src/components/ProviderThumbnail';
import { BrandLoading } from '../src/components/BrandLoading';
import { Button } from '../src/components/Button';
import { useLanguage } from '../src/i18n';
import { colors, type } from '../src/theme';

type Published = FunctionReturnType<typeof api.paralegals.getPublishedProfile>;
export default function ParalegalProfileScreen(){
  const {locale}=useLanguage(),sw=locale==='sw',t=(a:string,b:string)=>sw?a:b;
  const params=useLocalSearchParams<{id?:string;sourceId?:string;name?:string;region?:string}>();
  const capability=useQuery(api.ops.getSystemStatus,{});
  const available=capability?.publishedDirectoryProfilesAvailable===true;
  const {data:registered,failed:registeredFailed,retry:retryRegistered}=usePublicDirectoryQuery(api.paralegals.getPublicProfile,{id:!params.sourceId&&params.id?params.id as Id<'paralegal_applications'>:undefined});
  const {isSignedIn}=useAuth();
  const openChat=useMutation(api.paralegalChats.open);
  const [openingChat,setOpeningChat]=useState(false);
  const lookup=useAction(api.paralegals.getPublishedProfile);
  const [published,setPublished]=useState<Published>(),[failed,setFailed]=useState(false),[retry,setRetry]=useState(0),[contactError,setContactError]=useState('');
  useEffect(()=>{
    let current=true;setPublished(undefined);setFailed(false);setContactError('');
    if(params.sourceId&&available)void withRequestDeadline(lookup({sourceId:params.sourceId})).then(value=>{if(current)setPublished(value);}).catch(()=>{if(current)setFailed(true);});
    return()=>{current=false;};
  },[params.sourceId,available,lookup,retry]);
  const registeredPerson=!params.sourceId?registered:undefined;
  const contact=params.sourceId?published?.profile:registeredPerson;
  const loading=params.sourceId?capability===undefined||(available&&published===undefined&&!failed):!!params.id&&registered===undefined&&!registeredFailed;
  const unavailable=params.sourceId?failed||published?.available===false||capability!==undefined&&!available:registeredFailed;
  const title=t('Wasifu wa msaidizi','Paralegal profile');
  if(loading)return <Screen><CivicPageHeader back compact title={title}/><BrandLoading compact task="services"/></Screen>;
  if(!contact)return <Screen><CivicPageHeader back compact title={title}/><View style={styles.section}><Text accessibilityRole="header" style={styles.name}>{unavailable?t('Wasifu haujapatikana kwa sasa','Profile temporarily unavailable'):t('Wasifu huu haupatikani','This profile is unavailable')}</Text><Text style={styles.body}>{t('Rudi kwenye utafutaji kuona mawasiliano ya sasa.','Return to search for current contacts.')}</Text>{unavailable?<Button variant="quiet" label={t('Jaribu tena','Retry')} onPress={()=>{setRetry(value=>value+1);retryRegistered();}}/>:null}<Button label={t('Tafuta msaada','Find help')} onPress={()=>router.replace('/find-services')}/></View></Screen>;
  const location=[contact.ward,contact.district,contact.region].filter(Boolean).join(', ');
  const name=contact.fullName,phone=contact.phone;
  // Only the live approved projection can supply a verification badge or specialism.
  const isVerified=!!registeredPerson?.isVerified&&!params.sourceId;
  const specialties=registeredPerson?.specializations??[],languages=registeredPerson?.languages??[];
  async function openContact(method:'tel'|'sms'){
    if(!phone)return;setContactError('');
    try{await Linking.openURL(method+':'+phone.replace(/[^\d+]/g,''));}
    catch{setContactError(t('Haijafunguka. Unaweza kunakili namba hii.','Could not open. You can copy this number.'));}
  }
  return <Screen>
    <CivicPageHeader back compact title={title}/>
    <View style={styles.hero}><ProviderThumbnail kind="paralegal" name={name} photoUri={registeredPerson?.photoUrl} size={76}/><View style={styles.copy}><Text accessibilityRole="header" style={styles.name}>{name}</Text><Text style={styles.badge}>{isVerified?t('Wasifu wa programu uliothibitishwa','Verified app profile'):t('Orodha ya umma ya LSF','LSF public directory')}</Text><Text style={styles.body}>{location}</Text></View></View>
    {registeredPerson?.acceptsDirectMessages && capability?.paralegalChatAvailable ? <Button label={t("Tuma ujumbe kwenye programu","Message in the app")} loading={openingChat} onPress={async()=>{
      if(!isSignedIn){router.push("/sign-in");return;}
      if(openingChat)return;
      setOpeningChat(true);setContactError("");
      try {const id=await openChat({profileId:registeredPerson._id});router.push({pathname:"/paralegal-chat/[id]",params:{id}});}
      catch {setContactError(t("Ujumbe haupatikani kwa sasa.","Messaging is currently unavailable."));}
      finally {setOpeningChat(false);}
    }} />:null}
    {registeredPerson?.presence==="online" ? <Text style={styles.badge}>{t("Mtandaoni sasa","Online now")}</Text> : null}
    {registeredPerson && (registeredPerson.completedCases>0 || registeredPerson.rating!=null) ? <View style={styles.detail}>
      {registeredPerson.completedCases>0 ? <Text style={styles.label}>{registeredPerson.completedCases} {t("kesi za hivi karibuni zilizofungwa","recent cases closed in the app")}</Text>:null}
      {registeredPerson.rating!=null ? <Text style={styles.body}>★ {registeredPerson.rating.toFixed(1)} / 5 · {registeredPerson.reviewCount} {t("tathmini za wanufaika","beneficiary ratings")}</Text>:null}
    </View>:null}
    <View style={styles.actions}>{phone?<><Pressable accessibilityRole="button" style={styles.primary} onPress={()=>void openContact('tel')}><Ionicons name="call-outline" size={18} color="white"/><Text style={styles.primaryText}>{t('Piga simu','Call')}</Text></Pressable><Pressable accessibilityRole="button" style={styles.secondary} onPress={()=>void openContact('sms')}><Ionicons name="chatbubble-outline" size={18} color={colors.burgundy}/><Text style={styles.link}>{t('SMS','Text message')}</Text></Pressable></>:null}</View>
    {phone?<View style={styles.detail}><Text style={styles.label}>{t('Simu','Phone')}</Text><Text selectable style={styles.body}>{phone}</Text></View>:null}
    {contactError?<Text accessibilityRole="alert" style={styles.body}>{contactError}</Text>:null}
    {registeredPerson?.bio?<View style={styles.detail}><Text style={styles.label}>{t('Kuhusu msaidizi','About')}</Text><Text style={styles.body}>{registeredPerson.bio}</Text></View>:null}
    <View style={styles.detail}><Text style={styles.label}>{t('Anakusaidia kwa nini?','Areas of support')}</Text><Text style={styles.body}>{specialties.length?specialties.join(' · '):t('Wasiliana naye kuthibitisha kama anaweza kusaidia tatizo lako.','Contact this person to confirm whether they can help with your issue.')}</Text></View>
    {languages.length?<View style={styles.detail}><Text style={styles.label}>{t('Lugha','Languages')}</Text><Text style={styles.body}>{languages.join(' · ')}</Text></View>:null}
    {registeredPerson?.meetingPoint?<Pressable accessibilityRole="button" style={styles.detail} onPress={()=>router.push({pathname:'/service/[id]',params:{id:String(registeredPerson.meetingPoint!.id)}})}><Text style={styles.label}>{t('Ofisi ya umma','Public office')}</Text><Text style={styles.link}>{registeredPerson.meetingPoint.name} →</Text></Pressable>:null}
    <View style={styles.detail}><Text style={styles.label}>{t('Kabla ya kuwasiliana','Before contacting')}</Text><Text style={styles.body}>{t('Thibitisha upatikanaji, muda na mahali pa kukutana. Kuona wasifu au kupiga simu hakutumi ombi au nyaraka zako.','Confirm availability, hours and a meeting place. Viewing a profile or calling does not send your request or documents.')}</Text>{params.sourceId?<Text style={styles.meta}>{t('Haya ni mawasiliano yaliyotangazwa. Hayathibitishi akaunti ya programu, utaalamu au nafasi ya kupokea ombi.','This is a published contact, not confirmation of an app account, specialism or capacity to accept a request.')}</Text>:null}</View>
    {registeredPerson?<><Button variant="secondary" label={t('Omba miadi','Request an appointment')} onPress={()=>router.push({pathname:'/appointments',params:{providerName: name,providerDistrict: location,providerPhone: phone??''}})}/><Text style={styles.meta}>{t('Miadi inahitaji kuthibitishwa.','An appointment needs confirmation.')}</Text></>:null}
    <Button variant="quiet" label={t('Omba msaada kupitia programu','Ask for help through the app')} onPress={()=>router.push('/intake')}/>
  </Screen>;
}
const styles=StyleSheet.create({hero:{flexDirection:'row',alignItems:'center',gap:16,paddingVertical:24},copy:{flex:1,minWidth:0,gap:6},name:{fontFamily:type.semibold,fontSize:23,lineHeight:30,color:colors.ink},badge:{fontFamily:type.medium,fontSize:12,color:colors.teal},body:{fontFamily:type.regular,fontSize:14,lineHeight:22,color:colors.inkMuted},meta:{fontFamily:type.regular,fontSize:12,lineHeight:19,color:colors.inkMuted},label:{fontFamily:type.semibold,fontSize:14,lineHeight:21,color:colors.ink},detail:{paddingVertical:17,gap:7,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:'#E5E1E3'},actions:{flexDirection:'row',flexWrap:'wrap',gap:10,marginBottom:10},primary:{minHeight:48,paddingHorizontal:22,borderRadius:24,backgroundColor:colors.burgundy,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8},primaryText:{fontFamily:type.medium,fontSize:14,color:'white'},secondary:{minHeight:48,paddingHorizontal:18,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8},link:{fontFamily:type.medium,fontSize:14,lineHeight:21,color:colors.burgundy},section:{gap:16,paddingVertical:24}});
