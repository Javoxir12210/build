/**
 * BuildFlow (Construction OS) - JavaScript Application Engine
 * Language: Uzbek | Russian | English
 * Design Theme: Apple Light Minimalist
 * Phase 3 — Auth, Admin, AI, Push, Payroll, Export
 */

// ============================================================
// PUSH NOTIFICATION SYSTEM
// ============================================================
const NotifySystem = {
  permission: false,
  
  async init() {
    if (!('Notification' in window)) return;
    if (Notification.permission === 'granted') {
      this.permission = true;
    } else if (Notification.permission !== 'denied') {
      const perm = await Notification.requestPermission();
      this.permission = perm === 'granted';
    }
  },

  send(title, body, icon = '🏗️') {
    if (!this.permission) return;
    try {
      new Notification(title, { body, icon: '/favicon.ico', badge: '/favicon.ico' });
    } catch(e) {}
  },

  checkProjectAlerts(proj) {
    if (!proj) return;
    // Budget overrun alert
    if (proj.budgetPlan > 0) {
      const ratio = proj.budgetSpent / proj.budgetPlan;
      if (ratio >= 0.9) {
        this.send('⚠️ Budjet ogohlantirishi!', `${proj.name}: Budjetning ${Math.round(ratio*100)}% sarflandi!`);
      }
    }
    // Low materials
    const critical = (proj.materials || []).filter(m => m.needed > 0 && (m.bought / m.needed) < 0.15);
    critical.forEach(m => {
      this.send('📦 Material tugayapti!', `${m.name} omborda juda kam qoldi. Zudlik bilan xarid qiling.`);
    });
    // Absent workers
    const absent = (proj.workers || []).filter(w => !w.present).length;
    if (absent > 0 && proj.workers.length > 0) {
      this.send('👷 Ishchilar kelmadi!', `Bugun ${absent} ta ishchi ishga kelmadi.`);
    }
  }
};

// ============================================================
// AUTH SYSTEM (Login / Register / Session)
// ============================================================
const AUTH_KEY = 'buildflow_auth_users';
const SESSION_KEY = 'buildflow_session';

function getAuthUsers() {
  const stored = localStorage.getItem(AUTH_KEY);
  if (stored) return JSON.parse(stored);
  // Default admin account and other roles
  const defaults = [
    { id: 'u1', name: 'Alisher (Asoschi)', email: 'admin@buildflow.uz', password: 'admin123', role: 'admin', createdAt: new Date().toISOString() },
    { id: 'u2', name: 'Akmal (Buxgalter)', email: 'account@buildflow.uz', password: 'account123', role: 'accountant', createdAt: new Date().toISOString() },
    { id: 'u3', name: 'Mijoz (VIP)', email: 'client@buildflow.uz', password: 'client123', role: 'client', createdAt: new Date().toISOString() }
  ];
  localStorage.setItem(AUTH_KEY, JSON.stringify(defaults));
  return defaults;
}

function saveAuthUsers(users) {
  localStorage.setItem(AUTH_KEY, JSON.stringify(users));
}

function getCurrentSession() {
  const s = localStorage.getItem(SESSION_KEY);
  return s ? JSON.parse(s) : null;
}

function applySession(user) {
  // Update sidebar user info
  const nameEl = document.getElementById('userNameLabel');
  const roleEl = document.getElementById('userRoleLabel');
  const avatarEl = document.getElementById('userAvatarPlaceholder');
  if (nameEl) nameEl.textContent = user.name;
  if (roleEl) roleEl.textContent = getRoleLabel(user.role);
  if (avatarEl) avatarEl.textContent = user.name.charAt(0).toUpperCase();
  
  // Show admin panel nav item if admin
  const adminNav = document.getElementById('adminNavItem');
  if (adminNav) adminNav.style.display = user.role === 'admin' ? 'flex' : 'none';
  
  // Map auth roles to roleEngine roles
  const roleMap = { admin: 'owner', director: 'owner', prorab: 'foreman', accountant: 'accountant', client: 'client' };
  const engineRole = roleMap[user.role] || 'owner';
  
  // Apply role permissions to UI (only if appState is ready)
  if (typeof appState !== 'undefined' && appState) {
    appState.data.activeRole = engineRole;
    appState.roleEngine.applyPermissions(engineRole);
    // Sync the visible role dropdown in header
    const appRoleSelect = document.getElementById('appRoleSelect');
    if (appRoleSelect) appRoleSelect.value = engineRole;
  }
}


function getRoleLabel(role) {
  const labels = { admin: '👑 SuperAdmin', director: 'Direktor', prorab: 'Prorab', accountant: 'Buxgalter', client: 'Mijoz' };
  return labels[role] || role;
}

window.logoutUser = () => {
  if (confirm('Tizimdan chiqmoqchimisiz?')) {
    localStorage.removeItem(SESSION_KEY);
    window.location.href = 'index.html';
  }
};

// Check session on load and show/hide auth overlay
function initAuth() {
  const urlParams = new URLSearchParams(window.location.search);
  const qProject = urlParams.get('project');
  const qRole = urlParams.get('role');
  
  if (qRole === 'client') {
    const mockClientSession = { id: 'u3', name: 'Mijoz (Portal)', role: 'client', email: 'client@buildflow.uz' };
    localStorage.setItem(SESSION_KEY, JSON.stringify(mockClientSession));
    if (qProject && typeof appState !== 'undefined' && appState) {
      appState.data.activeProjectId = parseInt(qProject);
      appState.saveState();
    }
  }

  const session = getCurrentSession();
  if (session) {
    applySession(session);
  } else {
    window.location.href = 'index.html';
  }
}

