import React, { useEffect, useMemo, useRef, useState } from "react";
import { Send, X, Phone, Heart, MessageCircle, Volume2, VolumeX, Scale, WifiOff, AlertTriangle } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import { useVisitorId } from "@/hooks/useVisitorId";
import { useQuery, useMutation, useAction } from "convex/react";
import {WebsiteChatClient,hasWebsiteConsent,saveWebsiteConsent,removeWebsiteConsent} from "@/lib/websiteAi/client";
import { api } from "../../../../convex/_generated/api";
import {WEBSITE_AI_NOTICE,WEBSITE_AI_AGREEMENT} from '../../../../shared/websiteAiPolicy';
import {AlertDialog,AlertDialogContent,AlertDialogHeader,AlertDialogTitle,AlertDialogDescription,AlertDialogFooter,AlertDialogCancel,AlertDialogAction} from "@/components/ui/alert-dialog";

export const designTokens = {
  colors: {
    primary: {
      50: "#fdf2f8",
      100: "#fce7f3",
      500: "#931E5C",
      600: "#7A184C",
      700: "#6B1542",
      900: "#4C0F2E",
    },
    gray: {
      50: "#F9FAFB",
      100: "#F3F4F6",
      200: "#E5E7EB",
      300: "#D1D5DB",
      600: "#4B5563",
      700: "#374151",
    },
    success: "#22C55E",
    danger: "#DC2626",
    accent: "#F59E0B",
  }
};

type Message = {
  id: string;
  text: string;
  sender: "user" | "assistant" | "system";
  timestamp: Date;
  sources?: Array<{id:string;title:string;url?:string}>;
};

interface LSFPersonalAssistantProps {
  forceOpen?: boolean;
  fullPage?: boolean;
  env?: "test" | "production";
  initialThreadId?: string | null;
  language?: "swahili" | "english";
}

function welcomeText(language: "swahili" | "english") {
  return language === "swahili" ? "Habari, mimi ni Haki Yangu AI, msaidizi wa LSF. Ungependa nikusaidie nini?" : "Hi, I’m Haki Yangu AI, LSF’s assistant. What would you like help with?";
}

// ==========================================
// LIABILITY DISCLAIMER MODAL COMPONENT
// ==========================================
interface DisclaimerModalProps {
  language: "swahili" | "english";
  onAccept: () => void;
  onDecline: () => void;
}

const DisclaimerModal: React.FC<DisclaimerModalProps> = ({ language, onAccept, onDecline }) => {
  const sw=language==='swahili';
  return <AlertDialog open><AlertDialogContent lang={sw?'sw':'en'} onEscapeKeyDown={onDecline} style={{width:"calc(100% - 2rem)"}} className="z-[90] max-h-[85dvh] max-w-md overflow-y-auto rounded-2xl"><AlertDialogHeader>
    <AlertDialogTitle className="text-base">{sw?'Kabla ya kuanza':'Before we chat'}</AlertDialogTitle>
    <AlertDialogDescription className="whitespace-pre-line">{WEBSITE_AI_NOTICE[sw?'sw':'en']}</AlertDialogDescription>
  </AlertDialogHeader><a className="text-sm underline" href="/privacy">{sw?'Maelezo ya faragha':'Privacy information'}</a>
  <p className="text-sm">{WEBSITE_AI_AGREEMENT[sw?'sw':'en']}</p>
  <AlertDialogFooter><AlertDialogCancel onClick={onDecline}>{sw?'Sitaki':'Not now'}</AlertDialogCancel><AlertDialogAction onClick={onAccept}>{sw?'Nakubali':'I Agree'}</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>;
};

// ==========================================
// MAIN CHATBOT COMPONENT
// ==========================================

