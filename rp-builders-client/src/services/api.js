import axios from 'axios';

const getBaseURL = () => {
  if (import.meta.env.VITE_API_URL) {
    return import.meta.env.VITE_API_URL;
  }
  if (typeof window !== 'undefined' && (window.location.protocol === 'file:' || window.electronAPI)) {
    return 'http://127.0.0.1:5000/api';
  }
  return '/api';
};

const api = axios.create({
  baseURL: getBaseURL(),
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
});

// Add JWT token to every request
api.interceptors.request.use(config => {
  const token = localStorage.getItem('rp_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Handle 401 globally without flickering / reload loops
api.interceptors.response.use(
  res => res,
  err => {
    if (err.response?.status === 401) {
      const isAuthFlow = err.config?.url?.includes('/auth/login') || err.config?.url?.includes('/auth/2fa/verify-login');
      if (!isAuthFlow) {
        localStorage.removeItem('rp_token');
        localStorage.removeItem('rp_user');
        if (typeof window !== 'undefined' && !window.location.pathname.includes('/login')) {
          window.location.href = '/login';
        }
      }
    }
    return Promise.reject(err);
  }
);

export default api;

// ─── Auth & 2FA ───────────────────────────────────────
export const authAPI = {
  setupStatus:        ()     => api.get('/auth/setup-status'),
  setup:              (data) => api.post('/auth/setup', data),
  login:              (data) => api.post('/auth/login', data),
  verify2faLogin:     (data) => api.post('/auth/2fa/verify-login', data),
  logout:             ()     => api.post('/auth/logout'),
  me:                 ()     => api.get('/auth/me'),
  changePassword:     (data) => api.put('/auth/change-password', data),
  get2faStatus:       ()     => api.get('/auth/2fa/status'),
  setup2fa:           ()     => api.post('/auth/2fa/setup'),
  enable2fa:          (data) => api.post('/auth/2fa/enable', data),
  disable2fa:         (data) => api.post('/auth/2fa/disable', data),
  regenerateRecovery: (data) => api.post('/auth/2fa/regenerate-recovery', data),
};

// ─── Projects ──────────────────────────────────────────
export const projectsAPI = {
  getAll:      (params) => api.get('/projects', { params }),
  create:      (data)   => api.post('/projects', data),
  getById:     (id)     => api.get(`/projects/${id}`),
  update:      (id, d)  => api.put(`/projects/${id}`, d),
  delete:      (id, force) => api.delete(`/projects/${id}${force ? '?force=true' : ''}`),
  getSummary:  (id)     => api.get(`/projects/${id}/summary`),
  getExpenses: (id, p)  => api.get(`/projects/${id}/expenses`, { params: p }),
  getLedger:   (id, p)  => api.get(`/projects/${id}/ledger`, { params: p }),
};

// ─── Parties ───────────────────────────────────────────
export const partiesAPI = {
  getAll:     (params) => api.get('/parties', { params }),
  create:     (data)   => api.post('/parties', data),
  getById:    (id)     => api.get(`/parties/${id}`),
  update:     (id, d)  => api.put(`/parties/${id}`, d),
  getLedger:  (id, p)  => api.get(`/parties/${id}/ledger`, { params: p }),
  getBalance: (id)     => api.get(`/parties/${id}/balance`),
};

// ─── Categories ────────────────────────────────────────
export const categoriesAPI = {
  getAll:  (params) => api.get('/categories', { params }),
  getFlat: (params) => api.get('/categories/flat', { params }),
};

// ─── Vouchers ──────────────────────────────────────────
export const vouchersAPI = {
  getAll:     (params) => api.get('/vouchers', { params }),
  create:     (data)   => api.post('/vouchers', data),
  createBulk: (data)   => api.post('/vouchers/bulk', data),
  getById:    (id)     => api.get(`/vouchers/${id}`),
  update:     (id, d)  => api.put(`/vouchers/${id}`, d),
  delete:     (id)     => api.delete(`/vouchers/${id}`),
  approve:    (id)     => api.put(`/vouchers/${id}/approve`),
  cancel:     (id)     => api.put(`/vouchers/${id}/cancel`),
  daybook:    (params) => api.get('/vouchers/daybook', { params }),
};

// ─── Funds ─────────────────────────────────────────────
export const fundsAPI = {
  getSources:    (params) => api.get('/funds/sources', { params }),
  createSource:  (data)   => api.post('/funds/sources', data),
  getReceipts:   (params) => api.get('/funds/receipts', { params }),
  createReceipt: (data)   => api.post('/funds/receipts', data),
  getSummary:    ()       => api.get('/funds/summary'),
};

// ─── Thekedar ──────────────────────────────────────────
export const thekedarAPI = {
  getWorkOrders:    (params) => api.get('/thekedar/work-orders', { params }),
  createWorkOrder:  (data)   => api.post('/thekedar/work-orders', data),
  getWorkOrder:     (id)     => api.get(`/thekedar/work-orders/${id}`),
  updateWorkOrder:  (id, d)  => api.put(`/thekedar/work-orders/${id}`, d),
  createPayment:    (id, d)  => api.post(`/thekedar/work-orders/${id}/payments`, d),
  getPayments:      (id)     => api.get(`/thekedar/work-orders/${id}/payments`),
  getStatement:     (params) => api.get('/thekedar/statement', { params }),
};

// ─── Materials ─────────────────────────────────────────
export const materialsAPI = {
  getAll:      (params) => api.get('/materials', { params }),
  create:      (data)   => api.post('/materials', data),
  getPurchases:(params) => api.get('/materials/purchases', { params }),
  addPurchase: (data)   => api.post('/materials/purchases', data),
  addUsage:    (data)   => api.post('/materials/usage', data),
  getStock:    (params) => api.get('/materials/stock', { params }),
  getProjectStock: (id) => api.get(`/materials/stock/${id}`),
};

// ─── Employees & Labour ────────────────────────────────
export const employeesAPI = {
  getAll:           (params) => api.get('/employees', { params }),
  create:           (data)   => api.post('/employees', data),
  getById:          (id)     => api.get(`/employees/${id}`),
  update:           (id, d)  => api.put(`/employees/${id}`, d),
  addLabour:        (data)   => api.post('/employees/labour-attendance', data),
  getLabour:        (params) => api.get('/employees/labour-attendance', { params }),
  paySalary:        (data)   => api.post('/employees/salary-payments', data),
  getSalaryHistory: (params) => api.get('/employees/salary-payments', { params }),
};

// ─── Equipment ─────────────────────────────────────────
export const equipmentAPI = {
  getAll:        (params) => api.get('/equipment', { params }),
  create:        (data)   => api.post('/equipment', data),
  update:        (id, d)  => api.put(`/equipment/${id}`, d),
  logUsage:      (data)   => api.post('/equipment/usage', data),
  getUsage:      (params) => api.get('/equipment/usage', { params }),
  logMaintenance:(data)   => api.post('/equipment/maintenance', data),
  getMaintenance:(id)     => api.get(`/equipment/maintenance/${id}`),
};

// ─── Reports ───────────────────────────────────────────
export const reportsAPI = {
  daybook:        (params) => api.get('/reports/daybook', { params }),
  journal:        (params) => api.get('/reports/journal', { params }),
  partyLedger:    (id, p)  => api.get(`/reports/ledger/party/${id}`, { params: p }),
  projectLedger:  (id)     => api.get(`/reports/ledger/project/${id}`),
  expenseSummary: (params) => api.get('/reports/expense-summary', { params }),
  trialBalance:   (params) => api.get('/reports/trial-balance', { params }),
  profitLoss:     (params) => api.get('/reports/profit-loss', { params }),
  fundFlow:       (params) => api.get('/reports/fund-flow', { params }),
  taxSummary:     (params) => api.get('/reports/tax-summary', { params }),
};

// ─── Client Running Bills / IPC (PPA 2063 / NFRS 15) ───
export const billingAPI = {
  getIpcs:    (params) => api.get('/billing/ipcs', { params }),
  createIpc:  (data)   => api.post('/billing/ipcs', data),
  receiveIpc: (id, d)  => api.put(`/billing/ipcs/${id}/receive`, d),
  deleteIpc:  (id)     => api.delete(`/billing/ipcs/${id}`),
};

// ─── Dashboard ─────────────────────────────────────────
export const dashboardAPI = {
  getStats:         () => api.get('/dashboard/stats'),
  getMonthlyExpenses:() => api.get('/dashboard/monthly-expenses'),
  getCategoryBreakdown:() => api.get('/dashboard/category-breakdown'),
  getProjectOverview:() => api.get('/dashboard/project-overview'),
  getRecentVouchers: () => api.get('/dashboard/recent-vouchers'),
};

// ─── Accounts ──────────────────────────────────────────
export const accountsAPI = {
  getAll:  () => api.get('/accounts'),
  create:  (data)  => api.post('/accounts', data),
  update:  (id, d) => api.put(`/accounts/${id}`, d),
};

// ─── Users ─────────────────────────────────────────────
export const usersAPI = {
  getAll:       () => api.get('/users'),
  getRoles:     () => api.get('/users/roles'),
  create:       (data)  => api.post('/users', data),
  update:       (id, d) => api.put(`/users/${id}`, d),
  toggleActive: (id)    => api.put(`/users/${id}/toggle-active`),
};

// ─── Settings ──────────────────────────────────────────
export const settingsAPI = {
  getCompany:    () => api.get('/settings/company'),
  updateCompany: (data) => api.put('/settings/company', data),
  getFiscalYear: () => api.get('/settings/fiscal-year'),
  getBackups:    () => api.get('/settings/backups'),
  createBackup:  () => api.post('/settings/backups/create'),
  restoreBackup: (data) => api.post('/settings/backups/restore', data),
  getVersion:    () => api.get('/settings/version'),
  checkUpdate:   () => api.post('/settings/check-update'),
  applyPatch:    (data) => api.post('/settings/apply-patch', data),
};

// ─── Website CMS ───────────────────────────────────────
export const cmsAPI = {
  // Public
  getPublic:      () => api.get('/cms/public'),
  submitInquiry:  (data) => api.post('/cms/inquiries', data),

  // Admin
  getOverview:    () => api.get('/cms/admin/overview'),
  getSettings:    () => api.get('/cms/admin/settings'),
  updateSettings: (data) => api.put('/cms/admin/settings', data),
  getErpProjects: () => api.get('/cms/admin/erp-projects'),
  uploadImage:    (file) => {
    const fd = new FormData();
    fd.append('image', file);
    return api.post('/cms/admin/upload', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
  },

  // Services
  getServices:    () => api.get('/cms/admin/services'),
  createService:  (d) => api.post('/cms/admin/services', d),
  updateService:  (id, d) => api.put(`/cms/admin/services/${id}`, d),
  deleteService:  (id) => api.delete(`/cms/admin/services/${id}`),

  // Portfolio Projects
  getProjects:    () => api.get('/cms/admin/projects'),
  createProject:  (d) => api.post('/cms/admin/projects', d),
  updateProject:  (id, d) => api.put(`/cms/admin/projects/${id}`, d),
  deleteProject:  (id) => api.delete(`/cms/admin/projects/${id}`),

  // Equipment
  getEquipment:    () => api.get('/cms/admin/equipment'),
  createEquipment: (d) => api.post('/cms/admin/equipment', d),
  updateEquipment: (id, d) => api.put(`/cms/admin/equipment/${id}`, d),
  deleteEquipment: (id) => api.delete(`/cms/admin/equipment/${id}`),

  // Team
  getTeam:    () => api.get('/cms/admin/team'),
  createTeam: (d) => api.post('/cms/admin/team', d),
  updateTeam: (id, d) => api.put(`/cms/admin/team/${id}`, d),
  deleteTeam: (id) => api.delete(`/cms/admin/team/${id}`),

  // Testimonials
  getTestimonials:    () => api.get('/cms/admin/testimonials'),
  createTestimonial:  (d) => api.post('/cms/admin/testimonials', d),
  updateTestimonial:  (id, d) => api.put(`/cms/admin/testimonials/${id}`, d),
  deleteTestimonial:  (id) => api.delete(`/cms/admin/testimonials/${id}`),

  // Notices
  getNotices:    () => api.get('/cms/admin/notices'),
  createNotice:  (d) => api.post('/cms/admin/notices', d),
  updateNotice:  (id, d) => api.put(`/cms/admin/notices/${id}`, d),
  deleteNotice:  (id) => api.delete(`/cms/admin/notices/${id}`),

  // Inquiries Inbox
  getInquiries:    () => api.get('/cms/admin/inquiries'),
  updateInquiry:   (id, d) => api.put(`/cms/admin/inquiries/${id}`, d),
  deleteInquiry:   (id) => api.delete(`/cms/admin/inquiries/${id}`),
};

