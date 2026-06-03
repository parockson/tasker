import React, { useState, useEffect } from 'react';
import { supabase } from './lib/supabaseClient';
import Auth from './components/Auth';
import Spreadsheet from './components/Spreadsheet';
import './styles/main.scss';

export default function App() {
  const [session, setSession] = useState(null);
  const [initializing, setInitializing] = useState(true);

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

  return (
    <main className="app-viewport">
      {session ? <Spreadsheet user={session.user} /> : <Auth />}
    </main>
  );
}