// Admin Panel Functions
window.renderAdminPanel = () => {
  const users = getAuthUsers();
  const projects = appState.data.projects || [];
  
  // Update stats
  const statUsers = document.getElementById('adminStatUsers');
  const statProjects = document.getElementById('adminStatProjects');
  const statBudget = document.getElementById('adminStatBudget');
  const statSessions = document.getElementById('adminStatSessions');
  
  if (statUsers) statUsers.textContent = users.length;
  if (statProjects) statProjects.textContent = projects.length;
  if (statBudget) {
    const total = projects.reduce((s, p) => s + (p.budgetPlan || 0), 0);
    statBudget.textContent = formatMoney(total);
  }
  if (statSessions) statSessions.textContent = users.length;
  
  // Users table
  const tbody = document.getElementById('adminUsersTableTbody');
  if (tbody) {
    tbody.innerHTML = users.map(u => `
      <tr>
        <td><strong>${u.name}</strong></td>
        <td>${u.email}</td>
        <td><span class="status-badge ${u.role === 'admin' ? 'danger' : 'info'}">${getRoleLabel(u.role)}</span></td>
        <td>
          ${u.email !== 'admin@buildflow.uz' 
            ? `<button class="btn btn-secondary" style="font-size:11px;padding:4px 8px;" onclick="adminDeleteUser('${u.id}')">O'chirish</button>` 
            : '<span style="color:var(--text-secondary);font-size:12px;">Asosiy admin</span>'}
        </td>
      </tr>
    `).join('');
  }
};

window.adminDeleteUser = (id) => {
  if (!confirm('Bu foydalanuvchini o\'chirishni xohlaysizmi?')) return;
  let users = getAuthUsers().filter(u => u.id !== id);
  saveAuthUsers(users);
  renderAdminPanel();
  appState.logAction('Admin: Foydalanuvchi o\'chirildi (ID: ' + id + ')');
};

window.adminExportAllData = () => {
  const data = { users: getAuthUsers(), appState: appState.data, exportDate: new Date().toISOString() };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = document.createElement('a'); 
  a.href = URL.createObjectURL(blob); 
  a.download = 'buildflow_full_export.json'; 
  a.click();
};

// ============================================================
// MARKETPLACE PURCHASE FUNCTION
// ============================================================
window.buyMarketplaceItem = (name, unit, pricePerUnit, qty = 1) => {
  const proj = appState.getActiveProject();
  if (!proj) return alert('Aktiv loyiha tanlanmagan!');

  const totalCost = pricePerUnit * qty;

  // Find matching material in project or create entry
  let mat = proj.materials.find(m => m.name.toLowerCase().includes(name.toLowerCase().split(' ')[0].toLowerCase()));
  if (mat) {
    mat.bought += qty;
  }

  // Log purchase in material log
  proj.materialLog.unshift({
    date: new Date().toISOString().split('T')[0],
    material: name,
    qty: qty,
    sum: totalCost,
    supplier: 'Marketplace',
    buyer: appState.roleEngine.getUserName(appState.data.activeRole)
  });

  // Record transaction
  proj.transactions.unshift({
    date: new Date().toISOString().split('T')[0],
    category: 'Materials',
    type: 'expense',
    amount: totalCost,
    desc: `Marketplace: ${name} (${qty} ${unit})`,
    agent: 'BuildFlow Marketplace'
  });
  proj.budgetSpent += totalCost;

  appState.saveState();
  appState.logAction(`Marketplace xaridi: ${name} x${qty} — $${totalCost.toFixed(2)}`);

  // Show toast feedback
  const toast = document.createElement('div');
  toast.style.cssText = `
    position:fixed; bottom:24px; right:24px; z-index:99999;
    background:#1c1c1e; color:#fff; padding:14px 20px; border-radius:14px;
    font-size:14px; font-weight:500; box-shadow:0 8px 32px rgba(0,0,0,0.35);
    display:flex; align-items:center; gap:10px;
    animation:slideInUp 0.3s ease;
  `;
  toast.innerHTML = `<span style="font-size:20px;">🛒</span> <div><div style="font-weight:600;">${name} xarid qilindi!</div><div style="font-size:12px; color:#adadad; margin-top:2px;">$${totalCost.toFixed(2)} — ${proj.name} ga kiritildi.</div></div>`;
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), 3500);

  // Re-render if on materials view
  if (appState.router.currentView === 'materials' || appState.router.currentView === 'dashboard') {
    appState.reRenderAll();
  }
};

// ============================================================
// DELETE PROJECT FUNCTION
// ============================================================
window.deleteProject = (projectId) => {
  const proj = appState.data.projects.find(p => p.id === projectId);
  if (!proj) return;
  if (!confirm(`"${proj.name}" loyihasini o'chirishni xohlaysizmi? Bu amalni qaytarib bo'lmaydi.`)) return;

  appState.data.projects = appState.data.projects.filter(p => p.id !== projectId);
  
  // If the deleted project was active, switch to the first remaining one
  if (appState.data.activeProjectId === projectId) {
    appState.data.activeProjectId = appState.data.projects.length > 0 ? appState.data.projects[0].id : null;
  }
  
  appState.saveState();
  appState.logAction(`Loyiha o'chirildi: ${proj.name}`);
  appState.reRenderAll();
};

// ============================================================
// SWITCH PROJECT HELPER
// ============================================================
window.switchActiveProjectAndRedirect = (projectId) => {
  appState.data.activeProjectId = projectId;
  appState.saveState();
  appState.logAction(`Aktiv loyiha o'zgartirildi: ${appState.getActiveProject().name}`);
  appState.router.navigateTo('dashboard');
};

// Format utilities
function formatMoney(value) {
  const currency = appState.currency || 'USD';
  const rate = currency === 'UZS' ? 12600 : 1;
  const converted = value * rate;
  
  if (currency === 'UZS') {
    return new Intl.NumberFormat('uz-UZ', { style: 'currency', currency: 'UZS', maximumFractionDigits: 0 }).format(converted);
  }
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(converted);
}

function formatDate(dateStr) {
  const options = { year: 'numeric', month: 'short', day: 'numeric' };
  return new Date(dateStr).toLocaleDateString('uz-UZ', options);
}

// System Constants
const LS_KEY = 'buildflow_os_uz_state';

// Global AppState reference to prevent temporal dead zone ReferenceErrors
let appState;

// Role Engine Setup
class RoleEngine {
  constructor() {
    this.roles = {
      owner: { name: 'Biznes egasi' },
      foreman: { name: 'Prorab' },
      accountant: { name: 'Buxgalter' },
      client: { name: 'Buyurtmachi' }
    };
  }
  
  getUserName(roleId) {
    const names = {
      owner: 'Alisher K.',
      foreman: 'Sardor Q.',
      accountant: 'Nargiza A.',
      client: 'Husanboy T.'
    };
    return names[roleId] || 'User';
  }
  
  applyPermissions(roleId) {
    const isClient = roleId === 'client';
    
    // Gating UI buttons
    const createProjectBtns = [
      document.getElementById("createProjectNavBtn"),
      document.getElementById("createNewProjectBtnDirect")
    ];
    const editingBtns = [
      document.getElementById("buyMaterialsBtnDirect"),
      document.getElementById("addNewWorkerBtnDirect"),
      document.getElementById("openPayrollModalBtn"),
      document.getElementById("addNewTransactionBtnDirect"),
      document.getElementById("addNewTaskBtnDirect"),
      document.getElementById("addNewDocumentBtnDirect"),
      document.getElementById("addNewMachineBtnDirect"),
      document.getElementById("simulatePhotoUploadBtn"),
      document.getElementById("securityWipeStateBtn")
    ];
    
    // Dashboard widgets to hide in Client Mode
    const clientHiddenWidgets = [
      document.getElementById("dashWorkersMetricCard"),
      document.getElementById("dashWorkersTodayCard"),
      document.getElementById("openCalcMaterialBtn"),
      document.getElementById("dashConvCard"),
      document.getElementById("dashUrgentTasksCard")
    ];
    
    // Apply Client Read-Only Mode
    if (isClient) {
      createProjectBtns.forEach(b => { if(b) b.style.display = 'none'; });
      editingBtns.forEach(b => { if(b) b.style.display = 'none'; });
      clientHiddenWidgets.forEach(w => { if(w) w.style.display = 'none'; });
      document.getElementById('clientModeBanner').style.display = 'flex';
      
      // Filter sidebar for client
      const sidebarItems = document.querySelectorAll('.nav-item');
      sidebarItems.forEach(item => {
        const view = item.getAttribute('data-view');
        const allowedViews = ['dashboard', 'stages', 'photos', 'documents'];
        if (!allowedViews.includes(view)) {
          item.style.display = 'none';
        } else {
          item.style.display = 'flex';
        }
      });
      // Redirect to dashboard if in forbidden view
      if (typeof appState !== 'undefined' && appState && !['dashboard', 'stages', 'photos', 'documents'].includes(appState.router.currentView)) {
        appState.router.navigateTo('dashboard');
      }
    } else {
      createProjectBtns.forEach(b => { if(b) b.style.display = 'flex'; });
      editingBtns.forEach(b => { if(b) b.style.display = 'flex'; });
      clientHiddenWidgets.forEach(w => { if(w) w.style.display = ''; });
      document.getElementById('clientModeBanner').style.display = 'none';
      
      const sidebarItems = document.querySelectorAll('.nav-item');
      sidebarItems.forEach(item => { item.style.display = 'flex'; });
      
      // Specifically hide buttons and sidebar views based on staff roles
      if (roleId === 'foreman') {
        if(document.getElementById("addNewTransactionBtnDirect")) document.getElementById("addNewTransactionBtnDirect").style.display = 'none';
        if(document.getElementById("openPayrollModalBtn")) document.getElementById("openPayrollModalBtn").style.display = 'none';
        if(document.getElementById("createProjectNavBtn")) document.getElementById("createProjectNavBtn").style.display = 'none';
        
        sidebarItems.forEach(item => {
          const view = item.getAttribute('data-view');
          if (['payroll', 'budget', 'security', 'admin'].includes(view)) {
            item.style.display = 'none';
          } else {
            item.style.display = 'flex';
          }
        });
      } else if (roleId === 'accountant') {
        if(document.getElementById("addNewWorkerBtnDirect")) document.getElementById("addNewWorkerBtnDirect").style.display = 'none';
        if(document.getElementById("addNewTaskBtnDirect")) document.getElementById("addNewTaskBtnDirect").style.display = 'none';
        if(document.getElementById("createProjectNavBtn")) document.getElementById("createProjectNavBtn").style.display = 'none';
        
        sidebarItems.forEach(item => {
          const view = item.getAttribute('data-view');
          if (['projects', 'materials', 'stages', 'machinery', 'suppliers', 'marketplace', 'tasks', 'photos', 'documents', 'security', 'admin'].includes(view)) {
            item.style.display = 'none';
          } else {
            item.style.display = 'flex';
          }
        });
      }
    }
  }
}

// Router Logic
class ViewRouter {
  constructor() {
    this.currentView = 'dashboard';
    this.navItems = document.querySelectorAll('.nav-item');
    this.viewPanels = document.querySelectorAll('.view-panel');
    
    this.navItems.forEach(item => {
      item.addEventListener('click', () => {
        const targetView = item.getAttribute('data-view');
        this.navigateTo(targetView);
      });
    });
  }
  
  navigateTo(viewId) {
    if (!viewId) return; // Prevent navigation to null target views!
    if (appState.data.activeRole === 'client') {
      const allowedViews = ['dashboard', 'stages', 'photos', 'documents', 'profile'];
      if (!allowedViews.includes(viewId)) return;
    }

    this.navItems.forEach(item => item.classList.remove('active'));
    document.querySelector(`.nav-item[data-view="${viewId}"]`)?.classList.add('active');
    
    this.viewPanels.forEach(panel => panel.classList.remove('active'));
    document.getElementById(`view-${viewId}`)?.classList.add('active');
    
    this.currentView = viewId;
    appState.reRenderAll();
  }
}

// Seed Generator (Uzbek)
function createSeedData() {
  const d = new Date();
  const dStr = d.toISOString().split('T')[0];
  const dMinus2 = new Date(d); dMinus2.setDate(d.getDate() - 2);
  const dMinus2Str = dMinus2.toISOString().split('T')[0];
  
  return {
    activeRole: 'owner',
    activeProjectId: 1,
    projects: [
      {
        id: 1,
        name: "Toshkent City Sky Residence",
        type: "Turar joy",
        address: "Toshkent sh., Shayxontohur tumani",
        lat: 41.3113,
        lng: 69.2406,
        area: 4500,
        floors: 16,
        budgetPlan: 2500000,
        budgetSpent: 850000,
        startDate: "2025-05-01",
        endDate: "2026-12-30",
        stages: [
          { name: "Loyihalash va Ruxsatnomalar", status: "completed", progress: 100, startDate: "2025-05-01", endDate: "2025-06-15" },
          { name: "Kotlovan va Poydevor", status: "completed", progress: 100, startDate: "2025-06-16", endDate: "2025-09-30" },
          { name: "Monolit Karkas qadash", status: "active", progress: 45, startDate: "2025-10-01", endDate: "2026-03-31" },
          { name: "G'isht terish va To'siqlar", status: "pending", progress: 0, startDate: "2026-04-01", endDate: "2026-06-30" },
          { name: "Tom yopish va Fasad", status: "pending", progress: 0, startDate: "2026-07-01", endDate: "2026-08-31" },
          { name: "Ichki muhandislik tarmoqlari", status: "pending", progress: 0, startDate: "2026-09-01", endDate: "2026-10-31" },
          { name: "Ta'mirlash (Pardoz)", status: "pending", progress: 0, startDate: "2026-11-01", endDate: "2026-11-30" },
          { name: "Obyektni topshirish", status: "pending", progress: 0, startDate: "2026-12-01", endDate: "2026-12-30" }
        ],
        materials: [
          { id: 1, name: "Beton M300", needed: 8000, bought: 3500, unit: "m³" },
          { id: 2, name: "Armatura 16mm", needed: 120, bought: 60, unit: "tonna" },
          { id: 3, name: "Pishgan g'isht", needed: 250000, bought: 50000, unit: "dona" },
          { id: 4, name: "Sement M400", needed: 400, bought: 150, unit: "tonna" },
          { id: 5, name: "Qum (Yuvilgan)", needed: 1500, bought: 500, unit: "m³" }
        ],
        materialLog: [
          { date: dMinus2Str, material: "Armatura 16mm", qty: 20, sum: 18000, supplier: "Bektemir Metall", buyer: "Sardor Q." },
          { date: dStr, material: "Beton M300", qty: 50, sum: 4250, supplier: "Toshkent Beton", buyer: "Alisher K." }
        ],
        workers: [
          { id: 1, name: "Aziz Rahmonov", phone: "+998 90 111-22-33", position: "Prorab", brigade: "Asosiy boshqaruv", exp: "8 yil", rate: 6, present: true, hours: 8 },
          { id: 2, name: "Javohir To'rayev", phone: "+998 93 222-33-44", position: "Ekskavatorchi", brigade: "Texnikalar", exp: "5 yil", rate: 4, present: true, hours: 8 },
          { id: 3, name: "Umid Qosimov", phone: "+998 99 333-44-55", position: "G'isht teruvchi", brigade: "Brigada B", exp: "4 yil", rate: 3, present: false, hours: 0 },
          { id: 4, name: "Temur Aliyev", phone: "+998 97 444-55-66", position: "Payvandchi", brigade: "Brigada A", exp: "6 yil", rate: 4.5, present: true, hours: 8 },
          { id: 5, name: "Akrom Qodirov", phone: "+998 98 555-66-77", position: "Oddiy ishchi", brigade: "Brigada A", exp: "1 yil", rate: 2, present: true, hours: 8 }
        ],
        payroll: [
          { workerId: 1, type: "Salary", amount: 1200, date: dMinus2Str, desc: "Aprel oyi maoshi", status: "To'landi" },
          { workerId: 3, type: "Fine", amount: -50, date: dStr, desc: "Ishga kelmagani uchun", status: "Ushlandi" }
        ],
        transactions: [
          { date: dMinus2Str, category: "Materials", type: "expense", amount: 18000, desc: "Armatura", agent: "Bektemir Metall" },
          { date: dMinus2Str, category: "Salaries", type: "expense", amount: 1200, desc: "Aprel maosh", agent: "Aziz R." },
          { date: dStr, category: "Materials", type: "expense", amount: 4250, desc: "Beton 50 kub", agent: "Toshkent Beton" }
        ],
        fleet: [
          { id: 1, name: "CAT 320 Ekskavatori", type: "own", cost: 0, fuel: 45, status: "active" },
          { id: 2, name: "HOWO Samosval", type: "own", cost: 0, fuel: 80, status: "active" },
          { id: 3, name: "Avtokran XCMG 25t", type: "rent", cost: 350, fuel: 60, status: "idle" }
        ],
        tasks: [
          { id: 1, title: "Monolit 5-qavat ustunlarini quyish", assignee: "Aziz R.", priority: "high", deadline: dStr, status: "progress" },
          { id: 2, title: "Sement qoldig'ini tekshirish", assignee: "Sardor Q.", priority: "medium", deadline: dMinus2Str, status: "delayed" },
          { id: 3, title: "Kran ijarasini uzaytirish", assignee: "Alisher K.", priority: "low", deadline: dStr, status: "done" }
        ],
        documents: [
          { id: 1, name: "Eskiz Loyiha (Bosh reja)", type: "pdf", size: "4.2 MB", date: "2025-05-10" },
          { id: 2, name: "A-Korpus chizmalari", type: "dwg", size: "12.5 MB", date: "2025-05-15" },
          { id: 3, name: "Materiallar Smetasi v2", type: "estimate", size: "1.1 MB", date: "2025-06-01" }
        ],
        photos: [
          { id: 1, url: "https://images.unsplash.com/photo-1541888086425-d81bb19240f5?auto=format&fit=crop&w=500&q=80", date: dMinus2Str, desc: "Kotlovan qazish tugatildi." },
          { id: 2, url: "https://images.unsplash.com/photo-1504307651254-35680f356dfd?auto=format&fit=crop&w=500&q=80", date: dStr, desc: "Boshqaruv minorasidan ko'rinish." }
        ]
      },
      {
        id: 2,
        name: "Yunusobod Biznes Markazi",
        type: "Tijorat",
        address: "Toshkent sh., Yunusobod tumani",
        lat: 41.3639,
        lng: 69.2872,
        area: 2500,
        floors: 6,
        budgetPlan: 850000,
        budgetSpent: 12000,
        startDate: "2026-06-01",
        endDate: "2027-06-01",
        stages: [
          { name: "Tayyorgarlik va Tozalash", status: "active", progress: 80, startDate: "2026-06-01", endDate: "2026-07-31" }
        ],
        materials: [],
        materialLog: [],
        workers: [],
        payroll: [],
        transactions: [],
        fleet: [],
        tasks: [],
        documents: [],
        photos: []
      }
    ],
    suppliers: [
      { id: 1, name: "Toshkent Beton MCHJ", type: "Beton / Sement", rating: 5, priceLevel: "$$", orders: 42, phone: "+998 90 999-88-77" },
      { id: 2, name: "Bektemir Metall", type: "Armatura / Prokat", rating: 4, priceLevel: "$$$", orders: 18, phone: "+998 91 123-45-67" },
      { id: 3, name: "G'isht Zavod #3", type: "G'isht / Blok", rating: 4, priceLevel: "$", orders: 10, phone: "+998 71 200-11-22" }
    ],
    auditLogs: [
      { date: dStr + " 08:30", action: "Tizimga kirish", user: "Alisher K.", ip: "192.168.1.105" }
    ]
  };
}

class AppState {
  constructor() {
    appState = this;
    this.router = new ViewRouter();
    this.roleEngine = new RoleEngine();
    this.currency = 'USD'; // default
    this.loadState();
    this.initGlobalEvents();
    this.bindRoleEngine();
    this.reRenderAll();
    
    // Simulate initial chat load
    setTimeout(() => { this.scrollChat(); }, 500);
  }

  loadState() {
    const saved = localStorage.getItem(LS_KEY);
    if (saved) {
      try {
        this.data = JSON.parse(saved);
        // Self-healing migration: copy missing projects/attributes from seed data
        const seed = createSeedData();
        seed.projects.forEach(seedProj => {
          let userProj = this.data.projects.find(p => p.id === seedProj.id);
          if (userProj) {
            for (let key in seedProj) {
              if (userProj[key] === undefined || userProj[key] === null) {
                userProj[key] = seedProj[key];
              }
            }
          } else {
            this.data.projects.push(seedProj);
          }
        });
        if (this.data.activeProjectId === undefined) {
          this.data.activeProjectId = seed.activeProjectId;
        }
        if (!this.data.suppliers) this.data.suppliers = seed.suppliers;
        if (!this.data.auditLogs) this.data.auditLogs = seed.auditLogs;
      } catch (e) {
        console.warn("State migration failed, resetting to seed data", e);
        this.data = createSeedData();
      }
      this.saveState();
    } else {
      this.data = createSeedData();
      this.saveState();
    }
  }

  saveState() {
    localStorage.setItem(LS_KEY, JSON.stringify(this.data));
  }

  logAction(actionDesc) {
    const d = new Date();
    const time = `${d.toISOString().split('T')[0]} ${d.getHours()}:${String(d.getMinutes()).padStart(2,'0')}`;
    this.data.auditLogs.unshift({
      date: time,
      action: actionDesc,
      user: this.roleEngine.getUserName(this.data.activeRole),
      ip: "192.168.1.105"
    });
    if(this.data.auditLogs.length > 50) this.data.auditLogs.pop();
    this.saveState();
  }

  getActiveProject() {
    return this.data.projects.find(p => p.id === parseInt(this.data.activeProjectId)) || this.data.projects[0];
  }

  reRenderAll() {
    this.updateHeaderAndSidebar();
    
    const proj = this.getActiveProject();
    if (!proj) return;

    if (this.router.currentView === 'dashboard') this.renderDashboard(proj);
    if (this.router.currentView === 'projects') this.renderProjectsList();
    if (this.router.currentView === 'materials') this.renderMaterials(proj);
    if (this.router.currentView === 'workers') this.renderWorkers(proj);
    if (this.router.currentView === 'payroll') this.renderPayroll(proj);
    if (this.router.currentView === 'budget') this.renderBudget(proj);
    if (this.router.currentView === 'stages') this.renderStages(proj);
    if (this.router.currentView === 'machinery') this.renderFleet(proj);
    if (this.router.currentView === 'suppliers') this.renderSuppliers();
    if (this.router.currentView === 'tasks') this.renderTasks(proj);
    if (this.router.currentView === 'photos') this.renderPhotos(proj);
    if (this.router.currentView === 'documents') this.renderDocs(proj);
    if (this.router.currentView === 'security') this.renderSecurity();
    if (this.router.currentView === 'profile') this.renderProfile();
    if (this.router.currentView === 'admin') { try { renderAdminPanel(); } catch(e) {} }
    
    // Update notification badge count
    const delayedCount = (proj.tasks || []).filter(t => t.status === 'delayed').length;
    const lowMatCount = (proj.materials || []).filter(m => m.needed > 0 && m.bought / m.needed < 0.2).length;
    const totalAlerts = delayedCount + lowMatCount;
    const badge = document.getElementById('notificationBadgeElement');
    if (badge) {
      badge.textContent = totalAlerts > 0 ? String(totalAlerts) : '';
      badge.style.display = totalAlerts > 0 ? 'flex' : 'none';
    }
    
    // Always render dynamic currency formatted values across the DOM
    this.updateCurrencyDisplays();
  }

  
  updateCurrencyDisplays() {
    // Re-render anything with currency-val class to update text
    // Handled inherently in reRenderAll, but specifically for dashboard cards if already rendered
  }

  updateHeaderAndSidebar() {
    const select = document.getElementById("sidebarProjectSelect");
    if (select) {
      select.innerHTML = this.data.projects.map(p => 
        `<option value="${p.id}" ${p.id === this.data.activeProjectId ? 'selected' : ''}>${p.name}</option>`
      ).join('');
    }

    const proj = this.getActiveProject();
    document.getElementById("activeProjectTitleHeader").innerText = proj.name;
    document.getElementById("activeProjectLocationHeader").innerText = proj.address;

    // Resolve name from actual session if matches activeRole
    const session = getCurrentSession();
    const roleMap = { admin: 'owner', director: 'owner', prorab: 'foreman', accountant: 'accountant', client: 'client' };
    const sessionEngineRole = session ? (roleMap[session.role] || 'owner') : 'owner';

    if (session && this.data.activeRole === sessionEngineRole) {
      document.getElementById("userNameLabel").innerText = session.name;
      document.getElementById("userAvatarPlaceholder").innerText = session.name.charAt(0).toUpperCase();
      document.getElementById("userRoleLabel").innerText = getRoleLabel(session.role);
    } else {
      const uName = this.roleEngine.getUserName(this.data.activeRole);
      document.getElementById("userNameLabel").innerText = uName;
      document.getElementById("userAvatarPlaceholder").innerText = uName.charAt(0).toUpperCase();
      document.getElementById("userRoleLabel").innerText = this.roleEngine.roles[this.data.activeRole].name;
    }
    document.getElementById("appRoleSelect").value = this.data.activeRole;
  }

  bindRoleEngine() {
    document.getElementById("appRoleSelect").addEventListener("change", (e) => {
      this.data.activeRole = e.target.value;
      this.saveState();
      this.roleEngine.applyPermissions(this.data.activeRole);
      this.logAction(`Rol o'zgartirildi: ${this.roleEngine.roles[this.data.activeRole].name}`);
      this.reRenderAll();
    });
    
    document.getElementById("clientPortalToggleBtn").addEventListener("click", () => {
      document.getElementById("appRoleSelect").value = 'client';
      document.getElementById("appRoleSelect").dispatchEvent(new Event("change"));
    });

    document.getElementById("sidebarProjectSelect").addEventListener("change", (e) => {
      this.data.activeProjectId = parseInt(e.target.value);
      this.saveState();
      this.logAction(`Aktiv obyekt o'zgartirildi: ${this.getActiveProject().name}`);
      this.reRenderAll();
    });

    document.getElementById("appCurrencySelect").addEventListener("change", (e) => {
      this.currency = e.target.value;
      this.reRenderAll(); // Fast re-render of all monetary strings
    });

    this.roleEngine.applyPermissions(this.data.activeRole);
  }

  initGlobalEvents() {
    // Form logic bindings
    document.getElementById("saveNewProjectSubmitBtn").onclick = () => {
      const name = document.getElementById("p_name").value;
      if (!name) return alert("Nomi kiritilishi shart!");
      
      const budgetRaw = document.getElementById("p_budget").value;
      const budgetPlan = budgetRaw ? parseFloat(budgetRaw) : 0;
      
      const defaultMaterials = [
        { id: 1, name: "Sement (qop)", unit: "qop", needed: 500, bought: 0, category: "Asosiy" },
        { id: 2, name: "Armatura (12mm)", unit: "tonna", needed: 20, bought: 0, category: "Asosiy" },
        { id: 3, name: "Qum", unit: "m³", needed: 100, bought: 0, category: "Asosiy" },
        { id: 4, name: "G'isht", unit: "dona", needed: 10000, bought: 0, category: "Asosiy" },
        { id: 5, name: "Beton (M300)", unit: "m³", needed: 80, bought: 0, category: "Asosiy" },
        { id: 6, name: "Shifer / Proflist", unit: "m²", needed: 200, bought: 0, category: "Tom" },
      ];
      
      const newP = {
        id: Date.now(),
        name,
        type: document.getElementById("p_type").value,
        address: document.getElementById("p_address").value,
        lat: 41.2995 + (Math.random() - 0.5) * 0.1,
        lng: 69.2401 + (Math.random() - 0.5) * 0.1,
        area: parseFloat(document.getElementById("p_area").value) || 0,
        floors: parseInt(document.getElementById("p_floors").value) || 1,
        budgetPlan: isNaN(budgetPlan) ? 0 : budgetPlan,
        budgetSpent: 0,
        startDate: document.getElementById("p_start").value || new Date().toISOString().split('T')[0],
        endDate: document.getElementById("p_end").value || new Date().toISOString().split('T')[0],
        stages: [{ id: Date.now()+1, name: "Tayyorgarlik", status: "pending", progress: 0 }],
        materials: defaultMaterials,
        materialLog: [], workers: [], payroll: [], transactions: [], fleet: [], tasks: [], documents: [], photos: []
      };
      
      this.data.projects.push(newP);
      this.data.activeProjectId = newP.id;
      this.saveState();
      this.logAction("Yangi obyekt qo'shildi: " + name);
      closeModal('modalCreateProject');
      this.router.navigateTo('projects');
      document.getElementById("p_name").value = '';
    };

    // Material Calculator logic
    const calcType = document.getElementById("calcTypeSelect");
    const calcRunBtn = document.getElementById("calcRunBtn");
    
    if (calcType) {
      calcType.addEventListener('change', (e) => {
        if(e.target.value === 'concrete') {
          document.getElementById('calcConcreteInputs').style.display = 'block';
          document.getElementById('calcBrickInputs').style.display = 'none';
        } else {
          document.getElementById('calcConcreteInputs').style.display = 'none';
          document.getElementById('calcBrickInputs').style.display = 'block';
        }
      });
    }

    if (calcRunBtn) {
      calcRunBtn.onclick = () => {
        let vol = 0;
        let unit = "";
        if (calcType.value === 'concrete') {
          const l = parseFloat(document.getElementById('calcLength').value || 0);
          const w = parseFloat(document.getElementById('calcWidth').value || 0);
          const h = parseFloat(document.getElementById('calcHeight').value || 0);
          vol = l * w * h;
          unit = "m³";
        } else {
          const l = parseFloat(document.getElementById('calcWallL').value || 0);
          const h = parseFloat(document.getElementById('calcWallH').value || 0);
          // simple approximation: ~50 bricks per m2
          vol = l * h * 50; 
          unit = "dona";
        }
        
        const resV = document.getElementById('calcResVolume');
        const resR = document.getElementById('calcResReserve');
        const resT = document.getElementById('calcResTotal');
        
        resV.innerText = `${vol.toFixed(1)} ${unit}`;
        resR.innerText = `${(vol * 0.05).toFixed(1)} ${unit}`;
        resT.innerText = `${(vol * 1.05).toFixed(1)} ${unit}`;
      };
    }

    // Modal Opening Listeners
    const bindModalBtn = (btnId, modalId) => {
      const btn = document.getElementById(btnId);
      if (btn) btn.addEventListener('click', () => openModal(modalId));
    };
    bindModalBtn("createProjectNavBtn", "modalCreateProject");
    bindModalBtn("createNewProjectBtnDirect", "modalCreateProject");
    bindModalBtn("buyMaterialsBtnDirect", "modalBuyMaterial");
    bindModalBtn("addNewWorkerBtnDirect", "modalAddWorker");
    bindModalBtn("openPayrollModalBtn", "modalPayrollAction");
    bindModalBtn("addNewTransactionBtnDirect", "modalAddTransaction");
    bindModalBtn("addNewTaskBtnDirect", "modalAddTask");
    bindModalBtn("addNewDocumentBtnDirect", "modalAddDocument");
    bindModalBtn("addNewMachineBtnDirect", "modalAddMachine");

    // Modal Form Submit Handlers
    const buyMatBtn = document.getElementById("saveBuyMaterialSubmitBtn");
    if (buyMatBtn) {
      buyMatBtn.onclick = () => {
        const mId = parseInt(document.getElementById("m_select").value);
        const qty = parseFloat(document.getElementById("m_quantity").value);
        const supId = parseInt(document.getElementById("m_supplier").value);
        const price = parseFloat(document.getElementById("m_price").value);
        
        if (!mId || isNaN(qty) || qty <= 0 || isNaN(price) || price <= 0 || isNaN(supId)) {
          return alert("Iltimos, barcha maydonlarni to'g'ri to'ldiring!");
        }
        
        const p = this.getActiveProject();
        const mat = p.materials.find(m => m.id === mId);
        const sup = this.data.suppliers.find(s => s.id === supId);
        
        if (!mat) return alert("Material topilmadi.");
        
        const total = qty * price;
        mat.bought += qty;
        
        p.materialLog.unshift({
          date: new Date().toISOString().split('T')[0],
          material: mat.name,
          qty: qty,
          sum: total,
          supplier: sup ? sup.name : "Noma'lum",
          buyer: this.roleEngine.getUserName(this.data.activeRole)
        });
        
        p.transactions.unshift({
          date: new Date().toISOString().split('T')[0],
          category: "Materials", type: "expense", amount: total,
          desc: `${mat.name} xaridi (${qty} ${mat.unit})`, agent: sup ? sup.name : "Kompaniya"
        });
        p.budgetSpent += total;
        
        this.saveState();
        this.logAction(`Material xarid qilindi: ${mat.name} (${qty} ${mat.unit})`);
        closeModal('modalBuyMaterial');
        this.reRenderAll();
        document.getElementById("m_quantity").value = '';
        document.getElementById("m_price").value = '';
      };
    }

    const addWorkerBtn = document.getElementById("saveAddWorkerSubmitBtn");
    if (addWorkerBtn) {
      addWorkerBtn.onclick = () => {
        const name = document.getElementById("w_name").value.trim();
        const phone = document.getElementById("w_phone").value.trim();
        const position = document.getElementById("w_pos").value.trim();
        const brigade = document.getElementById("w_brigade").value;
        const exp = document.getElementById("w_exp").value.trim();
        const rate = parseFloat(document.getElementById("w_salary").value);
        if (!name || !phone || !position || isNaN(rate)) {
          return alert("Iltimos, barcha majburiy maydonlarni to'ldiring!");
        }
        const p = this.getActiveProject();
        p.workers.push({
          id: Date.now(), name, phone, position, brigade, exp, rate, present: true, hours: 8
        });
        this.saveState();
        this.logAction("Yangi ishchi qo'shildi: " + name);
        closeModal('modalAddWorker');
        this.reRenderAll();
        document.getElementById("w_name").value = '';
        document.getElementById("w_phone").value = '';
        document.getElementById("w_pos").value = '';
        document.getElementById("w_exp").value = '';
        document.getElementById("w_salary").value = '';
      };
    }

    const payBtn = document.getElementById("savePayrollSubmitBtn");
    if (payBtn) {
      payBtn.onclick = () => {
        const workerId = parseInt(document.getElementById("pay_worker_select").value);
        const type = document.getElementById("pay_type").value;
        let amount = parseFloat(document.getElementById("pay_amount").value);
        const desc = document.getElementById("pay_desc").value.trim();
        if (isNaN(amount) || amount <= 0 || !desc) return alert("Summa va izohni kiriting!");
        
        const p = this.getActiveProject();
        const worker = p.workers.find(w => w.id === workerId);
        const workerName = worker ? worker.name : "Noma'lum";
        
        let absAmount = amount;
        if (type === 'Fine') amount = -amount;
        
        p.payroll.unshift({
          workerId, type, amount, date: new Date().toISOString().split('T')[0], desc, status: type === 'Fine' ? "Ushlandi" : "To'landi"
        });
        
        p.transactions.unshift({
          date: new Date().toISOString().split('T')[0],
          category: "Salaries", type: "expense", amount: absAmount,
          desc: `${workerName} - ${desc}`, agent: workerName
        });
        if (type === 'Fine') { p.budgetSpent -= absAmount; } else { p.budgetSpent += absAmount; }
        
        this.saveState();
        this.logAction(`Ish haqi/HR operatsiyasi kiritildi: ${workerName} (${type})`);
        closeModal('modalPayrollAction');
        this.reRenderAll();
        document.getElementById("pay_amount").value = '';
        document.getElementById("pay_desc").value = '';
      };
    }

    const txBtn = document.getElementById("saveTransactionSubmitBtn");
    if (txBtn) {
      txBtn.onclick = () => {
        const type = document.getElementById("t_type").value;
        const amount = parseFloat(document.getElementById("t_amount").value);
        const category = document.getElementById("t_category").value;
        const agent = document.getElementById("t_agent").value.trim();
        const desc = document.getElementById("t_desc").value.trim();
        if (isNaN(amount) || amount <= 0 || !agent || !desc) return alert("Barcha maydonlarni to'g'ri to'ldiring!");
        
        const p = this.getActiveProject();
        p.transactions.unshift({
          date: new Date().toISOString().split('T')[0], category, type, amount, desc, agent
        });
        if (type === 'expense') p.budgetSpent += amount; else p.budgetSpent -= amount;
        
        this.saveState();
        this.logAction(`Tranzaksiya kiritildi: ${desc} (${type === 'expense' ? 'Chiqim' : 'Kirim'})`);
        closeModal('modalAddTransaction');
        this.reRenderAll();
        document.getElementById("t_amount").value = '';
        document.getElementById("t_agent").value = '';
        document.getElementById("t_desc").value = '';
      };
    }

    const taskBtn = document.getElementById("saveTaskSubmitBtn");
    if (taskBtn) {
      taskBtn.onclick = () => {
        const title = document.getElementById("tk_title").value.trim();
        const assignee = document.getElementById("tk_assignee").value;
        const priority = document.getElementById("tk_priority").value;
        const deadline = document.getElementById("tk_deadline").value;
        if (!title || !deadline) return alert("Iltimos, vazifa nomi va muddatini kiriting!");
        
        const p = this.getActiveProject();
        p.tasks.push({ id: Date.now(), title, assignee, priority, deadline, status: 'progress' });
        this.saveState();
        this.logAction("Yangi vazifa yaratildi: " + title);
        closeModal('modalAddTask');
        this.reRenderAll();
        document.getElementById("tk_title").value = '';
        document.getElementById("tk_deadline").value = '';
      };
    }

    const docBtn = document.getElementById("saveDocumentSubmitBtn");
    if (docBtn) {
      docBtn.onclick = () => {
        const name = document.getElementById("d_name").value.trim();
        const type = document.getElementById("d_type").value;
        const size = document.getElementById("d_size").value.trim() || "1.0 MB";
        if (!name) return alert("Iltimos, hujjat nomini kiriting!");
        
        const p = this.getActiveProject();
        p.documents.push({ id: Date.now(), name, type, size, date: new Date().toISOString().split('T')[0] });
        this.saveState();
        this.logAction("Yangi hujjat yuklandi: " + name);
        closeModal('modalAddDocument');
        this.reRenderAll();
        document.getElementById("d_name").value = '';
        document.getElementById("d_size").value = '';
      };
    }

    const machBtn = document.getElementById("saveMachineSubmitBtn");
    if (machBtn) {
      machBtn.onclick = () => {
        const name = document.getElementById("mc_name").value.trim();
        const type = document.getElementById("mc_rented").value;
        const cost = parseFloat(document.getElementById("mc_cost").value) || 0;
        const fuel = parseInt(document.getElementById("mc_fuel").value) || 100;
        const status = document.getElementById("mc_status").value;
        if (!name) return alert("Iltimos, texnika nomini kiriting!");
        
        const p = this.getActiveProject();
        p.fleet.push({ id: Date.now(), name, type, cost, fuel: Math.min(100, Math.max(0, fuel)), status });
        this.saveState();
        this.logAction("Yangi texnika qo'shildi: " + name);
        closeModal('modalAddMachine');
        this.reRenderAll();
        document.getElementById("mc_name").value = '';
        document.getElementById("mc_cost").value = '';
        document.getElementById("mc_fuel").value = '';
      };
    }

    // Photo Upload Simulation
    const photoBtn = document.getElementById("simulatePhotoUploadBtn");
    if (photoBtn) {
      photoBtn.onclick = () => {
        const desc = prompt("Foto-hisobot uchun izoh kiriting (masalan: '5-qavat plitasi quyilmoqda'):");
        if (desc === null) return;
        const text = desc.trim() || "Obyektdagi qurilish jarayoni.";
        const mockPhotos = [
          "https://images.unsplash.com/photo-1541888086425-d81bb19240f5?auto=format&fit=crop&w=500&q=80",
          "https://images.unsplash.com/photo-1504307651254-35680f356dfd?auto=format&fit=crop&w=500&q=80",
          "https://images.unsplash.com/photo-1581094288338-2314dddb7eed?auto=format&fit=crop&w=500&q=80",
          "https://images.unsplash.com/photo-1590069261209-f8e9b8642343?auto=format&fit=crop&w=500&q=80"
        ];
        const randomPhoto = mockPhotos[Math.floor(Math.random() * mockPhotos.length)];
        
        const p = this.getActiveProject();
        p.photos.unshift({ id: Date.now(), url: randomPhoto, date: new Date().toISOString().split('T')[0], desc: text });
        this.saveState();
        this.logAction("Foto-hisobot yuklandi: " + text);
        this.reRenderAll();
      };
    }

    // Document Search & Filters
    const docSearchInput = document.getElementById("documentsSearchVaultInput");
    if (docSearchInput) {
      docSearchInput.addEventListener("input", (e) => {
        this.docSearch = e.target.value.toLowerCase();
        this.renderDocs(this.getActiveProject());
      });
    }
    const docFilterBtns = document.querySelectorAll(".filter-doc-btn");
    docFilterBtns.forEach(btn => {
      btn.addEventListener("click", () => {
        docFilterBtns.forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        this.docFilter = btn.getAttribute("data-type");
        this.renderDocs(this.getActiveProject());
      });
    });

    // Budget Transaction Search
    const txSearchInput = document.getElementById("budgetTransactionSearchInput");
    if (txSearchInput) {
      txSearchInput.addEventListener("input", (e) => {
        this.txSearch = e.target.value.toLowerCase();
        this.renderBudget(this.getActiveProject());
      });
    }

    // AI Assistant Enter Key Support
    const aiInput = document.getElementById("aiAssistantChatInputField");
    if (aiInput) {
      aiInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          const btn = document.getElementById("aiAssistantSendMessageBtn");
          if (btn) btn.click();
        }
      });
    }

    // Dark Mode Toggle
    const darkToggle = document.getElementById("darkModeToggleBtn");
    if (darkToggle) {
      darkToggle.addEventListener("click", () => {
        document.body.classList.toggle("dark-mode");
        const isDark = document.body.classList.contains("dark-mode");
        localStorage.setItem("buildflow_dark_mode", isDark ? "true" : "false");
        
        const icon = darkToggle.querySelector("i");
        if (icon) {
          icon.setAttribute("data-lucide", isDark ? "sun" : "moon");
          lucide.createIcons();
        }
        this.logAction(`Mavzu o'zgartirildi: ${isDark ? 'Tungi' : 'Kunduzgi'}`);
      });
      
      if (localStorage.getItem("buildflow_dark_mode") === "true") {
        document.body.classList.add("dark-mode");
      }
    }
  }

  // --- RENDERING MODULES ---

  renderDashboard(proj) {
    const stages = proj.stages || [];
    const workers = proj.workers || [];
    const tasks = proj.tasks || [];
    const materials = proj.materials || [];

    const progSum = stages.reduce((acc, s) => acc + (s.progress || 0), 0);
    const progAvg = stages.length ? Math.round(progSum / stages.length) : 0;
    
    document.getElementById("dashProgressVal").innerText = progAvg + "%";
    
    // Dynamically draw 3D Model and update Risk index
    setTimeout(() => {
      draw3DBuilding("building3DCanvas", progAvg / 100);
      updateRiskScoring(proj);
    }, 50);
    document.getElementById("dashBudgetVal").innerText = formatMoney(proj.budgetSpent || 0);
    document.getElementById("dashBudgetPlanVal").innerText = formatMoney(proj.budgetPlan || 0);
    
    const presentCount = workers.filter(w => w.present).length;
    document.getElementById("dashWorkersVal").innerText = `${presentCount} / ${workers.length}`;
    const rate = workers.length ? Math.round((presentCount / workers.length) * 100) : 0;
    document.getElementById("dashWorkersAttendanceRate").innerText = `${rate}% davomat`;
    
    const delayedTasks = tasks.filter(t => t.status === 'delayed').length;
    document.getElementById("dashIssuesVal").innerText = delayedTasks;
    
    // Workers Table
    const wBody = document.getElementById("dashboardWorkersTodayTbody");
    if (wBody) {
      wBody.innerHTML = workers.slice(0, 5).map(w => `
        <tr>
          <td style="font-weight:500;">${w.name || 'Ishchi'}</td>
          <td><span class="status-badge ${w.present ? 'success' : 'danger'}">${w.present ? 'Keldi' : "Yo'q"}</span></td>
          <td>${w.hours || 0} s.</td>
        </tr>
      `).join('');
    }

    // Urgent Tasks Checklist
    const tasksHtml = tasks.filter(t => t.status === 'delayed' || t.status === 'progress').slice(0, 4).map(t => `
      <div style="display:flex; justify-content:space-between; align-items:center; padding:8px; background:var(--bg-app); border-radius:8px; border:1px solid var(--border-color);">
        <div style="display:flex; align-items:center; gap:8px;">
           <div class="task-priority-dot ${t.priority || 'medium'}"></div>
           <span style="font-size:12.5px; font-weight:600;">${t.title || 'Vazifa'}</span>
        </div>
        <span style="font-size:11px; color:var(--text-secondary);">${t.assignee || '-'}</span>
      </div>
    `).join('');
    const tCont = document.getElementById("dashboardUrgentTasksContainer");
    if (tCont) {
      tCont.innerHTML = tasksHtml || "<p style='font-size:12px; color:var(--text-secondary);'>Vazifalar yo'q.</p>";
    }

    // Weather Widget (Mock logic based on current month)
    const wContainer = document.getElementById("weatherWidgetContainer");
    if (wContainer) {
      const isSummer = new Date().getMonth() > 4 && new Date().getMonth() < 8;
      wContainer.innerHTML = `
        <div class="weather-info">
          <i data-lucide="${isSummer ? 'sun' : 'cloud-rain'}" style="width:40px; height:40px;"></i>
          <div>
            <div class="weather-temp">${isSummer ? '+32°C' : '+18°C'}</div>
            <div class="weather-status">${isSummer ? 'Ochiq havo' : 'Bulutli'}</div>
          </div>
        </div>
        <div class="weather-advice">
          ${isSummer ? 'Beton quyish uchun ajoyib ob-havo. Ishchilarga suv taʼminotini koʻpaytiring.' : 'Yomg\'ir xavfi bor. Tom yopish ishlarini vaqtinchalik to\'xtatib turing.'}
        </div>
      `;
      lucide.createIcons();
    }

    // Material Warnings
    const critMats = materials.filter(m => m.bought < m.needed * 0.2);
    const wBox = document.getElementById("dashboardMaterialWarnContainer");
    if (wBox) {
      if (critMats.length > 0) {
        wBox.innerHTML = critMats.map(m => `
          <div style="background:var(--danger-glow); border:1px solid rgba(255,59,48,0.2); padding:10px 16px; border-radius:12px; color:var(--danger-text); font-size:12px; display:flex; align-items:center; gap:8px; margin-bottom:8px;">
            <i data-lucide="alert-circle" style="width:16px;"></i>
            <strong>Diqqat!</strong> Omborxonada <strong>${m.name}</strong> tugab bormoqda (Qoldiq juda kam). Zudlik bilan xarid qiling.
          </div>
        `).join('');
      } else {
        wBox.innerHTML = `<div style="color:var(--success-text); font-size:13px; display:flex; align-items:center; gap:6px;"><i data-lucide="check-circle" style="width:16px;"></i> Barcha materiallar zaxirasi normal darajada.</div>`;
      }
    }

    this.renderCharts(proj);
    
    // AI Analytics
    predictBudgetOverrun();
    checkAnomalies();
    fetchWeather();
  }

  renderCharts(proj) {
    if(window.dashExpChart) window.dashExpChart.destroy();
    
    const transactions = proj.transactions || [];
    const matSum = transactions.filter(t => t.category === 'Materials').reduce((s,t) => s + Number(t.amount), 0);
    const salSum = transactions.filter(t => t.category === 'Salaries').reduce((s,t) => s + Number(t.amount), 0);
    const eqSum = transactions.filter(t => t.category === 'Equipment').reduce((s,t) => s + Number(t.amount), 0);

    const ctx = document.getElementById("dashboardExpenseChartCanvas");
    if(ctx) {
      const wrapper = ctx.parentElement;
      let msg = wrapper.querySelector('.no-chart-msg');
      const allZero = !matSum && !salSum && !eqSum;

      if (allZero) {
        ctx.style.display = 'none';
        if (!msg) {
          msg = document.createElement('div');
          msg.className = 'no-chart-msg';
          msg.style.cssText = 'position:absolute; top:50%; left:50%; transform:translate(-50%, -50%); font-size:13px; color:var(--text-secondary); font-weight:500; text-align:center;';
          msg.textContent = "Xarajatlar mavjud emas";
          wrapper.appendChild(msg);
        } else {
          msg.style.display = 'block';
        }
      } else {
        ctx.style.display = 'block';
        if (msg) msg.style.display = 'none';

        window.dashExpChart = new Chart(ctx, {
          type: 'doughnut',
          data: {
            labels: ['Materiallar', 'Maoshlar', 'Texnika'],
            datasets: [{
              data: [matSum, salSum, eqSum],
              backgroundColor: ['#0071e3', '#34c759', '#ff9500'],
              borderWidth: 0,
              hoverOffset: 4
            }]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '75%',
            plugins: {
              legend: { position: 'right', labels: { font: { family: 'Outfit', size: 11 } } }
            }
          }
        });
      }
    }
  }

  renderProjectsList() {
    const list = document.getElementById("projectsListContainer");
    if (!list) return;
    
    // Always resize map when viewing this tab
    if (typeof mapInstance !== 'undefined' && mapInstance) {
      setTimeout(() => mapInstance.invalidateSize(), 100);
      initLeafletMap();
    }
    
    const cont = list;
    cont.innerHTML = this.data.projects.map(p => {
      const isActive = p.id === this.data.activeProjectId;
      const activeCls = isActive ? 'border-color:var(--primary); box-shadow:0 0 0 2px var(--primary);' : '';
      const budgetPct = p.budgetPlan > 0 ? Math.min(100, Math.round((p.budgetSpent / p.budgetPlan) * 100)) : 0;
      const activeStage = p.stages?.find(s => s.status === 'active');
      const overallProgress = p.stages && p.stages.length > 0 
        ? Math.round(p.stages.reduce((s, st) => s + (st.progress || 0), 0) / p.stages.length)
        : 0;
      const budgetColor = budgetPct > 90 ? 'var(--danger)' : budgetPct > 65 ? '#ff9500' : 'var(--success)';
      return `
        <div class="card-widget" style="cursor:pointer; transition:all 0.25s; ${activeCls} position:relative;" onclick="switchActiveProjectAndRedirect(${p.id})">
          <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:8px;">
            <div>
              <h4 style="font-size:16px; font-weight:700; color:var(--text-primary); margin-bottom:3px;">${p.name}</h4>
              <span style="font-size:11px; color:var(--text-secondary); display:flex; align-items:center; gap:4px;">
                <i data-lucide="map-pin" style="width:10px; height:10px;"></i> ${p.address}
              </span>
            </div>
            <div style="display:flex; align-items:center; gap:8px;">
              ${isActive ? '<span class="status-badge success" style="font-size:10px;">Faol</span>' : ''}
              <button class="btn owner-only" style="padding:4px 8px; font-size:11px; background:transparent; border:1px solid rgba(255,59,48,0.3); color:var(--danger); border-radius:8px;" 
                onclick="event.stopPropagation(); deleteProject(${p.id})" title="Loyihani o'chirish">
                <i data-lucide="trash-2" style="width:12px; height:12px;"></i>
              </button>
            </div>
          </div>

          <div style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:8px; margin-bottom:14px; margin-top:10px;">
            <div style="background:var(--bg-secondary); border-radius:8px; padding:8px; text-align:center;">
              <div style="font-size:16px; font-weight:700; color:var(--text-primary);">${p.floors || '—'}</div>
              <div style="font-size:10px; color:var(--text-secondary);">Qavat</div>
            </div>
            <div style="background:var(--bg-secondary); border-radius:8px; padding:8px; text-align:center;">
              <div style="font-size:16px; font-weight:700; color:var(--text-primary);">${p.area ? p.area.toLocaleString() : '—'}</div>
              <div style="font-size:10px; color:var(--text-secondary);">m²</div>
            </div>
            <div style="background:var(--bg-secondary); border-radius:8px; padding:8px; text-align:center;">
              <div style="font-size:16px; font-weight:700; color:var(--primary);">${overallProgress}%</div>
              <div style="font-size:10px; color:var(--text-secondary);">Bajarildi</div>
            </div>
          </div>

          <div style="margin-bottom:6px;">
            <div style="display:flex; justify-content:space-between; font-size:11px; color:var(--text-secondary); margin-bottom:4px;">
              <span>Budjet sarfi</span>
              <span style="color:${budgetColor}; font-weight:600;">${budgetPct}%</span>
            </div>
            <div style="height:4px; background:var(--bg-tertiary); border-radius:4px; overflow:hidden;">
              <div style="height:100%; width:${budgetPct}%; background:${budgetColor}; border-radius:4px; transition:width 0.5s;"></div>
            </div>
          </div>

          ${activeStage ? `<div style="font-size:11px; color:var(--text-secondary); margin-top:8px; display:flex; align-items:center; gap:4px;">
            <i data-lucide="layers" style="width:10px; height:10px;"></i>
            Joriy bosqich: <strong style="color:var(--primary);">${activeStage.name}</strong>
          </div>` : ''}
        </div>
      `;
    }).join('');
    lucide.createIcons();
  }

  renderMaterials(proj) {
    const mSelect = document.getElementById("m_select");
    if (mSelect) {
      mSelect.innerHTML = proj.materials.map(m => `<option value="${m.id}">${m.name} (${m.unit})</option>`).join('');
    }
    const supSelect = document.getElementById("m_supplier");
    if (supSelect && this.data.suppliers) {
      supSelect.innerHTML = this.data.suppliers.map(s => `<option value="${s.id}">${s.name}</option>`).join('');
    }

    const tbody = document.getElementById("materialsInventoryTableTbody");
    tbody.innerHTML = proj.materials.map(m => {
      const p = (m.needed > 0) ? Math.min(100, Math.round((m.bought / m.needed) * 100)) : 0;
      const rem = m.needed - m.bought;
      return `
        <tr>
          <td style="font-weight:600;">${m.name}</td>
          <td>${m.needed} ${m.unit}</td>
          <td style="color:var(--success-text); font-weight:600;">${m.bought} ${m.unit}</td>
          <td style="color:${rem > 0 ? 'var(--danger-text)' : 'var(--text-secondary)'};">${rem > 0 ? rem : 0} ${m.unit}</td>
          <td style="width: 140px;">
            <div style="display:flex; align-items:center; gap:8px;">
              <div class="progress-bar-container" style="flex:1;"><div class="progress-bar-fill" style="width:${p}%;"></div></div>
              <span class="progress-tag">${p}%</span>
            </div>
          </td>
          <td><span class="status-badge ${p >= 100 ? 'success' : 'warning'}">${p >= 100 ? 'Yetarli' : 'Xarid qilinmoqda'}</span></td>
          <td>
            <button class="btn btn-secondary btn-sm" onclick="openBuyModalDirect(${m.id})">Xarid qilish</button>
          </td>
        </tr>
      `;
    }).join('');

    const logBody = document.getElementById("materialsPurchaseHistoryTbody");
    logBody.innerHTML = proj.materialLog.map(l => `
      <tr>
        <td style="color:var(--text-secondary); font-size:12px;">${l.date}</td>
        <td style="font-weight:500;">${l.material}</td>
        <td>${l.qty}</td>
        <td class="currency-val" style="font-weight:600; color:var(--text-primary);">${formatMoney(l.sum)}</td>
        <td>${l.supplier}</td>
        <td>${l.buyer}</td>
      </tr>
    `).join('');
    
    // Fill selects in modals (already populated above - avoid double fill)
    // m_select and m_supplier are populated at the start of renderMaterials()
  }

  renderWorkers(proj) {
    document.getElementById("workersStatsTotal").innerText = `${proj.workers.length} kishi`;
    const presentCount = proj.workers.filter(w => w.present).length;
    document.getElementById("workersStatsPresent").innerText = `${presentCount} kishi`;
    document.getElementById("workersStatsAbsent").innerText = `${proj.workers.length - presentCount} kishi`;
    
    const totalHours = proj.workers.reduce((s, w) => s + Number(w.hours), 0);
    document.getElementById("workersStatsHours").innerText = `${totalHours} soat`;

    const tb = document.getElementById("workersAttendanceBoardTbody");
    tb.innerHTML = proj.workers.map((w, idx) => `
      <tr>
        <td style="font-weight:600;">
          ${w.name}
          <div style="font-size:10px; color:var(--text-secondary); font-weight:normal;">${w.brigade}</div>
        </td>
          <td>
            ${w.position}
            <div style="color:#f59e0b; font-size:12px; margin-top:2px;">
              ${'★'.repeat(w.rating || (w.hours >= 8 ? 5 : 4))}${'☆'.repeat(5 - (w.rating || (w.hours >= 8 ? 5 : 4)))}
            </div>
          </td>
        <td>
          <select class="form-select" style="padding:4px; font-size:12px; width:100px; border-color:${w.present ? 'var(--success)' : 'var(--danger)'};" onchange="toggleWorkerAttendance(${idx}, this.value)">
            <option value="true" ${w.present ? 'selected' : ''}>Keldi</option>
            <option value="false" ${!w.present ? 'selected' : ''}>Yo'q</option>
          </select>
        </td>
        <td>
          <input type="number" class="form-input" style="padding:4px; font-size:12px; width:60px;" value="${w.hours}" ${!w.present ? 'disabled' : ''} onchange="updateWorkerHours(${idx}, this.value)">
        </td>
        <td class="currency-val">${formatMoney(w.rate)} /s</td>
        <td class="currency-val" style="font-weight:600; color:var(--primary);">${formatMoney(w.hours * w.rate)}</td>
      </tr>
    `).join('');
    
    document.getElementById("pay_worker_select").innerHTML = proj.workers.map(w => `<option value="${w.id}">${w.name}</option>`).join('');
  }

  renderPayroll(proj) {
    let paid = 0, adv = 0, bon = 0, fine = 0;
    proj.payroll.forEach(p => {
      const a = Number(p.amount);
      if(p.type === 'Salary') paid += a;
      if(p.type === 'Advance') adv += a;
      if(p.type === 'Bonus') bon += a;
      if(p.type === 'Fine') fine += Math.abs(a);
    });
    
    document.getElementById("payrollStatsPaid").innerText = formatMoney(paid);
    document.getElementById("payrollStatsAdvances").innerText = formatMoney(adv);
    document.getElementById("payrollStatsBonuses").innerText = formatMoney(bon);
    document.getElementById("payrollStatsFines").innerText = formatMoney(fine);
    
    const tb = document.getElementById("payrollLedgerTbody");
    tb.innerHTML = proj.payroll.map(p => {
      const w = proj.workers.find(wk => wk.id == p.workerId);
      const isNeg = Number(p.amount) < 0;
      return `
        <tr>
          <td style="font-weight:600;">${w ? w.name : 'Noma\'lum'}</td>
          <td style="color:var(--text-secondary); font-size:12px;">${w ? w.position : '-'}</td>
          <td>${p.type === 'Salary' ? 'Maosh' : p.type === 'Advance' ? 'Avans' : p.type === 'Bonus' ? 'Mukofot' : 'Jarima'}</td>
          <td class="currency-val" style="color:${isNeg ? 'var(--danger-text)' : 'var(--success-text)'}; font-weight:600;">${formatMoney(p.amount)}</td>
          <td>${p.date}</td>
          <td>${p.desc}</td>
          <td><span class="status-badge ${p.status==='To\'landi' ? 'success' : 'warning'}">${p.status}</span></td>
        </tr>
      `;
    }).join('');
  }

  renderBudget(proj) {
    document.getElementById("budgetStatsPlan").innerText = formatMoney(proj.budgetPlan);
    document.getElementById("budgetStatsSpent").innerText = formatMoney(proj.budgetSpent);
    const rem = proj.budgetPlan - proj.budgetSpent;
    document.getElementById("budgetStatsRemaining").innerText = formatMoney(rem);
    
    const pct = proj.budgetPlan ? Math.round((proj.budgetSpent / proj.budgetPlan) * 100) : 0;
    document.getElementById("budgetStatsUsagePercentage").innerText = `${pct}% sarflandi`;

    // Ledger table
    const tb = document.getElementById("budgetTransactionsTbody");
    if (tb) {
      const query = this.txSearch || '';
      let txs = proj.transactions || [];
      if (query) {
        txs = txs.filter(t => t.desc.toLowerCase().includes(query) || t.agent.toLowerCase().includes(query) || t.category.toLowerCase().includes(query));
      }
      tb.innerHTML = txs.map(t => {
        const originalIdx = proj.transactions.indexOf(t);
        return `
      <tr>
        <td style="color:var(--text-secondary); font-size:12px;">${t.date}</td>
        <td><span class="status-badge info">${t.category}</span></td>
        <td><span class="status-badge ${t.type === 'expense' ? 'danger' : 'success'}">${t.type === 'expense' ? 'Xarajat' : 'Kirim'}</span></td>
        <td class="currency-val" style="font-weight:700; color:${t.type === 'expense' ? 'var(--danger-text)' : 'var(--success-text)'};">${formatMoney(t.amount)}</td>
        <td>${t.desc}</td>
        <td>${t.agent}</td>
        <td>
          <button class="btn btn-secondary btn-sm" onclick="deleteTransaction(${originalIdx})" style="color:var(--danger); border:none; padding:4px;"><i data-lucide="trash-2" style="width:14px;"></i></button>
        </td>
      </tr>
      `}).join('');
      lucide.createIcons();
    }

    this.renderBudgetCharts(proj);
  }

  renderBudgetCharts(proj) {
    if(window.bStChart) window.bStChart.destroy();
    if(window.bTlChart) window.bTlChart.destroy();

    const cats = {};
    const expenses = (proj.transactions || []).filter(t => t.type === 'expense');
    expenses.forEach(t => {
      cats[t.category] = (cats[t.category] || 0) + Number(t.amount);
    });

    const ctxSt = document.getElementById("budgetStructureChartCanvas");
    if(ctxSt) {
      const wrapperSt = ctxSt.parentElement;
      let msgSt = wrapperSt.querySelector('.no-chart-msg');
      const allZero = expenses.length === 0;

      if (allZero) {
        ctxSt.style.display = 'none';
        if (!msgSt) {
          msgSt = document.createElement('div');
          msgSt.className = 'no-chart-msg';
          msgSt.style.cssText = 'position:absolute; top:50%; left:50%; transform:translate(-50%, -50%); font-size:13px; color:var(--text-secondary); font-weight:500; text-align:center;';
          msgSt.textContent = "Xarajatlar mavjud emas";
          wrapperSt.appendChild(msgSt);
        } else {
          msgSt.style.display = 'block';
        }
      } else {
        ctxSt.style.display = 'block';
        if (msgSt) msgSt.style.display = 'none';

        window.bStChart = new Chart(ctxSt, {
          type: 'pie',
          data: {
            labels: Object.keys(cats),
            datasets: [{
              data: Object.values(cats),
              backgroundColor: ['#0071e3', '#34c759', '#ff9500', '#af52de', '#ff3b30', '#5e5e6e']
            }]
          },
          options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'right' } } }
        });
      }
    }

    // Line Chart for Timeline
    const dailyData = {};
    expenses.forEach(t => {
      dailyData[t.date] = (dailyData[t.date] || 0) + Number(t.amount);
    });
    const sortedDates = Object.keys(dailyData).sort();
    const sortedAmounts = sortedDates.map(d => dailyData[d]);

    const ctxTl = document.getElementById("budgetTimelineChartCanvas");
    if(ctxTl) {
      const wrapperTl = ctxTl.parentElement;
      let msgTl = wrapperTl.querySelector('.no-chart-msg');
      const allZero = expenses.length === 0;

      if (allZero) {
        ctxTl.style.display = 'none';
        if (!msgTl) {
          msgTl = document.createElement('div');
          msgTl.className = 'no-chart-msg';
          msgTl.style.cssText = 'position:absolute; top:50%; left:50%; transform:translate(-50%, -50%); font-size:13px; color:var(--text-secondary); font-weight:500; text-align:center;';
          msgTl.textContent = "Dinamika mavjud emas";
          wrapperTl.appendChild(msgTl);
        } else {
          msgTl.style.display = 'block';
        }
      } else {
        ctxTl.style.display = 'block';
        if (msgTl) msgTl.style.display = 'none';

        window.bTlChart = new Chart(ctxTl, {
          type: 'line',
          data: {
            labels: sortedDates,
            datasets: [{
              label: 'Kunlik xarajat',
              data: sortedAmounts,
              borderColor: '#0071e3',
              backgroundColor: 'rgba(0, 113, 227, 0.1)',
              fill: true,
              tension: 0.4
            }]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
              y: { beginAtZero: true }
            }
          }
        });
      }
    }
  }

  renderStages(proj) {
    // Gantt Builder via Chart.js
    renderGantt();

    // Flow Nodes
    const flowBox = document.getElementById("constructionStagesLifecycleFlowContainer");
    flowBox.innerHTML = (proj.stages || []).map((s, idx) => {
      const statusLabel = s.status === 'completed' ? 'Yakunlangan' : s.status === 'active' ? 'Jarayonda' : 'Kutilmoqda';
      const dateRange = s.startDate ? `${s.startDate}${s.endDate ? ' → ' + s.endDate : ''}` : '';
      return `
      <div class="stage-node ${s.status === 'completed' ? 'completed' : s.status === 'active' ? 'active-stage' : ''}">
        <div class="stage-number">${idx + 1}</div>
        <div class="stage-title-details">
          <h4>${s.name}</h4>
          <p>Status: <strong>${statusLabel}</strong></p>
          ${dateRange ? `<p style="font-size:10px; color:var(--text-secondary); margin-top:2px;"><i data-lucide="calendar" style="width:10px;display:inline;"></i> ${dateRange}</p>` : ''}
        </div>
        <div class="progress-bar-container">
          <div class="progress-bar-fill" style="width:${s.progress}%;"></div>
        </div>
        <div style="font-weight:700; color:var(--primary); text-align:right;">${s.progress}%</div>
        <div style="text-align:right;">
          <button class="btn btn-secondary btn-sm" onclick="advanceStageProgress(${idx})" ${s.progress >= 100 ? 'disabled' : ''}>+25%</button>
        </div>
      </div>
    `}).join('');
    lucide.createIcons();
  }

  renderFleet(proj) {
    const cont = document.getElementById("machineryFleetGridContainer");
    cont.innerHTML = proj.fleet.map((m, i) => `
      <div class="card-widget">
        <div class="widget-header" style="border-bottom:none; padding-bottom:0;">
          <h4 style="font-size:14px; font-weight:600;">${m.name}</h4>
          <span class="status-badge ${m.type==='own'?'success':'info'}">${m.type==='own'?'Kompaniya':'Ijaraga'}</span>
        </div>
        <div style="display:flex; justify-content:space-between; align-items:center; margin-top:12px;">
          <span style="font-size:12px; color:var(--text-secondary);">Yoqilg'i:</span>
          <div style="flex:1; margin:0 12px;" class="progress-bar-container">
             <div class="progress-bar-fill" style="width:${m.fuel}%; background:${m.fuel < 20 ? 'var(--danger)' : 'var(--success)'};"></div>
          </div>
          <span style="font-size:11px; font-weight:600;">${m.fuel}%</span>
        </div>
        <div style="margin-top:16px; border-top:1px solid var(--border-color); padding-top:12px; display:flex; justify-content:space-between;">
           <span style="font-size:12px; font-weight:600; color:${m.status==='active'?'var(--success-text)':'var(--warning-text)'};">${m.status==='active' ? 'Ishlamoqda' : 'Bosh turibdi'}</span>
           <button class="btn btn-secondary btn-sm" onclick="removeMachine(${i})"><i data-lucide="x" style="width:12px;"></i> Chiqarish</button>
        </div>
      </div>
    `).join('');
    lucide.createIcons();
  }

  renderSuppliers() {
    const tb = document.getElementById("suppliersDatabaseTableTbody");
    tb.innerHTML = this.data.suppliers.map(s => `
      <tr>
        <td style="font-weight:600;">${s.name}</td>
        <td><span class="status-badge info">${s.type}</span></td>
        <td style="color:#fbbf24;">${'★'.repeat(s.rating)}${'☆'.repeat(5-s.rating)}</td>
        <td style="font-family:monospace; font-weight:600; color:var(--success-text);">${s.priceLevel}</td>
        <td>${s.orders} marta</td>
        <td>${s.phone}</td>
      </tr>
    `).join('');
  }

  renderTasks(proj) {
    ['delayed', 'progress', 'done'].forEach(st => {
      const arr = proj.tasks.filter(t => t.status === st);
      document.getElementById(`kanbanCount${st.charAt(0).toUpperCase() + st.slice(1)}`).innerText = arr.length;
      document.getElementById(`kanban${st.charAt(0).toUpperCase() + st.slice(1)}Container`).innerHTML = arr.map((t, idx) => `
        <div class="task-card" onclick="cycleTaskStatus(${t.id})">
          <div class="task-card-header">
            <div class="task-priority-dot ${t.priority}"></div>
            <i data-lucide="arrow-right-circle" style="color:var(--primary); width:14px;"></i>
          </div>
          <div class="task-card-title">${t.title}</div>
          <div class="task-card-meta">
            <div class="task-assignee">
               <i data-lucide="user" style="width:12px;"></i> ${t.assignee}
            </div>
            <span><i data-lucide="clock" style="width:10px;"></i> ${t.deadline}</span>
          </div>
        </div>
      `).join('');
    });
    
    document.getElementById("tk_assignee").innerHTML = proj.workers.map(w => `<option value="${w.name}">${w.name}</option>`).join('');
    lucide.createIcons();
  }

  renderPhotos(proj) {
    const cont = document.getElementById("photoJournalGridTimelineContainer");
    cont.innerHTML = proj.photos.map(p => `
      <div style="background:var(--bg-card); border:1px solid var(--border-color); border-radius:var(--card-radius); overflow:hidden; box-shadow:var(--shadow-sm);">
        <img src="${p.url}" alt="Foto" style="width:100%; height:200px; object-fit:cover;">
        <div style="padding:16px;">
          <p style="font-size:13px; color:var(--text-primary); font-weight:500;">${p.desc}</p>
          <span style="font-size:11px; color:var(--text-secondary); margin-top:8px; display:block;">${p.date}</span>
        </div>
      </div>
    `).join('');
  }

  renderDocs(proj) {
    const cont = document.getElementById("documentVaultListContainer");
    if (!cont) return;
    
    const filter = this.docFilter || 'all';
    const query = this.docSearch || '';
    
    let docs = proj.documents || [];
    if (filter !== 'all') docs = docs.filter(d => d.type === filter);
    if (query) docs = docs.filter(d => d.name.toLowerCase().includes(query));
    
    cont.innerHTML = docs.map((d, i) => `
      <div class="card-widget" style="flex-direction:row; justify-content:space-between; align-items:center; padding:12px 20px;">
        <div style="display:flex; align-items:center; gap:16px;">
           <i data-lucide="${d.type==='pdf'?'file-text':d.type==='dwg'?'pen-tool':'file-spreadsheet'}" style="color:var(--primary); width:24px; height:24px;"></i>
           <div>
             <h4 style="font-size:13.5px; font-weight:600;">${d.name}</h4>
             <span style="font-size:11px; color:var(--text-secondary);">${d.size} • Yuklandi: ${d.date}</span>
           </div>
        </div>
        <button class="btn btn-secondary btn-sm" onclick="alert('Fayl yuklanmoqda...')"><i data-lucide="download" style="width:14px;"></i> Yuklash</button>
      </div>
    `).join('');
    lucide.createIcons();
  }

  renderSecurity() {
    const cont = document.getElementById("securityAuditLogsListContainer");
    cont.innerHTML = this.data.auditLogs.map(l => `
      <div style="display:flex; justify-content:space-between; padding:10px 16px; background:#f5f5f7; border-radius:8px; border:1px solid var(--border-color); font-size:12px;">
         <span style="color:var(--text-secondary); width:120px;">${l.date}</span>
         <span style="flex:1; font-weight:500;">${l.action}</span>
         <span style="color:var(--primary); font-weight:600; width:100px; text-align:right;">${l.user}</span>
      </div>
    `).join('');
  }

  scrollChat() {
    const w = document.getElementById("aiChatWindowMessagesContainer");
    if(w) w.scrollTop = w.scrollHeight;
  }

  renderProfile() {
    const session = getCurrentSession();
    if (!session) return;

    const users = getAuthUsers();
    const userObj = users.find(u => u.id === session.id) || session;

    const nameHeader = document.getElementById("profileNameHeader");
    const emailSub = document.getElementById("profileEmailSub");
    const avatarLarge = document.getElementById("profileAvatarLarge");
    const roleBadge = document.getElementById("profileRoleBadge");
    const sessionId = document.getElementById("profileSessionId");

    const editName = document.getElementById("profileEditName");
    const editEmail = document.getElementById("profileEditEmail");
    const editPassword = document.getElementById("profileEditPassword");
    const editRoleText = document.getElementById("profileEditRoleText");

    if (nameHeader) nameHeader.textContent = userObj.name;
    if (emailSub) emailSub.textContent = userObj.email;
    if (avatarLarge) {
      avatarLarge.textContent = userObj.name.charAt(0).toUpperCase();
    }
    if (roleBadge) roleBadge.textContent = getRoleLabel(userObj.role);
    if (sessionId) sessionId.textContent = userObj.id;

    if (editName) editName.value = userObj.name;
    if (editEmail) editEmail.value = userObj.email;
    if (editPassword) editPassword.value = "";
    if (editRoleText) editRoleText.value = getRoleLabel(userObj.role);

    const permContainer = document.getElementById("profilePermissionsGrid");
    if (permContainer) {
      const activeRole = this.data.activeRole;
      let perms = [];
      if (activeRole === 'owner') {
        perms = [
          { name: "Loyiha Yaratish va Tahrirlash", allowed: true },
          { name: "Kassa va Moliyani Boshqarish", allowed: true },
          { name: "Material va Sklad Nazorati", allowed: true },
          { name: "Ish haqi To'lash (Payroll)", allowed: true },
          { name: "Tizim sozlamalari va Admin Panel", allowed: true },
          { name: "AI maslahatchi va Tender", allowed: true }
        ];
      } else if (activeRole === 'foreman') {
        perms = [
          { name: "Ishchilar Davomatini Qayd qilish", allowed: true },
          { name: "Foto-kundalik Yuklash", allowed: true },
          { name: "Materiallar Skladi (Faqat Ko'rish)", allowed: true },
          { name: "Hujjatlar Omboriga kirish", allowed: true },
          { name: "Moliyaviy operatsiyalar", allowed: false },
          { name: "Loyiha O'chirish", allowed: false }
        ];
      } else if (activeRole === 'accountant') {
        perms = [
          { name: "Moliyaviy Tranzaksiyalar", allowed: true },
          { name: "Oylik Maoshlarni Hisoblash", allowed: true },
          { name: "Ombor Balansini Ko'rish", allowed: true },
          { name: "Tizim Jurnali (Logs)", allowed: true },
          { name: "Yangi Loyiha Yaratish", allowed: false },
          { name: "Foto-kundalik yuklash", allowed: false }
        ];
      } else if (activeRole === 'client') {
        perms = [
          { name: "Bosqichlarni Kuzatish", allowed: true },
          { name: "Foto-kundalik Ko'rish", allowed: true },
          { name: "Hujjatlarni Yuklab Olish", allowed: true },
          { name: "Sklad Balansi", allowed: false },
          { name: "Ishchilar Tabeli", allowed: false },
          { name: "Ish Haqi & HR boshqaruvi", allowed: false }
        ];
      }

      permContainer.innerHTML = perms.map(p => `
        <div style="display: flex; align-items: center; gap: 10px; padding: 10px 14px; background: ${p.allowed ? 'var(--success-glow)' : 'var(--danger-glow)'}; border: 1px solid ${p.allowed ? 'rgba(52, 199, 89, 0.2)' : 'rgba(255, 59, 48, 0.2)'}; border-radius: 10px;">
          <i data-lucide="${p.allowed ? 'check-circle-2' : 'x-circle'}" style="width: 18px; color: ${p.allowed ? 'var(--success-text)' : 'var(--danger-text)'}; flex-shrink:0;"></i>
          <span style="font-size: 13px; font-weight: 500; color: ${p.allowed ? 'var(--text-primary)' : 'var(--text-secondary)'};">${p.name}</span>
        </div>
      `).join('');
      lucide.createIcons();
    }
  }
}

