import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { Oops } from './components/Oops';
import { start } from './db';
import './index.css';
import { keepUpToDate } from './lib/update';

if (!__PREVIEW__) keepUpToDate();

const root = createRoot(document.getElementById('root')!);
start().then(
  ({ festival, saved }) => root.render(<StrictMode><Oops><App data={festival} saved={saved} /></Oops></StrictMode>),
  (e) => root.render(<p className="p-6">The app could not start: {String(e?.message ?? e)}. Close it and open it again.</p>),
);
