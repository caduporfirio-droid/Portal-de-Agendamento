import { useState, useEffect, useRef } from 'react';
import { supabase } from '../supabaseClient';
import './Dashboard.css';

// Mock DB inside React Component
const mockOrdersList = [
  { id: 'PED-98231', items: 'Eletrodomésticos', qty: '120 CX', weight: '1.2 Ton', client: 'CD Central' },
  { id: 'PED-78213', items: 'Ferramentas', qty: '85 CX', weight: '0.9 Ton', client: 'CD Central' },
  { id: 'PED-65129', items: 'Material Elétrico', qty: '310 CX', weight: '3.4 Ton', client: 'CD Central' },
  { id: 'PED-45210', items: 'Iluminação LED', qty: '145 CX', weight: '1.1 Ton', client: 'CD Central' },
  { id: 'PED-30129', items: 'Fios e Cabos', qty: '60 CX', weight: '0.6 Ton', client: 'CD Central' },
  { id: 'PED-12049', items: 'Sensores & Placas', qty: '220 CX', weight: '2.0 Ton', client: 'CD Central' },
  { id: 'PED-88301', items: 'Motores Monofásicos', qty: '40 CX', weight: '1.8 Ton', client: 'CD Central' },
  { id: 'PED-54918', items: 'Painéis de Comando', qty: '15 CX', weight: '2.5 Ton', client: 'CD Central' }
];

const blockedDates = [
  '2026-05-24', '2026-05-31', '2026-06-03', '2026-06-07', '2026-06-14'
];

const bookedSlotsByDate = {
  '2026-05-26': ['08:40', '10:40', '14:20'],
  '2026-05-27': ['08:00', '08:40', '09:20', '10:00', '11:20'],
  '2026-05-28': ['13:00', '13:40', '15:00'],
  '2026-05-29': ['09:20', '10:00', '10:40', '11:20', '14:20', '15:00'],
  '2026-05-30': ['10:40', '11:20']
};

const allTimeSlots = [
  '08:00', '08:40', '09:20', '10:00', '10:40', '11:20', 
  '13:00', '13:40', '14:20', '15:00', '15:40', '16:20'
];

const initialHistory = [
  {
    id: 'AGE-2605-A71',
    date: '2026-05-26',
    time: '08:40',
    driverName: 'Marcos Oliveira Ramos',
    driverCpf: '123.456.789-00',
    plate: 'BRA-3D89',
    vehicle: 'Toco',
    orders: ['PED-98231'],
    status: 'Approved'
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
    status: 'Pending'
  }
];