// Custom Toast Notification System
function showToast(message, type = 'info') {
  let container = document.getElementById('toastContainerElement');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toastContainerElement';
    container.style.cssText = `
      position: fixed;
      top: 24px;
      right: 24px;
      display: flex;
      flex-direction: column;
      gap: 12px;
      z-index: 99999;
      pointer-events: none;
    `;
    document.body.appendChild(container);
  }

  const toast = document.createElement('div');
  toast.className = `toast-item toast-${type}`;
  
  let iconName = 'info';
  let bgColor = 'var(--bg-card)';
  let borderColor = 'var(--border-color)';
  let textColor = 'var(--text-primary)';
  let accentColor = 'var(--primary)';

  if (type === 'success') {
    iconName = 'check-circle';
    bgColor = 'rgba(240, 253, 244, 0.95)';
    borderColor = 'rgba(74, 222, 128, 0.4)';
    textColor = '#166534';
    accentColor = 'var(--success)';
  } else if (type === 'danger' || type === 'error') {
    iconName = 'alert-triangle';
    bgColor = 'rgba(254, 242, 242, 0.95)';
    borderColor = 'rgba(248, 113, 113, 0.4)';
    textColor = '#991b1b';
    accentColor = 'var(--danger)';
  } else if (type === 'warning') {
    iconName = 'alert-circle';
    bgColor = 'rgba(255, 251, 235, 0.95)';
    borderColor = 'rgba(251, 191, 36, 0.4)';
    textColor = '#92400e';
    accentColor = 'var(--warning)';
  } else {
    bgColor = 'rgba(240, 249, 255, 0.95)';
    borderColor = 'rgba(56, 189, 248, 0.4)';
    textColor = '#075985';
    accentColor = 'var(--primary)';
  }

  if (document.body.classList.contains('dark-mode')) {
    if (type === 'success') {
      bgColor = 'rgba(20, 83, 45, 0.9)';
      textColor = '#f0fdf4';
    } else if (type === 'danger' || type === 'error') {
      bgColor = 'rgba(127, 29, 29, 0.9)';
      textColor = '#fef2f2';
    } else if (type === 'warning') {
      bgColor = 'rgba(120, 53, 4, 0.9)';
      textColor = '#fffbeb';
    } else {
      bgColor = 'rgba(30, 41, 59, 0.9)';
      textColor = '#f0f9ff';
    }
  }

  toast.style.cssText = `
    min-width: 280px;
    max-width: 400px;
    background: ${bgColor};
    border: 1px solid ${borderColor};
    border-left: 4px solid ${accentColor};
    border-radius: 12px;
    padding: 14px 18px;
    color: ${textColor};
    font-size: 14px;
    font-weight: 500;
    box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1);
    display: flex;
    align-items: center;
    gap: 12px;
    opacity: 0;
    transform: translateY(-20px) scale(0.95);
    transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1);
    pointer-events: auto;
  `;

  toast.innerHTML = `
    <i data-lucide="${iconName}" style="width: 18px; height: 18px; flex-shrink: 0;"></i>
    <div style="flex: 1; line-height: 1.4;">${message}</div>
    <i data-lucide="x" style="width: 14px; height: 14px; cursor: pointer; opacity: 0.5; transition: opacity 0.2s; flex-shrink: 0;" onclick="this.parentElement.remove()"></i>
  `;

  container.appendChild(toast);
  lucide.createIcons({
    attrs: {
      'stroke-width': 2.5
    },
    nameAttr: 'data-lucide'
  });

  toast.offsetHeight;
  toast.style.opacity = '1';
  toast.style.transform = 'translateY(0) scale(1)';

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(-20px) scale(0.95)';
    setTimeout(() => {
      toast.remove();
    }, 300);
  }, 4000);
}

