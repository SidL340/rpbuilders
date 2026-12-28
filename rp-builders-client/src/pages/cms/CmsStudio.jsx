import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  LayoutGrid, Palette, Image, Info, Wrench, FolderKanban, Truck, Users,
  MessageSquare, Megaphone, Quote, Globe, ArrowLeftRight, Plus, Trash2,
  Save, Upload, Eye, EyeOff, ArrowUp, ArrowDown, RefreshCw, ExternalLink, X, Menu
} from 'lucide-react';
import toast from 'react-hot-toast';
import { cmsAPI } from '../../services/api';
import { useCompany } from '../../contexts/CompanyContext';

const TABS = [
  { id: 'overview', label: 'Overview & Sections', icon: LayoutGrid, group: 'STUDIO' },
  { id: 'brand', label: 'Brand, Contact & SEO', icon: Palette, group: 'STUDIO' },
  { id: 'hero', label: 'Hero Banner & KPIs', icon: Image, group: 'STUDIO' },
  { id: 'about', label: 'About & Pillars', icon: Info, group: 'CONTENT' },
  { id: 'services', label: 'Services (6+)', icon: Wrench, group: 'CONTENT' },
  { id: 'projects', label: 'Projects Portfolio', icon: FolderKanban, group: 'CONTENT' },
  { id: 'equipment', label: 'Heavy Fleet', icon: Truck, group: 'CONTENT' },
  { id: 'team', label: 'Team Members', icon: Users, group: 'CONTENT' },
  { id: 'testimonials', label: 'Testimonials', icon: Quote, group: 'CONTENT' },
  { id: 'notices', label: 'Notices & Tenders', icon: Megaphone, group: 'CONTENT' },
  { id: 'inquiries', label: 'Quote Inquiries', icon: MessageSquare, group: 'ENGAGEMENT' },
];

