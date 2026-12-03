// Synthetic UI fixture. All backend hooks are replaced by the acceptance runner.
import React from 'react';
import {createRoot} from 'react-dom/client';
import Widget from '../../src/components/shared/chatbot/LSFChatbot';
import FullPage from '../../src/components/shared/chatbot/LSFChatbotFullPage';
sessionStorage.clear();
const sw=location.search.includes('sw');
createRoot(document.getElementById('root')!).render(location.search.includes('route')?<FullPage/>:<Widget fullPage forceOpen language={sw?'swahili':'english'}/>);