// Override window.alert globally
window.alert = function(msg) {
  let type = 'info';
  const lower = msg.toLowerCase();
  if (lower.includes('muvaffaqiyatli') || lower.includes('yakunlandi') || lower.includes('tasdiqlandi') || lower.includes('yaratildi') || lower.includes('import qilindi')) {
    type = 'success';
  } else if (lower.includes('noto\'g\'ri') || lower.includes('xatolik') || lower.includes('muammo') || lower.includes('topilmadi') || lower.includes('kam qoldi') || lower.includes('bo\'sh bo\'lishi') || lower.includes('kiriting')) {
    type = 'danger';
  } else if (lower.includes('ogohlantirish') || lower.includes('diqqat')) {
    type = 'warning';
  }
  showToast(msg, type);
};

// Global Profile Update Action
window.saveUserProfileChanges = () => {
  const name = document.getElementById("profileEditName").value.trim();
  const email = document.getElementById("profileEditEmail").value.trim();
  const pass = document.getElementById("profileEditPassword").value;

  if (!name || !email) {
    showToast("Ism va Email bo'sh bo'lishi mumkin emas", "danger");
    return;
  }

  const session = getCurrentSession();
  if (!session) return;

  const users = getAuthUsers();
  const uIdx = users.findIndex(u => u.id === session.id);
  if (uIdx !== -1) {
    users[uIdx].name = name;
    users[uIdx].email = email;
    if (pass.length >= 6) {
      users[uIdx].password = pass;
    } else if (pass.length > 0 && pass.length < 6) {
      showToast("Yangi parol kamida 6 belgi bo'lishi kerak", "warning");
      return;
    }
    saveAuthUsers(users);

    // Update active session
    session.name = name;
    session.email = email;
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));

    // Apply the changes to the app
    applySession(session);
    appState.reRenderAll();
    
    showToast("Profil ma'lumotlari muvaffaqiyatli saqlandi!", "success");
    appState.logAction(`Profil ma'lumotlari tahrirlandi: ${name}`);
  }
};

