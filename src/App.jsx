import { useState, useEffect } from 'react';
import { supabase } from './supabaseClient';
import Login from './components/Login';
import Cadastro from './components/Cadastro';
import Dashboard from './components/Dashboard';

export default function App() {
  // Authentication session state
  const [session, setSession] = useState(null);
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);
  const [authScreen, setAuthScreen] = useState('login'); // login | register

  // App Theme state
  const [theme, setTheme] = useState(localStorage.getItem('theme') || 'dark');

  // Floating Toast notifications state
  const [toasts, setToasts] = useState([]);

  // Toast dispatch helper
  const showToast = (message, type = 'danger') => {
    const id = Math.random().toString(36).substring(2, 9);
    const newToast = { id, message, type };
    setToasts((prev) => [...prev, newToast]);

    // Auto remove after 5 seconds
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5000);
  };

  const removeToast = (id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  // Sync theme with DOM body classes
  useEffect(() => {
    if (theme === 'light') {
      document.body.classList.add('light-theme');
    } else {
      document.body.classList.remove('light-theme');
    }
    localStorage.setItem('theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  // Session monitor listener (Supabase onAuthStateChange)
  useEffect(() => {
    // 1. Fetch initial session
    supabase.auth.getSession().then(({ data: { session: initialSession } }) => {
      setSession(initialSession);
      setIsLoadingAuth(false);
    });

    // 2. Listen to active session changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, currentSession) => {
      setSession(currentSession);
      setIsLoadingAuth(false);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  if (isLoadingAuth) {
    return (
      <div style={{ display: 'flex', height: '100vh', alignItems: 'center', justifyContent: 'center', backgroundColor: 'var(--bg-primary)', color: 'var(--text-primary)' }}>
        <div style={{ textAlign: 'center' }}>
          <i className="fa-solid fa-circle-notch fa-spin" style={{ fontSize: '2.5rem', color: 'var(--primary)', marginBottom: '16px' }}></i>
          <p style={{ fontFamily: 'var(--font-heading)', fontWeight: '600' }}>Carregando Portal...</p>
        </div>
      </div>
    );
  }

  return (
    <>
      {/* Background decoration */}
      <div className="bg-glow-effect"></div>
      <div className="bg-glow-effect-secondary"></div>

      {/* Light/Dark Toggle */}
      <button className="theme-toggle-btn" onClick={toggleTheme} aria-label="Alternar Tema" title="Alternar tema claro/escuro">
        <i className={`fa-solid ${theme === 'dark' ? 'fa-sun' : 'fa-moon'}`}></i>
      </button>

      {/* Dynamic Toast notifications alerts container */}
      <div className="toast-container">
        {toasts.map((toast) => {
          let iconClass = 'fa-circle-exclamation';
          if (toast.type === 'success') iconClass = 'fa-circle-check';
          if (toast.type === 'warning') iconClass = 'fa-triangle-exclamation';

          return (
            <div key={toast.id} className={`toast-alert ${toast.type}`}>
              <i className={`fa-solid ${iconClass} toast-icon`}></i>
              <span className="toast-message">{toast.message}</span>
              <button className="toast-close" onClick={() => removeToast(toast.id)} aria-label="Fechar">
                <i className="fa-solid fa-xmark"></i>
              </button>
            </div>
          );
        })}
      </div>

      {/* Router rendering structure based on session */}
      {session ? (
        <Dashboard session={session} showToast={showToast} />
      ) : (
        <main className="login-wrapper">
          <div className="login-card">
            {/* Logo textual elegante no topo de ambos os formulários */}
            <div className="login-logo">
              <i className="fa-solid fa-truck-ramp-box"></i>
              <span>AGENDAR<span className="text-gradient">FÁCIL</span></span>
            </div>

            {/* Selector de Abas (Login / Cadastro) */}
            <div className="auth-tabs">
              <button 
                type="button" 
                className={`auth-tab-btn ${authScreen === 'login' ? 'active' : ''}`} 
                onClick={() => setAuthScreen('login')}
              >
                Acessar Conta
              </button>
              <button 
                type="button" 
                className={`auth-tab-btn ${authScreen === 'register' ? 'active' : ''}`} 
                onClick={() => setAuthScreen('register')}
              >
                Criar Conta
              </button>
              <div 
                className="auth-tab-indicator" 
                style={{ transform: authScreen === 'register' ? 'translateX(100%)' : 'translateX(0)' }}
              ></div>
            </div>

            {authScreen === 'login' ? (
              <Login onSwitchView={setAuthScreen} showToast={showToast} />
            ) : (
              <Cadastro onSwitchView={setAuthScreen} showToast={showToast} />
            )}
          </div>
        </main>
      )}
    </>
  );
}
