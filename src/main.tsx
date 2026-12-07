import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { installChunkLoadRecovery } from './utils/dynamicImportRecovery';
import { installBrowserTranslateDomGuard } from './utils/browserTranslateGuard';

// Defesa global contra tradutores automáticos do navegador (Edge/Chrome/Safari) mutando nós do React
installBrowserTranslateDomGuard();

// Defesa global contra chunks dinâmicos desatualizados após novos deploys (ex.: Vercel)
installChunkLoadRecovery();

createRoot(document.getElementById('root')!).render(<App />);