// Global Init
window.appState = new AppState();

// Global Window functions for inline HTML event handlers
window.switchActiveProjectAndRedirect = (id) => {
  document.getElementById("sidebarProjectSelect").value = id;
  document.getElementById("sidebarProjectSelect").dispatchEvent(new Event('change'));
  appState.router.navigateTo('dashboard');
};

window.openModal = (id) => {
  document.getElementById(id).classList.add('active');
};
window.closeModal = (id) => {
  document.getElementById(id).classList.remove('active');
};

window.openBuyModalDirect = (id) => {
  const sel = document.getElementById("m_select");
  if(sel) sel.value = id;
  openModal('modalBuyMaterial');
};

window.advanceStageProgress = (idx) => {
  const p = appState.getActiveProject();
  p.stages[idx].progress += 25;
  if(p.stages[idx].progress >= 100) {
    p.stages[idx].progress = 100;
    p.stages[idx].status = 'completed';
    if(p.stages[idx+1]) p.stages[idx+1].status = 'active';
  }
  appState.saveState();
  appState.logAction(`Bosqich yangilandi: ${p.stages[idx].name}`);
  appState.reRenderAll();
};

window.toggleWorkerAttendance = (idx, val) => {
  const p = appState.getActiveProject();
  p.workers[idx].present = (val === 'true');
  if(!p.workers[idx].present) p.workers[idx].hours = 0;
  else p.workers[idx].hours = 8;
  appState.saveState();
  appState.reRenderAll();
};

window.updateWorkerHours = (idx, val) => {
  const p = appState.getActiveProject();
  p.workers[idx].hours = val;
  appState.saveState();
  appState.reRenderAll();
};

window.deleteTransaction = (idx) => {
  if(!confirm("Tranzaksiyani o'chirib tashlaysizmi?")) return;
  const p = appState.getActiveProject();
  const t = p.transactions.splice(idx, 1)[0];
  if(t.type === 'expense') p.budgetSpent -= Number(t.amount);
  appState.saveState();
  appState.logAction("Tranzaksiya o'chirildi: " + t.desc);
  appState.reRenderAll();
};

window.removeMachine = (idx) => {
  const p = appState.getActiveProject();
  p.fleet.splice(idx, 1);
  appState.saveState();
  appState.reRenderAll();
};

window.cycleTaskStatus = (id) => {
  const p = appState.getActiveProject();
  const tk = p.tasks.find(t => t.id === id);
  if(!tk) return;
  if(tk.status === 'delayed') tk.status = 'progress';
  else if(tk.status === 'progress') tk.status = 'done';
  else tk.status = 'delayed';
  appState.saveState();
  appState.reRenderAll();
};

// Automatic Payroll Calculation
window.autoCalculatePayroll = () => {
  const p = appState.getActiveProject();
  if (!p) return;
  const d = new Date().toISOString().split('T')[0];
  
  let totalPaid = 0;
  
  p.workers.forEach(w => {
    if (w.hours > 0 && w.rate > 0) {
      // Base salary from hours * rate
      let salary = w.hours * w.rate;
      
      // Calculate fines and advances from this month (simplified to all time for prototype)
      let deductions = 0;
      let additions = 0;
      p.payroll.forEach(pay => {
        if (pay.workerId === w.id) {
           if (pay.type === 'Fine') deductions += Math.abs(pay.amount);
           if (pay.type === 'Bonus') additions += Math.abs(pay.amount);
           if (pay.type === 'Advance') deductions += Math.abs(pay.amount); // Advance acts as deduction from final salary
        }
      });
      
      let finalAmount = salary + additions - deductions;
      if (finalAmount > 0) {
        // Check if a salary payment for this date already exists
        const exists = p.payroll.find(pay => pay.workerId === w.id && pay.type === 'Salary' && pay.date === d);
        if (!exists) {
          p.payroll.push({
            workerId: w.id,
            type: "Salary",
            amount: finalAmount,
            date: d,
            desc: "Avtomatik hisoblangan maosh",
            status: "To'landi"
          });
          totalPaid += finalAmount;
          
          // Also add to transactions
          p.transactions.push({
            date: d,
            category: "Salaries",
            type: "expense",
            amount: finalAmount,
            desc: `${w.name} avto-maosh`,
            agent: w.name
          });
        }
      }
    }
  });
  
  if (totalPaid > 0) {
    p.budgetSpent += totalPaid;
    appState.saveState();
    appState.reRenderAll();
    alert(`Avto-hisoblash muvaffaqiyatli yakunlandi! Jami: ${formatMoney(totalPaid)} to'landi.`);
    appState.logAction("Avto-maosh hisoblandi va to'landi.");
  } else {
    alert("To'lanadigan maoshlar topilmadi yoki allaqachon to'langan.");
  }
};

// Real Export logic using SheetJS and jsPDF
window.exportReport = (type) => {
  const p = appState.getActiveProject();
  if (!p) return alert("Loyihani tanlang!");

  if (type === 'Moliya' || type === 'Ombor') {
    // EXCEL EXPORT
    let data = [];
    if (type === 'Moliya') {
      data = p.transactions.map(t => ({
        "Sana": t.date,
        "Kategoriya": t.category,
        "Turi": t.type === 'income' ? 'Kirim' : 'Chiqim',
        "Miqdor (UZS)": t.amount,
        "Izoh": t.desc,
        "Agent": t.agent
      }));
    } else if (type === 'Ombor') {
      data = p.materials.map(m => ({
        "Material": m.name,
        "Kerakli hajm": m.needed,
        "Olingan hajm": m.bought,
        "Qoldiq": m.needed - m.bought,
        "O'lchov birligi": m.unit
      }));
    }
    
    if(typeof XLSX === 'undefined') {
      return alert("SheetJS kutubxonasi yuklanmadi!");
    }
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, type);
    XLSX.writeFile(wb, `${type}_Hisobot_${new Date().toISOString().split('T')[0]}.xlsx`);
    appState.logAction(`Excel hisobot yuklandi: ${type}`);
    
  } else if (type === 'Ishchilar') {
    // PDF EXPORT
    if (typeof jspdf === 'undefined') {
      return alert("jsPDF kutubxonasi yuklanmadi!");
    }
    const { jsPDF } = jspdf;
    const doc = new jsPDF();
    
    doc.text("Ishchilar Tabeli va Maoshlar", 14, 15);
    
    const tableData = p.workers.map(w => [
      w.name, 
      w.position, 
      w.present ? "Keldi" : "Kelgan yo'q", 
      w.hours + " soat", 
      "$" + w.rate + "/soat"
    ]);
    
    doc.autoTable({
      head: [['Ism', 'Lavozim', 'Holat', 'Ish soati', 'Stavka']],
      body: tableData,
      startY: 20
    });
    
    doc.save(`Tabel_${new Date().toISOString().split('T')[0]}.pdf`);
    appState.logAction(`PDF hisobot yuklandi: ${type}`);
  }
};

