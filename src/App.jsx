import React, { useState, useEffect } from 'react';
import { supabase } from './lib/supabaseClient';
import Auth from './components/Auth';
import Spreadsheet from './components/Spreadsheet';
import TodoPage from './components/TodoPage';
import './styles/main.scss';

// ── App-level navigation icons
const IconSpreadsheet = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 2L2 7l10 5 10-5-10-5z" />
    <path d="M2 17l10 5 10-5" />
    <path d="M2 12l10 5 10-5" />
  </svg>
);

const IconTodo = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M9 11l3 3L22 4" />
    <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
  </svg>
);

export default function App() {
  const [session, setSession] = useState(null);
  const [initializing, setInitializing] = useState(true);
  const [activePage, setActivePage] = useState('spreadsheet'); // 'spreadsheet' | 'todo'

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setInitializing(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    return () => subscription.unsubscribe();
  }, []);

  if (initializing) {
    return (
      <div className="loading-viewport">
        <span>Initializing Tasker Engine...</span>
        <div className="loading-bar"></div>
      </div>
    );
  }

  if (!session) {
    return (
      <main className="app-viewport">
        <Auth />
      </main>
    );
  }

  return (
    <main className="app-viewport">
      {/* ── Global Navigation Bar ────────────────────── */}
      <nav className="app-page-nav" role="navigation" aria-label="Page Navigation">
        <div className="app-page-nav__brand">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 2L2 7l10 5 10-5-10-5z" />
            <path d="M2 17l10 5 10-5" />
            <path d="M2 12l10 5 10-5" />
          </svg>
          <span>Tasker</span>
        </div>
        <div className="app-page-nav__tabs" role="tablist">
          <button
            role="tab"
            id="nav-tab-workbook"
            aria-selected={activePage === 'spreadsheet'}
            className={`app-nav-tab ${activePage === 'spreadsheet' ? 'is-active' : ''}`}
            onClick={() => setActivePage('spreadsheet')}
          >
            <IconSpreadsheet />
            Workbook
          </button>
          <button
            role="tab"
            id="nav-tab-todo"
            aria-selected={activePage === 'todo'}
            className={`app-nav-tab ${activePage === 'todo' ? 'is-active' : ''}`}
            onClick={() => setActivePage('todo')}
          >
            <IconTodo />
            To-Do
          </button>
        </div>
      </nav>

      {/* ── Page Content ─────────────────────────────── */}
      <div className="app-page-content">
        {activePage === 'spreadsheet' ? (
          <Spreadsheet user={session.user} />
        ) : (
          <TodoPage user={session.user} />
        )}
      </div>
    </main>
  );
}