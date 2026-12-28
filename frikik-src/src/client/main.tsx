import { createRoot } from 'react-dom/client';
import { App } from './ui/App.tsx';
import './style.css';

addEventListener('error', e => console.error('uncaught', e.message)); addEventListener('unhandledrejection', e => console.error('unhandled', String(e.reason)));
// the page never zooms or scrolls under a thumb
document.addEventListener('gesturestart', e => e.preventDefault()); document.addEventListener('dblclick', e => e.preventDefault());
createRoot(document.getElementById('root')!).render(<App />);
