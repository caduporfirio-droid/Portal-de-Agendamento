import { useState } from 'react';
import { supabase } from '../supabaseClient';
import './Login.css';

export default function Cadastro({ onSwitchView, showToast }) {
  const [fullName, setFullName] = useState('');
  const [cnpj, setCnpj] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  
  const [showPassword, setShowPassword] = useState(false);
  const [showPasswordConfirm, setShowPasswordConfirm] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  // Mask formatter for CNPJ (00.000.000/0000-00)
  const handleCnpjChange = (e) => {
    let value = e.target.value.replace(/\D/g, '');
    if (value.length > 14) value = value.substring(0, 14);

    if (value.length > 12) {
      value = value.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, "$1.$2.$3/$4-$5");
    } else if (value.length > 8) {
      value = value.replace(/^(\d{2})(\d{3})(\d{3})(\d{0,4})/, "$1.$2.$3/$4");
    } else if (value.length > 5) {
      value = value.replace(/^(\d{2})(\d{3})(\d{0,3})/, "$1.$2.$3");
    } else if (value.length > 2) {
      value = value.replace(/^(\d{2})(\d{0,3})/, "$1.$2");
    }
    setCnpj(value);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (fullName.trim().length < 4) {
      showToast('O Nome Completo deve conter pelo menos 4 caracteres.', 'warning');
      return;
    }

    if (cnpj.replace(/\D/g, '').length !== 14) {
      showToast('Por favor, insira um CNPJ da empresa com 14 dígitos.', 'warning');
      return;
    }

    if (!email.includes('@') || email.length < 5) {
      showToast('Por favor, insira um e-mail corporativo válido.', 'warning');
      return;
    }

    if (password.length < 6) {
      showToast('A senha deve conter no mínimo 6 caracteres.', 'warning');
      return;
    }

    if (password !== passwordConfirm) {
      showToast('As senhas digitadas não coincidem. Repita a confirmação.', 'warning');
      return;
    }

    setIsLoading(true);
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            nome: fullName,
            cnpj: cnpj
          }
        }
      });

      if (error) {
        showToast(`Falha ao criar conta: ${error.message}`, 'danger');
      } else {
        // Checking if auto logged in (session is active) or email confirmation is required
        if (data.session) {
          showToast('Cadastro realizado com sucesso! Acesso autorizado.', 'success');
        } else {
          showToast('Cadastro criado! Verifique seu e-mail para confirmação da conta corporativa.', 'warning');
          // Go back to login screen
          onSwitchView('login');
        }
      }
    } catch {
      showToast('Ocorreu um erro no processamento do cadastro.', 'danger');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div id="registerSection">
      <p className="login-subtitle">Crie o cadastro da sua empresa fornecedora</p>
      <form onSubmit={handleSubmit} noValidate>
        {/* Nome Completo */}
        <div className="input-group">
          <label className="input-label" htmlFor="regFullName">Nome Completo</label>
          <div className="input-container-icon">
            <input 
              type="text" 
              id="regFullName" 
              className="form-control" 
              placeholder="Seu nome completo" 
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required 
            />
            <i className="fa-solid fa-user"></i>
          </div>
        </div>

        {/* CNPJ */}
        <div className="input-group">
          <label className="input-label" htmlFor="regCnpj">CNPJ da Empresa</label>
          <div className="input-container-icon">
            <input 
              type="text" 
              id="regCnpj" 
              className="form-control" 
              placeholder="00.000.000/0000-00" 
              value={cnpj}
              onChange={handleCnpjChange}
              autoComplete="off" 
              required 
            />
            <i className="fa-solid fa-building"></i>
          </div>
        </div>

        {/* E-mail */}
        <div className="input-group">
          <label className="input-label" htmlFor="regEmail">E-mail</label>
          <div className="input-container-icon">
            <input 
              type="email" 
              id="regEmail" 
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

        {/* Senha */}
        <div className="input-group">
          <label className="input-label" htmlFor="regPassword">Senha</label>
          <div className="input-container-icon">
            <input 
              type={showPassword ? 'text' : 'password'} 
              id="regPassword" 
              className="form-control" 
              style={{ paddingRight: '48px' }}
              placeholder="Mínimo 6 caracteres" 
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

        {/* Confirmar Senha */}
        <div className="input-group">
          <label className="input-label" htmlFor="regPasswordConfirm">Confirmar Senha</label>
          <div className="input-container-icon">
            <input 
              type={showPasswordConfirm ? 'text' : 'password'} 
              id="regPasswordConfirm" 
              className="form-control" 
              style={{ paddingRight: '48px' }}
              placeholder="Repita a senha" 
              value={passwordConfirm}
              onChange={(e) => setPasswordConfirm(e.target.value)}
              required 
            />
            <i className="fa-solid fa-circle-check"></i>
            <button 
              type="button" 
              className="btn-toggle-password" 
              onClick={() => setShowPasswordConfirm(!showPasswordConfirm)}
              aria-label={showPasswordConfirm ? 'Ocultar senha' : 'Mostrar senha'}
            >
              <i className={`fa-solid ${showPasswordConfirm ? 'fa-eye-slash' : 'fa-eye'}`}></i>
            </button>
          </div>
        </div>

        {/* Submit */}
        <button type="submit" className="btn btn-primary" style={{ width: '100%', marginTop: '10px' }} disabled={isLoading}>
          {isLoading ? 'Criando conta...' : 'Criar conta'} <i className="fa-solid fa-user-plus"></i>
        </button>
      </form>
      <div className="login-footer">
        Já tem conta? <a href="#login" onClick={(e) => { e.preventDefault(); onSwitchView('login'); }}>Faça login</a>
      </div>
    </div>
  );
}
