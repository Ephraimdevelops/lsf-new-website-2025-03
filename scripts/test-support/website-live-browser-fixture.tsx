import React from 'react';
import {createRoot} from 'react-dom/client';
import {ConvexProvider,ConvexReactClient} from 'convex/react';
import FullPage from '../../src/components/shared/chatbot/LSFChatbotFullPage';
declare const HAKI_DEVELOPMENT_URL:string;
sessionStorage.clear();
const client=new ConvexReactClient(HAKI_DEVELOPMENT_URL);
createRoot(document.getElementById('root')!).render(<ConvexProvider client={client}><FullPage/></ConvexProvider>);
