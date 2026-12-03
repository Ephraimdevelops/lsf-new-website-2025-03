import {useLanguage} from '@/providers/LanguageProvider';
import LSFPersonalAssistant from './LSFChatbot';

export default function LSFChatbotFullPage(){
 const {locale}=useLanguage();
 return <main className="mx-auto h-[100dvh] w-full max-w-2xl p-3 sm:p-4">
  <h1 className="sr-only">Haki Yangu AI</h1>
  <LSFPersonalAssistant forceOpen fullPage language={locale==='sw'?'swahili':'english'}/>
 </main>;
}