// Send Foreman message
window.sendForemanMessage = () => {
  const input = document.getElementById("foremanChatInput");
  const text = input.value.trim();
  if(!text) return;
  
  const list = document.getElementById("foremanChatList");
  const d = new Date();
  const time = `${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
  
  const msgHtml = `
    <div class="chat-msg-bubble receiver">
      ${text}
      <span class="chat-msg-meta">Siz - ${time}</span>
    </div>
  `;
  list.innerHTML += msgHtml;
  input.value = '';
  list.scrollTop = list.scrollHeight;
  appState.logAction("Prorablar chatiga xabar yozildi.");
};

// ============================================================
// LOCAL AI ANALYTICAL ENGINE (Fallback when no API key)
// ============================================================
function localAiAnalyze(query, proj) {
  if (!proj) return "Loyiha tanlanmagan. Iltimos, chap paneldan loyihani tanlang.";
  
  const q = query.toLowerCase();
  const plan = parseFloat(proj.budgetPlan) || 0;
  const spent = parseFloat(proj.budgetSpent) || 0;
  const remaining = plan - spent;
  const pct = plan > 0 ? Math.round((spent / plan) * 100) : 0;
  
  const stages = proj.stages || [];
  const progSum = stages.reduce((a, s) => a + (s.progress || 0), 0);
  const progAvg = stages.length ? Math.round(progSum / stages.length) : 0;
  const completedStages = stages.filter(s => s.status === 'completed').length;
  const activeStage = stages.find(s => s.status === 'active');
  
  const workers = proj.workers || [];
  const present = workers.filter(w => w.present).length;
  const absent = workers.length - present;
  const totalHours = workers.reduce((s, w) => s + Number(w.hours || 0), 0);
  const dailyLabor = workers.reduce((s, w) => s + (w.present ? w.hours * w.rate : 0), 0);
  
  const materials = proj.materials || [];
  const lowMats = materials.filter(m => m.needed > 0 && m.bought / m.needed < 0.3);
  const criticalMats = materials.filter(m => m.needed > 0 && m.bought / m.needed < 0.15);
  
  const tasks = proj.tasks || [];
  const delayed = tasks.filter(t => t.status === 'delayed');
  const inProgress = tasks.filter(t => t.status === 'progress');
  
  const transactions = proj.transactions || [];
  const matSpent = transactions.filter(t => t.category === 'Materials').reduce((s, t) => s + Number(t.amount), 0);
  const salSpent = transactions.filter(t => t.category === 'Salaries').reduce((s, t) => s + Number(t.amount), 0);

  // Budget queries
  if (q.includes('budjet') || q.includes('бюджет') || q.includes('budget') || q.includes('moliya') || q.includes('финанс')) {
    let msg = `📊 **Budjet Tahlili — ${proj.name}**\n\n`;
    msg += `• Reja: **$${plan.toLocaleString()}**\n`;
    msg += `• Sarflangan: **$${spent.toLocaleString()}** (${pct}%)\n`;
    msg += `• Qoldiq: **$${remaining.toLocaleString()}**\n\n`;
    msg += `**Xarajat tarkibi:**\n`;
    msg += `• Materiallar: $${matSpent.toLocaleString()}\n`;
    msg += `• Ish haqi: $${salSpent.toLocaleString()}\n`;
    msg += `• Boshqa: $${Math.max(0, spent - matSpent - salSpent).toLocaleString()}\n\n`;
    
    if (pct > 90) msg += `⚠️ **Ogohlantirish:** Budjetning 90% dan ortiq qismi sarflangan! Xarajatlarni kamaytirish choralari ko'ring.\n`;
    else if (pct > 70) msg += `⚡ Budjet 70% dan ortiq sarflandi. E'tiborli bo'ling.\n`;
    else msg += `✅ Budjet holati normal. Xarajatlar me'yorda.\n`;
    
    return msg;
  }
  
  // Workers / attendance
  if (q.includes('ishchi') || q.includes('davomat') || q.includes('brigad') || q.includes('рабоч') || q.includes('worker') || q.includes('tabel')) {
    let msg = `👷 **Ishchilar va Davomat — ${proj.name}**\n\n`;
    msg += `• Jami ishchilar: **${workers.length}** kishi\n`;
    msg += `• Bugun keldi: **${present}** kishi\n`;
    msg += `• Kelmadi: **${absent}** kishi\n`;
    msg += `• Ish soati jami: **${totalHours}** soat\n`;
    msg += `• Kunlik ish haqi: **$${dailyLabor.toLocaleString()}**\n\n`;
    
    if (absent > 0) {
      const absentList = workers.filter(w => !w.present).map(w => w.name).join(', ');
      msg += `❌ Kelmagan ishchilar: ${absentList}\n\n`;
    }
    
    // Brigade breakdown
    const brigades = {};
    workers.forEach(w => {
      const b = w.brigade || 'Boshqa';
      if (!brigades[b]) brigades[b] = { total: 0, present: 0, hours: 0 };
      brigades[b].total++;
      if (w.present) brigades[b].present++;
      brigades[b].hours += Number(w.hours || 0);
    });
    msg += `**Brigadalar:**\n`;
    Object.entries(brigades).forEach(([name, d]) => {
      msg += `• ${name}: ${d.present}/${d.total} kishi, ${d.hours} soat\n`;
    });
    
    return msg;
  }
  
  // Materials / stock
  if (q.includes('material') || q.includes('ombor') || q.includes('stock') || q.includes('склад') || q.includes('qoldiq')) {
    let msg = `📦 **Ombor Holati — ${proj.name}**\n\n`;
    materials.forEach(m => {
      const pctM = m.needed > 0 ? Math.round((m.bought / m.needed) * 100) : 0;
      const icon = pctM >= 80 ? '✅' : pctM >= 30 ? '⚡' : '🔴';
      msg += `${icon} **${m.name}:** ${m.bought}/${m.needed} ${m.unit} (${pctM}%)\n`;
    });
    
    if (criticalMats.length > 0) {
      msg += `\n⚠️ **Kritik kamchilik:** ${criticalMats.map(m => m.name).join(', ')} — zudlik bilan xarid qiling!\n`;
    }
    
    return msg;
  }
  
  // Tasks / delays
  if (q.includes('vazifa') || q.includes('kechik') || q.includes('task') || q.includes('delay') || q.includes('задач') || q.includes('muddatdan')) {
    let msg = `📋 **Vazifalar Holati — ${proj.name}**\n\n`;
    msg += `• Jami: **${tasks.length}** ta vazifa\n`;
    msg += `• Jarayonda: **${inProgress.length}** ta\n`;
    msg += `• Kechikkan: **${delayed.length}** ta\n`;
    msg += `• Bajarilgan: **${tasks.filter(t => t.status === 'done').length}** ta\n\n`;
    
    if (delayed.length > 0) {
      msg += `🔴 **Kechikkan vazifalar:**\n`;
      delayed.forEach(t => {
        msg += `• "${t.title}" — Mas'ul: ${t.assignee}, Muddat: ${t.deadline}\n`;
      });
      msg += `\n**Tavsiya:** Kechikkan vazifalarni brigada yig'ilishida muhokama qiling va resurslarni qayta taqsimlang.\n`;
    } else {
      msg += `✅ Hozircha kechikkan vazifalar yo'q.\n`;
    }
    
    return msg;
  }
  
  // Stages / progress
  if (q.includes('bosqich') || q.includes('stage') || q.includes('progress') || q.includes('этап') || q.includes('jarayon')) {
    let msg = `🏗️ **Qurilish Bosqichlari — ${proj.name}**\n\n`;
    msg += `• Umumiy progress: **${progAvg}%**\n`;
    msg += `• Yakunlangan: ${completedStages}/${stages.length} bosqich\n\n`;
    
    stages.forEach((s, i) => {
      const icon = s.status === 'completed' ? '✅' : s.status === 'active' ? '🔨' : '⏳';
      msg += `${icon} ${i + 1}. ${s.name} — ${s.progress}%\n`;
    });
    
    if (activeStage) {
      msg += `\n**Hozirgi bosqich:** "${activeStage.name}" (${activeStage.progress}% bajarildi)\n`;
    }
    
    return msg;
  }
  
  // General / overview
  let msg = `📊 **Loyiha Umumiy Holati — ${proj.name}**\n\n`;
  msg += `📍 Manzil: ${proj.address}\n`;
  msg += `📐 Maydon: ${proj.area} m² | Qavatlar: ${proj.floors}\n`;
  msg += `📅 Muddat: ${proj.startDate} — ${proj.endDate}\n\n`;
  msg += `**Asosiy ko'rsatkichlar:**\n`;
  msg += `• Progress: **${progAvg}%** (${completedStages}/${stages.length} bosqich)\n`;
  msg += `• Budjet: **$${spent.toLocaleString()}** / $${plan.toLocaleString()} (${pct}%)\n`;
  msg += `• Ishchilar: **${present}/${workers.length}** bugun keldi\n`;
  msg += `• Kechikishlar: **${delayed.length}** ta vazifa\n`;
  
  if (criticalMats.length > 0) msg += `• ⚠️ Tugayotgan materiallar: ${criticalMats.map(m => m.name).join(', ')}\n`;
  if (delayed.length > 0) msg += `• 🔴 Kechikkan vazifalar: ${delayed.map(t => t.title).join(', ')}\n`;
  
  msg += `\n**Tavsiyalar:**\n`;
  if (pct > 80 && progAvg < 60) msg += `1. Budjet tez sarflanmoqda. Xarajatlarni optimallashtiring.\n`;
  if (criticalMats.length > 0) msg += `2. Kritik materiallarni zudlik bilan xarid qiling.\n`;
  if (absent > workers.length * 0.3) msg += `3. Davomat past. Ishchilarga ogohlantirish bering.\n`;
  if (delayed.length > 2) msg += `4. Ko'p vazifalar kechikmoqda. Resurslarni qayta taqsimlang.\n`;
  
  return msg;
}

// AI Engine — Dual Mode (Claude API + Local Fallback)
const sendAiMsg = async (text) => {
  const cont = document.getElementById("aiChatWindowMessagesContainer");
  cont.innerHTML += `
    <div class="chat-bubble user">
      <p>${text}</p>
    </div>
  `;
  appState.scrollChat();

  const p = appState.getActiveProject();
  const tempId = 'ai-typing-' + Date.now();
  cont.innerHTML += `
    <div class="chat-bubble assistant" id="${tempId}">
      <p><i>Tahlil qilmoqda...</i></p>
    </div>
  `;
  appState.scrollChat();

  let apiKey = localStorage.getItem('buildflow_claude_key');

  // If no API key — use local AI engine immediately
  if (!apiKey) {
    await new Promise(r => setTimeout(r, 400)); // Simulate thinking
    const localReply = localAiAnalyze(text, p);
    document.getElementById(tempId).innerHTML = `<p>${localReply.replace(/\n/g, '<br>').replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')}</p>`;
    appState.scrollChat();
    return;
  }

  try {
    const fullCtx = buildProjectContext(p);
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerously-allow-browser': 'true',
        'content-type': 'application/json'
      },
      body: JSON.stringify({
        model: "claude-3-5-haiku-20241022",
        max_tokens: 1500,
        system: `Sen BuildFlow OS — qurilish boshqaruvi tizimining aqlli konsultantisan.\nSen real loyiha ma'lumotlarini olasan va aniq, foydali tavsiyalar berasan.\nJavobingni O'zbek tilida yoz. Raqamlarni aniq keltir. Qisqa va aniq bo'l.`,
        messages: [
          { role: "user", content: fullCtx + "\n\nSo'rov: " + text }
        ]
      })
    });

    if (!response.ok) {
      throw new Error('API Xatosi: ' + response.status);
    }

    const data = await response.json();
    const replyText = data.content[0].text;
    document.getElementById(tempId).innerHTML = `<p>${replyText.replace(/\n/g, '<br>').replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')}</p>`;
  } catch (err) {
    console.warn('Claude API failed, switching to local AI:', err.message);
    // Fallback to local AI
    const localReply = localAiAnalyze(text, p);
    document.getElementById(tempId).innerHTML = `<p style="font-size:11px;color:var(--text-secondary);margin-bottom:6px;">🤖 Local AI (API mavjud emas)</p><p>${localReply.replace(/\n/g, '<br>').replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')}</p>`;
  }
  
  appState.scrollChat();
};

// Build full project context for AI
function buildProjectContext(p) {
  if (!p) return 'Loyiha tanlanmagan.';
  const spent = p.budgetSpent || 0;
  const plan = p.budgetPlan || 0;
  const pct = plan > 0 ? Math.round((spent/plan)*100) : 0;
  const stages = p.stages || [];
  const doneStages = stages.filter(s => s.status === 'completed').length;
  const progress = stages.length > 0 ? Math.round(doneStages/stages.length*100) : 0;
  const presentW = (p.workers||[]).filter(w=>w.present).length;
  const lowMats = (p.materials||[]).filter(m=>m.needed>0 && m.bought/m.needed < 0.2).map(m=>m.name).join(', ');
  const delayedTasks = (p.tasks||[]).filter(t=>t.status==='delayed').length;
  
  return `=== LOYIHA HOLATI ===
Nom: ${p.name}
Manzil: ${p.address}
Maydon: ${p.area} m² | Qavatlar: ${p.floors}
Budjet rejasi: $${plan.toLocaleString()}
Sarflangan: $${spent.toLocaleString()} (${pct}%)
Qolgan mablag': $${(plan-spent).toLocaleString()}
Bajarilgan bosqichlar: ${doneStages}/${stages.length} (${progress}%)
Bugun ishga kelgan: ${presentW}/${(p.workers||[]).length} ishchi
Kechikkan vazifalar: ${delayedTasks} ta
Tugayotgan materiallar: ${lowMats || 'yo\'q'}
Jami xaridlar: ${(p.materialLog||[]).length} ta tranzaksiya
Oxirgi 3 xarid: ${(p.materialLog||[]).slice(0,3).map(l=>`${l.material}(${l.qty})`).join(', ')}`;
}

window.generateAiEstimate = async () => {
  const type = document.getElementById('aiEstType').value;
  const area = parseFloat(document.getElementById('aiEstArea').value);
  const floors = parseInt(document.getElementById('aiEstFloors').value);
  const resultDiv = document.getElementById('aiEstResult');
  
  if(!area || !floors) return alert("Maydoni va qavatlarni kiriting!");
  resultDiv.innerHTML = "<i>Hisoblamoqda... Kutib turing.</i>";
  
  // Calculate materials and costs locally using standard coefficients
  let coef = { concrete: 0.35, armatura: 0.08, brick: 150, cement: 0.15, sand: 0.5, labor: 25, machinery: 800 };
  if (type === 'building') {
    coef = { concrete: 0.45, armatura: 0.12, brick: 100, cement: 0.2, sand: 0.6, labor: 35, machinery: 1500 };
  } else if (type === 'warehouse') {
    coef = { concrete: 0.25, armatura: 0.06, brick: 40, cement: 0.1, sand: 0.3, labor: 15, machinery: 1000 };
  }
  
  const totalVolume = area * floors;
  const concreteNeeded = Math.round(totalVolume * coef.concrete);
  const armaturaNeeded = Math.round(totalVolume * coef.armatura * 10) / 10;
  const brickNeeded = Math.round(totalVolume * coef.brick);
  const cementNeeded = Math.round(totalVolume * coef.cement);
  const sandNeeded = Math.round(totalVolume * coef.sand);
  
  // Prices in USD
  const prices = { concrete: 55, armatura: 750, brick: 0.08, cement: 70, sand: 8 };
  
  const costConcrete = concreteNeeded * prices.concrete;
  const costArmatura = armaturaNeeded * prices.armatura;
  const costBrick = brickNeeded * prices.brick;
  const costCement = cementNeeded * prices.cement;
  const costSand = sandNeeded * prices.sand;
  
  const costLabor = totalVolume * coef.labor;
  const costMachinery = floors * coef.machinery;
  
  const totalCost = costConcrete + costArmatura + costBrick + costCement + costSand + costLabor + costMachinery;
  
  const generatedMaterialsList = [
    { name: "Beton M300", needed: concreteNeeded, unit: "m³", price: prices.concrete },
    { name: "Armatura 16mm", needed: armaturaNeeded, unit: "tonna", price: prices.armatura },
    { name: "Pishgan g'isht", needed: brickNeeded, unit: "dona", price: prices.brick },
    { name: "Sement M400", needed: cementNeeded, unit: "tonna", price: prices.cement },
    { name: "Qum (Yuvilgan)", needed: sandNeeded, unit: "m³", price: prices.sand }
  ];

  // Render dynamic comparison breakdown table
  let tableHtml = `
    <div style="margin-top:15px; border:1px solid var(--border-color); border-radius:10px; overflow:hidden; background:#fff;">
      <table style="width:100%; border-collapse:collapse; font-size:12px; text-align:left;">
        <thead>
          <tr style="background:#f1f5f9; font-weight:bold; border-bottom:1px solid var(--border-color);">
            <th style="padding:8px 12px;">Material / Xizmat</th>
            <th style="padding:8px 12px;">Hajm</th>
            <th style="padding:8px 12px;">Birlik narxi</th>
            <th style="padding:8px 12px; text-align:right;">Jami</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td style="padding:6px 12px; color:#000;">Beton M300</td>
            <td style="padding:6px 12px; color:#000;">${concreteNeeded} m³</td>
            <td style="padding:6px 12px; color:#000;">$${prices.concrete}</td>
            <td style="padding:6px 12px; text-align:right; font-weight:600; color:#000;">$${costConcrete.toLocaleString()}</td>
          </tr>
          <tr>
            <td style="padding:6px 12px; color:#000;">Armatura 16mm</td>
            <td style="padding:6px 12px; color:#000;">${armaturaNeeded} t</td>
            <td style="padding:6px 12px; color:#000;">$${prices.armatura}</td>
            <td style="padding:6px 12px; text-align:right; font-weight:600; color:#000;">$${costArmatura.toLocaleString()}</td>
          </tr>
          <tr>
            <td style="padding:6px 12px; color:#000;">Pishgan g'isht</td>
            <td style="padding:6px 12px; color:#000;">${brickNeeded} dona</td>
            <td style="padding:6px 12px; color:#000;">$${prices.brick}</td>
            <td style="padding:6px 12px; text-align:right; font-weight:600; color:#000;">$${costBrick.toLocaleString()}</td>
          </tr>
          <tr>
            <td style="padding:6px 12px; color:#000;">Sement M400</td>
            <td style="padding:6px 12px; color:#000;">${cementNeeded} t</td>
            <td style="padding:6px 12px; color:#000;">$${prices.cement}</td>
            <td style="padding:6px 12px; text-align:right; font-weight:600; color:#000;">$${costCement.toLocaleString()}</td>
          </tr>
          <tr>
            <td style="padding:6px 12px; color:#000;">Qum (Yuvilgan)</td>
            <td style="padding:6px 12px; color:#000;">${sandNeeded} m³</td>
            <td style="padding:6px 12px; color:#000;">$${prices.sand}</td>
            <td style="padding:6px 12px; text-align:right; font-weight:600; color:#000;">$${costSand.toLocaleString()}</td>
          </tr>
          <tr style="border-top:1px solid #e2e8f0;">
            <td style="padding:6px 12px; color:var(--text-secondary);">Ish haqi (Mavsumiy)</td>
            <td style="padding:6px 12px; color:#000;">-</td>
            <td style="padding:6px 12px; color:#000;">-</td>
            <td style="padding:6px 12px; text-align:right; font-weight:600; color:#000;">$${costLabor.toLocaleString()}</td>
          </tr>
          <tr>
            <td style="padding:6px 12px; color:var(--text-secondary);">Maxsus Texnika ijarasi</td>
            <td style="padding:6px 12px; color:#000;">-</td>
            <td style="padding:6px 12px; color:#000;">-</td>
            <td style="padding:6px 12px; text-align:right; font-weight:600; color:#000;">$${costMachinery.toLocaleString()}</td>
          </tr>
          <tr style="background:#f8fafc; font-weight:bold; border-top:1px solid var(--border-color); font-size:13px; color:var(--primary);">
            <td style="padding:8px 12px;">UMUMIY LOYIHA SMETASI</td>
            <td style="padding:8px 12px;">-</td>
            <td style="padding:8px 12px;">-</td>
            <td style="padding:8px 12px; text-align:right;">$${totalCost.toLocaleString()}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <div style="margin-top:12px; display:flex; gap:10px;">
      <button class="btn btn-primary btn-sm" id="btnImportSmetaToProject" style="flex:1; justify-content:center;">📥 Smetani loyihaga yuklash</button>
      <button class="btn btn-secondary btn-sm" id="btnSaveSmetaToDocs">📄 Hujjat qilib saqlash</button>
    </div>
  `;

  let apiKey = localStorage.getItem('buildflow_claude_key');
  if(!apiKey) {
    resultDiv.innerHTML = `<div style="font-size:12px; color:var(--warning-text); margin-bottom:10px;">⚠️ Local hisob-kitob bajarildi (Claude API kiritilmagan).</div>` + tableHtml;
    bindSmetaActionButtons(generatedMaterialsList, totalCost);
    return;
  }
  
  try {
    const typeNames = { house: 'xususiy hovli (cottage)', building: 'ko\'p qavatli turar-joy binosi', warehouse: 'sklad/angar' };
    const prompt = `O'zbek qurilish narxlari bo'yicha: ${area} kv.m maydoni va ${floors} qavatli ${typeNames[type] || type} qurish uchun taxminiy smeta tuzib ber. Quyidagilarni ko'rsat: 1) Asosiy materiallar (beton, armatura, g'isht, sement, qum) miqdori va narxi, 2) Ish haqi taxmini, 3) Texnika xarajatlari, 4) Jami budjet (USD da). Raqamlarni aniq keltir.`;
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerously-allow-browser': 'true',
        'content-type': 'application/json'
      },
      body: JSON.stringify({
        model: "claude-3-5-haiku-20241022",
        max_tokens: 800,
        system: "Sen O'zbekiston qurilish smetachisisisan. Aniq, raqamlarga asoslangan smeta tuzasan.",
        messages: [{ role: "user", content: prompt }]
      })
    });
    if (!response.ok) throw new Error('API status: ' + response.status);
    const data = await response.json();
    resultDiv.innerHTML = '<div style="font-size:13px;line-height:1.7; margin-bottom:12px; color:#000;">' + data.content[0].text.replace(/\n/g, '<br>').replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>') + '</div>' + tableHtml;
    bindSmetaActionButtons(generatedMaterialsList, totalCost);
  } catch(e) {
    resultDiv.innerHTML = `<div style="font-size:12px; color:#ef4444; margin-bottom:10px;">❌ AI Xatolik: ${e.message}. Quyida local smeta keltirilgan:</div>` + tableHtml;
    bindSmetaActionButtons(generatedMaterialsList, totalCost);
  }
};

