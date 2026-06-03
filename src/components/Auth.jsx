import React, { useState } from 'react';
import { supabase } from '../lib/supabaseClient';

export default function Auth() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage('');

    const trimmedEmail = email.trim();

    try {
      // 1. Check your custom app_credentials table first
      const { data: dbUser, error: dbError } = await supabase
        .from('app_credentials')
        .select('*')
        .eq('email', trimmedEmail)
        .eq('password', password)
        .single();

      if (dbError || !dbUser) {
        setMessage('Access Denied: Invalid System Credentials.');
        setLoading(false);
        return;
      }

      // 2. Credentials matched! Try logging into Supabase Auth
      let { data: authData, error: authError } = await supabase.auth.signInWithPassword({ 
        email: trimmedEmail, 
        password: password 
      });

      // 3. If the user doesn't exist in Supabase Auth yet, create them and log them in immediately
      if (authError && authError.message.includes("Invalid login credentials")) {
        
        // Sign up the user
        const { data: signUpData, error: signUpError } = await supabase.auth.signUp({ 
          email: trimmedEmail, 
          password: password 
        });

        if (signUpError) {
          setMessage(`Session Error: ${signUpError.message}`);
          setLoading(false);
          return;
        }

        // Immediately log them in right after signing up so they don't have to click again
        const { error: retryAuthError } = await supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password: password
        });

        if (retryAuthError) {
          setMessage(`Session Error: ${retryAuthError.message}`);
        }
      } else if (authError) {
        setMessage(authError.message);
      }

    } catch (err) {
      setMessage('An unexpected error occurred during validation.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-wrapper">
      <form className="auth-card" onSubmit={handleLogin}>
        <div className="auth-logo-section">
          {/* Glowing Workbook/Stack Logo */}
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 2L2 7l10 5 10-5-10-5z" />
            <path d="M2 17l10 5 10-5" />
            <path d="M2 12l10 5 10-5" />
          </svg>
          <h2>Tasker Engine</h2>
          <p className="auth-subtitle">Database Verified Sign-In</p>
        </div>
        
        {message && (
          <div className="auth-message">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
            <span>{message}</span>
          </div>
        )}
        
        <div className="input-group">
          <label>Admin Email</label>
          <div className="auth-input-wrapper">
            <input 
              type="email" 
              required 
              placeholder="name@domain.com"
              value={email} 
              onChange={e => setEmail(e.target.value)} 
            />
            {/* Mail Icon */}
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
              <polyline points="22,6 12,13 2,6" />
            </svg>
          </div>
        </div>
        <div className="input-group">
          <label>System Password</label>
          <div className="auth-input-wrapper">
            <input 
              type="password" 
              required 
              placeholder="••••••••"
              value={password} 
              onChange={e => setPassword(e.target.value)} 
            />
            {/* Lock Icon */}
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
          </div>
        </div>
        
        <div className="auth-actions">
          <button type="submit" disabled={loading} className="btn-auth">
            {loading ? (
              <>
                <div className="spinner"></div>
                <span>Verifying credentials...</span>
              </>
            ) : (
              <span>Sign In</span>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}