export default function CmsStudio() {
  const { refreshCompany } = useCompany();
  const [tab, setTab] = useState('overview');
  const [sideOpen, setSideOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [overview, setOverview] = useState({ counts: {}, recent_inquiries: [] });
  const [settings, setSettings] = useState(null);
  const [services, setServices] = useState([]);
  const [projects, setProjects] = useState([]);
  const [erpProjects, setErpProjects] = useState([]);
  const [equipment, setEquipment] = useState([]);
  const [team, setTeam] = useState([]);
  const [testimonials, setTestimonials] = useState([]);
  const [notices, setNotices] = useState([]);
  const [inquiries, setInquiries] = useState([]);

  // Editor selections
  const [editProject, setEditProject] = useState(null);
  const [editService, setEditService] = useState(null);
  const [editEquip, setEditEquip] = useState(null);
  const [editTeam, setEditTeam] = useState(null);
  const [editTesti, setEditTesti] = useState(null);
  const [editNotice, setEditNotice] = useState(null);
  const [showErpSync, setShowErpSync] = useState(false);

  const loadAll = async () => {
    try {
      setLoading(true);
      const [ov, st, sv, pr, eq, tm, ts, nt, iq] = await Promise.all([
        cmsAPI.getOverview(),
        cmsAPI.getSettings(),
        cmsAPI.getServices(),
        cmsAPI.getProjects(),
        cmsAPI.getEquipment(),
        cmsAPI.getTeam(),
        cmsAPI.getTestimonials(),
        cmsAPI.getNotices(),
        cmsAPI.getInquiries(),
      ]);
      if (ov.data?.success) setOverview(ov.data.data);
      if (st.data?.success) setSettings(st.data.data);
      if (sv.data?.success) setServices(sv.data.data || []);
      if (pr.data?.success) setProjects(pr.data.data || []);
      if (eq.data?.success) setEquipment(eq.data.data || []);
      if (tm.data?.success) setTeam(tm.data.data || []);
      if (ts.data?.success) setTestimonials(ts.data.data || []);
      if (nt.data?.success) setNotices(nt.data.data || []);
      if (iq.data?.success) setInquiries(iq.data.data || []);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to load CMS data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadAll(); }, []);

  const uploadImg = async (file, onUrl) => {
    if (!file) return;
    try {
      const res = await cmsAPI.uploadImage(file);
      if (res.data?.success && res.data.data?.url) {
        onUrl(res.data.data.url);
        toast.success('Image uploaded successfully!');
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Image upload failed');
    }
  };

  const saveSettings = async (patch = settings) => {
    try {
      setSaving(true);
      const res = await cmsAPI.updateSettings(patch);
      if (res.data?.success) {
        setSettings(res.data.data);
        refreshCompany();
        toast.success('Saved & published live! ERP print letterheads synced.');
        loadAll();
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  const moveSection = (idx, dir) => {
    const list = [...(settings?.sections || [])];
    const target = idx + dir;
    if (target < 0 || target >= list.length) return;
    [list[idx], list[target]] = [list[target], list[idx]];
    setSettings({ ...settings, sections: list });
  };

  const toggleSection = (idx) => {
    const list = [...(settings?.sections || [])];
    list[idx] = { ...list[idx], visible: !list[idx].visible };
    setSettings({ ...settings, sections: list });
  };

  const openErpSyncModal = async () => {
    try {
      const r = await cmsAPI.getErpProjects();
      if (r.data?.success) {
        setErpProjects(r.data.data || []);
        setShowErpSync(true);
      }
    } catch { toast.error('Could not load ERP sites'); }
  };

  const importErpProject = async (ep) => {
    const newProj = {
      erp_project_id: ep.id,
      title: ep.project_name,
      title_np: ep.project_name_np || '',
      category: ep.project_type === 'joint_venture' ? 'roads' : 'buildings',
      location: [ep.site_municipality, ep.site_district].filter(Boolean).join(', ') || ep.site_address || 'Rautahat, Nepal',
      client_agency: ep.main_client_name || '',
      fiscal_year_bs: ep.start_date_bs ? ep.start_date_bs.slice(0, 4) + ' BS' : '2083/84 BS',
      status: ep.status === 'completed' ? 'completed' : 'ongoing',
      is_jv: ep.project_type === 'joint_venture' ? 1 : 0,
      is_featured: 1,
      summary: ep.description || `${ep.project_name} executed by R.P. Builders Pvt. Ltd.`,
      details: ep.description || '',
      cover_image: '/images/project-highway.jpg',
      is_published: 1,
      sort_order: projects.length + 1,
    };
    setEditProject(newProj);
    setShowErpSync(false);
    toast.success('ERP site details loaded — review and click Save & Publish!');
  };

  const inputCls = 'w-full h-10 px-3 rounded-xl bg-white border border-slate-300 text-xs sm:text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#C88A2E]/40 focus:border-[#C88A2E]';
  const lblCls = 'block text-[11px] font-bold text-slate-700 mb-1 uppercase tracking-wide';

  const renderUploadBtn = (onDone, label = 'Upload Photo') => (
    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-300 text-xs font-bold text-slate-800 cursor-pointer shrink-0">
      <Upload className="w-3.5 h-3.5" />
      <span>{label}</span>
      <input type="file" accept="image/*" className="hidden" onChange={(e) => uploadImg(e.target.files?.[0], onDone)} />
    </label>
  );

  if (loading || !settings) {
    return (
      <div className="min-h-screen bg-[#F4F5F7] flex items-center justify-center text-sm font-bold text-slate-600">
        Loading Website CMS Studio...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F4F5F7] flex text-slate-900">
      {/* Mobile Backdrop */}
      {sideOpen && <div className="fixed inset-0 bg-black/50 z-40 lg:hidden" onClick={() => setSideOpen(false)} />}

      {/* CMS Sidebar */}
      <aside className={`fixed inset-y-0 left-0 z-50 w-64 bg-[#0B0F17] text-slate-300 flex flex-col border-r border-slate-800 transition-transform lg:static lg:translate-x-0 ${sideOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="p-5 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={settings.logo_url || '/logo.png'}
              alt="RP"
              onError={(e) => { e.currentTarget.src = '/logo.png'; }}
              className="w-9 h-9 rounded-lg object-cover bg-[#08090A] border border-amber-400/40 shrink-0"
            />
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-white truncate">R.P. BUILDERS</div>
              <div className="text-[10px] font-bold text-[#E4B05A] tracking-wider">WEBSITE CMS STUDIO</div>
            </div>
          </div>
          <button onClick={() => setSideOpen(false)} className="lg:hidden text-slate-400 hover:text-white"><X className="w-5 h-5" /></button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-4">
          {['STUDIO', 'CONTENT', 'ENGAGEMENT'].map((grp) => (
            <div key={grp}>
              <div className="text-[9.5px] font-extrabold tracking-[0.14em] text-slate-500 px-3 mb-1.5">{grp}</div>
              <div className="space-y-0.5">
                {TABS.filter((t) => t.group === grp).map((t) => {
                  const Icon = t.icon;
                  const on = tab === t.id;
                  return (
                    <button
                      key={t.id}
                      onClick={() => { setTab(t.id); setSideOpen(false); }}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                        on ? 'bg-[#C88A2E] text-white font-bold shadow-sm' : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className="w-4 h-4" />
                        <span>{t.label}</span>
                      </span>
                      {t.id === 'inquiries' && Number(overview.counts?.unread_inquiries || 0) > 0 && (
                        <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${on ? 'bg-white text-[#9A6719]' : 'bg-amber-500 text-white'}`}>
                          {overview.counts.unread_inquiries}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="p-3 border-t border-slate-800 bg-[#080B11] space-y-2">
          <Link to="/erp" className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#1D4ED8] hover:bg-blue-700 text-white text-xs font-extrabold transition">
            <ArrowLeftRight className="w-3.5 h-3.5" />
            <span>Switch to ERP Accounting</span>
          </Link>
          <div className="flex items-center justify-between px-1 text-[11px]">
            <Link to="/portal" className="text-slate-400 hover:text-white font-semibold">Portal Hub</Link>
            <Link to="/" target="_blank" className="text-[#E4B05A] font-bold inline-flex items-center gap-1">
              Live Site <ExternalLink className="w-3 h-3" />
            </Link>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-7 flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button onClick={() => setSideOpen(true)} className="lg:hidden p-2 rounded-lg hover:bg-slate-100"><Menu className="w-5 h-5" /></button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-extrabold text-[#0B0F17] truncate">
                {TABS.find((t) => t.id === tab)?.label}
              </h1>
              <p className="text-[11px] text-slate-500 hidden sm:block">Changes save to MySQL/SQLite and update your live website immediately</p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Link to="/" target="_blank" className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold">
              <Globe className="w-3.5 h-3.5" /> Live Preview ↗
            </Link>
            {['overview', 'brand', 'hero', 'about'].includes(tab) && (
              <button
                onClick={() => saveSettings()}
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C88A2E] hover:bg-[#b57b24] text-white text-xs font-extrabold shadow-sm cursor-pointer disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{saving ? 'Saving...' : 'Save & Publish'}</span>
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-7 max-w-6xl w-full mx-auto space-y-6">
          {/* ─── TAB: OVERVIEW & SECTIONS ───────────────────────── */}
          {tab === 'overview' && (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { lbl: 'Published Projects', val: overview.counts?.published_projects || 0, note: `${overview.counts?.active_erp_sites || 0} active ERP sites` },
                  { lbl: 'Active Services', val: overview.counts?.services || 0, note: 'Visible on website' },
                  { lbl: 'New Inquiries', val: overview.counts?.unread_inquiries || 0, note: `${overview.counts?.inquiries || 0} total received`, amber: true },
                  { lbl: 'Fleet / Team', val: `${overview.counts?.equipment || 0} / ${overview.counts?.team || 0}`, note: 'Equipment & Staff profiles' },
                ].map((k, i) => (
                  <div key={i} className="bg-white border border-slate-200 rounded-2xl p-5">
                    <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500">{k.lbl}</div>
                    <div className={`text-2xl font-extrabold mt-1 ${k.amber ? 'text-[#C88A2E]' : 'text-[#0B0F17]'}`}>{k.val}</div>
                    <div className="text-[11px] text-emerald-700 font-semibold mt-1">{k.note}</div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 space-y-3">
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-sm font-extrabold text-[#0B0F17]">Homepage Sections (Reorder &amp; Hide/Show)</h3>
                    <button onClick={() => saveSettings()} className="text-xs font-bold text-[#C88A2E] hover:underline cursor-pointer">Save Order</button>
                  </div>
                  {(settings.sections || []).map((sec, idx) => (
                    <div key={sec.id} className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-slate-200 bg-slate-50/70">
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-[#0B0F17] truncate">{sec.title}</div>
                        <div className="text-[11px] text-slate-500 truncate">{sec.description}</div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button onClick={() => moveSection(idx, -1)} className="p-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 cursor-pointer"><ArrowUp className="w-3.5 h-3.5" /></button>
                        <button onClick={() => moveSection(idx, 1)} className="p-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 cursor-pointer"><ArrowDown className="w-3.5 h-3.5" /></button>
                        <button
                          onClick={() => toggleSection(idx)}
                          className={`px-2.5 py-1.5 rounded-lg text-[10.5px] font-extrabold inline-flex items-center gap-1 cursor-pointer ${
                            sec.visible ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          {sec.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                          <span>{sec.visible ? 'Shown' : 'Hidden'}</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="lg:col-span-5 space-y-5">
                  <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-extrabold">Live Hero Preview</h3>
                      <button onClick={() => setTab('hero')} className="text-xs font-bold text-[#C88A2E] cursor-pointer">Edit →</button>
                    </div>
                    <div className="relative h-36 rounded-xl overflow-hidden bg-[#0B0F17]">
                      <img src={settings.hero_bg_image || '/images/hero-bridge.jpg'} alt="Hero" className="w-full h-full object-cover opacity-70" />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#0B0F17] to-transparent p-4 flex flex-col justify-end text-white">
                        <div className="text-[9.5px] font-extrabold text-[#E4B05A] uppercase tracking-widest">{settings.hero_eyebrow}</div>
                        <div className="text-base font-extrabold leading-tight mt-0.5">{settings.hero_title}</div>
                      </div>
                    </div>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-extrabold">Recent Inquiries</h3>
                      <button onClick={() => setTab('inquiries')} className="text-xs font-bold text-[#C88A2E] cursor-pointer">Open Inbox →</button>
                    </div>
                    {(overview.recent_inquiries || []).length === 0 ? (
                      <div className="text-xs text-slate-400 py-4 text-center">No inquiries yet.</div>
                    ) : (
                      overview.recent_inquiries.map((iq) => (
                        <div key={iq.id} className="p-3 rounded-xl border border-slate-200 text-xs">
                          <div className="flex justify-between font-bold text-[#0B0F17]">
                            <span>{iq.full_name}</span>
                            <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] uppercase">{iq.status}</span>
                          </div>
                          <div className="text-slate-500 mt-1 line-clamp-2">{iq.message}</div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </>
          )}

          {/* ─── TAB: BRAND, CONTACT & SEO ──────────────────────── */}
          {tab === 'brand' && (
            <div className="space-y-5">
              <div className="bg-blue-50 border border-blue-200 rounded-2xl px-4 py-3 text-xs font-semibold text-blue-900">
                Single Source of Truth: Saving Logo, Name, Address, Phone, Email, or PAN here also updates your ERP A4 Print Letterheads automatically.
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
                  <h3 className="text-sm font-extrabold">Logo &amp; Legal Identity</h3>
                  <div className="flex items-center gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200">
                    <img
                      src={settings.logo_url || '/logo.png'}
                      alt="Logo"
                      onError={(e) => { e.currentTarget.src = '/logo.png'; }}
                      className="w-16 h-16 rounded-xl object-cover bg-[#08090A] border border-slate-300"
                    />
                    <div className="space-y-2">
                      <div className="text-xs font-bold">Official Company Logo</div>
                      {renderUploadBtn((url) => setSettings({ ...settings, logo_url: url }), 'Upload New Logo')}
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div><label className={lblCls}>Company Name (EN)</label><input className={inputCls} value={settings.brand_name || ''} onChange={(e) => setSettings({ ...settings, brand_name: e.target.value })} /></div>
                    <div><label className={lblCls}>कम्पनीको नाम (NP)</label><input className={inputCls} value={settings.brand_name_np || ''} onChange={(e) => setSettings({ ...settings, brand_name_np: e.target.value })} /></div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div><label className={lblCls}>PAN / VAT No.</label><input className={inputCls} value={settings.pan_no || ''} onChange={(e) => setSettings({ ...settings, pan_no: e.target.value })} placeholder="Enter official PAN" /></div>
                    <div><label className={lblCls}>License / Class</label><input className={inputCls} value={settings.license_class || ''} onChange={(e) => setSettings({ ...settings, license_class: e.target.value })} placeholder="e.g. Class A / B / C" /></div>
                  </div>
                  <div><label className={lblCls}>Footer Description</label><textarea rows={3} className={`${inputCls} h-auto py-2.5`} value={settings.footer_text || ''} onChange={(e) => setSettings({ ...settings, footer_text: e.target.value })} /></div>
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
                  <h3 className="text-sm font-extrabold">Contact, Map &amp; SEO</h3>
                  <div><label className={lblCls}>Head Office Address</label><input className={inputCls} value={settings.address || ''} onChange={(e) => setSettings({ ...settings, address: e.target.value })} /></div>
                  <div><label className={lblCls}>Registered Office Address</label><input className={inputCls} value={settings.registered_office || ''} onChange={(e) => setSettings({ ...settings, registered_office: e.target.value })} /></div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div><label className={lblCls}>Phone</label><input className={inputCls} value={settings.phone || ''} onChange={(e) => setSettings({ ...settings, phone: e.target.value })} placeholder="+977-..." /></div>
                    <div><label className={lblCls}>Email</label><input className={inputCls} value={settings.email || ''} onChange={(e) => setSettings({ ...settings, email: e.target.value })} placeholder="info@rpbuilders.com.np" /></div>
                  </div>
                  <div><label className={lblCls}>Office Hours</label><input className={inputCls} value={settings.office_hours || ''} onChange={(e) => setSettings({ ...settings, office_hours: e.target.value })} /></div>
                  <div><label className={lblCls}>Google Maps Embed URL</label><input className={inputCls} value={settings.map_embed_url || ''} onChange={(e) => setSettings({ ...settings, map_embed_url: e.target.value })} /></div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div><label className={lblCls}>Facebook URL</label><input className={inputCls} value={settings.facebook_url || ''} onChange={(e) => setSettings({ ...settings, facebook_url: e.target.value })} /></div>
                    <div><label className={lblCls}>LinkedIn URL</label><input className={inputCls} value={settings.linkedin_url || ''} onChange={(e) => setSettings({ ...settings, linkedin_url: e.target.value })} /></div>
                  </div>
                  <div><label className={lblCls}>SEO Meta Title</label><input className={inputCls} value={settings.seo_title || ''} onChange={(e) => setSettings({ ...settings, seo_title: e.target.value })} /></div>
                  <div><label className={lblCls}>SEO Meta Description</label><textarea rows={2} className={`${inputCls} h-auto py-2`} value={settings.seo_description || ''} onChange={(e) => setSettings({ ...settings, seo_description: e.target.value })} /></div>
                </div>
              </div>
            </div>
          )}

          {/* ─── TAB: HERO & KPIs ───────────────────────────────── */}
          {tab === 'hero' && (
            <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200">
                <img src={settings.hero_bg_image || '/images/hero-bridge.jpg'} alt="Hero" className="w-44 h-24 rounded-xl object-cover border border-slate-200" />
                <div className="space-y-2">
                  <div className="text-xs font-extrabold">Hero Background Photograph</div>
                  <div className="flex gap-2">{renderUploadBtn((url) => setSettings({ ...settings, hero_bg_image: url }), 'Replace Hero Image')}</div>
                </div>
              </div>
              <div><label className={lblCls}>Eyebrow Badge</label><input className={inputCls} value={settings.hero_eyebrow || ''} onChange={(e) => setSettings({ ...settings, hero_eyebrow: e.target.value })} /></div>
              <div><label className={lblCls}>Main Headline</label><input className={inputCls} value={settings.hero_title || ''} onChange={(e) => setSettings({ ...settings, hero_title: e.target.value })} /></div>
              <div><label className={lblCls}>Subtitle (English)</label><textarea rows={2} className={`${inputCls} h-auto py-2`} value={settings.hero_subtitle || ''} onChange={(e) => setSettings({ ...settings, hero_subtitle: e.target.value })} /></div>
              <div><label className={lblCls}>Subtitle (Nepali)</label><input className={inputCls} value={settings.hero_subtitle_np || ''} onChange={(e) => setSettings({ ...settings, hero_subtitle_np: e.target.value })} /></div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div><label className={lblCls}>Primary CTA Label</label><input className={inputCls} value={settings.hero_cta_primary || ''} onChange={(e) => setSettings({ ...settings, hero_cta_primary: e.target.value })} /></div>
                <div><label className={lblCls}>Secondary CTA Label</label><input className={inputCls} value={settings.hero_cta_secondary || ''} onChange={(e) => setSettings({ ...settings, hero_cta_secondary: e.target.value })} /></div>
              </div>

              <div className="pt-4 border-t border-slate-200 space-y-3">
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-600">4 Hero KPI Highlight Cards</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {(settings.hero_stats || []).map((st, idx) => (
                    <div key={idx} className="p-3 rounded-xl border border-slate-200 bg-slate-50 grid grid-cols-2 gap-2">
                      <input className={inputCls} placeholder="Headline Value" value={st.value || ''} onChange={(e) => {
                        const arr = [...settings.hero_stats]; arr[idx] = { ...arr[idx], value: e.target.value }; setSettings({ ...settings, hero_stats: arr });
                      }} />
                      <input className={inputCls} placeholder="Subtitle Label" value={st.label || ''} onChange={(e) => {
                        const arr = [...settings.hero_stats]; arr[idx] = { ...arr[idx], label: e.target.value }; setSettings({ ...settings, hero_stats: arr });
                      }} />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ─── TAB: ABOUT & PILLARS ───────────────────────────── */}
          {tab === 'about' && (
            <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200">
                <img src={settings.about_image || '/images/about-engineers.jpg'} alt="About" className="w-40 h-28 rounded-xl object-cover border border-slate-200" />
                <div className="space-y-2">
                  <div className="text-xs font-extrabold">About Section Photograph</div>
                  {renderUploadBtn((url) => setSettings({ ...settings, about_image: url }), 'Replace About Photo')}
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div><label className={lblCls}>About Eyebrow</label><input className={inputCls} value={settings.about_eyebrow || ''} onChange={(e) => setSettings({ ...settings, about_eyebrow: e.target.value })} /></div>
                <div><label className={lblCls}>Badge Title</label><input className={inputCls} value={settings.about_badge_title || ''} onChange={(e) => setSettings({ ...settings, about_badge_title: e.target.value })} /></div>
              </div>
              <div><label className={lblCls}>About Heading</label><input className={inputCls} value={settings.about_title || ''} onChange={(e) => setSettings({ ...settings, about_title: e.target.value })} /></div>
              <div><label className={lblCls}>Paragraph 1</label><textarea rows={3} className={`${inputCls} h-auto py-2`} value={settings.about_body_1 || ''} onChange={(e) => setSettings({ ...settings, about_body_1: e.target.value })} /></div>
              <div><label className={lblCls}>Paragraph 2</label><textarea rows={3} className={`${inputCls} h-auto py-2`} value={settings.about_body_2 || ''} onChange={(e) => setSettings({ ...settings, about_body_2: e.target.value })} /></div>
              <div>
                <label className={lblCls}>Sectors / Partners Strip (comma-separated)</label>
                <input
                  className={inputCls}
                  value={(settings.partners || []).join(', ')}
                  onChange={(e) => setSettings({ ...settings, partners: e.target.value.split(',').map((s) => s.trim()).filter(Boolean) })}
                />
              </div>
            </div>
          )}

          {/* ─── TAB: PROJECTS PORTFOLIO ────────────────────────── */}
          {tab === 'projects' && (
            <div className="space-y-4">
              <div className="flex flex-wrap justify-between items-center gap-3">
                <p className="text-xs text-slate-600">Financial costs &amp; ERP budgets are <strong>never</strong> published publicly.</p>
                <div className="flex gap-2">
                  <button onClick={openErpSyncModal} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-xs font-bold hover:bg-slate-50 cursor-pointer">
                    <RefreshCw className="w-3.5 h-3.5 text-[#1D4ED8]" /> Sync from ERP Sites
                  </button>
                  <button
                    onClick={() => setEditProject({ title: '', title_np: '', category: 'roads', location: 'Rautahat, Madhesh Province', client_agency: '', fiscal_year_bs: '2083/84 BS', status: 'ongoing', is_jv: 0, is_featured: 1, summary: '', details: '', cover_image: '/images/project-highway.jpg', is_published: 1, sort_order: projects.length + 1 })}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C88A2E] text-white text-xs font-bold cursor-pointer"
                  >
                    <Plus className="w-4 h-4" /> Add Project
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-6 space-y-2.5">
                  {projects.map((p) => (
                    <div
                      key={p.id}
                      onClick={() => setEditProject({ ...p })}
                      className={`p-3 rounded-2xl border bg-white flex gap-3 items-center cursor-pointer transition ${editProject?.id === p.id ? 'border-[#C88A2E] bg-amber-50/40' : 'border-slate-200 hover:border-slate-400'}`}
                    >
                      <img src={p.cover_image || '/images/project-highway.jpg'} alt={p.title} className="w-20 h-14 rounded-lg object-cover shrink-0 bg-slate-200" />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-extrabold text-[#0B0F17] truncate">{p.title}</div>
                        <div className="text-[11px] text-slate-500 truncate">{p.location} · {p.fiscal_year_bs}</div>
                        <div className="flex gap-1.5 mt-1">
                          <span className="text-[9.5px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">{p.status}</span>
                          {Number(p.is_published) === 0 && <span className="text-[9.5px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-slate-200 text-slate-600">Hidden</span>}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="lg:col-span-6">
                  {editProject ? (
                    <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
                      <div className="flex justify-between items-center"><h3 className="text-sm font-extrabold">{editProject.id ? 'Edit Project' : 'New Portfolio Project'}</h3><button onClick={() => setEditProject(null)} className="text-slate-400 hover:text-slate-700 cursor-pointer"><X className="w-4 h-4" /></button></div>
                      <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-xl border border-slate-200">
                        <img src={editProject.cover_image || '/images/project-highway.jpg'} alt="Cover" className="w-24 h-16 rounded-lg object-cover" />
                        {renderUploadBtn((url) => setEditProject({ ...editProject, cover_image: url }), 'Upload Cover Photo')}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div><label className={lblCls}>Title (EN)</label><input className={inputCls} value={editProject.title} onChange={(e) => setEditProject({ ...editProject, title: e.target.value })} /></div>
                        <div><label className={lblCls}>शीर्षक (NP)</label><input className={inputCls} value={editProject.title_np || ''} onChange={(e) => setEditProject({ ...editProject, title_np: e.target.value })} /></div>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div><label className={lblCls}>Category</label><select className={inputCls} value={editProject.category} onChange={(e) => setEditProject({ ...editProject, category: e.target.value })}><option value="roads">Roads</option><option value="bridges">Bridges</option><option value="buildings">Buildings</option><option value="drainage">Drainage</option><option value="earthworks">Earthworks</option></select></div>
                        <div><label className={lblCls}>Status</label><select className={inputCls} value={editProject.status} onChange={(e) => setEditProject({ ...editProject, status: e.target.value })}><option value="completed">Completed</option><option value="ongoing">Ongoing</option><option value="upcoming">Upcoming</option></select></div>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div><label className={lblCls}>Location</label><input className={inputCls} value={editProject.location || ''} onChange={(e) => setEditProject({ ...editProject, location: e.target.value })} /></div>
                        <div><label className={lblCls}>Fiscal Year (BS)</label><input className={inputCls} value={editProject.fiscal_year_bs || ''} onChange={(e) => setEditProject({ ...editProject, fiscal_year_bs: e.target.value })} /></div>
                      </div>
                      <div><label className={lblCls}>Client / Reference</label><input className={inputCls} value={editProject.client_agency || ''} onChange={(e) => setEditProject({ ...editProject, client_agency: e.target.value })} /></div>
                      <div><label className={lblCls}>Short Summary</label><textarea rows={2} className={`${inputCls} h-auto py-2`} value={editProject.summary || ''} onChange={(e) => setEditProject({ ...editProject, summary: e.target.value })} /></div>
                      <div><label className={lblCls}>Full Case Study Details</label><textarea rows={3} className={`${inputCls} h-auto py-2`} value={editProject.details || ''} onChange={(e) => setEditProject({ ...editProject, details: e.target.value })} /></div>
                      <div className="flex flex-wrap gap-4 text-xs font-bold pt-1">
                        <label className="flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={Boolean(Number(editProject.is_published))} onChange={(e) => setEditProject({ ...editProject, is_published: e.target.checked ? 1 : 0 })} /> Published</label>
                        <label className="flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={Boolean(Number(editProject.is_featured))} onChange={(e) => setEditProject({ ...editProject, is_featured: e.target.checked ? 1 : 0 })} /> Featured</label>
                        <label className="flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={Boolean(Number(editProject.is_jv))} onChange={(e) => setEditProject({ ...editProject, is_jv: e.target.checked ? 1 : 0 })} /> Joint Venture</label>
                      </div>
                      <div className="flex justify-between pt-3 border-t border-slate-200">
                        {editProject.id ? (
                          <button onClick={async () => { await cmsAPI.deleteProject(editProject.id); toast.success('Deleted'); setEditProject(null); loadAll(); }} className="inline-flex items-center gap-1 text-xs font-bold text-red-600 cursor-pointer"><Trash2 className="w-4 h-4" /> Delete</button>
                        ) : <span />}
                        <button
                          onClick={async () => {
                            if (editProject.id) await cmsAPI.updateProject(editProject.id, editProject);
                            else await cmsAPI.createProject(editProject);
                            toast.success('Project saved!'); setEditProject(null); loadAll();
                          }}
                          className="px-5 py-2 rounded-xl bg-[#C88A2E] text-white text-xs font-bold cursor-pointer"
                        >
                          Save &amp; Publish
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-10 text-center text-xs text-slate-500">Select a project on the left to edit, or click <strong>Add Project</strong>.</div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ─── TAB: SERVICES ──────────────────────────────────── */}
          {tab === 'services' && (
            <div className="space-y-4">
              <div className="flex justify-end">
                <button onClick={() => setEditService({ title: '', title_np: '', description: '', icon_name: 'road', sort_order: services.length + 1, is_active: 1 })} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C88A2E] text-white text-xs font-bold cursor-pointer"><Plus className="w-4 h-4" /> Add Service</button>
              </div>
              {editService && (
                <div className="bg-white border border-[#C88A2E] rounded-2xl p-5 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div><label className={lblCls}>Title (EN)</label><input className={inputCls} value={editService.title} onChange={(e) => setEditService({ ...editService, title: e.target.value })} /></div>
                    <div><label className={lblCls}>Title (NP)</label><input className={inputCls} value={editService.title_np || ''} onChange={(e) => setEditService({ ...editService, title_np: e.target.value })} /></div>
                    <div><label className={lblCls}>Icon</label><select className={inputCls} value={editService.icon_name} onChange={(e) => setEditService({ ...editService, icon_name: e.target.value })}><option value="road">Road</option><option value="bridge">Bridge</option><option value="building">Building</option><option value="droplet">Water/Drainage</option><option value="mountain">Earthworks</option><option value="handshake">JV/Tender</option></select></div>
                  </div>
                  <div><label className={lblCls}>Description</label><textarea rows={2} className={`${inputCls} h-auto py-2`} value={editService.description || ''} onChange={(e) => setEditService({ ...editService, description: e.target.value })} /></div>
                  <div className="flex justify-end gap-2">
                    <button onClick={() => setEditService(null)} className="px-4 py-2 rounded-lg text-xs font-bold text-slate-600 cursor-pointer">Cancel</button>
                    <button onClick={async () => { if (editService.id) await cmsAPI.updateService(editService.id, editService); else await cmsAPI.createService(editService); toast.success('Service saved!'); setEditService(null); loadAll(); }} className="px-5 py-2 rounded-xl bg-[#C88A2E] text-white text-xs font-bold cursor-pointer">Save Service</button>
                  </div>
                </div>
              )}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {services.map((s) => (
                  <div key={s.id} className="bg-white border border-slate-200 rounded-2xl p-5 flex justify-between gap-3">
                    <div>
                      <div className="text-sm font-extrabold text-[#0B0F17]">{s.title}</div>
                      <div className="text-xs font-semibold text-[#9A6719]">{s.title_np}</div>
                      <div className="text-xs text-slate-500 mt-1.5">{s.description}</div>
                    </div>
                    <div className="flex flex-col gap-1.5 shrink-0">
                      <button onClick={() => setEditService({ ...s })} className="px-3 py-1 rounded-lg bg-slate-100 text-xs font-bold cursor-pointer">Edit</button>
                      <button onClick={async () => { await cmsAPI.deleteService(s.id); toast.success('Deleted'); loadAll(); }} className="px-3 py-1 rounded-lg bg-red-50 text-red-600 text-xs font-bold cursor-pointer">Del</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ─── TAB: EQUIPMENT ─────────────────────────────────── */}
          {tab === 'equipment' && (
            <div className="space-y-4">
              <div className="flex justify-end">
                <button onClick={() => setEditEquip({ name: '', description: '', quantity_label: '', image_url: '/images/fleet-machinery.jpg', sort_order: equipment.length + 1, is_active: 1 })} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C88A2E] text-white text-xs font-bold cursor-pointer"><Plus className="w-4 h-4" /> Add Equipment</button>
              </div>
              {editEquip && (
                <div className="bg-white border border-[#C88A2E] rounded-2xl p-5 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div><label className={lblCls}>Machine / Fleet Name</label><input className={inputCls} value={editEquip.name} onChange={(e) => setEditEquip({ ...editEquip, name: e.target.value })} /></div>
                    <div><label className={lblCls}>Quantity Badge</label><input className={inputCls} placeholder="e.g. 4 Units" value={editEquip.quantity_label || ''} onChange={(e) => setEditEquip({ ...editEquip, quantity_label: e.target.value })} /></div>
                  </div>
                  <div><label className={lblCls}>Description</label><input className={inputCls} value={editEquip.description || ''} onChange={(e) => setEditEquip({ ...editEquip, description: e.target.value })} /></div>
                  <div className="flex items-center justify-between">
                    {renderUploadBtn((url) => setEditEquip({ ...editEquip, image_url: url }), 'Upload Fleet Photo')}
                    <div className="flex gap-2">
                      <button onClick={() => setEditEquip(null)} className="px-4 py-2 text-xs font-bold text-slate-600 cursor-pointer">Cancel</button>
                      <button onClick={async () => { if (editEquip.id) await cmsAPI.updateEquipment(editEquip.id, editEquip); else await cmsAPI.createEquipment(editEquip); toast.success('Saved!'); setEditEquip(null); loadAll(); }} className="px-5 py-2 rounded-xl bg-[#C88A2E] text-white text-xs font-bold cursor-pointer">Save</button>
                    </div>
                  </div>
                </div>
              )}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {equipment.map((eq) => (
                  <div key={eq.id} className="bg-white border border-slate-200 rounded-2xl p-5 flex justify-between gap-3">
                    <div>
                      <div className="text-sm font-extrabold">{eq.name}</div>
                      <div className="text-xs text-slate-500 mt-1">{eq.description}</div>
                      <span className="inline-block mt-2 px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-extrabold">{eq.quantity_label}</span>
                    </div>
                    <div className="flex flex-col gap-1.5 shrink-0">
                      <button onClick={() => setEditEquip({ ...eq })} className="px-3 py-1 rounded-lg bg-slate-100 text-xs font-bold cursor-pointer">Edit</button>
                      <button onClick={async () => { await cmsAPI.deleteEquipment(eq.id); toast.success('Deleted'); loadAll(); }} className="px-3 py-1 rounded-lg bg-red-50 text-red-600 text-xs font-bold cursor-pointer">Del</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ─── TAB: TEAM ──────────────────────────────────────── */}
          {tab === 'team' && (
            <div className="space-y-4">
              <div className="flex justify-end">
                <button onClick={() => setEditTeam({ name: '', role: '', department: '', bio: '', initials: '', photo_url: '', sort_order: team.length + 1, is_active: 1 })} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C88A2E] text-white text-xs font-bold cursor-pointer"><Plus className="w-4 h-4" /> Add Member</button>
              </div>
              {editTeam && (
                <div className="bg-white border border-[#C88A2E] rounded-2xl p-5 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div><label className={lblCls}>Full Name</label><input className={inputCls} value={editTeam.name} onChange={(e) => setEditTeam({ ...editTeam, name: e.target.value })} /></div>
                    <div><label className={lblCls}>Role / Title</label><input className={inputCls} value={editTeam.role || ''} onChange={(e) => setEditTeam({ ...editTeam, role: e.target.value })} /></div>
                  </div>
                  <div><label className={lblCls}>Short Bio</label><textarea rows={2} className={`${inputCls} h-auto py-2`} value={editTeam.bio || ''} onChange={(e) => setEditTeam({ ...editTeam, bio: e.target.value })} /></div>
                  <div className="flex items-center justify-between">
                    {renderUploadBtn((url) => setEditTeam({ ...editTeam, photo_url: url }), 'Upload Headshot')}
                    <div className="flex gap-2">
                      <button onClick={() => setEditTeam(null)} className="px-4 py-2 text-xs font-bold text-slate-600 cursor-pointer">Cancel</button>
                      <button onClick={async () => { if (editTeam.id) await cmsAPI.updateTeam(editTeam.id, editTeam); else await cmsAPI.createTeam(editTeam); toast.success('Saved!'); setEditTeam(null); loadAll(); }} className="px-5 py-2 rounded-xl bg-[#C88A2E] text-white text-xs font-bold cursor-pointer">Save</button>
                    </div>
                  </div>
                </div>
              )}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {team.map((m) => (
                  <div key={m.id} className="bg-white border border-slate-200 rounded-2xl p-5 space-y-2">
                    <div className="flex items-center gap-3">
                      {m.photo_url ? <img src={m.photo_url} alt={m.name} className="w-12 h-12 rounded-xl object-cover" /> : <div className="w-12 h-12 rounded-xl bg-[#0B0F17] text-[#E4B05A] font-extrabold flex items-center justify-center">{m.initials}</div>}
                      <div><div className="text-sm font-extrabold">{m.name}</div><div className="text-xs font-bold text-[#C88A2E]">{m.role}</div></div>
                    </div>
                    <p className="text-xs text-slate-500">{m.bio}</p>
                    <div className="flex gap-2 pt-2">
                      <button onClick={() => setEditTeam({ ...m })} className="px-3 py-1 rounded-lg bg-slate-100 text-xs font-bold cursor-pointer">Edit</button>
                      <button onClick={async () => { await cmsAPI.deleteTeam(m.id); toast.success('Deleted'); loadAll(); }} className="px-3 py-1 rounded-lg bg-red-50 text-red-600 text-xs font-bold cursor-pointer">Delete</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ─── TAB: TESTIMONIALS ──────────────────────────────── */}
          {tab === 'testimonials' && (
            <div className="space-y-4">
              <div className="flex justify-end">
                <button onClick={() => setEditTesti({ author_name: '', organization: '', quote: '', project_ref: '', sort_order: testimonials.length + 1, is_active: 1 })} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C88A2E] text-white text-xs font-bold cursor-pointer"><Plus className="w-4 h-4" /> Add Testimonial</button>
              </div>
              {editTesti && (
                <div className="bg-white border border-[#C88A2E] rounded-2xl p-5 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div><label className={lblCls}>Author Name</label><input className={inputCls} value={editTesti.author_name} onChange={(e) => setEditTesti({ ...editTesti, author_name: e.target.value })} /></div>
                    <div><label className={lblCls}>Organization / Office</label><input className={inputCls} value={editTesti.organization || ''} onChange={(e) => setEditTesti({ ...editTesti, organization: e.target.value })} /></div>
                  </div>
                  <div><label className={lblCls}>Quote</label><textarea rows={3} className={`${inputCls} h-auto py-2`} value={editTesti.quote} onChange={(e) => setEditTesti({ ...editTesti, quote: e.target.value })} /></div>
                  <div className="flex justify-end gap-2">
                    <button onClick={() => setEditTesti(null)} className="px-4 py-2 text-xs font-bold text-slate-600 cursor-pointer">Cancel</button>
                    <button onClick={async () => { if (editTesti.id) await cmsAPI.updateTestimonial(editTesti.id, editTesti); else await cmsAPI.createTestimonial(editTesti); toast.success('Saved!'); setEditTesti(null); loadAll(); }} className="px-5 py-2 rounded-xl bg-[#C88A2E] text-white text-xs font-bold cursor-pointer">Save</button>
                  </div>
                </div>
              )}
              <div className="space-y-3">
                {testimonials.length === 0 ? <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-xs text-slate-500">No testimonials added yet. Add verified client feedback anytime.</div> : testimonials.map((t) => (
                  <div key={t.id} className="bg-white border border-slate-200 rounded-2xl p-5 flex justify-between gap-4">
                    <div><p className="text-sm italic text-slate-700">“{t.quote}”</p><div className="text-xs font-bold mt-2">{t.author_name} <span className="text-[#C88A2E]">· {t.organization}</span></div></div>
                    <div className="flex gap-2 shrink-0"><button onClick={() => setEditTesti({ ...t })} className="px-3 py-1 rounded-lg bg-slate-100 text-xs font-bold cursor-pointer">Edit</button><button onClick={async () => { await cmsAPI.deleteTestimonial(t.id); toast.success('Deleted'); loadAll(); }} className="px-3 py-1 rounded-lg bg-red-50 text-red-600 text-xs font-bold cursor-pointer">Del</button></div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ─── TAB: NOTICES & TENDERS ─────────────────────────── */}
          {tab === 'notices' && (
            <div className="space-y-4">
              <div className="flex justify-end">
                <button onClick={() => setEditNotice({ title: '', notice_type: 'notice', date_bs: '2083-09-12', summary: '', body: '', is_published: 1 })} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C88A2E] text-white text-xs font-bold cursor-pointer"><Plus className="w-4 h-4" /> Add Notice</button>
              </div>
              {editNotice && (
                <div className="bg-white border border-[#C88A2E] rounded-2xl p-5 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2"><label className={lblCls}>Title</label><input className={inputCls} value={editNotice.title} onChange={(e) => setEditNotice({ ...editNotice, title: e.target.value })} /></div>
                    <div><label className={lblCls}>Type</label><select className={inputCls} value={editNotice.notice_type} onChange={(e) => setEditNotice({ ...editNotice, notice_type: e.target.value })}><option value="notice">Notice</option><option value="tender">Tender</option><option value="career">Career</option><option value="news">News</option></select></div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div><label className={lblCls}>BS Date</label><input className={inputCls} value={editNotice.date_bs || ''} onChange={(e) => setEditNotice({ ...editNotice, date_bs: e.target.value })} /></div>
                    <div className="sm:col-span-2"><label className={lblCls}>Summary</label><input className={inputCls} value={editNotice.summary || ''} onChange={(e) => setEditNotice({ ...editNotice, summary: e.target.value })} /></div>
                  </div>
                  <div className="flex justify-end gap-2">
                    <button onClick={() => setEditNotice(null)} className="px-4 py-2 text-xs font-bold text-slate-600 cursor-pointer">Cancel</button>
                    <button onClick={async () => { if (editNotice.id) await cmsAPI.updateNotice(editNotice.id, editNotice); else await cmsAPI.createNotice(editNotice); toast.success('Saved!'); setEditNotice(null); loadAll(); }} className="px-5 py-2 rounded-xl bg-[#C88A2E] text-white text-xs font-bold cursor-pointer">Save Notice</button>
                  </div>
                </div>
              )}
              <div className="space-y-3">
                {notices.map((n) => (
                  <div key={n.id} className="bg-white border border-slate-200 rounded-2xl p-5 flex justify-between gap-4">
                    <div><div className="flex gap-2 items-center text-[10px] font-extrabold uppercase"><span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900">{n.notice_type}</span><span className="text-slate-400 font-mono">{n.date_bs}</span></div><div className="text-sm font-extrabold mt-1">{n.title}</div><div className="text-xs text-slate-500 mt-0.5">{n.summary}</div></div>
                    <div className="flex gap-2 shrink-0"><button onClick={() => setEditNotice({ ...n })} className="px-3 py-1 rounded-lg bg-slate-100 text-xs font-bold cursor-pointer">Edit</button><button onClick={async () => { await cmsAPI.deleteNotice(n.id); toast.success('Deleted'); loadAll(); }} className="px-3 py-1 rounded-lg bg-red-50 text-red-600 text-xs font-bold cursor-pointer">Del</button></div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ─── TAB: QUOTE INQUIRIES INBOX ─────────────────────── */}
          {tab === 'inquiries' && (
            <div className="space-y-3">
              {inquiries.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-sm text-slate-500">
                  No website inquiries received yet. Submissions from the Contact Form appear here automatically.
                </div>
              ) : (
                inquiries.map((iq) => (
                  <div key={iq.id} className="bg-white border border-slate-200 rounded-2xl p-5 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-sm font-extrabold text-[#0B0F17]">{iq.full_name} {iq.organization ? <span className="text-slate-500 font-semibold">· {iq.organization}</span> : null}</div>
                        <div className="text-xs text-slate-500 mt-0.5">{iq.service_type} · <a href={`tel:${iq.phone}`} className="text-[#1D4ED8] font-bold">{iq.phone}</a> {iq.email ? `· ${iq.email}` : ''}</div>
                      </div>
                      <div className="flex items-center gap-2">
                        <select
                          value={iq.status}
                          onChange={async (e) => { await cmsAPI.updateInquiry(iq.id, { status: e.target.value, admin_notes: iq.admin_notes || '' }); toast.success('Status updated'); loadAll(); }}
                          className="h-8 px-2.5 rounded-lg border border-slate-300 text-xs font-bold bg-slate-50"
                        >
                          <option value="new">New</option>
                          <option value="contacted">Contacted</option>
                          <option value="quoted">Quoted</option>
                          <option value="closed">Closed</option>
                        </select>
                        <button onClick={async () => { await cmsAPI.deleteInquiry(iq.id); toast.success('Deleted'); loadAll(); }} className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                      </div>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-700 bg-slate-50 border border-slate-200 rounded-xl p-3">{iq.message}</p>
                  </div>
                ))
              )}
            </div>
          )}
        </main>
      </div>

      {/* ERP Projects Sync Modal */}
      {showErpSync && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4" onClick={() => setShowErpSync(false)}>
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center">
              <h3 className="text-base font-extrabold">Import Site from ERP (No Budgets Exposed)</h3>
              <button onClick={() => setShowErpSync(false)} className="cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {erpProjects.length === 0 ? <div className="text-xs text-slate-500 py-6 text-center">No ERP sites found.</div> : erpProjects.map((ep) => (
                <div key={ep.id} className="p-3 rounded-xl border border-slate-200 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-extrabold">{ep.project_name}</div>
                    <div className="text-[11px] text-slate-500">{ep.project_code} · {ep.project_type} · {ep.status}</div>
                  </div>
                  <button onClick={() => importErpProject(ep)} className="px-3 py-1.5 rounded-lg bg-[#1D4ED8] text-white text-xs font-bold cursor-pointer">Import</button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