window.bindSmetaActionButtons = (materialsList, totalCost) => {
  const btnImport = document.getElementById('btnImportSmetaToProject');
  const btnSave = document.getElementById('btnSaveSmetaToDocs');
  
  if (btnImport) {
    btnImport.onclick = () => {
      const p = appState.getActiveProject();
      if (!p) return;
      
      p.budgetPlan = totalCost;
      
      materialsList.forEach(item => {
        let existing = p.materials.find(m => m.name.toLowerCase().includes(item.name.toLowerCase()) || item.name.toLowerCase().includes(m.name.toLowerCase()));
        if (existing) {
          existing.needed = item.needed;
        } else {
          p.materials.push({
            id: Date.now() + Math.random(),
            name: item.name,
            needed: item.needed,
            bought: 0,
            unit: item.unit
          });
        }
      });
      
      appState.saveState();
      appState.reRenderAll();
      appState.logAction(`Smeta import qilindi: qiymat $${totalCost}`);
      alert(`Smeta muvaffaqiyatli import qilindi! Loyiha budjet rejasi $${totalCost.toLocaleString()} qilib belgilandi.`);
      closeModal('modalAiEstimate');
    };
  }
  
  if (btnSave) {
    btnSave.onclick = () => {
      const p = appState.getActiveProject();
      if (!p) return;
      p.documents.unshift({
        id: Date.now(),
        name: `AI_Smeta_${p.name.replace(/\s+/g, '_')}.pdf`,
        type: 'pdf',
        size: '1.2 MB',
        date: new Date().toISOString().split('T')[0]
      });
      appState.saveState();
      appState.reRenderAll();
      appState.logAction("Smeta saqlandi");
      alert("Smeta Hujjatlar Omboriga yuklandi!");
    };
  }
};

document.getElementById("aiCmdAuditBudgetBtn")?.addEventListener("click", () => sendAiMsg("Budjet holatini tahlil qil."));
document.getElementById("aiCmdAuditStockBtn")?.addEventListener("click", () => sendAiMsg("Ombor va materiallar qoldig'ini tekshir."));
document.getElementById("aiCmdAuditWorkersBtn")?.addEventListener("click", () => sendAiMsg("Brigadalar davomati qanday?"));
document.getElementById("aiCmdAuditDelaysBtn")?.addEventListener("click", () => sendAiMsg("Muddatdan kechikayotgan ishlar bormi?"));

document.getElementById("aiAssistantSendMessageBtn")?.addEventListener("click", () => {
  const i = document.getElementById("aiAssistantChatInputField");
  if(i.value) { sendAiMsg(i.value); i.value = ''; }
});

// NOTE: saveBuyMaterialSubmitBtn handler is defined inside AppState.initGlobalEvents() above
// This is just a safety re-bind to prevent duplication errors.

document.getElementById("securityWipeStateBtn").onclick = () => {
  if(confirm("DIQQAT! Barcha kiritilgan ma'lumotlar o'chib, tizim zavod sozlamalariga (Seed) qaytadi. Rozimisiz?")) {
    localStorage.removeItem(LS_KEY);
    window.location.reload();
  }
};
// ---- New Features: Weather, Gantt, Material Calculator, Currency Converter ----

// Weather widget is already defined (fetchWeather) and will run on load.
function fetchWeather() {
  const container = document.getElementById('weatherWidgetContainer');
  if(!container) return;
  // Mock weather data
  container.innerHTML = `
    <div style="padding:16px; background:#e0f2fe; border-radius:8px; border-left:4px solid #0284c7;">
      <h4 style="color:#0369a1; margin-bottom:5px; font-size:14px;"><i data-lucide="cloud-rain" style="width:16px;"></i> Ob-havo integratsiyasi</h4>
      <p style="font-size:13px; color:#0c4a6e;">Ertaga kuchli yomg'ir kutilmoqda. AI tavsiyasi: <strong>"Monolit Karkas qadash"</strong> ishlari 1 kunga kechiktirilsin.</p>
    </div>
  `;
}

function predictBudgetOverrun() {
  const p = appState.getActiveProject();
  const el = document.getElementById('aiBudgetPrognozText');
  if(!p || !el) return;
  
  const plan = parseFloat(p.budgetPlan) || 0;
  const spent = parseFloat(p.budgetSpent) || 0;
  
  if (plan <= 0) {
    el.innerText = "Loyiha budjet rejasi belgilanmagan. Prognoz uchun budjet kiriting.";
    return;
  }
  
  const stages = p.stages || [];
  const progSum = stages.reduce((acc, s) => acc + (s.progress || 0), 0);
  const progAvg = stages.length ? (progSum / stages.length) / 100 : 0;
  
  // Calculate elapsed days
  const start = new Date(p.startDate);
  const today = new Date();
  const elapsedMs = today - start;
  const daysElapsed = Math.max(1, Math.round(elapsedMs / (1000 * 60 * 60 * 24)));
  const dailyBurn = spent / daysElapsed;
  
  const lang = localStorage.getItem('buildflow_lang') || 'uz';
  
  if (spent >= plan && progAvg < 1.0) {
    // Already exceeded budget
    const exceededAmount = spent - plan;
    const daysAgo = dailyBurn > 0 ? exceededAmount / dailyBurn : 0;
    const roundedDaysAgo = Math.max(1, Math.round(daysAgo));
    
    if (lang === 'ru') {
      el.innerHTML = `⚠️ <strong style="color:var(--danger-text);">Перерасход бюджета!</strong> В современном темпе деньги кончились ${roundedDaysAgo} дней назад!`;
    } else if (lang === 'en') {
      el.innerHTML = `⚠️ <strong style="color:var(--danger-text);">Budget Overrun!</strong> In the current pace, the money ran out ${roundedDaysAgo} days ago!`;
    } else {
      el.innerHTML = `⚠️ <strong style="color:var(--danger-text);">Budjet oshib ketdi!</strong> Joriy xarajat sur'atida mablag'lar ${roundedDaysAgo} kun avval tugagan!`;
    }
    el.parentElement.style.borderLeftColor = 'var(--danger)';
    el.parentElement.style.background = '#fff0f0';
  } else if (progAvg > 0 && spent / progAvg > plan) {
    // Projected overrun
    const projectEAC = spent / progAvg;
    const projectOverrun = projectEAC - plan;
    const daysShort = dailyBurn > 0 ? projectOverrun / dailyBurn : 0;
    const roundedDaysShort = Math.max(1, Math.round(daysShort));
    
    if (lang === 'ru') {
      el.innerHTML = `⚠️ <strong style="color:var(--warning-text);">Риск перерасхода!</strong> В современном темпе деньги кончатся за ${roundedDaysShort} дней до окончания работ.`;
    } else if (lang === 'en') {
      el.innerHTML = `⚠️ <strong style="color:var(--warning-text);">Overrun Risk!</strong> In the current pace, money will run out ${roundedDaysShort} days before completion.`;
    } else {
      el.innerHTML = `⚠️ <strong style="color:var(--warning-text);">Kamomad xavfi!</strong> Joriy sur'atda mablag'lar ish yakunlanishidan ${roundedDaysShort} kun oldin tugab qoladi.`;
    }
    el.parentElement.style.borderLeftColor = 'var(--warning)';
    el.parentElement.style.background = '#fffaf0';
  } else if (spent > 0) {
    if (lang === 'ru') {
      el.innerHTML = `✅ <strong style="color:var(--success-text);">Бюджет в норме.</strong> Расходы соответствуют плану. Прогнозируется завершение без перерасхода.`;
    } else if (lang === 'en') {
      el.innerHTML = `✅ <strong style="color:var(--success-text);">Budget On Track.</strong> Spending matches physical progress. Project completion projected within budget.`;
    } else {
      el.innerHTML = `✅ <strong style="color:var(--success-text);">Budjet me'yorda.</strong> Xarajatlar rejadagidek. Loyihaning kamomadsiz yakunlanishi prognoz qilinmoqda.`;
    }
    el.parentElement.style.borderLeftColor = 'var(--success)';
    el.parentElement.style.background = '#f0fff4';
  } else {
    el.innerText = lang === 'ru' ? "Расходы еще не зафиксированы. Добавьте транзакции для прогноза." : (lang === 'en' ? "No expenses recorded yet. Add transactions to generate forecast." : "Hali xarajatlar yozilmagan. Prognoz uchun xarajat qo'shing.");
  }
}

function checkAnomalies() {
  const p = appState.getActiveProject();
  const el = document.getElementById('aiAnomalyText');
  if(!p || !el) return;
  
  const anomalies = [];
  
  // Brigade anomaly: compare hours per brigade
  const brigades = {};
  (p.workers || []).forEach(w => {
    const b = w.brigade || 'Boshqa';
    if (!brigades[b]) brigades[b] = { hours: 0, count: 0 };
    brigades[b].hours += Number(w.hours || 0);
    brigades[b].count++;
  });
  const brigadeArr = Object.entries(brigades).map(([name, d]) => ({ name, avg: d.count ? d.hours/d.count : 0 }));
  if (brigadeArr.length >= 2) {
    const maxB = brigadeArr.reduce((a,b) => a.avg > b.avg ? a : b);
    const minB = brigadeArr.reduce((a,b) => a.avg < b.avg ? a : b);
    if (maxB.avg > minB.avg * 1.5 && minB.avg > 0) {
      anomalies.push(`⚡ <strong>Brigade anomaliyasi:</strong> "${maxB.name}" "${minB.name}"dan ${(maxB.avg/minB.avg).toFixed(1)}x ko'proq soat yozmoqda. Tekshirish tavsiya etiladi.`);
    }
  }
  
  // Budget vs progress anomaly
  const stages = p.stages || [];
  const done = stages.filter(s => s.status === 'completed').length;
  const prog = stages.length ? done/stages.length : 0;
  const spentR = p.budgetPlan > 0 ? p.budgetSpent/p.budgetPlan : 0;
  if (spentR > prog + 0.2 && spentR > 0.1) {
    anomalies.push(`💰 <strong>Budjet anomaliyasi:</strong> Sarflangan (${Math.round(spentR*100)}%) bajarilgan ishdan (${Math.round(prog*100)}%) ${Math.round((spentR-prog)*100)}% ga oldinda. Overspending xavfi bor!`);
  }
  
  // Low materials
  const lowMats = (p.materials || []).filter(m => m.needed > 0 && m.bought/m.needed < 0.15);
  if (lowMats.length > 0) {
    anomalies.push(`📦 <strong>Kritik materiallar:</strong> ${lowMats.map(m=>m.name).join(', ')} — omborda 15% dan kam qoldi!`);
  }
  
  // Absent workers
  const absent = (p.workers||[]).filter(w=>!w.present).length;
  if (absent > 0 && p.workers.length > 0 && absent/p.workers.length > 0.3) {
    anomalies.push(`👷 <strong>Davomat muammosi:</strong> Bugun ishchilardann ${Math.round(absent/p.workers.length*100)}% (${absent} kishi) kelmadi!`);
  }
  
  if (anomalies.length === 0) {
    el.innerHTML = '✅ Hozircha anomaliyalar aniqlanmadi. Barcha ko\'rsatkichlar me\'yorda.';
  } else {
    el.innerHTML = '<ul style="margin:0;padding-left:16px;">' + anomalies.map(a=>`<li style="margin-bottom:6px;">${a}</li>`).join('') + '</ul>';
  }
  
  // Trigger push alerts
  NotifySystem.checkProjectAlerts(p);
}

window.generateAiGantt = () => {
  const p = appState.getActiveProject();
  if(!p) return;
  const duration = prompt("Loyiha umumiy davomiyligini kiriting (kunlarda):", "120");
  if (!duration) return;
  const days = parseInt(duration) || 120;
  
  const stageNames = [
    "Yer ishlari va Kotlovan",
    "Poydevor quyish (Fundament)",
    "Monolit Karkas va Devorlar",
    "Tom yopish va Izolyatsiya",
    "Ichki Muhandislik va Pardozlash"
  ];
  
  const percentages = [0.15, 0.20, 0.30, 0.15, 0.20]; // duration splits
  
  let currentDate = new Date(p.startDate || new Date().toISOString().split('T')[0]);
  
  const newStages = [];
  stageNames.forEach((name, idx) => {
    const stageDays = Math.round(days * percentages[idx]);
    const startStr = currentDate.toISOString().split('T')[0];
    
    currentDate.setDate(currentDate.getDate() + stageDays);
    const endStr = currentDate.toISOString().split('T')[0];
    
    newStages.push({
      name: name,
      status: idx === 0 ? "completed" : idx === 1 ? "active" : "pending",
      progress: idx === 0 ? 100 : idx === 1 ? 40 : 0,
      startDate: startStr,
      endDate: endStr
    });
  });
  
  p.stages = newStages;
  p.endDate = currentDate.toISOString().split('T')[0];
  
  appState.saveState();
  appState.reRenderAll();
  appState.logAction("AI orqali kalendar reja generatsiya qilindi.");
  alert("AI kalendar reja muvaffaqiyatli yaratildi va Gantt diagrammasi yangilandi!");
};

// Render Gantt chart for construction stages
function renderGantt() {
  const p = appState.getActiveProject();
  if (!p || !p.stages?.length) return;

  const canvas = document.getElementById('stagesGanttContainer');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const labels = p.stages.map(s => s.name);
  const data = p.stages.map(s => s.progress || 0);

  if (window.stagesGantt) window.stagesGantt.destroy();
  window.stagesGantt = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        label: 'Progress %',
        data,
        backgroundColor: 'rgba(0, 113, 227, 0.75)',
        borderColor: 'rgba(0, 113, 227, 1)',
        borderWidth: 1,
        borderRadius: 6
      }]
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        x: {
          min: 0,
          max: 100,
          ticks: {
            stepSize: 20
          },
          grid: {
            color: '#e5e5ea'
          }
        },
        y: {
          grid: {
            display: false
          }
        }
      },
      plugins: {
        legend: { display: false }
      }
    }
  });
}

// Populate material calculator modal with current project materials
function populateCalcMaterials() {
  const select = document.getElementById('calcMatSelect');
  if (!select) return;
  select.innerHTML = '';
  const p = appState.getActiveProject();
  if (!p || !p.materials) return;
  p.materials.forEach(m => {
    const opt = document.createElement('option');
    opt.value = m.id;
    opt.textContent = `${m.name} (${m.unit})`;
    select.appendChild(opt);
  });
}

// Open material calculator modal (button with id "openCalcMaterialBtn" should exist in UI)
document.getElementById('openCalcMaterialBtn')?.addEventListener('click', () => {
  populateCalcMaterials();
  openModal('modalCalcMaterial');
});

// Material calculator logic (button id "calcMaterialBtn")
function calcMaterial() {
  const p = appState.getActiveProject();
  if (!p) return alert('Loyiqa topilmadi');
  const matId = parseInt(document.getElementById('calcMatSelect').value);
  const qty = parseFloat(document.getElementById('calcQty').value);
  const price = parseFloat(document.getElementById('calcPrice').value);
  if (!qty || !price) return alert('Hajm va narxni kiriting!');

  const mat = p.materials.find(m => m.id === matId);
  const total = qty * price;
  document.getElementById('calcResult').textContent =
    `${mat ? mat.name : 'Material'}: ${qty} ${mat?.unit || ''} × ${price.toLocaleString('uz-UZ')} = ${total.toLocaleString('uz-UZ')} UZS`;
}

