/**
 * Portal de Agendamentos - Core Application Logic
 * Focuses on interactive corporate UX, visual layouts, and transitions.
 */

document.addEventListener('DOMContentLoaded', () => {
  // ==========================================
  // MOCK DATABASE & STATE
  // ==========================================
  
  // Available Purchase Orders (Pedidos)
  const mockOrders = [
    { id: 'PED-98231', items: 'Eletrodomésticos', qty: '120 CX', weight: '1.2 Ton', client: 'CD Central' },
    { id: 'PED-78213', items: 'Ferramentas', qty: '85 CX', weight: '0.9 Ton', client: 'CD Central' },
    { id: 'PED-65129', items: 'Material Elétrico', qty: '310 CX', weight: '3.4 Ton', client: 'CD Central' },
    { id: 'PED-45210', items: 'Iluminação LED', qty: '145 CX', weight: '1.1 Ton', client: 'CD Central' },
    { id: 'PED-30129', items: 'Fios e Cabos', qty: '60 CX', weight: '0.6 Ton', client: 'CD Central' },
    { id: 'PED-12049', items: 'Sensores & Placas', qty: '220 CX', weight: '2.0 Ton', client: 'CD Central' },
    { id: 'PED-88301', items: 'Motores Monofásicos', qty: '40 CX', weight: '1.8 Ton', client: 'CD Central' },
    { id: 'PED-54918', items: 'Painéis de Comando', qty: '15 CX', weight: '2.5 Ton', client: 'CD Central' }
  ];

  // Calendar dates settings for May/June 2026
  // Fully booked days (will be blocked/grey)
  const blockedDates = [
    '2026-05-24', // Sunday
    '2026-05-25', // Fully booked Monday
    '2026-05-31', // Sunday
    '2026-06-03', // Blocked mid-week
    '2026-06-07', // Sunday
    '2026-06-14'  // Sunday
  ];

  // Booked slots per date (to simulate slot unavailability)
  const bookedSlotsByDate = {
    '2026-05-26': ['08:40', '10:40', '14:20'],
    '2026-05-27': ['08:00', '08:40', '09:20', '10:00', '11:20'],
    '2026-05-28': ['13:00', '13:40', '15:00'],
    '2026-05-29': ['09:20', '10:00', '10:40', '11:20', '14:20', '15:00'],
    '2026-05-30': ['10:40', '11:20'] // Saturday (partial bookings)
  };

  // Base list of slots
  const allTimeSlots = [
    '08:00', '08:40', '09:20', '10:00', '10:40', '11:20', 
    '13:00', '13:40', '14:20', '15:00', '15:40', '16:20'
  ];

  // User History (Pre-loaded items)
  let bookingsHistory = [
    {
      id: 'AGE-2605-A71',
      date: '2026-05-26',
      time: '08:40',
      driverName: 'Marcos Oliveira Ramos',
      driverCpf: '123.456.789-00',
      plate: 'BRA-3D89',
      vehicle: 'Toco',
      orders: ['PED-98231'],
      status: 'Approved',
      createdDate: '2026-05-20'
    },
    {
      id: 'AGE-2605-B92',
      date: '2026-05-28',
      time: '13:00',
      driverName: 'Sérgio Ramos Neto',
      driverCpf: '987.654.321-11',
      plate: 'KPD-4819',
      vehicle: 'Carreta',
      orders: ['PED-65129', 'PED-45210'],
      status: 'Pending',
      createdDate: '2026-05-21'
    }
  ];

  // Application State
  const state = {
    isLoggedIn: false,
    supplierName: '',
    supplierCnpj: '',
    activeView: 'auth-view', // auth-view or app-view
    activeSubView: 'new-booking', // new-booking or my-bookings
    currentStep: 1,
    selectedOrders: [null], // index-mapped order row selections
    selectedDate: null,
    selectedSlot: null,
    driverInfo: {
      name: '',
      cpf: '',
      plate: '',
      vehicleType: ''
    },
    calendarCurrentMonth: new Date(2026, 4, 1), // May 2026
    currentBookingId: ''
  };

  // ==========================================
  // SUPABASE CLIENT INITIALIZATION (WITH RESILIENT MOCK FALLBACK)
  // ==========================================
  const supabaseUrl = 'https://tymvurscylmnrzwdvjxk.supabase.co';
  const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InR5bXZ1cnNjeWxtbnJ6d2R2anhrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk1NDk1MjQsImV4cCI6MjA5NTEyNTUyNH0.2LtmZ9hRG3uz0GdFvAqQZoz0bxMnuhlzeB_68raJhqg';
  
  let supabase;
  
  if (window.supabase && typeof window.supabase.createClient === 'function') {
    supabase = window.supabase.createClient(supabaseUrl, supabaseAnonKey);
  } else {
    console.warn("Supabase library not loaded. Falling back to offline client.");
    
    // Auth state callbacks array
    const authStateCallbacks = [];
    
    // Resilient offline mock client structure
    supabase = {
      auth: {
        onAuthStateChange: (cb) => {
          authStateCallbacks.push(cb);
          // Initial trigger with no session after page loads
          setTimeout(() => cb('INITIAL_SESSION_CHECK', null), 50);
          return { data: { subscription: { unsubscribe: () => {
            const idx = authStateCallbacks.indexOf(cb);
            if (idx !== -1) authStateCallbacks.splice(idx, 1);
          } } } };
        },
        signInWithPassword: async ({ email, password }) => {
          // Check local registered suppliers or allow any testing credentials
          const suppliers = JSON.parse(localStorage.getItem('local_suppliers_mock') || '[]');
          const matched = suppliers.find(s => s.email === email && s.password === password);
          
          if (matched) {
            const mockUser = {
              id: matched.id,
              email: matched.email,
              user_metadata: { nome: matched.nome, cnpj: matched.cnpj }
            };
            const mockSession = { user: mockUser };
            authStateCallbacks.forEach(cb => cb('SIGNED_IN', mockSession));
            return { data: { user: mockUser, session: mockSession }, error: null };
          }
          
          // Seed fallback login to make testing simple
          if (email === 'teste@fornecedor.com' && password === '123456') {
            const mockUser = {
              id: 'mock-supplier-id',
              email: email,
              user_metadata: { nome: 'Distribuidora Global Sul S/A', cnpj: '12.345.678/0001-90' }
            };
            const mockSession = { user: mockUser };
            authStateCallbacks.forEach(cb => cb('SIGNED_IN', mockSession));
            return { data: { user: mockUser, session: mockSession }, error: null };
          }
          
          return { data: { user: null, session: null }, error: { message: 'Invalid login credentials (Senha incorreta ou e-mail inexistente).' } };
        },
        signUp: async ({ email, password, options }) => {
          const suppliers = JSON.parse(localStorage.getItem('local_suppliers_mock') || '[]');
          const isDup = suppliers.some(s => s.email === email || s.cnpj === options.data.cnpj);
          
          if (isDup) {
            return { data: { user: null, session: null }, error: { message: 'CNPJ ou E-mail já cadastrado.' } };
          }
          
          const newSupp = {
            id: 'mock-user-' + Math.random().toString(36).substr(2, 9),
            email: email,
            password: password,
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
          
          // Trigger callbacks after a tiny delay
          setTimeout(() => {
            authStateCallbacks.forEach(cb => cb('SIGNED_IN', mockSession));
          }, 100);
          
          return { data: { user: mockUser, session: mockSession }, error: null };
        },
        signOut: async () => {
          authStateCallbacks.forEach(cb => cb('SIGNED_OUT', null));
          return { error: null };
        }
      }
    };
  }

  // ==========================================
  // DOM ELEMENT SELECTORS
  // ==========================================
  const authView = document.getElementById('authView');
  const appView = document.getElementById('appView');
  
  // Login & Registration Section Elements
  const loginSection = document.getElementById('loginSection');
  const registerSection = document.getElementById('registerSection');
  const btnGotoRegister = document.getElementById('btnGotoRegister');
  const btnGotoLogin = document.getElementById('btnGotoLogin');
  const tabLoginBtn = document.getElementById('tabLoginBtn');
  const tabRegisterBtn = document.getElementById('tabRegisterBtn');

  const loginForm = document.getElementById('loginForm');
  const loginEmailInput = document.getElementById('loginEmail');
  const loginPasswordInput = document.getElementById('loginPassword');
  
  const registerForm = document.getElementById('registerForm');
  const regFullNameInput = document.getElementById('regFullName');
  const regCnpjInput = document.getElementById('regCnpj');
  const regEmailInput = document.getElementById('regEmail');
  const regPasswordInput = document.getElementById('regPassword');
  const regPasswordConfirmInput = document.getElementById('regPasswordConfirm');

  const btnToggleLoginPassword = document.getElementById('btnToggleLoginPassword');
  const btnToggleRegPassword = document.getElementById('btnToggleRegPassword');
  const btnToggleRegPasswordConfirm = document.getElementById('btnToggleRegPasswordConfirm');
  
  const linkNewBooking = document.getElementById('linkNewBooking');
  const linkMyBookings = document.getElementById('linkMyBookings');
  const subViewNewBooking = document.getElementById('subViewNewBooking');
  const subViewMyBookings = document.getElementById('subViewMyBookings');
  
  const appSidebar = document.getElementById('appSidebar');
  const mobileMenuToggle = document.getElementById('mobileMenuToggle');
  const btnLogout = document.getElementById('btnLogout');
  
  const supplierAvatar = document.getElementById('supplierAvatar');
  const supplierNameEl = document.getElementById('supplierName');
  const supplierCnpjEl = document.getElementById('supplierCnpj');
  
  const btnThemeToggle = document.getElementById('themeToggleBtn');
  
  // Stepper Elements
  const stepNodes = document.querySelectorAll('.step-node');
  const stepperProgressBar = document.getElementById('stepperProgressBar');
  const btnStepPrev = document.getElementById('btnStepPrev');
  const btnStepNext = document.getElementById('btnStepNext');
  const stepPanes = document.querySelectorAll('.step-pane');
  
  // Step 1: Orders
  const orderInputsContainer = document.getElementById('orderInputsContainer');
  const btnAddOrderLine = document.getElementById('btnAddOrderLine');
  
  // Step 2: Calendar & Slots
  const calendarMonthYear = document.getElementById('calendarMonthYear');
  const prevMonthBtn = document.getElementById('prevMonthBtn');
  const nextMonthBtn = document.getElementById('nextMonthBtn');
  const calendarDaysGrid = document.getElementById('calendarDaysGrid');
  const selectedDateFeedback = document.getElementById('selectedDateFeedback');
  const slotsGridContainer = document.getElementById('slotsGridContainer');
  
  // Step 3: Driver
  const driverNameInput = document.getElementById('driverName');
  const driverCpfInput = document.getElementById('driverCpf');
  const driverPlateInput = document.getElementById('driverPlate');
  const vehicleTypeSelect = document.getElementById('vehicleType');
  
  // Step 4: Voucher
  const vSupplierName = document.getElementById('vSupplierName');
  const vDate = document.getElementById('vDate');
  const vTime = document.getElementById('vTime');
  const vDriverName = document.getElementById('vDriverName');
  const vDriverCpf = document.getElementById('vDriverCpf');
  const vPlate = document.getElementById('vPlate');
  const vVehicle = document.getElementById('vVehicle');
  const vOrdersList = document.getElementById('vOrdersList');
  const vQrCodeContainer = document.getElementById('vQrCodeContainer');
  const vBookingCode = document.getElementById('vBookingCode');
  const btnDownloadVoucherPdf = document.getElementById('btnDownloadVoucherPdf');
  const btnShareWhatsApp = document.getElementById('btnShareWhatsApp');
  
  // History View Elements
  const bookingSearchInput = document.getElementById('bookingSearchInput');
  const bookingStatusFilter = document.getElementById('bookingStatusFilter');
  const bookingsHistoryGrid = document.getElementById('bookingsHistoryGrid');
  const btnStartNewFromHistory = document.getElementById('btnStartNewFromHistory');

  // ==========================================
  // INITIALIZATION
  // ==========================================
  initTheme();
  setupEventListeners();

  // ==========================================
  // INPUT MASKS & VALIDATIONS
  // ==========================================
  
  // Helper mask function for CNPJ (00.000.000/0000-00)
  function maskCnpj(inputEl) {
    inputEl.addEventListener('input', (e) => {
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
      
      e.target.value = value;
    });
  }

  // Apply CNPJ mask to register form
  maskCnpj(regCnpjInput);

  // Mask CPF (000.000.000-00)
  driverCpfInput.addEventListener('input', (e) => {
    let value = e.target.value.replace(/\D/g, '');
    if (value.length > 11) value = value.substring(0, 11);
    
    if (value.length > 9) {
      value = value.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
    } else if (value.length > 6) {
      value = value.replace(/^(\d{3})(\d{3})(\d{0,3})/, "$1.$2.$3");
    } else if (value.length > 3) {
      value = value.replace(/^(\d{3})(\d{0,3})/, "$1.$2");
    }
    
    e.target.value = value;
  });

  // Mask Plate (Mercosul e Antiga) - Auto Uppercase, alphanum
  driverPlateInput.addEventListener('input', (e) => {
    let value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (value.length > 7) value = value.substring(0, 7);
    
    // Auto insert hyphen if it follows old format style (AAA9999) after 3 letters
    if (value.length > 3 && !isNaN(value[3])) {
      // old format ABC-1234
      value = value.substring(0, 3) + '-' + value.substring(3);
    }
    
    e.target.value = value;
  });

  // ==========================================
  // EVENT LISTENERS CONFIG
  // ==========================================
  function setupEventListeners() {
    
    // Login Form Submit
    loginForm.addEventListener('submit', (e) => {
      e.preventDefault();
      handleLogin();
    });

    // Register Form Submit
    registerForm.addEventListener('submit', (e) => {
      e.preventDefault();
      handleRegister();
    });

    // Router / View Toggling Helpers (Login <-> Register)
    function showRegisterForm() {
      loginSection.style.display = 'none';
      registerSection.style.display = 'block';
      
      tabLoginBtn.classList.remove('active');
      tabRegisterBtn.classList.add('active');
      
      const indicator = document.querySelector('.auth-tab-indicator');
      if (indicator) indicator.style.transform = 'translateX(100%)';
      
      registerSection.style.animation = 'none';
      void registerSection.offsetWidth;
      registerSection.style.animation = 'fadeIn 0.4s ease-out forwards';
    }

    function showLoginForm() {
      registerSection.style.display = 'none';
      loginSection.style.display = 'block';
      
      tabRegisterBtn.classList.remove('active');
      tabLoginBtn.classList.add('active');
      
      const indicator = document.querySelector('.auth-tab-indicator');
      if (indicator) indicator.style.transform = 'translateX(0)';
      
      loginSection.style.animation = 'none';
      void loginSection.offsetWidth;
      loginSection.style.animation = 'fadeIn 0.4s ease-out forwards';
    }

    // Toggle Forms Login <-> Register (via links)
    btnGotoRegister.addEventListener('click', (e) => {
      e.preventDefault();
      window.location.hash = '#register';
    });

    btnGotoLogin.addEventListener('click', (e) => {
      e.preventDefault();
      window.location.hash = '#login';
    });

    // Toggle Forms via Tabs
    tabLoginBtn.addEventListener('click', () => {
      window.location.hash = '#login';
    });

    tabRegisterBtn.addEventListener('click', () => {
      window.location.hash = '#register';
    });

    // Hash Routing Listener
    function handleHashRoute() {
      if (window.location.hash === '#register') {
        showRegisterForm();
      } else {
        showLoginForm();
      }
    }

    window.addEventListener('hashchange', handleHashRoute);
    
    // Initial Routing trigger
    handleHashRoute();

    // Show/Hide Password buttons toggle
    function bindPasswordToggle(buttonEl, inputEl) {
      buttonEl.addEventListener('click', () => {
        const isPassword = inputEl.type === 'password';
        inputEl.type = isPassword ? 'text' : 'password';
        
        const icon = buttonEl.querySelector('i');
        if (isPassword) {
          icon.classList.remove('fa-eye');
          icon.classList.add('fa-eye-slash');
          buttonEl.setAttribute('aria-label', 'Ocultar senha');
        } else {
          icon.classList.remove('fa-eye-slash');
          icon.classList.add('fa-eye');
          buttonEl.setAttribute('aria-label', 'Mostrar senha');
        }
      });
    }

    bindPasswordToggle(btnToggleLoginPassword, loginPasswordInput);
    bindPasswordToggle(btnToggleRegPassword, regPasswordInput);
    bindPasswordToggle(btnToggleRegPasswordConfirm, regPasswordConfirmInput);

    // Theme Toggle click
    btnThemeToggle.addEventListener('click', toggleTheme);

    // Logout Click
    btnLogout.addEventListener('click', handleLogoutClick);

    // Sidebar navigation clicks
    linkNewBooking.addEventListener('click', () => switchSubView('new-booking'));
    linkMyBookings.addEventListener('click', () => switchSubView('my-bookings'));
    btnStartNewFromHistory.addEventListener('click', () => switchSubView('new-booking'));

    // Mobile Sidebar Toggle
    mobileMenuToggle.addEventListener('click', () => {
      appSidebar.classList.toggle('open');
    });

    // Step 1: Add order consolidation line
    btnAddOrderLine.addEventListener('click', addNewOrderRow);

    // Step 2: Calendar arrows
    prevMonthBtn.addEventListener('click', () => changeMonth(-1));
    nextMonthBtn.addEventListener('click', () => changeMonth(1));

    // Stepper navigation buttons
    btnStepPrev.addEventListener('click', handleStepPrev);
    btnStepNext.addEventListener('click', handleStepNext);

    // Action Share Voucher PDF
    btnDownloadVoucherPdf.addEventListener('click', () => {
      window.print();
    });

    // Action Share WhatsApp Link
    btnShareWhatsApp.addEventListener('click', shareWhatsAppVoucher);

    // Search History filter
    bookingSearchInput.addEventListener('input', renderBookingsHistory);
    bookingStatusFilter.addEventListener('change', renderBookingsHistory);

    // Close autocompletes if click is outside
    document.addEventListener('click', (e) => {
      if (!e.target.closest('.autocomplete-wrapper')) {
        document.querySelectorAll('.autocomplete-dropdown').forEach(dropdown => {
          dropdown.classList.remove('open');
        });
      }
    });
  }

  // ==========================================
  // TOAST NOTIFICATIONS & MESSAGES SYSTEM
  // ==========================================
  function showToast(message, type = 'danger') {
    const toastContainer = document.getElementById('toastContainer');
    const toast = document.createElement('div');
    toast.className = `toast-alert ${type}`;
    
    let iconClass = 'fa-circle-exclamation';
    if (type === 'success') iconClass = 'fa-circle-check';
    if (type === 'warning') iconClass = 'fa-triangle-exclamation';
    
    toast.innerHTML = `
      <i class="fa-solid ${iconClass} toast-icon"></i>
      <span class="toast-message">${message}</span>
      <button class="toast-close" aria-label="Fechar"><i class="fa-solid fa-xmark"></i></button>
    `;
    
    toast.querySelector('.toast-close').onclick = () => {
      toast.style.opacity = '0';
      setTimeout(() => toast.remove(), 300);
    };
    
    toastContainer.appendChild(toast);
    
    // Auto remove
    setTimeout(() => {
      if (toast.parentNode) {
        toast.style.opacity = '0';
        setTimeout(() => toast.remove(), 300);
      }
    }, 5000);
  }

  // ==========================================
  // SUPABASE SESSION MIDDLEWARE & LISTENERS
  // ==========================================
  
  // Dynamic Authentication Listener (Triggers Remember Me Session Check automatically)
  supabase.auth.onAuthStateChange((event, session) => {
    if (session) {
      state.isLoggedIn = true;
      state.supplierCnpj = session.user.user_metadata.cnpj || '';
      state.supplierName = session.user.user_metadata.nome || 'Fornecedor';
      
      // Update sidebar UI elements
      supplierNameEl.textContent = state.supplierName;
      supplierCnpjEl.textContent = state.supplierCnpj;
      supplierAvatar.textContent = state.supplierName.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
      
      // Intercept and redirect to dashboard if user is on authentication screen
      if (state.activeView === 'auth-view') {
        state.activeView = 'app-view';
        authView.classList.remove('active');
        setTimeout(() => {
          authView.style.display = 'none';
          appView.style.display = 'flex';
          setTimeout(() => {
            appView.classList.add('active');
            switchSubView('new-booking');
          }, 50);
        }, 400);
      }
    } else {
      // User is logged out
      state.isLoggedIn = false;
      state.supplierCnpj = '';
      state.supplierName = '';
      
      // Redirect back to Auth Login View if they try to access Dashboard
      if (state.activeView === 'app-view') {
        state.activeView = 'auth-view';
        appView.classList.remove('active');
        setTimeout(() => {
          appView.style.display = 'none';
          authView.style.display = 'flex';
          setTimeout(() => {
            authView.classList.add('active');
            loginForm.reset();
          }, 50);
        }, 400);
      }
    }
  });

  // ==========================================
  // LOGIN / AUTH LOGIC (SUPABASE AUTH)
  // ==========================================
  async function handleLogin() {
    const email = loginEmailInput.value.trim();
    const password = loginPasswordInput.value;

    if (!email.includes('@') || email.length < 5) {
      showToast('Por favor, insira um e-mail corporativo válido.', 'warning');
      loginEmailInput.focus();
      return;
    }

    if (password.length === 0) {
      showToast('Por favor, insira sua senha de acesso.', 'warning');
      loginPasswordInput.focus();
      return;
    }

    // Trigger Supabase Auth signin
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email,
      password: password
    });

    if (error) {
      // Clear explanation and user friendly messages
      let friendlyMessage = 'Erro de acesso. Verifique suas credenciais e tente novamente.';
      if (error.message.includes('Invalid login credentials')) {
        friendlyMessage = 'Senha incorreta ou E-mail inexistente. Verifique os dados e tente novamente.';
      } else if (error.message.includes('Email not confirmed')) {
        friendlyMessage = 'E-mail cadastrado, mas ainda pendente de confirmação. Verifique sua caixa de entrada.';
      } else {
        friendlyMessage = error.message;
      }
      showToast(friendlyMessage, 'danger');
      return;
    }

    showToast('Acesso autorizado! Bem-vindo de volta.', 'success');
  }

  async function handleRegister() {
    const fullName = regFullNameInput.value.trim();
    const cnpj = regCnpjInput.value.trim();
    const email = regEmailInput.value.trim();
    const password = regPasswordInput.value;
    const passwordConfirm = regPasswordConfirmInput.value;

    if (fullName.length < 4) {
      showToast('O Nome Completo deve conter pelo menos 4 caracteres.', 'warning');
      regFullNameInput.focus();
      return;
    }

    if (cnpj.replace(/\D/g, '').length !== 14) {
      showToast('Por favor, insira um CNPJ da empresa com 14 dígitos.', 'warning');
      regCnpjInput.focus();
      return;
    }

    if (!email.includes('@') || email.length < 5) {
      showToast('Por favor, insira um e-mail corporativo válido.', 'warning');
      regEmailInput.focus();
      return;
    }

    if (password.length < 6) {
      showToast('A senha deve conter no mínimo 6 caracteres.', 'warning');
      regPasswordInput.focus();
      return;
    }

    if (password !== passwordConfirm) {
      showToast('As senhas digitadas não coincidem. Repita a confirmação.', 'warning');
      regPasswordConfirmInput.focus();
      return;
    }

    // Trigger Supabase Auth Signup
    const { data, error } = await supabase.auth.signUp({
      email: email,
      password: password,
      options: {
        data: {
          nome: fullName,
          cnpj: cnpj
        }
      }
    });

    if (error) {
      showToast(`Falha ao criar conta: ${error.message}`, 'danger');
      return;
    }

    // Checking if auto logged in or email verification is required
    if (data.session) {
      showToast('Cadastro realizado com sucesso! Acesso autorizado.', 'success');
    } else {
      showToast('Cadastro criado! Verifique seu e-mail para confirmação da conta corporativa.', 'warning');
      // Go back to login form
      registerSection.style.display = 'none';
      loginSection.style.display = 'block';
      loginForm.reset();
    }
  }

  async function handleLogoutClick() {
    if (confirm('Deseja realmente sair do Portal?')) {
      const { error } = await supabase.auth.signOut();
      if (error) {
        showToast(`Erro ao encerrar sessão: ${error.message}`, 'danger');
      } else {
        showToast('Sessão encerrada com sucesso.', 'success');
      }
    }
  }

  // ==========================================
  // SUB-VIEWS ROUTING
  // ==========================================
  function switchSubView(subViewName) {
    state.activeSubView = subViewName;
    appSidebar.classList.remove('open'); // close mobile panel
    
    if (subViewName === 'new-booking') {
      linkNewBooking.classList.add('active');
      linkMyBookings.classList.remove('active');
      
      subViewNewBooking.style.display = 'block';
      subViewMyBookings.style.display = 'none';
      
      resetBookingWizard();
    } else {
      linkNewBooking.classList.remove('active');
      linkMyBookings.classList.add('active');
      
      subViewNewBooking.style.display = 'none';
      subViewMyBookings.style.display = 'block';
      
      renderBookingsHistory();
    }
  }

  // ==========================================
  // DYNAMIC ORDERS / AUTOCOMPLETE (STEP 1)
  // ==========================================
  
  function initializeOrderAutocomplete(rowEl) {
    const searchInput = rowEl.querySelector('.order-search-input');
    const dropdown = rowEl.querySelector('.autocomplete-dropdown');
    const detailsContainer = rowEl.querySelector('.order-badge-info');
    const removeBtn = rowEl.querySelector('.remove-order-btn');
    const index = parseInt(rowEl.dataset.index);

    // Initial setup for deletion handler
    removeBtn.onclick = () => removeOrderRow(rowEl);

    // Input Focus / Click
    searchInput.onfocus = () => {
      renderAutocompleteOptions(searchInput, dropdown, detailsContainer, index);
    };

    // Input text searching
    searchInput.oninput = () => {
      renderAutocompleteOptions(searchInput, dropdown, detailsContainer, index);
    };
  }

  function renderAutocompleteOptions(searchInput, dropdown, detailsContainer, rowIndex) {
    const query = searchInput.value.toUpperCase().trim();
    dropdown.innerHTML = '';
    
    // Filter available orders (do not show orders already selected in other rows)
    const currentSelections = state.selectedOrders.filter((o, idx) => o !== null && idx !== rowIndex);
    const filtered = mockOrders.filter(order => {
      const isMatch = order.id.includes(query) || order.items.toUpperCase().includes(query);
      const isAlreadyPicked = currentSelections.some(sel => sel.id === order.id);
      return isMatch && !isAlreadyPicked;
    });

    if (filtered.length === 0) {
      const emptyItem = document.createElement('div');
      emptyItem.className = 'autocomplete-item';
      emptyItem.style.cursor = 'default';
      emptyItem.innerHTML = `<span class="order-meta">Nenhum pedido livre encontrado</span>`;
      dropdown.appendChild(emptyItem);
    } else {
      filtered.forEach(order => {
        const item = document.createElement('div');
        item.className = 'autocomplete-item';
        item.innerHTML = `
          <div>
            <div class="order-number">${order.id}</div>
            <div class="order-meta">${order.items}</div>
          </div>
          <div class="order-meta" style="text-align: right;">
            <div>${order.qty}</div>
            <div style="font-size: 0.75rem;">${order.weight}</div>
          </div>
        `;
        item.onclick = () => {
          selectOrderForIndex(order, rowIndex, searchInput, dropdown, detailsContainer);
        };
        dropdown.appendChild(item);
      });
    }

    dropdown.classList.add('open');
  }

  function selectOrderForIndex(order, index, searchInput, dropdown, detailsContainer) {
    state.selectedOrders[index] = order;
    searchInput.value = order.id;
    dropdown.classList.remove('open');

    // Create modern visual tags for the selected item instead of boring spreadsheets
    detailsContainer.innerHTML = `
      <div class="meta-chip"><i class="fa-solid fa-box-open"></i> Volume: <strong>${order.qty}</strong></div>
      <div class="meta-chip"><i class="fa-solid fa-weight-hanging"></i> Peso: <strong>${order.weight}</strong></div>
      <div class="meta-chip"><i class="fa-solid fa-circle-info"></i> Categoria: <strong>${order.items}</strong></div>
    `;

    // Visual animation pop on select
    detailsContainer.style.animation = 'none';
    void detailsContainer.offsetWidth; // trigger reflow
    detailsContainer.style.animation = 'slideInDown 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards';

    validateStep1State();
  }

  function addNewOrderRow() {
    const currentRowsCount = orderInputsContainer.children.length;
    const newIndex = currentRowsCount;
    
    state.selectedOrders.push(null);

    const row = document.createElement('div');
    row.className = 'order-row';
    row.dataset.index = newIndex;
    row.innerHTML = `
      <div class="autocomplete-wrapper">
        <label class="input-label">Número do Pedido / Nota Fiscal</label>
        <div class="input-container-icon">
          <input type="text" class="form-control order-search-input" placeholder="Digite ou selecione o número do pedido..." autocomplete="off" required>
          <i class="fa-solid fa-receipt"></i>
        </div>
        <div class="autocomplete-dropdown"></div>
        <div class="order-badge-info"></div>
      </div>
      <div>
        <button type="button" class="remove-order-btn" title="Remover pedido da carga">
          <i class="fa-solid fa-trash-can"></i>
        </button>
      </div>
    `;

    orderInputsContainer.appendChild(row);
    initializeOrderAutocomplete(row);
    
    // Enable all remove buttons if there are more than 1 row
    toggleRemoveButtonsState(true);
    
    validateStep1State();
  }

  function removeOrderRow(rowEl) {
    const index = parseInt(rowEl.dataset.index);
    
    // Fade out row animation before removing from DOM
    rowEl.style.transition = 'all 0.3s ease';
    rowEl.style.opacity = '0';
    rowEl.style.transform = 'translateY(-10px)';

    setTimeout(() => {
      rowEl.remove();
      // Adjust State arrays
      state.selectedOrders.splice(index, 1);
      
      // Re-index remaining rows datasets
      const rows = orderInputsContainer.querySelectorAll('.order-row');
      rows.forEach((row, newIdx) => {
        row.dataset.index = newIdx;
        // rebind events to point to correct indexes
        initializeOrderAutocomplete(row);
      });

      // Disable delete button if only 1 row remains
      if (rows.length === 1) {
        toggleRemoveButtonsState(false);
      }

      validateStep1State();
    }, 300);
  }

  function toggleRemoveButtonsState(enabled) {
    const buttons = orderInputsContainer.querySelectorAll('.remove-order-btn');
    buttons.forEach(btn => {
      btn.disabled = !enabled;
    });
  }

  function validateStep1State() {
    // Enable Next button only if all active inputs are filled with selected orders
    const isValid = state.selectedOrders.length > 0 && state.selectedOrders.every(o => o !== null);
    btnStepNext.disabled = !isValid;
  }

  // ==========================================
  // CALENDAR & SLOTS LOGIC (STEP 2)
  // ==========================================
  function renderCalendar() {
    const year = state.calendarCurrentMonth.getFullYear();
    const month = state.calendarCurrentMonth.getMonth();
    
    // Month Names
    const monthNames = [
      'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
      'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
    ];
    
    calendarMonthYear.textContent = `${monthNames[month]} ${year}`;
    
    // First day of current month
    const firstDayIndex = new Date(year, month, 1).getDay();
    // Last day of current month
    const lastDay = new Date(year, month + 1, 0).getDate();
    
    calendarDaysGrid.innerHTML = '';
    
    // Fill empty spots for alignment
    for (let i = 0; i < firstDayIndex; i++) {
      const emptyDiv = document.createElement('div');
      emptyDiv.className = 'calendar-day empty';
      calendarDaysGrid.appendChild(emptyDiv);
    }

    // Build day nodes
    for (let day = 1; day <= lastDay; day++) {
      const dateString = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const dayNode = document.createElement('div');
      dayNode.className = 'calendar-day';
      dayNode.innerHTML = `<span>${day}</span>`;
      
      const isBlocked = blockedDates.includes(dateString);
      
      if (isBlocked) {
        dayNode.classList.add('full');
        dayNode.title = 'Data Indisponível (Sem Janelas)';
      } else {
        dayNode.classList.add('available');
        dayNode.title = 'Data Disponível';
        
        // Add tiny visual dot indicator inside green days
        const dot = document.createElement('div');
        dot.className = 'day-badge-dot';
        dayNode.appendChild(dot);
        
        // Selection Handler
        dayNode.onclick = () => selectCalendarDate(dateString, dayNode);
      }

      // Re-apply select active state if month changed
      if (state.selectedDate === dateString) {
        dayNode.classList.add('selected');
      }

      calendarDaysGrid.appendChild(dayNode);
    }
  }

  function changeMonth(direction) {
    state.calendarCurrentMonth.setMonth(state.calendarCurrentMonth.getMonth() + direction);
    renderCalendar();
  }

  function selectCalendarDate(dateString, dayNode) {
    // Clear previous selection highlight
    const selectedDays = calendarDaysGrid.querySelectorAll('.calendar-day.selected');
    selectedDays.forEach(d => d.classList.remove('selected'));

    state.selectedDate = dateString;
    dayNode.classList.add('selected');

    // Format date text for feedback
    const [year, month, day] = dateString.split('-');
    const formatted = `${day}/${month}/${year}`;
    selectedDateFeedback.innerHTML = `Janelas para o dia <strong class="text-gradient">${formatted}</strong>`;

    state.selectedSlot = null;
    validateStep2State();
    renderTimeSlots(dateString);
  }

  function renderTimeSlots(dateString) {
    slotsGridContainer.innerHTML = '';
    
    // Get booked slots for the selected date
    const booked = bookedSlotsByDate[dateString] || [];
    
    allTimeSlots.forEach(slot => {
      const card = document.createElement('div');
      card.className = 'slot-card';
      card.textContent = slot;
      
      const isBooked = booked.includes(slot);
      if (isBooked) {
        card.classList.add('disabled');
        card.title = 'Horário Ocupado';
      } else {
        card.title = 'Horário Disponível';
        card.onclick = () => {
          selectSlot(slot, card);
        };
      }

      if (state.selectedSlot === slot) {
        card.classList.add('selected');
      }

      slotsGridContainer.appendChild(card);
    });
  }

  function selectSlot(slot, cardEl) {
    const selectedCards = slotsGridContainer.querySelectorAll('.slot-card.selected');
    selectedCards.forEach(c => c.classList.remove('selected'));

    state.selectedSlot = slot;
    cardEl.classList.add('selected');
    
    validateStep2State();
  }

  function validateStep2State() {
    const isValid = state.selectedDate !== null && state.selectedSlot !== null;
    btnStepNext.disabled = !isValid;
  }

  // ==========================================
  // DRIVER VALIDATIONS (STEP 3)
  // ==========================================
  function validateStep3State() {
    const name = driverNameInput.value.trim();
    const cpf = driverCpfInput.value.trim();
    const plate = driverPlateInput.value.trim();
    const vehicle = vehicleTypeSelect.value;
    
    const isCpfValid = cpf.replace(/\D/g, '').length === 11;
    const isPlateValid = plate.replace(/-/g, '').length >= 7;
    const isNameValid = name.length > 4;

    const isValid = isNameValid && isCpfValid && isPlateValid && vehicle !== '';
    btnStepNext.disabled = !isValid;
  }

  // Trigger real-time input validations
  [driverNameInput, driverCpfInput, driverPlateInput, vehicleTypeSelect].forEach(input => {
    input.addEventListener('input', () => {
      if (state.currentStep === 3) {
        validateStep3State();
      }
    });
    input.addEventListener('change', () => {
      if (state.currentStep === 3) {
        validateStep3State();
      }
    });
  });

  // ==========================================
  // STEPPER ACTIONS FLOW HANDLERS
  // ==========================================
  
  function handleStepNext() {
    if (state.currentStep === 1) {
      state.currentStep = 2;
      btnStepPrev.disabled = false;
      renderCalendar();
      validateStep2State();
    } else if (state.currentStep === 2) {
      state.currentStep = 3;
      validateStep3State();
    } else if (state.currentStep === 3) {
      // Complete booking, compile voucher details, generate data and transition to step 4
      saveBooking();
      state.currentStep = 4;
      btnStepPrev.style.display = 'none'; // hide navigation buttons
      btnStepNext.innerHTML = `Concluir Portal <i class="fa-solid fa-circle-check"></i>`;
      btnStepNext.className = "btn btn-success";
      btnStepNext.disabled = false;
    } else if (state.currentStep === 4) {
      // Reset flow and send user back to history view
      switchSubView('my-bookings');
    }

    updateStepIndicators();
  }

  function handleStepPrev() {
    if (state.currentStep === 2) {
      state.currentStep = 1;
      btnStepPrev.disabled = true;
      validateStep1State();
    } else if (state.currentStep === 3) {
      state.currentStep = 2;
      validateStep2State();
    }

    updateStepIndicators();
  }

  function updateStepIndicators() {
    // Update visual nodes classes (active / completed)
    stepNodes.forEach(node => {
      const stepVal = parseInt(node.dataset.step);
      node.classList.remove('active', 'completed');

      if (stepVal === state.currentStep) {
        node.classList.add('active');
      } else if (stepVal < state.currentStep) {
        node.classList.add('completed');
      }
    });

    // Update connection progress line width percentage
    const percentage = ((state.currentStep - 1) / (stepNodes.length - 1)) * 100;
    stepperProgressBar.style.width = `${percentage}%`;

    // Show/Hide page panes based on active step index
    stepPanes.forEach((pane, idx) => {
      if (idx + 1 === state.currentStep) {
        pane.classList.add('active');
      } else {
        pane.classList.remove('active');
      }
    });
  }

  function resetBookingWizard() {
    state.currentStep = 1;
    state.selectedOrders = [null];
    state.selectedDate = null;
    state.selectedSlot = null;
    state.driverInfo = { name: '', cpf: '', plate: '', vehicleType: '' };
    
    // Restore wizard action buttons
    btnStepPrev.style.display = 'inline-flex';
    btnStepPrev.disabled = true;
    btnStepNext.innerHTML = `Avançar <i class="fa-solid fa-arrow-right"></i>`;
    btnStepNext.className = "btn btn-primary";
    btnStepNext.disabled = true;

    // Reset Inputs
    orderInputsContainer.innerHTML = '';
    addNewOrderRow();
    
    driverNameInput.value = '';
    driverCpfInput.value = '';
    driverPlateInput.value = '';
    vehicleTypeSelect.value = '';
    
    slotsGridContainer.innerHTML = '';
    selectedDateFeedback.innerHTML = 'Selecione um dia no calendário';
    
    updateStepIndicators();
  }

  // ==========================================
  // BOOKING SAVE & VOUCHER SETUP (STEP 4)
  // ==========================================
  
  function saveBooking() {
    // Generate Booking reference ID (AGE-2605-XXX)
    const randomHex = Math.floor(1000 + Math.random() * 9000).toString(16).toUpperCase();
    const [year, month, day] = state.selectedDate.split('-');
    const code = `AGE-${day}${month}-${randomHex}`;
    
    state.currentBookingId = code;

    // Fill Driver state details from DOM
    state.driverInfo = {
      name: driverNameInput.value.trim(),
      cpf: driverCpfInput.value.trim(),
      plate: driverPlateInput.value.trim().toUpperCase(),
      vehicleType: vehicleTypeSelect.options[vehicleTypeSelect.selectedIndex].text
    };

    // Build the record object
    const newBooking = {
      id: code,
      date: state.selectedDate,
      time: state.selectedSlot,
      driverName: state.driverInfo.name,
      driverCpf: state.driverInfo.cpf,
      plate: state.driverInfo.plate,
      vehicle: state.driverInfo.vehicleType,
      orders: state.selectedOrders.map(o => o.id),
      status: 'Approved',
      createdDate: new Date().toISOString().split('T')[0]
    };

    // Add to history database (unshift to top of list)
    bookingsHistory.unshift(newBooking);

    // Render Boarding Pass Details
    vSupplierName.textContent = state.supplierName;
    vDriverName.textContent = state.driverInfo.name;
    vDriverCpf.textContent = state.driverInfo.cpf;
    vPlate.textContent = state.driverInfo.plate;
    vVehicle.textContent = state.driverInfo.vehicleType;
    vBookingCode.textContent = code;
    
    // Selected Orders NF list join
    vOrdersList.textContent = state.selectedOrders.map(o => o.id).join(', ');

    // Date/Time Formatter
    const dateObj = new Date(state.selectedDate + 'T00:00:00');
    const options = { day: 'numeric', month: 'short', year: 'numeric' };
    vDate.textContent = dateObj.toLocaleDateString('pt-BR', options);
    vTime.textContent = state.selectedSlot;

    // Generate Custom High-End Procedural QR Code vector offline
    drawOfflineQrCode(code);
  }

  /**
   * Generates a high-quality vector-based offline QR Code representation.
   * Eliminates third party APIs for local sandboxed rendering, providing clean UX.
   */
  function drawOfflineQrCode(dataText) {
    vQrCodeContainer.innerHTML = '';
    
    // Create inline SVG layout
    const svgSize = 135;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('width', svgSize);
    svg.setAttribute('height', svgSize);
    svg.setAttribute('viewBox', '0 0 25 25');
    svg.setAttribute('style', 'background:#ffffff;');

    // 25x25 matrix representing basic QR pattern
    const matrix = [];
    const seed = dataText.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
    
    // Generate a pseudo-random grid seeded by booking ID
    for (let r = 0; r < 25; r++) {
      matrix[r] = [];
      for (let c = 0; c < 25; c++) {
        // Finder patterns (3 corner squares)
        const isTopLeft = (r < 7 && c < 7);
        const isTopRight = (r < 7 && c >= 18);
        const isBottomLeft = (r >= 18 && c < 7);
        
        if (isTopLeft || isTopRight || isBottomLeft) {
          // Standard finder square designs
          const localR = isTopLeft ? r : (isTopRight ? r : r - 18);
          const localC = isTopLeft ? c : (isTopRight ? c - 18 : c);
          
          const isOuterBorder = (localR === 0 || localR === 6 || localC === 0 || localC === 6);
          const isInnerDot = (localR >= 2 && localR <= 4 && localC >= 2 && localC <= 4);
          
          matrix[r][c] = (isOuterBorder || isInnerDot) ? 1 : 0;
        } else {
          // Random grid seeded to stay identical per code
          const pseudoRand = Math.abs(Math.sin(seed + r * 13 + c * 37));
          matrix[r][c] = pseudoRand > 0.45 ? 1 : 0;
        }
      }
    }

    // Draw elements
    for (let r = 0; r < 25; r++) {
      for (let c = 0; c < 25; c++) {
        if (matrix[r][c] === 1) {
          const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
          rect.setAttribute('x', c);
          rect.setAttribute('y', r);
          rect.setAttribute('width', 1);
          rect.setAttribute('height', 1);
          rect.setAttribute('fill', '#0f172a');
          svg.appendChild(rect);
        }
      }
    }

    vQrCodeContainer.appendChild(svg);
  }

  function shareWhatsAppVoucher() {
    const code = state.currentBookingId;
    const dateFormatted = vDate.textContent;
    const time = state.selectedSlot;
    const driver = state.driverInfo.name;
    const plate = state.driverInfo.plate;
    
    const text = `*Agendamento CD Central — Confirmado!*\n\n` +
                 `• *Código:* ${code}\n` +
                 `• *Data:* ${dateFormatted}\n` +
                 `• *Janela:* ${time}\n` +
                 `• *Motorista:* ${driver}\n` +
                 `• *Veículo:* ${plate}\n\n` +
                 `Por favor, apresente o voucher na portaria.`;
                 
    const url = `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank');
  }

  // ==========================================
  // BOOKINGS HISTORY DISPLAY
  // ==========================================
  function renderBookingsHistory() {
    bookingsHistoryGrid.innerHTML = '';
    
    const searchVal = bookingSearchInput.value.toLowerCase().trim();
    const statusVal = bookingStatusFilter.value;

    const filtered = bookingsHistory.filter(booking => {
      // Status Filter
      const matchStatus = statusVal === 'ALL' || booking.status === statusVal;
      
      // Search matching (ID, driver name, plate, order number)
      const matchSearch = booking.id.toLowerCase().includes(searchVal) ||
                          booking.driverName.toLowerCase().includes(searchVal) ||
                          booking.plate.toLowerCase().includes(searchVal) ||
                          booking.orders.some(o => o.toLowerCase().includes(searchVal));
                          
      return matchStatus && matchSearch;
    });

    if (filtered.length === 0) {
      bookingsHistoryGrid.innerHTML = `
        <div class="empty-state">
          <i class="fa-solid fa-calendar-xmark"></i>
          <p>Nenhum agendamento correspondente encontrado.</p>
        </div>
      `;
      return;
    }

    filtered.forEach(booking => {
      const card = document.createElement('div');
      card.className = 'booking-item-card';
      
      const formattedStatus = booking.status === 'Approved' ? 'Confirmado' : 'Pendente';
      const badgeClass = booking.status === 'Approved' ? 'approved' : 'pending';

      const [year, month, day] = booking.date.split('-');
      const dateDisplay = `${day}/${month}/${year}`;

      card.innerHTML = `
        <div class="booking-card-top">
          <div class="booking-id-tag">${booking.id}</div>
          <span class="status-badge ${badgeClass}">${formattedStatus}</span>
        </div>
        
        <div class="booking-card-middle">
          <div class="booking-meta-line">
            <i class="fa-solid fa-calendar-day"></i>
            <span>Janela: <strong>${dateDisplay} às ${booking.time}</strong></span>
          </div>
          <div class="booking-meta-line">
            <i class="fa-solid fa-user-tie"></i>
            <span>Motorista: ${booking.driverName} (${booking.plate})</span>
          </div>
        </div>
        
        <div class="booking-card-footer">
          <div class="booking-orders-summary">
            Pedidos: <strong>${booking.orders.join(', ')}</strong>
          </div>
          <button type="button" class="btn btn-ghost" style="padding: 6px 12px; font-size: 0.8rem;" title="Visualizar Voucher">
            Voucher <i class="fa-solid fa-qrcode" style="margin-left: 4px;"></i>
          </button>
        </div>
      `;

      // Click on card footer button restores the voucher step in screen view
      card.querySelector('button').onclick = () => {
        restoreVoucherForBooking(booking);
      };

      bookingsHistoryGrid.appendChild(card);
    });
  }

  function restoreVoucherForBooking(booking) {
    // Fill state
    state.currentBookingId = booking.id;
    state.selectedDate = booking.date;
    state.selectedSlot = booking.time;
    state.driverInfo = {
      name: booking.driverName,
      cpf: booking.driverCpf,
      plate: booking.plate,
      vehicleType: booking.vehicle
    };
    // fill selected orders mock items
    state.selectedOrders = booking.orders.map(id => ({ id: id }));

    // Load elements
    vSupplierName.textContent = state.supplierName || 'Fornecedor Associado';
    vDriverName.textContent = booking.driverName;
    vDriverCpf.textContent = booking.driverCpf;
    vPlate.textContent = booking.plate;
    vVehicle.textContent = booking.vehicle;
    vBookingCode.textContent = booking.id;
    vOrdersList.textContent = booking.orders.join(', ');
    
    const dateObj = new Date(booking.date + 'T00:00:00');
    const options = { day: 'numeric', month: 'short', year: 'numeric' };
    vDate.textContent = dateObj.toLocaleDateString('pt-BR', options);
    vTime.textContent = booking.time;

    drawOfflineQrCode(booking.id);

    // Switch view to form wizard step 4 directly
    subViewNewBooking.style.display = 'block';
    subViewMyBookings.style.display = 'none';
    
    linkNewBooking.classList.add('active');
    linkMyBookings.classList.remove('active');

    state.currentStep = 4;
    btnStepPrev.style.display = 'none';
    btnStepNext.innerHTML = `Concluir Portal <i class="fa-solid fa-circle-check"></i>`;
    btnStepNext.className = "btn btn-success";
    btnStepNext.disabled = false;
    
    updateStepIndicators();
  }

  // ==========================================
  // LIGHT / DARK SYSTEM THEME
  // ==========================================
  function initTheme() {
    const isLight = localStorage.getItem('theme') === 'light';
    if (isLight) {
      document.body.classList.add('light-theme');
      btnThemeToggle.innerHTML = '<i class="fa-solid fa-sun"></i>';
    } else {
      document.body.classList.remove('light-theme');
      btnThemeToggle.innerHTML = '<i class="fa-solid fa-moon"></i>';
    }
  }

  function toggleTheme() {
    const isLight = document.body.classList.toggle('light-theme');
    localStorage.setItem('theme', isLight ? 'light' : 'dark');
    
    // Change button icon with neat micro rotation
    btnThemeToggle.style.transform = 'rotate(360deg)';
    setTimeout(() => {
      btnThemeToggle.style.transform = '';
    }, 300);

    if (isLight) {
      btnThemeToggle.innerHTML = '<i class="fa-solid fa-sun"></i>';
    } else {
      btnThemeToggle.innerHTML = '<i class="fa-solid fa-moon"></i>';
    }
  }

});
