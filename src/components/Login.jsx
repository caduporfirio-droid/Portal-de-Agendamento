import { useState } from 'react';
import { supabase } from '../supabaseClient';
import './Login.css';

export default function Login({ onSwitchView, showToast }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!email.includes('@') || email.length < 5) {
      showToast('Por favor, insira um e-mail corporativo válido.', 'warning');
      return;
    }

    if (password.length === 0) {
      showToast('Por favor, insira sua senha de acesso.', 'warning');
      return;
    }

    setIsLoading(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        let friendlyMessage = 'Erro de acesso. Verifique suas credenciais e tente novamente.';
        if (error.message.includes('Invalid login credentials')) {
          friendlyMessage = 'Senha incorreta ou E-mail inexistente. Verifique os dados e tente novamente.';
        } else if (error.message.includes('Email not confirmed')) {
          friendlyMessage = 'E-mail cadastrado, mas ainda pendente de confirmação. Verifique sua caixa de entrada.';
        } else {
          friendlyMessage = error.message;
        }
        showToast(friendlyMessage, 'danger');
      } else {
        showToast('Acesso autorizado! Bem-vindo de volta.', 'success');
      }
    } catch {
      showToast('Ocorreu um erro ao processar o login.', 'danger');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div id="loginSection">
      <p className="login-subtitle">Portal do Fornecedor — Logística Integrada</p>
      <form onSubmit={handleSubmit} noValidate>
        {/* E-mail Input */}
        <div className="input-group">
          <label className="input-label" htmlFor="loginEmail">E-mail Corporativo</label>
          <div className="input-container-icon">
            <input 
              type="email" 
              id="loginEmail" 
              className="form-control" 
              placeholder="empresa@provedor.com" 
              autoComplete="email" 
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required 
            />
            <i className="fa-solid fa-envelope"></i>
          </div>
        </div>
        
        {/* Senha Input */}
        <div className="input-group">
          <label className="input-label" htmlFor="loginPassword">Senha de Acesso</label>
          <div className="input-container-icon">
            <input 
              type={showPassword ? 'text' : 'password'} 
              id="loginPassword" 
              className="form-control" 
              style={{ paddingRight: '48px' }}
              placeholder="Digite sua senha" 
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required 
            />
            <i className="fa-solid fa-lock"></i>
            <button 
              type="button" 
              className="btn-toggle-password" 
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
            >
              <i className={`fa-solid ${showPassword ? 'fa-eye-slash' : 'fa-eye'}`}></i>
            </button>
          </div>
        </div>
        
        {/* Submit Button */}
        <button type="submit" className="btn btn-primary" style={{ width: '100%', marginTop: '10px' }} disabled={isLoading}>
          {isLoading ? 'Entrando...' : 'Entrar no Portal'} <i className="fa-solid fa-arrow-right-to-bracket"></i>
        </button>
      </form>
      <div className="login-footer">
        Não tem conta? <a href="#register" onClick={(e) => { e.preventDefault(); onSwitchView('register'); }}>Cadastre-se aqui</a>
      </div>
    </div>
  );
}