document.getElementById('calcMaterialBtn')?.addEventListener('click', calcMaterial);

// Currency converter (static rates, optionally updated via live API)
const rates = {
  USD: { UZS: 12600, EUR: 0.94 },
  EUR: { UZS: 13500, USD: 1.06 },
  UZS: { USD: 1 / 12600, EUR: 1 / 13500 }
};

function convertCurrency() {
  const amount = parseFloat(document.getElementById('convAmt').value);
  const from = document.getElementById('convFrom').value;
  const to = document.getElementById('convTo').value;
  if (isNaN(amount) || amount <= 0) {
    document.getElementById('convResult').textContent = 'Miqdorni to‘g‘ri kiriting.';
    return;
  }
  const inUzs = amount * (rates[from]?.UZS ?? 1);
  const converted = inUzs * (rates.UZS?.[to] ?? 1);
  const formatter = new Intl.NumberFormat('uz-UZ', {
    style: 'currency',
    currency: to,
    maximumFractionDigits: to === 'UZS' ? 0 : 2
  });
  document.getElementById('convResult').textContent = formatter.format(converted);
}

document.getElementById('convertCurrencyBtn')?.addEventListener('click', convertCurrency);

// Fetch live exchange rates (optional, runs on load)
async function fetchLiveRates() {
  try {
    const resp = await fetch('https://api.exchangerate.host/latest?base=USD&symbols=UZS,EUR');
    const data = await resp.json();
    if (data && data.rates) {
      rates.USD.UZS = data.rates.UZS;
      rates.USD.EUR = data.rates.EUR;
      rates.EUR.UZS = data.rates.UZS / data.rates.EUR;
      rates.EUR.USD = 1 / data.rates.EUR;
      rates.UZS.USD = 1 / data.rates.UZS;
      rates.UZS.EUR = data.rates.EUR / data.rates.UZS;
    }
  } catch (e) {
    console.warn('Valyuta kurslari yangilanmadi, standart kurslar ishlatiladi.', e);
  }
}

// QR Scanner Logic
let html5QrcodeScanner;
document.getElementById('startQrScannerBtn')?.addEventListener('click', () => {
  if (typeof Html5QrcodeScanner === 'undefined') {
    return alert('QR Skaner kutubxonasi yuklanmadi.');
  }
  
  if (!html5QrcodeScanner) {
    html5QrcodeScanner = new Html5QrcodeScanner(
      "qr-reader", { fps: 10, qrbox: 250 }, false);
      
    html5QrcodeScanner.render((decodedText) => {
      // Success callback
      document.getElementById('qr-status').innerText = `O'qildi: ${decodedText}`;
      
      if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition((pos) => {
          const lat = pos.coords.latitude;
          const lon = pos.coords.longitude;
          alert(`Ishchi qayd etildi!\nMa'lumot: ${decodedText}\nGPS: ${lat.toFixed(4)}, ${lon.toFixed(4)}\nVaqt: ${new Date().toLocaleTimeString()}`);
          appState.logAction(`QR Skaner orqali ishchi qayd etildi. GPS: ${lat.toFixed(4)}, ${lon.toFixed(4)}`);
          
          html5QrcodeScanner.clear();
          closeModal('modalQrScanner');
        });
      } else {
        alert(`Ishchi qayd etildi!\nMa'lumot: ${decodedText}\nGPS yo'q`);
        html5QrcodeScanner.clear();
        closeModal('modalQrScanner');
      }
    }, (error) => {
      // ignore
    });
  }
});

// Block 1 Simulated Functions
window.paymeMassPayment = () => {
  const p = appState.getActiveProject();
  if(!p) return;
  if(confirm("Barcha hisoblangan maoshlarni Payme/Click orqali ishchilar kartasiga o'tkazishni tasdiqlaysizmi?")) {
    const totalToPay = p.payroll.reduce((sum, item) => sum + (item.type === 'Salary' ? item.amount : 0), 0);
    if (totalToPay > 0) {
      const d = new Date().toISOString().split('T')[0];
      p.transactions.unshift({
        date: d,
        category: "Salaries",
        type: "expense",
        amount: totalToPay,
        desc: "Ommaviy ish haqi to'lovi (Payme)",
        agent: "Tizim ishchilari"
      });
      p.budgetSpent += totalToPay;
      appState.saveState();
      appState.reRenderAll();
      appState.logAction(`Payme orqali $${totalToPay} oylik to'landi`);
      alert(`Tranzaksiya muvaffaqiyatli! $${totalToPay} pul o'tkazildi.`);
    } else {
      alert("Hozircha to'lanishi kerak bo'lgan maoshlar yo'q.");
    }
  }
};

window.simulateAiTender = async () => {
  const apiKey = localStorage.getItem('buildflow_claude_key');
  if (!apiKey) {
    alert("AI Tender ishlashi uchun Claude API kalitini kiritishingiz kerak (AI Konsultant bo'limidan).");
    return;
  }
  
  const suppliers = appState.data.suppliers || [];
  if (suppliers.length < 2) {
    alert("Tahlil qilish uchun kamida 2 ta ta'minotchi bazada bo'lishi kerak.");
    return;
  }
  
  const supplierData = suppliers.map(s => `${s.name} (Materiallar: ${s.materials}, Reyting: ${s.rating}/5)`).join('; ');
  
  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerously-allow-browser': 'true',
        'content-type': 'application/json'
      },
      body: JSON.stringify({
        model: "claude-3-5-haiku-20241022",
        max_tokens: 300,
        system: "Sen aqlli ta'minot bo'yicha tahlilchisan. Eng yaxshi ta'minotchini tanlab ber.",
        messages: [{ role: "user", content: `Quyidagi ta'minotchilar orasidan eng ishonchlisi va arzonini tavsiya qil: ${supplierData}` }]
      })
    });
    const data = await response.json();
    alert("🤖 AI Tender Natijasi:\n\n" + data.content[0].text);
  } catch(e) {
    alert("AI Xatolik: " + e.message);
  }
};

window.simulateEContractSms = () => {
  const p = appState.getActiveProject();
  if(!p) return;
  const code = prompt("Hujjatni tasdiqlash uchun telefoningizga kelgan 4 xonali SMS kodni kiriting (Ixtiyoriy raqam):");
  if(code && code.length >= 4) {
    const docName = "E-Shartnoma_" + Math.floor(Math.random()*1000) + ".pdf";
    p.documents.unshift({
      name: docName,
      type: "pdf",
      size: "1.2 MB",
      date: new Date().toISOString().split('T')[0],
      uploader: "Tasdiqlangan (E-Imzo)",
      status: "signed"
    });
    appState.saveState();
    appState.reRenderAll();
    appState.logAction("E-Shartnoma SMS orqali imzolandi va saqlandi");
    alert("Shartnoma elektron raqamli imzo (SMS) orqali tasdiqlandi va Omborda saqlandi!");
  }
};

window.simulateBankImport = () => {
  const p = appState.getActiveProject();
  if(!p) return;
  if(confirm("Tijorat banki API si orqali oxirgi 3 kunlik aylanmani import qilamizmi?")) {
    const importSum = 15000000;
    p.transactions.unshift({
      date: new Date().toISOString().split('T')[0],
      category: "Materials",
      type: "expense",
      amount: importSum,
      desc: "Bankdan avto-import (Materiallar uchun)",
      agent: "Qurilish mollari MCHJ"
    });
    p.budgetSpent += importSum;
    appState.saveState();
    appState.logAction("Bankdan 15 mln so'mlik tranzaksiya import qilindi");
    appState.reRenderAll();
    alert("Bankdan ma'lumotlar import qilindi!");
  }
};

// draw3DBuilding draws an isometric stack of building floors representing construction progress.
function draw3DBuilding(canvasId, progress) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  
  // Set dimensions
  const width = canvas.width;
  const height = canvas.height;
  ctx.clearRect(0, 0, width, height);
  
  const totalFloors = 5;
  const floorHeight = 18;
  const floorWidth = 140;
  
  const centerX = width / 2;
  const centerY = height - 30;
  
  for (let i = 0; i < totalFloors; i++) {
    const floorProgress = (i + 1) / totalFloors;
    const previousProgress = i / totalFloors;
    
    let colorSideL = '#cbd5e1';
    let colorSideR = '#94a3b8';
    let colorTop = '#e2e8f0';
    let colorBorder = '#64748b';
    
    if (progress >= floorProgress) {
      // Completed (green)
      colorSideL = '#22c55e';
      colorSideR = '#16a34a';
      colorTop = '#4ade80';
      colorBorder = '#15803d';
    } else if (progress > previousProgress) {
      // In Progress (orange)
      colorSideL = '#f97316';
      colorSideR = '#ea580c';
      colorTop = '#fb923c';
      colorBorder = '#c2410c';
    } else {
      // Pending (gray glassmorphism mock)
      colorSideL = 'rgba(203, 213, 225, 0.2)';
      colorSideR = 'rgba(148, 163, 184, 0.2)';
      colorTop = 'rgba(226, 232, 240, 0.15)';
      colorBorder = 'rgba(100, 116, 139, 0.3)';
    }
    
    const h = i * (floorHeight + 2);
    const cx = centerX;
    const cy = centerY - h;
    
    // Draw left side wall
    ctx.fillStyle = colorSideL;
    ctx.strokeStyle = colorBorder;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx - floorWidth / 2, cy - floorHeight / 2);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx, cy + floorHeight);
    ctx.lineTo(cx - floorWidth / 2, cy + floorHeight - floorHeight / 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    
    // Draw right side wall
    ctx.fillStyle = colorSideR;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + floorWidth / 2, cy - floorHeight / 2);
    ctx.lineTo(cx + floorWidth / 2, cy + floorHeight - floorHeight / 2);
    ctx.lineTo(cx, cy + floorHeight);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    
    // Draw top floor plate
    ctx.fillStyle = colorTop;
    ctx.beginPath();
    ctx.moveTo(cx, cy - floorHeight);
    ctx.lineTo(cx + floorWidth / 2, cy - floorHeight / 2);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx - floorWidth / 2, cy - floorHeight / 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}

// updateRiskScoring updates the dynamic risk score radial widget
function updateRiskScoring(proj) {
  const scoreContainer = document.getElementById('view-dashboard');
  if (!scoreContainer) return;
  
  let score = 0;
  const delayedTasks = (proj.tasks || []).filter(t => t.status === 'delayed').length;
  score += Math.min(40, delayedTasks * 15);
  
  const plan = parseFloat(proj.budgetPlan) || 0;
  const spent = parseFloat(proj.budgetSpent) || 0;
  if (plan > 0) {
    const spentRatio = spent / plan;
    const stages = proj.stages || [];
    const progSum = stages.reduce((acc, s) => acc + (s.progress || 0), 0);
    const progAvg = stages.length ? (progSum / stages.length) / 100 : 0;
    
    if (spentRatio > progAvg + 0.05) {
      score += Math.min(40, Math.round((spentRatio - progAvg) * 100));
    }
  }
  
  const workers = proj.workers || [];
  const presentCount = workers.filter(w => w.present).length;
  const attendanceRate = workers.length ? (presentCount / workers.length) : 1.0;
  if (attendanceRate < 0.8) {
    score += 20;
  }
  
  score = Math.min(100, Math.max(0, score));
  
  const radialNode = document.querySelector('div[style*="conic-gradient"]');
  if (radialNode) {
    let color = '#10b981';
    let riskLabel = "Past Xavf";
    let riskDesc = "Obyekt belgilangan muddat va budjet doirasida ketmoqda. Hozircha hech qanday kritik kechikish aniqlanmadi.";
    
    if (score > 60) {
      color = '#ff3b30'; // red
      riskLabel = "Yuqori Xavf";
      riskDesc = "Diqqat! Loyihada kritik kechikishlar va katta byudjet ortiqcha sarfi kuzatilmoqda.";
    } else if (score > 30) {
      color = '#ff9500'; // orange
      riskLabel = "O'rtacha Xavf";
      riskDesc = "Loyiha holati barqaror, ammo ba'zi kechikayotgan vazifalar yoki kichik byudjet og'ishlari mavjud.";
    }
    
    radialNode.style.background = `conic-gradient(${color} 0% ${score}%, var(--bg-app) ${score}% 100%)`;
    
    const scoreValText = radialNode.querySelector('span[style*="font-size:24px"]');
    if (scoreValText) scoreValText.textContent = String(score);
    
    const riskTitleNode = radialNode.parentElement.querySelector('h4');
    if (riskTitleNode) riskTitleNode.textContent = riskLabel;
    
    const riskDescNode = radialNode.parentElement.querySelector('p');
    if (riskDescNode) riskDescNode.textContent = riskDesc;
  }
}

// Leaflet Map instance
let mapInstance = null;

function initLeafletMap() {
  const mapEl = document.getElementById('projectsMap');
  if (!mapEl || mapEl.offsetParent === null) return; // Only init if visible
  
  if (!mapInstance) {
    // Default to Tashkent coordinates
    mapInstance = L.map('projectsMap').setView([41.2995, 69.2401], 11);
    L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; OpenStreetMap contributors'
    }).addTo(mapInstance);
  }
  
  // Clear existing markers
  mapInstance.eachLayer((layer) => {
    if (layer instanceof L.Marker) {
      mapInstance.removeLayer(layer);
    }
  });

  // Add markers for all projects
  const projects = appState.data.projects || [];
  projects.forEach((p, i) => {
    // Use stable coordinates from project data, fallback to slight offset around Tashkent
    const lat = p.lat || (41.2995 + (i * 0.02));
    const lng = p.lng || (69.2401 + (i * 0.02));
    const ratio = p.budgetPlan > 0 ? p.budgetSpent / p.budgetPlan : 0;
    const color = ratio > 0.9 ? '#ff3b30' : ratio > 0.6 ? '#ff9500' : '#34c759';
    const isActive = p.id === appState.data.activeProjectId;
    
    const circleIcon = L.divIcon({
      className: 'custom-div-icon',
      html: `<div style='background-color:${color}; width:${isActive ? 20 : 14}px; height:${isActive ? 20 : 14}px; border-radius:50%; border:${isActive ? 3 : 2}px solid white; box-shadow:0 2px 8px rgba(0,0,0,0.4);'></div>`,
      iconSize: [isActive ? 20 : 14, isActive ? 20 : 14],
      iconAnchor: [isActive ? 10 : 7, isActive ? 10 : 7]
    });
    
    const stageInfo = p.stages && p.stages.length > 0 ? p.stages.find(s => s.status === 'active')?.name || p.stages[0].name : 'N/A';
    L.marker([lat, lng], {icon: circleIcon}).addTo(mapInstance)
      .bindPopup(`<b>${p.name}</b><br><small>${p.address}</small><br>Bosqich: ${stageInfo}<br>Budjet: ${Math.round(ratio*100)}% sarflandi`);
  });
}

// Voice Command System
function initVoiceCommands() {
  const btn = document.getElementById('voiceCommandBtn');
  if (!btn) return;
  
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    btn.style.display = 'none';
    return;
  }
  
  const recognition = new SpeechRecognition();
  recognition.lang = 'uz-UZ';
  recognition.interimResults = false;
  
  btn.addEventListener('click', () => {
    btn.style.background = 'var(--danger)';
    btn.style.color = '#fff';
    recognition.start();
  });
  
  recognition.addEventListener('result', (e) => {
    const text = e.results[0][0].transcript.toLowerCase();
    console.log("Voice Command: ", text);
    btn.style.background = '';
    btn.style.color = 'var(--primary)';
    
    if (text.includes("loyiha") || text.includes("obyekt")) {
      appState.router.navigateTo('projects');
    } else if (text.includes("ishchi") || text.includes("tabel")) {
      appState.router.navigateTo('workers');
    } else if (text.includes("oylik") || text.includes("maosh")) {
      appState.router.navigateTo('payroll');
    } else if (text.includes("budjet") || text.includes("moliya")) {
      appState.router.navigateTo('budget');
    } else if (text.includes("material") || text.includes("ombor")) {
      appState.router.navigateTo('materials');
    } else if (text.includes("xarita") || text.includes("karta")) {
      appState.router.navigateTo('projects');
    } else if (text.includes("dashboard") || text.includes("asosiy")) {
      appState.router.navigateTo('dashboard');
    } else {
      alert("Ovozli buyruq qabul qilindi: " + text + "\n(Tan olinmadi. Mavjud: loyiha, ishchi, maosh, budjet, material, dashboard)");
    }
  });
  
  recognition.addEventListener('end', () => {
    btn.style.background = '';
    btn.style.color = 'var(--primary)';
  });
}

// Initialize components after page load
window.addEventListener('load', () => {
  // Auth init
  initAuth();
  
  renderGantt();
  fetchLiveRates();
  
  // Init push notifications
  NotifySystem.init();
  
  // Init maps & voice
  initVoiceCommands();
  setTimeout(initLeafletMap, 500);

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('service-worker.js')
      .then(reg => console.log('Service Worker registered', reg))
      .catch(err => console.error('Service Worker registration failed', err));
  }
  
  // Open the Welcome Tutorial modal automatically on first visit
  if (!localStorage.getItem('buildflow_tutorial_seen')) {
    setTimeout(() => {
      openModal('modalWelcomeTutorial');
      localStorage.setItem('buildflow_tutorial_seen', 'true');
    }, 800);
  }
  
  // Set today's date string in workers tab
  const dateEl = document.getElementById('workersTodayDateString');
  if (dateEl) {
    const now = new Date();
    dateEl.textContent = `${String(now.getDate()).padStart(2,'0')}.${String(now.getMonth()+1).padStart(2,'0')}.${now.getFullYear()}`;
  }
  
  // Restore lang
  const savedLang = localStorage.getItem('buildflow_lang') || 'uz';
  const langSel = document.getElementById('appLangSelect');
  if (langSel) langSel.value = savedLang;
  
  // Restore dark mode icon
  const isDark = document.body.classList.contains('dark-mode');
  const darkBtn = document.getElementById('darkModeToggleBtn');
  if (darkBtn && isDark) {
    const icon = darkBtn.querySelector('i');
    if (icon) { icon.setAttribute('data-lucide', 'sun'); lucide.createIcons(); }
  }
});

// Global Role Selector (for view-admin auto-render)
document.addEventListener('DOMContentLoaded', () => {
  // Bind admin panel nav
  const adminNavEl = document.querySelector('[data-view="admin"]');
  if (adminNavEl) {
    adminNavEl.addEventListener('click', () => {
      renderAdminPanel();
    });
  }
  
  // Bind globalRoleSelector
  const grs = document.getElementById('globalRoleSelector');
  if (grs) {
    grs.addEventListener('change', (e) => {
      const session = JSON.parse(localStorage.getItem('buildflow_session') || 'null');
      if (session) {
        session.role = e.target.value;
        localStorage.setItem('buildflow_session', JSON.stringify(session));
        applySession(session);
      }
    });
  }
});

