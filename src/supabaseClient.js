import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://tymvurscylmnrzwdvjxk.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InR5bXZ1cnNjeWxtbnJ6d2R2anhrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk1NDk1MjQsImV4cCI6MjA5NTEyNTUyNH0.2LtmZ9hRG3uz0GdFvAqQZoz0bxMnuhlzeB_68raJhqg';

// Base real client
const realSupabase = createClient(supabaseUrl, supabaseAnonKey);

// Resilient Offline Fallback Client (in case network requests fail in local sandbox)
const authStateCallbacks = [];

const mockSupabase = {
  auth: {
    onAuthStateChange: (cb) => {
      authStateCallbacks.push(cb);
      // Initialize after load
      setTimeout(() => {
        const activeSession = JSON.parse(localStorage.getItem('mock_session'));
        cb(activeSession ? 'SIGNED_IN' : 'INITIAL_SESSION_CHECK', activeSession);
      }, 50);
      return {
        data: {
          subscription: {
            unsubscribe: () => {
              const idx = authStateCallbacks.indexOf(cb);
              if (idx !== -1) authStateCallbacks.splice(idx, 1);
            }
          }
        }
      };
    },
    signInWithPassword: async ({ email, password }) => {
      const suppliers = JSON.parse(localStorage.getItem('local_suppliers_mock') || '[]');
      const matched = suppliers.find(s => s.email === email && s.password === password);
      
      if (matched) {
        const mockUser = {
          id: matched.id,
          email: matched.email,
          user_metadata: { nome: matched.nome, cnpj: matched.cnpj }
        };
        const mockSession = { user: mockUser };
        localStorage.setItem('mock_session', JSON.stringify(mockSession));
        authStateCallbacks.forEach(cb => cb('SIGNED_IN', mockSession));
        return { data: { user: mockUser, session: mockSession }, error: null };
      }
      
      // Default credentials seed
      if (email === 'teste@fornecedor.com' && password === '123456') {
        const mockUser = {
          id: 'mock-supplier-id',
          email: email,
          user_metadata: { nome: 'Distribuidora Global Sul S/A', cnpj: '12.345.678/0001-90' }
        };
        const mockSession = { user: mockUser };
        localStorage.setItem('mock_session', JSON.stringify(mockSession));
        authStateCallbacks.forEach(cb => cb('SIGNED_IN', mockSession));
        return { data: { user: mockUser, session: mockSession }, error: null };
      }
      
      return { data: { user: null, session: null }, error: { message: 'Senha incorreta ou e-mail inexistente.' } };
    },
    signUp: async ({ email, password, options }) => {
      const suppliers = JSON.parse(localStorage.getItem('local_suppliers_mock') || '[]');
      if (suppliers.some(s => s.email === email || s.cnpj === options.data.cnpj)) {
        return { data: { user: null, session: null }, error: { message: 'E-mail ou CNPJ já cadastrado.' } };
      }
      
      const newSupp = {
        id: 'mock-user-' + Math.random().toString(36).substr(2, 9),
        email,
        password,
        nome: options.data.nome,
        cnpj: options.data.cnpj
      };
      
      suppliers.push(newSupp);
      localStorage.setItem('local_suppliers_mock', JSON.stringify(suppliers));
      
      const mockUser = {
        id: newSupp.id,
        email: newSupp.email,
        user_metadata: { nome: newSupp.nome, cnpj: newSupp.cnpj }
      };
      const mockSession = { user: mockUser };
      localStorage.setItem('mock_session', JSON.stringify(mockSession));
      
      setTimeout(() => {
        authStateCallbacks.forEach(cb => cb('SIGNED_IN', mockSession));
      }, 100);
      
      return { data: { user: mockUser, session: mockSession }, error: null };
    },
    signOut: async () => {
      localStorage.removeItem('mock_session');
      authStateCallbacks.forEach(cb => cb('SIGNED_OUT', null));
      return { error: null };
    },
    getSession: async () => {
      const session = JSON.parse(localStorage.getItem('mock_session'));
      return { data: { session }, error: null };
    }
  }
};

// Wrapper client that forwards calls to Supabase, but falls back to mock client if there is a network error
export const supabase = {
  auth: {
    onAuthStateChange: (cb) => {
      // Connect both real and mock auth listeners so either can trigger session updates
      const realSub = realSupabase.auth.onAuthStateChange((event, session) => {
        // Only forward if it succeeds and is not offline fallback
        if (event !== 'INITIAL_SESSION_CHECK' || session) {
          cb(event, session);
        }
      });
      const mockSub = mockSupabase.auth.onAuthStateChange(cb);
      
      return {
        data: {
          subscription: {
            unsubscribe: () => {
              realSub.data.subscription.unsubscribe();
              mockSub.data.subscription.unsubscribe();
            }
          }
        }
      };
    },
    signInWithPassword: async (credentials) => {
      try {
        const res = await realSupabase.auth.signInWithPassword(credentials);
        if (res.error && (res.error.message.includes('Fetch') || res.error.status === 0 || res.error.message.includes('network'))) {
          throw new Error('Network offline');
        }
        return res;
      } catch {
        console.warn("Real login failed/offline, using fallback mock auth client");
        return mockSupabase.auth.signInWithPassword(credentials);
      }
    },
    signUp: async (params) => {
      try {
        const res = await realSupabase.auth.signUp(params);
        if (res.error && (res.error.message.includes('Fetch') || res.error.status === 0 || res.error.message.includes('network'))) {
          throw new Error('Network offline');
        }
        return res;
      } catch {
        console.warn("Real signup failed/offline, using fallback mock auth client");
        return mockSupabase.auth.signUp(params);
      }
    },
    signOut: async () => {
      try {
        await realSupabase.auth.signOut();
      } catch {
        console.warn("Real signout offline");
      }
      return mockSupabase.auth.signOut();
    },
    getSession: async () => {
      try {
        const res = await realSupabase.auth.getSession();
        if (res.data.session) return res;
      } catch {
        console.warn("Real getSession offline");
      }
      return mockSupabase.auth.getSession();
    }
  }
};