export default function Dashboard({ session }) {
  const supplierName = session?.user?.user_metadata?.nome || 'Fornecedor Associado';
  const supplierCnpj = session?.user?.user_metadata?.cnpj || '00.000.000/0001-00';
  const supplierAvatarText = supplierName.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();

  // Navigation SubViews
  const [subView, setSubView] = useState('new-booking'); // new-booking | my-bookings
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  // Stepper state
  const [currentStep, setCurrentStep] = useState(1);
  const [selectedOrders, setSelectedOrders] = useState([null]); // array of selected order objects
  const [orderQueries, setOrderQueries] = useState(['']); // autocomplete search inputs
  const [openDropdownIdx, setOpenDropdownIdx] = useState(null);

  // Step 2 state: Calendar & Slots
  const [currentMonth, setCurrentMonth] = useState(new Date(2026, 4, 1)); // May 2026
  const [selectedDate, setSelectedDate] = useState(null);
  const [selectedSlot, setSelectedSlot] = useState(null);

  // Step 3 state: Driver Form
  const [driverName, setDriverName] = useState('');
  const [driverCpf, setDriverCpf] = useState('');
  const [driverPlate, setDriverPlate] = useState('');
  const [vehicleType, setVehicleType] = useState('');

  // Step 4 state: Generated Voucher
  const [currentBookingId, setCurrentBookingId] = useState('');
  const qrContainerRef = useRef(null);

  // History state
  const [bookingsHistory, setBookingsHistory] = useState(initialHistory);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // CPF Mask Formatter
  const handleCpfChange = (e) => {
    let value = e.target.value.replace(/\D/g, '');
    if (value.length > 11) value = value.substring(0, 11);
    
    if (value.length > 9) {
      value = value.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
    } else if (value.length > 6) {
      value = value.replace(/^(\d{3})(\d{3})(\d{0,3})/, "$1.$2.$3");
    } else if (value.length > 3) {
      value = value.replace(/^(\d{3})(\d{0,3})/, "$1.$2");
    }
    setDriverCpf(value);
  };

  // Plate Mask Formatter (Mercosul or standard old ABC-1234)
  const handlePlateChange = (e) => {
    let value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (value.length > 7) value = value.substring(0, 7);
    
    if (value.length > 3 && !isNaN(value[3])) {
      value = value.substring(0, 3) + '-' + value.substring(3);
    }
    setDriverPlate(value);
  };

  // Logout Click
  const handleLogout = async () => {
    if (window.confirm('Deseja realmente sair do Portal?')) {
      await supabase.auth.signOut();
    }
  };

  // Autocomplete search filtering
  const getFilteredOrders = (query, idx) => {
    const uppercaseQuery = query.toUpperCase().trim();
    // Exclude orders already picked in other inputs
    const otherPickedIds = selectedOrders
      .filter((o, oIdx) => o !== null && oIdx !== idx)
      .map(o => o.id);

    return mockOrdersList.filter(order => {
      const match = order.id.includes(uppercaseQuery) || order.items.toUpperCase().includes(query.toUpperCase());
      const alreadyPicked = otherPickedIds.includes(order.id);
      return match && !alreadyPicked;
    });
  };

  const handleSelectOrder = (order, idx) => {
    const updatedOrders = [...selectedOrders];
    updatedOrders[idx] = order;
    setSelectedOrders(updatedOrders);

    const updatedQueries = [...orderQueries];
    updatedQueries[idx] = order.id;
    setOrderQueries(updatedQueries);

    setOpenDropdownIdx(null);
  };

  const addNewOrderRow = () => {
    setSelectedOrders([...selectedOrders, null]);
    setOrderQueries([...orderQueries, '']);
  };

  const removeOrderRow = (idx) => {
    if (selectedOrders.length === 1) return;
    
    const updatedOrders = selectedOrders.filter((_, oIdx) => oIdx !== idx);
    setSelectedOrders(updatedOrders);

    const updatedQueries = orderQueries.filter((_, qIdx) => qIdx !== idx);
    setOrderQueries(updatedQueries);

    setOpenDropdownIdx(null);
  };

  // ==========================================
  // CALENDAR GENERATION HELPER
  // ==========================================
  const renderDaysList = () => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    
    const firstDayIndex = new Date(year, month, 1).getDay();
    const lastDay = new Date(year, month + 1, 0).getDate();
    
    const dayNodes = [];
    
    // Empty prefix placeholders
    for (let i = 0; i < firstDayIndex; i++) {
      dayNodes.push(<div key={`empty-${i}`} className="calendar-day empty"></div>);
    }
    
    // Days
    for (let day = 1; day <= lastDay; day++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const isBlocked = blockedDates.includes(dateStr);
      const isSelected = selectedDate === dateStr;
      
      let dayClass = 'calendar-day available';
      if (isBlocked) {
        dayClass = 'calendar-day full';
      } else if (isSelected) {
        dayClass = 'calendar-day available selected';
      }
      
      dayNodes.push(
        <div 
          key={dateStr} 
          className={dayClass}
          title={isBlocked ? 'Data Indisponível' : 'Data Disponível'}
          onClick={() => {
            if (!isBlocked) {
              setSelectedDate(dateStr);
              setSelectedSlot(null);
            }
          }}
        >
          <span>{day}</span>
          {!isBlocked && <div className="day-badge-dot"></div>}
        </div>
      );
    }
    return dayNodes;
  };

  const changeMonth = (dir) => {
    const newMonth = new Date(currentMonth);
    newMonth.setMonth(newMonth.getMonth() + dir);
    setCurrentMonth(newMonth);
  };

  // Stepper Validations
  const isStep1Valid = selectedOrders.length > 0 && selectedOrders.every(o => o !== null);
  const isStep2Valid = selectedDate !== null && selectedSlot !== null;
  const isStep3Valid = driverName.trim().length > 4 && driverCpf.replace(/\D/g, '').length === 11 && driverPlate.replace(/-/g, '').length >= 7 && vehicleType !== '';

  const handleNextStep = () => {
    if (currentStep === 1) {
      setCurrentStep(2);
    } else if (currentStep === 2) {
      setCurrentStep(3);
    } else if (currentStep === 3) {
      // Save and Complete
      const randomHex = Math.floor(1000 + Math.random() * 9000).toString(16).toUpperCase();
      const [, month, day] = selectedDate.split('-');
      const code = `AGE-${day}${month}-${randomHex}`;
      
      setCurrentBookingId(code);

      const newBooking = {
        id: code,
        date: selectedDate,
        time: selectedSlot,
        driverName,
        driverCpf,
        plate: driverPlate,
        vehicle: vehicleType === 'VLC' ? 'Caminhão Leve' : (vehicleType === 'Toco' ? 'Toco' : (vehicleType === 'Truck' ? 'Truck' : vehicleType)),
        orders: selectedOrders.map(o => o.id),
        status: 'Approved'
      };

      setBookingsHistory([newBooking, ...bookingsHistory]);
      setCurrentStep(4);
    } else if (currentStep === 4) {
      // Complete and go to history
      setSubView('my-bookings');
    }
  };

  const handlePrevStep = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
    }
  };

  const resetBookingForm = () => {
    setCurrentStep(1);
    setSelectedOrders([null]);
    setOrderQueries(['']);
    setSelectedDate(null);
    setSelectedSlot(null);
    setDriverName('');
    setDriverCpf('');
    setDriverPlate('');
    setVehicleType('');
    setCurrentBookingId('');
  };

  // Switch SubViews
  const switchTab = (tabName) => {
    setSubView(tabName);
    setMobileSidebarOpen(false);
    if (tabName === 'new-booking') {
      resetBookingForm();
    }
  };

  // Re-render procedural QR Code when booking ID changes
  useEffect(() => {
    if (currentBookingId && qrContainerRef.current) {
      qrContainerRef.current.innerHTML = '';
      const svgSize = 135;
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('width', svgSize);
      svg.setAttribute('height', svgSize);
      svg.setAttribute('viewBox', '0 0 25 25');
      svg.setAttribute('style', 'background:#ffffff;');

      const matrix = [];
      const seed = currentBookingId.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
      
      for (let r = 0; r < 25; r++) {
        matrix[r] = [];
        for (let c = 0; c < 25; c++) {
          const isTopLeft = (r < 7 && c < 7);
          const isTopRight = (r < 7 && c >= 18);
          const isBottomLeft = (r >= 18 && c < 7);
          
          if (isTopLeft || isTopRight || isBottomLeft) {
            const localR = isTopLeft ? r : (isTopRight ? r : r - 18);
            const localC = isTopLeft ? c : (isTopRight ? c - 18 : c);
            const isOuter = (localR === 0 || localR === 6 || localC === 0 || localC === 6);
            const isInner = (localR >= 2 && localR <= 4 && localC >= 2 && localC <= 4);
            matrix[r][c] = (isOuter || isInner) ? 1 : 0;
          } else {
            const pseudo = Math.abs(Math.sin(seed + r * 13 + c * 37));
            matrix[r][c] = pseudo > 0.45 ? 1 : 0;
          }
        }
      }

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
      qrContainerRef.current.appendChild(svg);
    }
  }, [currentBookingId, currentStep]);

  // Restore old voucher from history
  const restoreVoucher = (booking) => {
    setCurrentBookingId(booking.id);
    setSelectedDate(booking.date);
    setSelectedSlot(booking.time);
    setDriverName(booking.driverName);
    setDriverCpf(booking.driverCpf);
    setDriverPlate(booking.plate);
    setVehicleType(booking.vehicle);
    setSelectedOrders(booking.orders.map(id => ({ id })));
    
    setSubView('new-booking');
    setCurrentStep(4);
  };

  // WhatsApp share generator
  const shareWhatsApp = () => {
    const dateFormatted = new Date(selectedDate + 'T00:00:00').toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' });
    const text = `*Agendamento CD Central — Confirmado!*\n\n• *Código:* ${currentBookingId}\n• *Data:* ${dateFormatted}\n• *Janela:* ${selectedSlot}\n• *Motorista:* ${driverName}\n• *Veículo:* ${driverPlate}\n\nApresente o voucher na portaria.`;
    const url = `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank');
  };

  // Filtering history list
  const filteredBookings = bookingsHistory.filter(booking => {
    const matchStatus = statusFilter === 'ALL' || booking.status === statusFilter;
    const q = searchQuery.toLowerCase().trim();
    const matchQuery = booking.id.toLowerCase().includes(q) || 
                       booking.driverName.toLowerCase().includes(q) || 
                       booking.plate.toLowerCase().includes(q) || 
                       booking.orders.some(o => o.toLowerCase().includes(q));
    return matchStatus && matchQuery;
  });

  return (
    <div className="app-shell">
      
      {/* Mobile Header */}
      <header className="mobile-header">
        <button className="menu-toggle" onClick={() => setMobileSidebarOpen(!mobileSidebarOpen)} aria-label="Abrir Menu">
          <i className="fa-solid fa-bars"></i>
        </button>
        <div className="login-logo" style={{ marginBottom: 0, fontSize: '1.2rem' }}>
          <i className="fa-solid fa-truck-ramp-box"></i>
          <span>AGENDAR<span className="text-gradient">FÁCIL</span></span>
        </div>
        <div style={{ width: '24px' }}></div>
      </header>

      {/* Sidebar Navigation */}
      <aside className={`app-sidebar ${mobileSidebarOpen ? 'open' : ''}`}>
        <div>
          <div className="sidebar-brand">
            <i className="fa-solid fa-truck-ramp-box"></i>
            <span>AGENDAR<span className="text-gradient">FÁCIL</span></span>
          </div>
          <ul className="sidebar-menu">
            <li>
              <a className={`sidebar-link ${subView === 'new-booking' ? 'active' : ''}`} onClick={() => switchTab('new-booking')}>
                <i className="fa-solid fa-calendar-plus"></i>
                <span>Novo Agendamento</span>
              </a>
            </li>
            <li>
              <a className={`sidebar-link ${subView === 'my-bookings' ? 'active' : ''}`} onClick={() => switchTab('my-bookings')}>
                <i className="fa-solid fa-list-check"></i>
                <span>Meus Agendamentos</span>
              </a>
            </li>
          </ul>
        </div>

        <div className="sidebar-footer">
          <div className="sidebar-user">
            <div className="user-avatar">{supplierAvatarText}</div>
            <div className="user-info">
              <span className="user-name">{supplierName}</span>
              <span className="user-role">{supplierCnpj}</span>
            </div>
            <button className="btn btn-ghost" onClick={handleLogout} style={{ padding: '8px', marginLeft: 'auto' }} title="Sair do Portal">
              <i className="fa-solid fa-right-from-bracket"></i>
            </button>
          </div>
        </div>
      </aside>

      {/* Content wrapper */}
      <main className="app-content">
        
        {/* VIEW: NEW BOOKING STEPPER */}
        {subView === 'new-booking' && (
          <section className="booking-view-container">
            <div className="header-container">
              <div className="header-title-wrapper">
                <h1>Novo Agendamento</h1>
                <p>Reserve sua janela de descarregamento corporativo</p>
              </div>
            </div>

            <div className="stepper-card">
              {/* Stepper Node header */}
              <nav className="stepper-nav" aria-label="Progresso do agendamento">
                <div className="stepper-nav-progress" style={{ width: `${((currentStep - 1) / 3) * 100}%` }}></div>
                
                <div className={`step-node ${currentStep === 1 ? 'active' : (currentStep > 1 ? 'completed' : '')}`}>
                  <div className="step-bullet">1</div>
                  <span className="step-title">Pedidos</span>
                </div>
                <div className={`step-node ${currentStep === 2 ? 'active' : (currentStep > 2 ? 'completed' : '')}`}>
                  <div className="step-bullet">2</div>
                  <span className="step-title">Agenda</span>
                </div>
                <div className={`step-node ${currentStep === 3 ? 'active' : (currentStep > 3 ? 'completed' : '')}`}>
                  <div className="step-bullet">3</div>
                  <span className="step-title">Motorista</span>
                </div>
                <div className={`step-node ${currentStep === 4 ? 'active' : ''}`}>
                  <div className="step-bullet">4</div>
                  <span className="step-title">Voucher</span>
                </div>
              </nav>

              {/* Form Body */}
              <form onSubmit={(e) => e.preventDefault()}>
                
                {/* STEP 1: CONSOLIDATION */}
                {currentStep === 1 && (
                  <div className="step-pane active">
                    <h2>Consolidação de Carga</h2>
                    <p style={{ color: 'var(--text-secondary)', marginBottom: '24px' }}>Selecione os pedidos que serão entregues juntos nesta carga.</p>
                    
                    <div className="order-consolidation-list">
                      {selectedOrders.map((order, idx) => (
                        <div key={idx} className="order-row">
                          <div className="autocomplete-wrapper">
                            <label className="input-label">Número do Pedido / Nota Fiscal</label>
                            <div className="input-container-icon">
                              <input 
                                type="text"
                                className="form-control order-search-input"
                                placeholder="Digite ou selecione o pedido..."
                                value={orderQueries[idx]}
                                onFocus={() => setOpenDropdownIdx(idx)}
                                onChange={(e) => {
                                  const updated = [...orderQueries];
                                  updated[idx] = e.target.value;
                                  setOrderQueries(updated);
                                  
                                  const ordersCopy = [...selectedOrders];
                                  ordersCopy[idx] = null;
                                  setSelectedOrders(ordersCopy);
                                }}
                                autoComplete="off"
                              />
                              <i className="fa-solid fa-receipt"></i>
                            </div>

                            {/* Dropdown list */}
                            {openDropdownIdx === idx && (
                              <div className="autocomplete-dropdown open">
                                {getFilteredOrders(orderQueries[idx], idx).length === 0 ? (
                                  <div className="autocomplete-item" style={{ cursor: 'default' }}>
                                    <span className="order-meta">Nenhum pedido disponível</span>
                                  </div>
                                ) : (
                                  getFilteredOrders(orderQueries[idx], idx).map(item => (
                                    <div key={item.id} className="autocomplete-item" onClick={() => handleSelectOrder(item, idx)}>
                                      <div>
                                        <div className="order-number">{item.id}</div>
                                        <div className="order-meta">{item.items}</div>
                                      </div>
                                      <div className="order-meta" style={{ textAlign: 'right' }}>
                                        <div>{item.qty}</div>
                                        <div style={{ fontSize: '0.75rem' }}>{item.weight}</div>
                                      </div>
                                    </div>
                                  ))
                                )}
                              </div>
                            )}

                            {/* Selection badges details */}
                            {order && (
                              <div className="order-badge-info" style={{ animation: 'slideInDown 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards' }}>
                                <div className="meta-chip"><i className="fa-solid fa-box-open"></i> Volume: <strong>{order.qty}</strong></div>
                                <div className="meta-chip"><i className="fa-solid fa-weight-hanging"></i> Peso: <strong>{order.weight}</strong></div>
                                <div className="meta-chip"><i className="fa-solid fa-circle-info"></i> Categoria: <strong>{order.items}</strong></div>
                              </div>
                            )}
                          </div>

                          <div>
                            <button 
                              type="button" 
                              className="remove-order-btn" 
                              onClick={() => removeOrderRow(idx)}
                              disabled={selectedOrders.length === 1}
                              title="Remover linha"
                            >
                              <i className="fa-solid fa-trash-can"></i>
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>

                    <button type="button" className="btn btn-secondary" onClick={addNewOrderRow} style={{ marginTop: '8px' }}>
                      <i className="fa-solid fa-plus"></i> Adicionar Outro Pedido
                    </button>
                  </div>
                )}

                {/* STEP 2: CALENDAR & SLOTS */}
                {currentStep === 2 && (
                  <div className="step-pane active">
                    <h2>Escolha a Data e Horário</h2>
                    <p style={{ color: 'var(--text-secondary)', marginBottom: '24px' }}>Selecione uma data verde no calendário visual e depois defina um horário disponível.</p>
                    
                    <div className="calendar-slots-grid">
                      {/* Left: Calendar */}
                      <div className="calendar-card">
                        <div className="calendar-header">
                          <span className="calendar-title">
                            {currentMonth.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }).toUpperCase()}
                          </span>
                          <div className="calendar-arrows">
                            <button type="button" className="calendar-arrow-btn" onClick={() => changeMonth(-1)} aria-label="Mês anterior">
                              <i className="fa-solid fa-chevron-left"></i>
                            </button>
                            <button type="button" className="calendar-arrow-btn" onClick={() => changeMonth(1)} aria-label="Próximo mês">
                              <i className="fa-solid fa-chevron-right"></i>
                            </button>
                          </div>
                        </div>

                        <div className="calendar-weekdays">
                          <div>Dom</div><div>Seg</div><div>Ter</div><div>Qua</div><div>Qui</div><div>Sex</div><div>Sáb</div>
                        </div>
                        
                        <div className="calendar-days">
                          {renderDaysList()}
                        </div>

                        <div className="calendar-legend">
                          <div className="legend-item"><div className="legend-dot avail"></div><span>Disponível</span></div>
                          <div className="legend-item"><div className="legend-dot blocked"></div><span>Indisponível</span></div>
                        </div>
                      </div>

                      {/* Right: Time slots list */}
                      <div className="slots-container">
                        <span className="slots-title">Horários Disponíveis</span>
                        <span className="slots-subtitle">
                          {selectedDate ? (
                            <>Janelas para o dia <strong className="text-gradient">{new Date(selectedDate + 'T00:00:00').toLocaleDateString('pt-BR')}</strong></>
                          ) : (
                            'Selecione uma data no calendário'
                          )}
                        </span>

                        <div className="slots-grid">
                          {selectedDate && allTimeSlots.map(slot => {
                            const isBooked = (bookedSlotsByDate[selectedDate] || []).includes(slot);
                            const isSelected = selectedSlot === slot;
                            
                            return (
                              <div 
                                key={slot}
                                className={`slot-card ${isBooked ? 'disabled' : (isSelected ? 'selected' : '')}`}
                                onClick={() => {
                                  if (!isBooked) setSelectedSlot(slot);
                                }}
                              >
                                {slot}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* STEP 3: DRIVER INFO */}
                {currentStep === 3 && (
                  <div className="step-pane active">
                    <h2>Dados do Motorista e Veículo</h2>
                    <p style={{ color: 'var(--text-secondary)', marginBottom: '24px' }}>Insira os dados de controle para identificação na portaria do Centro de Distribuição.</p>
                    
                    <div className="driver-form-grid">
                      <div className="input-group">
                        <label className="input-label" htmlFor="driverName">Nome Completo do Motorista</label>
                        <div className="input-container-icon">
                          <input 
                            type="text" 
                            id="driverName" 
                            className="form-control" 
                            placeholder="Ex: João da Silva" 
                            value={driverName}
                            onChange={(e) => setDriverName(e.target.value)}
                            required 
                          />
                          <i className="fa-solid fa-user-tie"></i>
                        </div>
                      </div>

                      <div className="input-group">
                        <label className="input-label" htmlFor="driverCpf">CPF do Motorista</label>
                        <div className="input-container-icon">
                          <input 
                            type="text" 
                            id="driverCpf" 
                            className="form-control" 
                            placeholder="000.000.000-00" 
                            value={driverCpf}
                            onChange={handleCpfChange}
                            required 
                          />
                          <i className="fa-solid fa-id-card"></i>
                        </div>
                      </div>

                      <div className="input-group">
                        <label className="input-label" htmlFor="driverPlate">Placa do Veículo</label>
                        <div className="input-container-icon">
                          <input 
                            type="text" 
                            id="driverPlate" 
                            className="form-control" 
                            placeholder="ABC-1234 ou ABC1D23" 
                            value={driverPlate}
                            onChange={handlePlateChange}
                            required 
                          />
                          <i className="fa-solid fa-truck"></i>
                        </div>
                      </div>

                      <div className="input-group">
                        <label className="input-label" htmlFor="vehicleType">Tipo de Veículo</label>
                        <div className="input-container-icon">
                          <select 
                            id="vehicleType" 
                            className="form-control" 
                            style={{ paddingLeft: '48px' }}
                            value={vehicleType}
                            onChange={(e) => setVehicleType(e.target.value)}
                            required
                          >
                            <option value="">Selecione o tipo...</option>
                            <option value="VLC">VLC (Caminhão Leve)</option>
                            <option value="Toco">Toco</option>
                            <option value="Truck">Truck</option>
                            <option value="Carreta">Carreta</option>
                            <option value="Bitrem">Bitrem</option>
                          </select>
                          <i className="fa-solid fa-truck-moving"></i>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* STEP 4: BOARDING PASS VOUCHER */}
                {currentStep === 4 && (
                  <div className="step-pane active">
                    <h2 style={{ textAlign: 'center', marginBottom: '8px' }}>Agendamento Confirmado!</h2>
                    <p style={{ color: 'var(--text-secondary)', marginBottom: '24px', textAlign: 'center' }}>Apresente o ticket estilo Bilhete de Embarque na portaria de entregas.</p>
                    
                    <div className="voucher-outer-container">
                      <div className="boarding-pass">
                        {/* Header */}
                        <div className="boarding-pass-header">
                          <div className="bp-logo">
                            <i className="fa-solid fa-truck-ramp-box"></i>
                            <span>AGENDAR<span style={{ color: '#a5b4fc' }}>FÁCIL</span></span>
                          </div>
                          <span className="bp-badge">Confirmado</span>
                        </div>

                        {/* Details */}
                        <div className="boarding-pass-main">
                          <div className="bp-route-container">
                            <div className="bp-point">
                              <span className="bp-city">{supplierName}</span>
                              <span className="bp-sub">Origem / Emissor</span>
                            </div>
                            <div className="bp-plane-icon">
                              <i className="fa-solid fa-truck"></i>
                            </div>
                            <div className="bp-point" style={{ textAlign: 'right' }}>
                              <span className="bp-city">CD Central</span>
                              <span className="bp-sub">Destino / Entrega</span>
                            </div>
                          </div>

                          <div className="bp-details-grid">
                            <div className="bp-item">
                              <span className="bp-label">Data</span>
                              <span className="bp-value">
                                {new Date(selectedDate + 'T00:00:00').toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' })}
                              </span>
                            </div>
                            <div className="bp-item">
                              <span className="bp-label">Horário (Janela)</span>
                              <span className="bp-value">{selectedSlot}</span>
                            </div>
                            <div className="bp-item">
                              <span className="bp-label">Motorista</span>
                              <span className="bp-value">{driverName}</span>
                            </div>
                            <div className="bp-item">
                              <span className="bp-label">CPF Motorista</span>
                              <span className="bp-value">{driverCpf}</span>
                            </div>
                            <div className="bp-item">
                              <span className="bp-label">Placa do Veículo</span>
                              <span className="bp-value">{driverPlate}</span>
                            </div>
                            <div className="bp-item">
                              <span className="bp-label">Tipo de Veículo</span>
                              <span className="bp-value">{vehicleType}</span>
                            </div>
                          </div>

                          <div className="bp-item" style={{ borderTop: '1px solid #e2e8f0', paddingTop: '12px' }}>
                            <span className="bp-label">Pedidos Vinculados</span>
                            <span className="bp-value" style={{ fontSize: '0.85rem', color: '#475569' }}>
                              {selectedOrders.map(o => o?.id).filter(Boolean).join(', ')}
                            </span>
                          </div>
                        </div>

                        {/* Separation punches */}
                        <div className="boarding-pass-divider">
                          <div className="bp-punch-left"></div>
                          <div className="bp-punch-right"></div>
                        </div>

                        {/* Footer / QR Code */}
                        <div className="boarding-pass-footer">
                          <div className="bp-qrcode-wrapper" ref={qrContainerRef}>
                            {/* Render QR code via SVG inside effect */}
                          </div>
                          <div>
                            <span className="bp-label" style={{ display: 'block', marginBottom: '4px' }}>Código de Controle</span>
                            <span className="bp-barcode-sub">{currentBookingId}</span>
                          </div>
                        </div>
                      </div>

                      {/* Action Share Options */}
                      <div className="voucher-actions">
                        <button type="button" className="btn btn-primary" onClick={() => window.print()}>
                          <i className="fa-solid fa-file-pdf"></i> Baixar PDF
                        </button>
                        <button type="button" className="btn btn-success" onClick={shareWhatsApp}>
                          <i className="fa-brands fa-whatsapp"></i> WhatsApp
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Footer Buttons navigation */}
                <div className="stepper-actions">
                  {currentStep < 4 ? (
                    <>
                      <button type="button" className="btn btn-secondary" onClick={handlePrevStep} disabled={currentStep === 1}>
                        <i className="fa-solid fa-arrow-left"></i> Voltar
                      </button>
                      <button 
                        type="button" 
                        className="btn btn-primary" 
                        onClick={handleNextStep}
                        disabled={
                          (currentStep === 1 && !isStep1Valid) ||
                          (currentStep === 2 && !isStep2Valid) ||
                          (currentStep === 3 && !isStep3Valid)
                        }
                      >
                        Avançar <i className="fa-solid fa-arrow-right"></i>
                      </button>
                    </>
                  ) : (
                    <button type="button" className="btn btn-success" style={{ width: '100%' }} onClick={handleNextStep}>
                      Concluir Agendamento <i className="fa-solid fa-circle-check"></i>
                    </button>
                  )}
                </div>

              </form>
            </div>
          </section>
        )}

        {/* VIEW: BOOKINGS HISTORY LIST */}
        {subView === 'my-bookings' && (
          <section className="booking-view-container">
            <div className="header-container">
              <div className="header-title-wrapper">
                <h1>Meus Agendamentos</h1>
                <p>Consulte e imprima segundas vias dos seus vouchers emitidos</p>
              </div>
            </div>

            <div className="dashboard-actions-header">
              {/* Search filter bar */}
              <div className="search-filters-bar">
                <div className="input-container-icon" style={{ flexGrow: 1 }}>
                  <input 
                    type="text" 
                    className="form-control" 
                    placeholder="Buscar por código, motorista ou pedido..." 
                    style={{ paddingLeft: '48px' }}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                  <i className="fa-solid fa-magnifying-glass"></i>
                </div>
                <div>
                  <select 
                    className="form-control" 
                    style={{ paddingLeft: '20px', width: '160px' }}
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                  >
                    <option value="ALL">Todos os status</option>
                    <option value="Approved">Confirmado</option>
                    <option value="Pending">Pendente</option>
                  </select>
                </div>
              </div>
              
              <button type="button" className="btn btn-primary" onClick={() => switchTab('new-booking')}>
                <i className="fa-solid fa-plus"></i> Novo Agendamento
              </button>
            </div>

            {/* List grid */}
            <div className="booking-cards-grid">
              {filteredBookings.length === 0 ? (
                <div className="empty-state">
                  <i className="fa-solid fa-calendar-xmark"></i>
                  <p>Nenhum agendamento correspondente encontrado.</p>
                </div>
              ) : (
                filteredBookings.map(item => {
                  const labelStatus = item.status === 'Approved' ? 'Confirmado' : 'Pendente';
                  const badgeClass = item.status === 'Approved' ? 'approved' : 'pending';
                  const [year, month, day] = item.date.split('-');
                  const displayDate = `${day}/${month}/${year}`;
                  
                  return (
                    <div key={item.id} className="booking-item-card">
                      <div className="booking-card-top">
                        <div className="booking-id-tag">{item.id}</div>
                        <span className={`status-badge ${badgeClass}`}>{labelStatus}</span>
                      </div>
                      
                      <div className="booking-card-middle">
                        <div className="booking-meta-line">
                          <i className="fa-solid fa-calendar-day"></i>
                          <span>Janela: <strong>{displayDate} às {item.time}</strong></span>
                        </div>
                        <div className="booking-meta-line">
                          <i className="fa-solid fa-user-tie"></i>
                          <span>Motorista: {item.driverName} ({item.plate})</span>
                        </div>
                      </div>
                      
                      <div className="booking-card-footer">
                        <div className="booking-orders-summary">
                          Pedidos: <strong>{item.orders.join(', ')}</strong>
                        </div>
                        <button type="button" className="btn btn-ghost" style={{ padding: '6px 12px', fontSize: '0.8rem' }} onClick={() => restoreVoucher(item)}>
                          Voucher <i className="fa-solid fa-qrcode" style={{ marginLeft: '4px' }}></i>
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </section>
        )}

      </main>
    </div>
  );
}