const LSFPersonalAssistant: React.FC<LSFPersonalAssistantProps> = ({
  forceOpen = false,
  fullPage = false,
  env,
  initialThreadId = null,
  language = "swahili",
}) => {
  void env;
  void initialThreadId; // Legacy vendor thread IDs never become guest capabilities.

  // Use the proper online status hook
  const isOnline = useOnlineStatus();

  // Liability disclaimer state
  const [hasAcceptedDisclaimer, setHasAcceptedDisclaimer] = useState<boolean>(() => hasWebsiteConsent());
  const [ended,setEnded]=useState(false);
  const [clearing,setClearing]=useState(false);
  const [clearConfirm,setClearConfirm]=useState(false);

  const [isOpen, setIsOpen] = useState(forceOpen);
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "welcome-1",
      text: welcomeText(language),
      sender: "assistant",
      timestamp: new Date(),
    },
  ]);
  const [inputText, setInputText] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [showQuickActions, setShowQuickActions] = useState(true);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const sendLock = useRef(false);
  const displayedQuestion=useRef<string|null>(null);
  const uiEpoch=useRef(0),activeUI=useRef(true),clearLock=useRef(false);

  const quickActions = useMemo(() => [
    {text:language==='swahili'?'Msaada wa kisheria':'Legal help',icon:<Scale className="h-4 w-4"/>},
    {text:language==='swahili'?'Tafuta msaidizi wa kisheria':'Find a paralegal',icon:<Phone className="h-4 w-4"/>},
    {text:language==='swahili'?'Kuhusu LSF':'About LSF',icon:<MessageCircle className="h-4 w-4"/>},
    {text:language==='swahili'?'Msaada wa usalama':'Safety help',icon:<Heart className="h-4 w-4"/>},
  ],[language]);

  // SYSTEM KILL SWITCH CHECK
  const systemStatus = useQuery(api.ops.getSystemStatus);
  const isMaintenance = systemStatus?.isMaintenance || false;
  const guestAvailable=systemStatus?.websiteAiAvailable===true&&!isMaintenance;

  // =====================================================
  // ANALYTICS: Count a session without copying chat text
  // =====================================================
  const logEvent = useMutation(api.analytics.logEvent);
  const startWebsiteSession=useAction(api.websiteAi.start);
  const askWebsiteQuestion=useAction(api.websiteAi.ask);
  const clearWebsiteSession=useAction(api.websiteAi.clear);
  const guestClient=useRef<WebsiteChatClient|null>(null);
  if(!guestClient.current)guestClient.current=new WebsiteChatClient({start:startWebsiteSession,ask:askWebsiteQuestion,clear:clearWebsiteSession});
  const client=guestClient.current;
  useEffect(()=>{activeUI.current=true;client.activate();return()=>{activeUI.current=false;uiEpoch.current++;client.dispose();};},[client]);
  const visitorId = useVisitorId();
  const hasLoggedSession = useRef(false);

  const trackSessionStart = () => {
    if (!hasLoggedSession.current) {
      hasLoggedSession.current = true;
      logEvent({
        type: "sara_session_start",
        resourceId: `guest-chat-${Date.now()}`,
        resourceType: "sara_chat",
        visitorId: visitorId,
      });
    }
  };

  // =====================================================

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches?"auto":"smooth", block:"nearest" });
  }, [messages, isTyping]);

  useEffect(() => {
    if (isOpen && inputRef.current && hasAcceptedDisclaimer) {
      inputRef.current.focus();
    }
  }, [isOpen, hasAcceptedDisclaimer]);

  useEffect(() => {
    if (inputText.trim() !== "" || messages.some(m => m.sender === "user" && m.id.startsWith("u-"))) {
      setShowQuickActions(false);
    }
  }, [inputText, messages]);

  const handleAcceptDisclaimer = () => {
    saveWebsiteConsent();
    setHasAcceptedDisclaimer(true);
  };

  const handleDeclineDisclaimer = () => {
    removeWebsiteConsent();setHasAcceptedDisclaimer(false);setEnded(true);if(!fullPage)setIsOpen(false);
  };

  const playNotificationSound = () => {
    if (!soundEnabled) return;
    const audio = new Audio(
      "data:audio/wav;base64,UklGRnoGAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQoGAACBhYqFbF1fdJivrJBhNjVgodDbq2EcBj+a2/LDciUFLIHO8tiJNwgZaLvt559NEAxQp+PwtmMcBjiR1/LMeSwFJHfH8N2QQAoUXrTp66hVFApGn+DyvGIcCz2b3u+/cSEEKIHN7tWFNwgZaLvt559NEAxQp+PwtmIcBjiR2O/NeSsFJHfH8N+PPwhUorHo7aJVFApGn+DywGIcCz2b3e6/cSAEKYDN7tWFNwkZZ7zs56BODwxPqeHttmMcBjiS2O/NeSsFJHfH8N+PPg=="
    );
    audio.volume = 0.25;
    audio.play().catch(() => { });
  };

  const sendMessageToAPI = async (messageText: string) => {
    if(sendLock.current||clearLock.current||!isOnline||!guestAvailable||ended||!hasAcceptedDisclaimer)return;
    const epoch=uiEpoch.current;sendLock.current=true;setIsTyping(true);
    try{
      const data=await client.send(messageText,language==='swahili'?'sw':'en',hasAcceptedDisclaimer);
      if(!activeUI.current||epoch!==uiEpoch.current||data.status==='cancelled')return;
      if(data.status==='complete'){
        setMessages(previous=>[...previous,{id:`a-${Date.now()}`,text:(data.recoveredQuestion?(language==='swahili'?'Jibu la swali lako la awali:\n\n':'Reply to your earlier question:\n\n'):'')+data.reply,sender:'assistant',timestamp:new Date(),sources:data.cited}]);
        if(data.unsentMessage)setInputText(data.unsentMessage);else displayedQuestion.current=null;
        if(data.ended){setEnded(true);removeWebsiteConsent();}
        playNotificationSound();
      }else{
        setInputText(messageText);
        const waiting=data.status==='pending'||data.status==='busy',expired=data.status==='expired';
        const text=expired?(language==='swahili'?'Mazungumzo haya ya muda yameisha. Anza mazungumzo mapya na unikumbushe kwa ufupi unachohitaji.':'This temporary conversation has ended. Start a new chat and briefly remind me what you need.'):waiting?(language==='swahili'?'Jibu bado linaandaliwa. Jaribu swali hili tena baada ya muda mfupi; halitatumwa mara mbili.':'A reply is still being prepared. Try this question again shortly; it will not be sent twice.'):(language==='swahili'?'Sijaweza kuthibitisha jibu. Swali lako bado lipo hapa; unaweza kujaribu tena.':'I couldn’t confirm the reply. Your question is still here; you can try again.');
        setMessages(previous=>[...previous,{id:`err-${Date.now()}`,text,sender:'system',timestamp:new Date()}]);
        if(expired||data.status==='consent_required'){setEnded(true);removeWebsiteConsent();}
      }
    }finally{if(activeUI.current&&epoch===uiEpoch.current){sendLock.current=false;setIsTyping(false);}}
  };

  const clearConversation=async(startNew=false)=>{
    if(clearLock.current)return;clearLock.current=true;uiEpoch.current++;setClearing(true);setIsTyping(false);
    try{
      const result=await client.clear();if(!activeUI.current)return;
      if(result.status==='cleared'){setMessages([{id:`cleared-${Date.now()}`,text:startNew?welcomeText(language):language==='swahili'?'Mazungumzo haya yamefutwa. Unaweza kuanza mazungumzo mapya.':'This conversation has been cleared. You can start a new chat.',sender:startNew?'assistant':'system',timestamp:new Date()}]);setInputText('');setEnded(!startNew);setClearConfirm(false);displayedQuestion.current=null;if(startNew){setHasAcceptedDisclaimer(false);setShowQuickActions(true);hasLoggedSession.current=false;}}
      else{setClearConfirm(false);setMessages(previous=>[...previous,{id:`clear-error-${Date.now()}`,text:language==='swahili'?'Sijaweza kuthibitisha kufutwa kwa mazungumzo. Tafadhali jaribu tena.':'I couldn’t confirm that the conversation was cleared. Please try again.',sender:'system',timestamp:new Date()}]);}
    }finally{clearLock.current=false;sendLock.current=false;if(activeUI.current)setClearing(false);}
  };
  const startNewConversation=()=>{displayedQuestion.current=null;if(client.hasSession||client.needsCleanup){void clearConversation(true);return;}setEnded(false);setHasAcceptedDisclaimer(false);setMessages([{id:`welcome-${Date.now()}`,text:welcomeText(language),sender:'assistant',timestamp:new Date()}]);setInputText('');setShowQuickActions(true);hasLoggedSession.current=false;};

  const handleSend = () => {
    if (!isOnline || sendLock.current || clearLock.current || !guestAvailable || ended) return;
    if (!hasAcceptedDisclaimer) return;

    const trimmed = inputText.trim();
    if (!trimmed || trimmed.length>2000) return;

    // =====================================================
    // ANALYTICS: Track first message as session start
    // =====================================================
    trackSessionStart();
    // =====================================================

    if(displayedQuestion.current!==trimmed)setMessages(prev => [...prev, { id: `u-${Date.now()}`, text: trimmed, sender: "user", timestamp: new Date() }]);
    displayedQuestion.current=trimmed;
    setInputText("");
    setShowQuickActions(false);
    sendMessageToAPI(trimmed);
  };

  const handleKeyDown: React.KeyboardEventHandler<HTMLInputElement> = (e) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); }
  };

  const handleQuickAction = (text: string) => {
    if (!isOnline || !hasAcceptedDisclaimer || sendLock.current || clearLock.current || !guestAvailable || ended) return;
    if(displayedQuestion.current!==text)setMessages(prev => [...prev, { id: `qa-${Date.now()}`, text, sender: "user", timestamp: new Date() }]);
    displayedQuestion.current=text;
    setShowQuickActions(false);
    sendMessageToAPI(text);
  };

  const formatTime = (date: Date) => new Date(date).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

  return (
    <div className={fullPage ? "w-full h-full" : "fixed bottom-4 right-4 z-50 font-sans"} lang={language==='swahili'?'sw':'en'} style={{
      ...(!fullPage?{width:"min(36rem, calc(100vw - 2rem))"}:{}),
      "--brand": designTokens.colors.primary[500],
      "--brand-600": designTokens.colors.primary[600],
      "--brand-700": designTokens.colors.primary[700],
      "--brand-900": designTokens.colors.primary[900],
      "--accent": designTokens.colors.accent,
    } as React.CSSProperties}>
      <AnimatePresence>
        {!fullPage && !isOpen && (
          <motion.button
            onClick={() => setIsOpen(true)}
            className="bg-white text-gray-800 p-4 rounded-lg shadow-lg hover:shadow-xl flex items-center gap-3 border border-gray-200"
            animate={{ scale: [1, 1.05, 1] }}
            transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
          >
            <MessageCircle className="w-6 h-6 text-[var(--brand)]" />
            <span className="text-lg font-medium">Chat with Haki Yangu AI</span>
          </motion.button>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {(fullPage || isOpen) && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 50 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 50 }}
            transition={{ duration: 0.3, ease: "easeOut" }}
            className="mx-auto bg-white w-full max-w-[36rem] min-h-0 flex flex-col shadow-xl rounded-2xl border border-gray-100 overflow-hidden relative"
            style={{height:fullPage?"100%":"min(46rem, calc(100dvh - 2rem))"}}
          >
            {/* MAINTENANCE MODE OVERLAY */}
            {systemStatus!==undefined && !guestAvailable && (
              <div className="absolute inset-0 z-[60] bg-white flex flex-col items-center justify-center p-8 text-center">
                <div className="bg-red-100 p-4 rounded-full mb-4">
                  <AlertTriangle className="w-12 h-12 text-red-600" />
                </div>
                <h2 className="text-2xl font-bold text-gray-900 mb-2">
                  {language === "swahili" ? "AI haipatikani kwa sasa" : "AI is currently unavailable"}
                </h2>
                <p className="text-gray-600 max-w-sm mb-6">
                  {language === "swahili"
                    ? "Unaweza bado kutafuta huduma za msaada. Tafadhali jaribu AI tena baadaye."
                    : "You can still find support services. Please try AI again later."}
                </p>
                <a href="/find-help" className="mb-3 font-semibold underline">{language==='swahili'?'Tafuta Msaada':'Find Help'}</a>
                <button onClick={()=>setClearConfirm(true)} className="mb-3 underline">{language==='swahili'?'Futa mazungumzo':'Clear conversation'}</button>
                <button
                  onClick={() => setIsOpen(false)}
                  className="px-6 py-2 bg-gray-200 text-gray-800 font-semibold rounded-lg hover:bg-gray-300 transition-colors"
                >
                  {language === "swahili" ? "Funga" : "Close"}
                </button>
              </div>
            )}

            {/* DISCLAIMER MODAL - Shows first */}
            <AnimatePresence>
              {!hasAcceptedDisclaimer && !ended && guestAvailable && (
                <DisclaimerModal
                  language={language}
                  onAccept={handleAcceptDisclaimer}
                  onDecline={handleDeclineDisclaimer}
                />
              )}
            </AnimatePresence>

            <AlertDialog open={clearConfirm} onOpenChange={value=>{if(!clearing)setClearConfirm(value);}}><AlertDialogContent lang={language==='swahili'?'sw':'en'} style={{width:"calc(100% - 2rem)"}} className="z-[90] rounded-2xl"><AlertDialogHeader><AlertDialogTitle className="text-base">{language==='swahili'?'Ufute mazungumzo haya?':'Clear this conversation?'}</AlertDialogTitle><AlertDialogDescription>{language==='swahili'?'Ujumbe na kumbukumbu za mazungumzo haya zitaondolewa.':'The messages and saved context for this conversation will be removed.'}</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel disabled={clearing}>{language==='swahili'?'Ghairi':'Cancel'}</AlertDialogCancel><AlertDialogAction disabled={clearing} onClick={event=>{event.preventDefault();void clearConversation();}}>{clearing?(language==='swahili'?'Inafuta…':'Clearing…'):(language==='swahili'?'Futa':'Clear')}</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
            {/* Header with Clean Design */}
            <div className="bg-white text-gray-800 px-4 py-3 flex gap-3 justify-between items-center rounded-t-2xl border-b border-gray-100">
              <h2 className="min-w-0 text-base font-semibold leading-6">Haki Yangu AI</h2>
              <div className="flex shrink-0 items-center gap-2">
                <button disabled={clearing} onClick={()=>setClearConfirm(true)} aria-label={language==='swahili'?'Futa mazungumzo':'Clear conversation'} className="min-h-11 text-sm underline">{language==='swahili'?'Futa':'Clear'}</button>
                <button onClick={() => setSoundEnabled(!soundEnabled)} aria-label={language==='swahili'?(soundEnabled?'Zima sauti':'Washa sauti'):(soundEnabled?'Mute notification sound':'Enable notification sound')} className="flex min-h-11 min-w-11 items-center justify-center hover:opacity-80 transition-opacity">
                  {soundEnabled ? <Volume2 className="w-5 h-5 text-gray-600" /> : <VolumeX className="w-5 h-5 text-gray-600" />}
                </button>
                {!fullPage && (
                  <button onClick={() => setIsOpen(false)} aria-label={language==='swahili'?'Funga mazungumzo':'Close chat'} className="flex min-h-11 min-w-11 items-center justify-center hover:opacity-80 transition-opacity">
                    <X className="w-5 h-5 text-gray-600" />
                  </button>
                )}
              </div>
            </div>

            {/* Enhanced Offline Indicator */}
            <AnimatePresence>
              {!isOnline && (
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="bg-yellow-500 text-black px-4 py-3 text-sm font-medium flex items-center justify-center gap-2"
                >
                  <WifiOff className="w-5 h-5" />
                  <span>
                    {language === "swahili"
                      ? "Mtandao haupo - Haki Yangu AI hawezi kujibu"
                      : "You are offline - Haki Yangu AI cannot respond"}
                  </span>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Messages with Cleaner Layout */}
            <div className="flex-1 p-6 overflow-y-auto space-y-4 bg-gray-50">
              <div role="log" aria-live="polite" aria-relevant="additions" aria-atomic="false" aria-label={language==='swahili'?'Mazungumzo na Haki Yangu AI':'Conversation with Haki Yangu AI'} className="space-y-4">
              {messages.map((msg) => (
                <motion.div
                  key={msg.id}
                  initial={{ opacity: 0, x: msg.sender === "user" ? 30 : -30, y: 10 }}
                  animate={{ opacity: 1, x: 0, y: 0 }}
                  transition={{ duration: 0.4, ease: "easeOut" }}
                  className={`flex items-start ${msg.sender === "user" ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[75%] px-4 py-3 rounded-xl shadow-sm ${msg.sender === "user"
                      ? "bg-gray-200 text-gray-800"
                      : "bg-white text-gray-900 border border-gray-100"
                      }`}
                  >
                    <div className="whitespace-pre-wrap break-words text-base leading-relaxed">{msg.text}</div>
                    {!!msg.sources?.length&&<details className="mt-2 text-sm"><summary className="cursor-pointer">{language==='swahili'?'Vyanzo':'Sources'}</summary><ul className="mt-2 space-y-2">{msg.sources.map(source=><li key={source.id}>{source.url&&/^https?:\/\//i.test(source.url)?<a className="break-words underline" href={source.url} target="_blank" rel="noopener noreferrer">{source.title}</a>:<span>{source.title}</span>}</li>)}</ul></details>}
                    <div className="text-xs opacity-60 mt-1 text-right">{formatTime(msg.timestamp)}</div>
                  </div>
                </motion.div>
              ))}
              </div>
              {isTyping && (
                <motion.div
                  className="flex justify-start items-center" role="status" aria-live="polite"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.3 }}
                >
                  <div className="bg-white px-4 py-2 rounded-xl shadow-sm flex gap-1"><span className="sr-only">{language==='swahili'?'Haki Yangu AI inaandaa jibu':'Haki Yangu AI is preparing a reply'}</span>
                    <motion.span
                      initial={{ y: 0 }}
                      animate={{ y: [-2, 2, -2] }}
                      transition={{ duration: 0.6, repeat: Infinity, ease: "easeInOut" }}
                      className="w-2 h-2 bg-gray-300 rounded-full"
                    />
                    <motion.span
                      initial={{ y: 0 }}
                      animate={{ y: [-2, 2, -2] }}
                      transition={{ duration: 0.6, repeat: Infinity, ease: "easeInOut", delay: 0.2 }}
                      className="w-2 h-2 bg-gray-300 rounded-full"
                    />
                    <motion.span
                      initial={{ y: 0 }}
                      animate={{ y: [-2, 2, -2] }}
                      transition={{ duration: 0.6, repeat: Infinity, ease: "easeInOut", delay: 0.4 }}
                      className="w-2 h-2 bg-gray-300 rounded-full"
                    />
                  </div>
                </motion.div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Quick Actions with Conditional Display */}
            <AnimatePresence>
              {showQuickActions && hasAcceptedDisclaimer && !ended && guestAvailable && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 10 }}
                  className="px-6 py-3 border-t border-gray-100 flex flex-wrap gap-2 bg-gray-50"
                >
                  {quickActions.map((qa, idx) => (
                    <motion.button
                      key={idx}
                      onClick={() => handleQuickAction(qa.text)}
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      disabled={!isOnline}
                      className={`flex items-center gap-2 px-4 py-2 text-sm rounded-lg bg-white hover:bg-gray-100 shadow-sm border border-gray-200 transition-colors ${!isOnline ? 'opacity-50 cursor-not-allowed' : ''
                        }`}
                    >
                      {qa.icon} {qa.text}
                    </motion.button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>

            {ended&&<div className="border-t bg-white p-4 text-center"><button onClick={startNewConversation} className="rounded-xl bg-[#931E5C] px-4 py-3 text-white">{language==='swahili'?'Anza mazungumzo mapya':'Start a new chat'}</button><a className="ml-4 text-sm underline" href="/find-help">{language==='swahili'?'Tafuta Msaada':'Find Help'}</a></div>}
            {/* Input Area with Enhanced Design */}
            {!ended&&<div className="px-4 py-4 border-t border-gray-100 flex gap-2 bg-white rounded-b-2xl">
              <input
                ref={inputRef}
                value={inputText}
                maxLength={2000}
                aria-label={language==='swahili'?'Swali lako':'Your question'}
                onChange={(e) => setInputText(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={
                  !hasAcceptedDisclaimer
                    ? (language === "swahili" ? "Chagua Nakubali kuanza..." : "Choose I Agree to start...")
                    : !isOnline
                      ? (language === "swahili" ? "Mtandao haupo..." : "You are offline...")
                      : (language === "swahili" ? "Andika swali lako hapa..." : "Type your question here...")
                }
                readOnly={isTyping}
                disabled={!hasAcceptedDisclaimer || !isOnline || !guestAvailable || ended || clearing}
                className={`min-w-0 flex-1 border border-gray-200 rounded-xl px-3 py-3 focus:outline-none focus:ring-2 focus:ring-[var(--brand-500)] focus:border-transparent shadow-sm text-gray-700 placeholder-gray-400 ${(!hasAcceptedDisclaimer || !isOnline) ? 'bg-gray-100 cursor-not-allowed' : ''
                  }`}
              />
              <motion.button
                onClick={handleSend}
                aria-label={language==='swahili'?'Tuma ujumbe':'Send message'}
                whileHover={{ scale: isOnline && hasAcceptedDisclaimer ? 1.02 : 1 }}
                whileTap={{ scale: isOnline && hasAcceptedDisclaimer ? 0.98 : 1 }}
                disabled={!isOnline || !hasAcceptedDisclaimer || !guestAvailable || ended || isTyping || clearing}
                className={`min-h-11 min-w-11 px-3 py-3 rounded-xl shadow-sm ${isOnline && hasAcceptedDisclaimer
                  ? 'bg-[var(--brand)] text-white hover:shadow-md'
                  : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                  }`}
              >
                {!isOnline ? <WifiOff className="w-5 h-5" /> : <Send className="w-5 h-5" />}
              </motion.button>
            </div>}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default LSFPersonalAssistant;
