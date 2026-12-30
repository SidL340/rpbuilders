import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, Phone, Mail, MapPin, Clock, Menu, X, Shield, TrendingUp,
  Handshake, Droplets, Mountain, Building2, Construction, Layers, CheckCircle2,
  Megaphone, ExternalLink
} from 'lucide-react';
import toast from 'react-hot-toast';
import { cmsAPI } from '../../services/api';

function ServiceIcon({ name }) {
  const cls = 'w-5 h-5 text-[#E4B05A]';
  switch (name) {
    case 'bridge': return <Layers className={cls} />;
    case 'building': return <Building2 className={cls} />;
    case 'droplet': return <Droplets className={cls} />;
    case 'mountain': return <Mountain className={cls} />;
    case 'handshake': return <Handshake className={cls} />;
    default: return <Construction className={cls} />;
  }
}

function PillarIcon({ name }) {
  const cls = 'w-5 h-5 text-[#C88A2E]';
  if (name === 'clock') return <Clock className={cls} />;
  if (name === 'trending') return <TrendingUp className={cls} />;
  return <Shield className={cls} />;
}

const CAT_LABELS = {
  en: {
    all: 'All Projects',
    roads: 'Roads & Highways',
    bridges: 'Bridges & Culverts',
    buildings: 'Buildings',
    earthworks: 'Earthworks',
    drainage: 'Drainage',
    jv: 'Joint Ventures',
  },
  ne: {
    all: 'सबै परियोजनाहरू',
    roads: 'सडक तथा राजमार्ग',
    bridges: 'पुल तथा कल्भर्ट',
    buildings: 'भवन निर्माण',
    earthworks: 'माटो तथा तटबन्ध',
    drainage: 'ढल तथा खानेपानी',
    jv: 'संयुक्त उपक्रम (JV)',
  },
};

const UI_TEXT = {
  en: {
    nav: { home: 'Home', about: 'About', services: 'Services', projects: 'Projects', fleet: 'Fleet', team: 'Team', contact: 'Contact', quote: 'Request a Quote' },
    mobNav: { hero: 'Home', about: 'About Company', services: 'Services', projects: 'Projects Portfolio', fleet: 'Heavy Fleet', team: 'Leadership Team', contact: 'Contact & Quote' },
    capStrip: ['Roads & Highways', 'RCC Bridges & Culverts', 'Government & Commercial Buildings', 'Drainage & Water Works', 'Joint Venture Tenders'],
    hero: { eyebrow: 'Civil Engineering & Infrastructure · Rautahat, Nepal', cta1: 'Explore Our Projects', cta2: 'Request Tender / Quote' },
    about: { eyebrow: 'About R.P. Builders', badgeTop: 'Verified Contractor', badgeTitle: 'Rautahat HQ', cta: 'Request Company Profile & Credentials', titleFallback: "Engineered for Madhesh & Nepal's Infrastructure." },
    services: { eyebrow: 'What We Build', title: 'Core Engineering & Construction Services', desc: 'Full-cycle civil infrastructure delivery for municipalities, provincial offices, and private developments.', reqSpec: 'Request Specification' },
    projects: { eyebrow: 'Selected Work', title: 'Featured Construction Projects', empty: 'No projects published under this category yet.', viewDetails: 'View Details →', completed: 'Completed', ongoing: 'Ongoing', jv: 'Joint Venture', location: 'Location', clientRef: 'Client / Reference', inquireSimilar: 'Inquire About Similar Project →', close: 'Close project details' },
    fleet: { eyebrow: 'Equipment & Machinery', title: 'Company-Owned Heavy Fleet Ready to Deploy.', desc: 'In-house machinery reduces mobilization delays across rural roads, river crossings, and urban excavation sites.', cta: 'Inquire Fleet Availability →' },
    team: { eyebrow: 'People & Governance', title: 'Leadership & Engineering Team', partnersLabel: 'Public Works & Sectors Served' },
    notices: { heading: 'Notices, Tenders & News' },
    contact: {
      eyebrow: 'Get In Touch',
      title: 'Start a Project or Request a Tender Quote',
      headOffice: 'Head Office',
      regOffice: 'Registered Office',
      phone: 'Phone & WhatsApp',
      email: 'Official Email',
      hours: 'Office Hours',
      formTitle: 'Send a Project Inquiry',
      formDesc: "Messages go directly to R.P. Builders' management team.",
      sentOk: 'Thank you! Your inquiry has been received. We will follow up shortly.',
      name: 'Full Name *',
      namePh: 'Enter your full name',
      org: 'Organization / Municipality',
      orgPh: 'Optional company or office',
      phoneLbl: 'Phone / WhatsApp *',
      emailLbl: 'Email Address',
      emailPh: 'name@organization.com',
      serviceType: 'Service / Project Type',
      message: 'Project Location & Scope *',
      messagePh: 'Tell us about location, scope, timeline, or tender reference...',
      submit: 'Submit Inquiry to R.P. Builders',
      submitting: 'Submitting...',
      errMissing: 'Please enter your name, phone number, and project message.',
      errSend: 'Failed to send inquiry',
      toastSent: 'Inquiry sent! Our team will contact you shortly.',
      optFleet: 'Equipment / Fleet Inquiry',
      optJv: 'Joint Venture / Tender',
    },
    footer: { company: 'Company', services: 'Services', contactCol: 'Contact Office', aboutUs: 'About Us', projects: 'Projects Portfolio', fleet: 'Heavy Fleet', team: 'Leadership Team', quoteBtn: 'Request a Quote', rights: 'All rights reserved.', devBy: 'Developed by' },
    mobileBar: { call: 'Call', about: 'About', inquiry: 'Request Quote' },
    loading: 'Loading R.P. Builders...',
  },
  ne: {
    nav: { home: 'गृहपृष्ठ', about: 'हाम्रो बारेमा', services: 'सेवाहरू', projects: 'परियोजनाहरू', fleet: 'उपकरणहरू', team: 'टोली', contact: 'सम्पर्क', quote: 'कोटेशन अनुरोध' },
    mobNav: { hero: 'गृहपृष्ठ', about: 'कम्पनी परिचय', services: 'हाम्रा सेवाहरू', projects: 'परियोजना पोर्टफोलियो', fleet: 'भारी उपकरणहरू', team: 'नेतृत्व टोली', contact: 'सम्पर्क तथा कोटेशन' },
    capStrip: ['सडक तथा राजमार्ग', 'आरसीसी पुल तथा कल्भर्ट', 'सरकारी तथा व्यावसायिक भवन', 'ढल तथा खानेपानी पूर्वाधार', 'संयुक्त उपक्रम ठेक्का'],
    hero: { eyebrow: 'सिभिल इन्जिनियरिङ तथा पूर्वाधार निर्माण · रौतहट, नेपाल', cta1: 'हाम्रा परियोजनाहरू हेर्नुहोस्', cta2: 'टेन्डर / कोटेशन अनुरोध' },
    about: { eyebrow: 'आर. पी. विल्डर्सको परिचय', badgeTop: 'दर्तावाला निर्माण कम्पनी', badgeTitle: 'रौतहट मुख्य कार्यालय', cta: 'कम्पनी प्रोफाइल अनुरोध गर्नुहोस्', titleFallback: 'मधेश तथा नेपालको दिगो पूर्वाधार निर्माणमा समर्पित।' },
    services: { eyebrow: 'हाम्रा कार्यक्षेत्र', title: 'मुख्य इन्जिनियरिङ तथा निर्माण सेवाहरू', desc: 'नगरपालिका, प्रदेश कार्यालय तथा निजी क्षेत्रका लागि पूर्ण पूर्वाधार निर्माण सेवा।', reqSpec: 'विवरण अनुरोध गर्नुहोस्' },
    projects: { eyebrow: 'प्रमुख कार्यहरू', title: 'प्रमुख निर्माण परियोजनाहरू', empty: 'यस श्रेणीमा हाल कुनै परियोजना प्रकाशित छैन।', viewDetails: 'थप विवरण →', completed: 'सम्पन्न', ongoing: 'निर्माणाधीन', jv: 'संयुक्त उपक्रम', location: 'स्थान', clientRef: 'निकाय / सन्दर्भ', inquireSimilar: 'यस्तै परियोजनाबारे सोधपुछ गर्नुहोस् →', close: 'विवरण बन्द गर्नुहोस्' },
    fleet: { eyebrow: 'उपकरण तथा मेशिनरी', title: 'निर्माण कार्यका लागि आफ्नै भारी उपकरणहरू।', desc: 'आफ्नै मेशिनरी उपलब्ध भएकाले ग्रामीण सडक, पुल तथा शहरी निर्माणमा समयमै कार्य सम्पन्न हुन्छ।', cta: 'उपकरण उपलब्धता सोध्नुहोस् →' },
    team: { eyebrow: 'नेतृत्व तथा इन्जिनियरिङ', title: 'नेतृत्व तथा प्राविधिक टोली', partnersLabel: 'सेवा प्रदान गरिएका क्षेत्रहरू' },
    notices: { heading: 'सूचना, बोलपत्र तथा समाचार' },
    contact: {
      eyebrow: 'सम्पर्क गर्नुहोस्',
      title: 'नयाँ परियोजना सुरु गर्नुहोस् वा कोटेशन माग्नुहोस्',
      headOffice: 'मुख्य कार्यालय',
      regOffice: 'दर्ता कार्यालय',
      phone: 'फोन तथा व्हाट्सएप',
      email: 'आधिकारिक इमेल',
      hours: 'कार्यालय समय',
      formTitle: 'परियोजना सोधपुछ पठाउनुहोस्',
      formDesc: 'तपाईंको सन्देश सिधै आर. पी. विल्डर्सको व्यवस्थापन टोलीमा पुग्दछ।',
      sentOk: 'धन्यवाद! तपाईंको सन्देश प्राप्त भएको छ। हामी छिट्टै सम्पर्क गर्नेछौं।',
      name: 'पूरा नाम *',
      namePh: 'आफ्नो पूरा नाम लेख्नुहोस्',
      org: 'संस्था / नगरपालिका',
      orgPh: 'कम्पनी वा कार्यालयको नाम (ऐच्छिक)',
      phoneLbl: 'फोन / व्हाट्सएप *',
      emailLbl: 'इमेल ठेगाना',
      emailPh: 'name@organization.com',
      serviceType: 'सेवा / परियोजनाको प्रकार',
      message: 'परियोजना स्थान तथा विवरण *',
      messagePh: 'स्थान, कामको विवरण, समयसीमा वा बोलपत्र सन्दर्भ लेख्नुहोस्...',
      submit: 'सोधपुछ पठाउनुहोस्',
      submitting: 'पठाइँदैछ...',
      errMissing: 'कृपया नाम, फोन नम्बर र सन्देश अनिवार्य लेख्नुहोस्।',
      errSend: 'सन्देश पठाउन सकिएन',
      toastSent: 'सन्देश सफलतापूर्वक पठाइयो! हामी छिट्टै सम्पर्क गर्नेछौं।',
      optFleet: 'उपकरण / मेशिनरी सोधपुछ',
      optJv: 'संयुक्त उपक्रम / बोलपत्र',
    },
    footer: { company: 'कम्पनी', services: 'सेवाहरू', contactCol: 'कार्यालय सम्पर्क', aboutUs: 'हाम्रो बारेमा', projects: 'परियोजनाहरू', fleet: 'उपकरणहरू', team: 'नेतृत्व टोली', quoteBtn: 'कोटेशन अनुरोध', rights: 'सर्वाधिकार सुरक्षित।', devBy: 'विकासकर्ता:' },
    mobileBar: { call: 'फोन गर्नुहोस्', about: 'हाम्रो बारेमा', inquiry: 'कोटेशन अनुरोध' },
    loading: 'आर. पी. विल्डर्स लोड हुँदैछ...',
  },
};

export default function PublicWebsite() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeCat, setActiveCat] = useState('all');
  const [selectedProject, setSelectedProject] = useState(null);
  const [lang, setLang] = useState(() => {
    try { return localStorage.getItem('rp_lang') === 'ne' ? 'ne' : 'en'; }
    catch { return 'en'; }
  });
  const t = UI_TEXT[lang];
  const catLabels = CAT_LABELS[lang];
  const isNe = lang === 'ne';

  const switchLang = (next) => {
    setLang(next);
    try { localStorage.setItem('rp_lang', next); } catch {}
  };

  // Inquiry form state
  const [inq, setInq] = useState({
    full_name: '', organization: '', phone: '', email: '',
    service_type: 'Roads & Highway Upgrading', message: '',
  });
  const [sending, setSending] = useState(false);
  const [sentOk, setSentOk] = useState(false);

  useEffect(() => {
    if (!selectedProject) return;
    const onKey = (e) => { if (e.key === 'Escape') setSelectedProject(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedProject]);

  useEffect(() => {
    cmsAPI.getPublic()
      .then((res) => {
        if (res.data?.success) {
          setData(res.data.data);
          const s = res.data.data?.settings;
          if (s?.seo_title) document.title = s.seo_title;
          if (s?.seo_description) {
            let meta = document.querySelector('meta[name="description"]');
            if (!meta) {
              meta = document.createElement('meta');
              meta.name = 'description';
              document.head.appendChild(meta);
            }
            meta.content = s.seo_description;
          }
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const settings = data?.settings || {
    brand_name: 'R.P. BUILDERS PVT. LTD.',
    brand_name_np: 'आर. पी. विल्डर्स प्रा. लि.',
    logo_url: '/logo.png',
    hero_eyebrow: 'Civil Engineering & Infrastructure · Rautahat, Nepal',
    hero_title: 'Building Infrastructure That Endures.',
    hero_subtitle: 'From blacktop highways and rural transport maintenance to RCC river bridges, institutional buildings, and joint-venture public works across Madhesh Province and Nepal.',
    hero_subtitle_np: 'सडक, पुल, भवन तथा पूर्वाधार निर्माणमा विश्वसनीय नाम — आर. पी. विल्डर्स प्रा. लि.',
    hero_bg_image: '/images/hero-bridge.jpg',
    hero_cta_primary: 'Explore Our Projects',
    hero_cta_secondary: 'Request Tender / Quote',
    hero_stats: [],
    about_eyebrow: 'About R.P. Builders',
    about_title: "Engineered for Madhesh & Nepal's Infrastructure.",
    about_body_1: 'R.P. Builders Pvt. Ltd. is a Rautahat-based Nepali civil engineering and construction company delivering roads, periodic highway maintenance, RCC bridges, culverts, and institutional buildings.',
    about_body_2: '',
    about_image: '/images/about-engineers.jpg',
    about_badge_top: 'Verified Contractor',
    about_badge_title: 'Rautahat HQ',
    about_badge_sub: 'Chandranigahapur & Gaur, Rautahat',
    pillars: [],
    address: 'Chandranigahapur, Rautahat, Madhesh Province, Nepal',
    registered_office: 'Gaur, Rautahat, Madhesh Province, Nepal',
    phone: '',
    whatsapp: '',
    email: '',
    office_hours: 'Sunday – Friday · 9:30 AM – 6:00 PM',
    pan_no: '',
    license_class: '',
    partners_label: 'Public Works & Sectors Served',
    partners: [],
    footer_text: 'Civil engineering, roads, RCC bridges, institutional buildings, and joint-venture public works serving Rautahat, Madhesh Province, and Nepal.',
    sections: [],
  };

  const services = data?.services || [];
  const projects = data?.projects || [];
  const equipment = data?.equipment || [];
  const team = data?.team || [];
  const testimonials = data?.testimonials || [];
  const notices = data?.notices || [];

  const sectionOrder = useMemo(() => {
    if (Array.isArray(settings.sections) && settings.sections.length > 0) {
      return settings.sections;
    }
    return [
      { id: 'hero', visible: true },
      { id: 'about', visible: true },
      { id: 'services', visible: true },
      { id: 'projects', visible: true },
      { id: 'fleet', visible: true },
      { id: 'team', visible: true },
      { id: 'notices', visible: false },
      { id: 'contact', visible: true },
    ];
  }, [settings.sections]);

  const filteredProjects = useMemo(() => {
    if (activeCat === 'all') return projects;
    if (activeCat === 'jv') return projects.filter((p) => Number(p.is_jv) === 1);
    return projects.filter((p) => p.category === activeCat);
  }, [projects, activeCat]);

  const handleInquiry = async (e) => {
    e.preventDefault();
    if (!inq.full_name.trim() || !inq.phone.trim() || !inq.message.trim()) {
      return toast.error(t.contact.errMissing);
    }
    try {
      setSending(true);
      const res = await cmsAPI.submitInquiry(inq);
      if (res.data?.success) {
        setSentOk(true);
        toast.success(t.contact.toastSent);
        setInq({ full_name: '', organization: '', phone: '', email: '', service_type: services[0]?.title || 'General Construction', message: '' });
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || t.contact.errSend);
    } finally {
      setSending(false);
    }
  };

  const scrollTo = (id) => {
    setMenuOpen(false);
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  const renderSection = (sec) => {
    if (!sec.visible) return null;

    if (sec.id === 'hero') {
      return (
        <React.Fragment key="hero">
          <section id="hero" className="relative bg-[#0B0F17] overflow-hidden min-h-[600px] lg:min-h-[690px] flex flex-col justify-between">
            <img
              src={settings.hero_bg_image || '/images/hero-bridge.jpg'}
              alt="R.P. Builders Civil Infrastructure"
              onError={(e) => { e.currentTarget.src = '/images/hero-bridge.jpg'; }}
              className="absolute inset-0 w-full h-full object-cover"
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  'linear-gradient(95deg, rgba(11,15,23,0.92) 0%, rgba(11,15,23,0.72) 48%, rgba(11,15,23,0.28) 100%), linear-gradient(180deg, rgba(11,15,23,0.25) 0%, rgba(11,15,23,0.08) 55%, rgba(11,15,23,0.92) 100%)',
              }}
            />

            <div className="relative z-10 max-w-7xl w-full mx-auto px-5 sm:px-8 lg:px-12 pt-20 sm:pt-28 pb-12">
              <div className="max-w-2xl">
                <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-amber-400/45 bg-[#0B0F17]/60 text-[#E4B05A] text-[10.5px] font-extrabold tracking-[0.14em] uppercase">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#E4B05A]" />
                  {isNe ? t.hero.eyebrow : settings.hero_eyebrow}
                </span>
                <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold text-white tracking-tight leading-[1.08] mt-5">
                  {isNe ? (settings.brand_name_np || 'आर. पी. विल्डर्स प्रा. लि.') : settings.hero_title}
                </h1>
                <p className="text-sm sm:text-base lg:text-[17px] text-slate-200 leading-relaxed mt-5 max-w-xl">
                  {isNe ? (settings.hero_subtitle_np || settings.tagline_np || settings.hero_subtitle) : settings.hero_subtitle}
                </p>
                {!isNe && settings.hero_subtitle_np && (
                  <p className="text-xs sm:text-sm font-semibold text-[#E4B05A] mt-3">
                    {settings.hero_subtitle_np}
                  </p>
                )}

                <div className="flex flex-wrap gap-3.5 mt-8">
                  <button
                    onClick={() => scrollTo('projects')}
                    className="h-12 px-6 rounded-xl bg-[#C88A2E] hover:bg-[#b57b24] text-white font-bold text-sm inline-flex items-center gap-2 shadow-lg shadow-amber-900/30 transition cursor-pointer"
                  >
                    <span>{isNe ? t.hero.cta1 : (settings.hero_cta_primary || t.hero.cta1)}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => scrollTo('contact')}
                    className="h-12 px-6 rounded-xl border border-white/35 bg-white/10 hover:bg-white/15 text-white font-bold text-sm backdrop-blur-xs transition cursor-pointer"
                  >
                    {isNe ? t.hero.cta2 : (settings.hero_cta_secondary || t.hero.cta2)}
                  </button>
                </div>
              </div>
            </div>

            {/* Hero Bottom Highlight Strip */}
            {Array.isArray(settings.hero_stats) && settings.hero_stats.length > 0 && (
              <div className="relative z-10 max-w-7xl w-full mx-auto px-5 sm:px-8 lg:px-12">
                <div className="grid grid-cols-2 lg:grid-cols-4 bg-[#0B0F17]/85 border border-white/15 border-b-0 rounded-t-2xl overflow-hidden backdrop-blur-sm">
                  {settings.hero_stats.slice(0, 4).map((st, idx) => (
                    <div key={idx} className="p-4 sm:p-6 border-b lg:border-b-0 border-r border-white/10 last:border-r-0">
                      <div className="text-lg sm:text-2xl font-extrabold text-white tracking-tight">
                        {st.value}
                      </div>
                      <div className="text-xs font-semibold text-slate-300 mt-1">{st.label}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* Capability Strip */}
          <div className="bg-[#0B0F17] border-t border-amber-500/35 text-slate-200 py-4 overflow-x-auto">
            <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12 flex items-center justify-between gap-6 text-[11px] font-bold tracking-[0.12em] uppercase whitespace-nowrap">
              {t.capStrip.map((c, i) => (
                <React.Fragment key={c}>
                  {i > 0 && <span className="text-[#C88A2E]">◆</span>}
                  <span>{c}</span>
                </React.Fragment>
              ))}
            </div>
          </div>
        </React.Fragment>
      );
    }

    if (sec.id === 'about') {
      return (
        <section key="about" id="about" className="py-20 lg:py-24 max-w-7xl mx-auto px-5 sm:px-8 lg:px-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
            <div className="lg:col-span-5 relative">
              <img
                src={settings.about_image || '/images/about-engineers.jpg'}
                alt="R.P. Builders Engineers"
                onError={(e) => { e.currentTarget.src = '/images/about-engineers.jpg'; }}
                className="w-full h-[380px] sm:h-[460px] object-cover rounded-2xl border border-[#E5E1D8] shadow-xl shadow-slate-900/10"
              />
              <div className="sm:absolute sm:-right-5 sm:bottom-7 mt-4 sm:mt-0 bg-[#0B0F17] text-white rounded-2xl p-5 border border-amber-400/40 shadow-2xl sm:max-w-[240px]">
                <div className="text-[10px] font-extrabold text-[#E4B05A] tracking-[0.14em] uppercase">
                  {isNe ? t.about.badgeTop : (settings.about_badge_top || t.about.badgeTop)}
                </div>
                <div className="text-lg font-extrabold mt-1">{isNe ? t.about.badgeTitle : (settings.about_badge_title || t.about.badgeTitle)}</div>
                <div className="text-xs text-slate-300 mt-1 leading-relaxed">
                  {settings.license_class ? `Class: ${settings.license_class}` : (settings.about_badge_sub || settings.address)}
                </div>
                {settings.pan_no && (
                  <div className="text-[11px] font-mono text-[#E4B05A] mt-2">PAN: {settings.pan_no}</div>
                )}
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="inline-flex items-center gap-2.5 text-[11px] font-extrabold tracking-[0.15em] uppercase text-[#C88A2E]">
                <span className="w-6 h-0.5 bg-[#C88A2E]" />
                {isNe ? t.about.eyebrow : (settings.about_eyebrow || t.about.eyebrow)}
              </div>
              <h2 className="text-3xl sm:text-4xl font-extrabold text-[#0B0F17] tracking-tight leading-[1.12] mt-3">
                {isNe ? t.about.titleFallback : settings.about_title}
              </h2>
              <p className="text-sm sm:text-[15px] text-slate-600 leading-relaxed mt-4">
                {isNe
                  ? 'आर. पी. विल्डर्स प्रा. लि. रौतहटमा आधारित एक अनुभवी नेपाली सिभिल इन्जिनियरिङ तथा निर्माण कम्पनी हो। हामी मधेश प्रदेश र देशभर सडक निर्माण, आवधिक मर्मत, आरसीसी पुल, कल्भर्ट, तटबन्ध तथा सरकारी एवं व्यावसायिक भवन निर्माण कार्य गर्दछौं।'
                  : settings.about_body_1}
              </p>
              {(isNe || settings.about_body_2) && (
                <p className="text-sm sm:text-[15px] text-slate-600 leading-relaxed mt-3">
                  {isNe
                    ? 'प्रत्येक एकल तथा संयुक्त उपक्रम (JV) परियोजना हाम्रो आधुनिक निर्माण लेखा ERP प्रणालीबाट पारदर्शी रूपमा व्यवस्थापन गरिन्छ।'
                    : settings.about_body_2}
                </p>
              )}

              {Array.isArray(settings.pillars) && settings.pillars.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-8">
                  {settings.pillars.map((pl, idx) => (
                    <div key={idx} className="bg-white border border-[#E5E1D8] rounded-2xl p-4">
                      <PillarIcon name={pl.icon} />
                      <h4 className="text-sm font-extrabold text-[#0B0F17] mt-2.5">{pl.title}</h4>
                      <p className="text-xs text-slate-500 mt-1 leading-relaxed">{pl.description}</p>
                    </div>
                  ))}
                </div>
              )}

              <div className="mt-8">
                <button
                  onClick={() => scrollTo('contact')}
                  className="h-11 px-6 rounded-xl bg-[#0B0F17] hover:bg-slate-800 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition cursor-pointer"
                >
                  <span>{t.about.cta}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </section>
      );
    }

    if (sec.id === 'services' && services.length > 0) {
      return (
        <section key="services" id="services" className="py-20 lg:py-24 bg-white border-y border-[#EAE6DD]">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-11">
              <div>
                <div className="inline-flex items-center gap-2.5 text-[11px] font-extrabold tracking-[0.15em] uppercase text-[#C88A2E]">
                  <span className="w-6 h-0.5 bg-[#C88A2E]" />
                  {t.services.eyebrow}
                </div>
                <h2 className="text-3xl sm:text-4xl font-extrabold text-[#0B0F17] tracking-tight mt-3">
                  {t.services.title}
                </h2>
              </div>
              <p className="text-xs sm:text-sm text-slate-500 max-w-sm">
                {t.services.desc}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {services.map((srv) => (
                <div key={srv.id} className="bg-[#F7F6F2] border border-[#E5E1D8] rounded-2xl p-7 flex flex-col justify-between hover:border-[#C88A2E]/60 hover:shadow-md transition">
                  <div>
                    <div className="w-12 h-12 rounded-xl bg-[#0B0F17] flex items-center justify-center mb-5">
                      <ServiceIcon name={srv.icon_name} />
                    </div>
                    <h3 className="text-lg font-extrabold text-[#0B0F17] tracking-tight">{isNe ? (srv.title_np || srv.title) : srv.title}</h3>
                    {!isNe && srv.title_np && <div className="text-xs font-semibold text-[#9A6719] mt-0.5">{srv.title_np}</div>}
                    {isNe && srv.title_np && <div className="text-[11px] font-semibold text-[#9A6719] mt-0.5">{srv.title}</div>}
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed mt-3">{srv.description}</p>
                  </div>
                  <button
                    onClick={() => {
                      setInq((prev) => ({ ...prev, service_type: srv.title }));
                      scrollTo('contact');
                    }}
                    className="mt-6 text-xs font-extrabold text-[#0B0F17] hover:text-[#C88A2E] inline-flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <span>{t.services.reqSpec}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </section>
      );
    }

    if (sec.id === 'projects') {
      return (
        <section key="projects" id="projects" className="py-20 lg:py-24 max-w-7xl mx-auto px-5 sm:px-8 lg:px-12">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 mb-11">
            <div>
              <div className="inline-flex items-center gap-2.5 text-[11px] font-extrabold tracking-[0.15em] uppercase text-[#C88A2E]">
                <span className="w-6 h-0.5 bg-[#C88A2E]" />
                {t.projects.eyebrow}
              </div>
              <h2 className="text-3xl sm:text-4xl font-extrabold text-[#0B0F17] tracking-tight mt-3">
                {t.projects.title}
              </h2>
            </div>

            <div className="flex flex-wrap gap-2">
              {Object.entries(catLabels).map(([k, lbl]) => (
                <button
                  key={k}
                  onClick={() => setActiveCat(k)}
                  className={`px-4 py-2 rounded-full text-xs font-bold border transition cursor-pointer ${
                    activeCat === k
                      ? 'bg-[#0B0F17] text-white border-[#0B0F17]'
                      : 'bg-white text-slate-600 border-[#DDD8CD] hover:border-[#0B0F17]'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          {filteredProjects.length === 0 ? (
            <div className="bg-white border border-[#E5E1D8] rounded-2xl p-12 text-center text-sm text-slate-500">
              {t.projects.empty}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {filteredProjects.map((p) => (
                <div
                  key={p.id}
                  onClick={() => setSelectedProject(p)}
                  className="bg-white border border-[#E5E1D8] rounded-2xl overflow-hidden hover:shadow-lg hover:border-[#C88A2E]/60 transition cursor-pointer flex flex-col"
                >
                  <div className="relative h-64 sm:h-72 overflow-hidden bg-slate-900">
                    <img
                      src={p.cover_image || '/images/project-highway.jpg'}
                      alt={p.title}
                      onError={(e) => { e.currentTarget.src = '/images/project-highway.jpg'; }}
                      className="w-full h-full object-cover hover:scale-[1.03] transition duration-500"
                    />
                    <span
                      className={`absolute top-4 left-4 px-3 py-1 rounded-full text-[10px] font-extrabold tracking-widest uppercase ${
                        p.status === 'completed' ? 'bg-[#0F766E] text-white' : 'bg-[#C88A2E] text-white'
                      }`}
                    >
                      {p.status === 'completed' ? t.projects.completed : t.projects.ongoing}{Number(p.is_jv) === 1 ? ' · JV' : ''}
                    </span>
                    <span className="absolute top-4 right-4 px-3 py-1 rounded-full text-[10px] font-bold bg-[#0B0F17]/80 text-white capitalize">
                      {catLabels[p.category] || p.category}
                    </span>
                  </div>
                  <div className="p-6 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="text-[11px] font-bold text-[#9A6719] uppercase tracking-wider">
                        {[p.location, p.fiscal_year_bs].filter(Boolean).join(' · ')}
                      </div>
                      <h3 className="text-xl font-extrabold text-[#0B0F17] mt-1.5 tracking-tight">{isNe ? (p.title_np || p.title) : p.title}</h3>
                      {!isNe && p.title_np && <div className="text-xs font-semibold text-slate-500 mt-0.5">{p.title_np}</div>}
                      {isNe && p.title_np && <div className="text-[11px] font-semibold text-slate-500 mt-0.5">{p.title}</div>}
                      <p className="text-sm text-slate-600 leading-relaxed mt-2.5">{p.summary}</p>
                    </div>
                    <div className="mt-5 pt-4 border-t border-[#F0EDE6] flex items-center justify-between text-xs font-extrabold">
                      <span className="text-slate-600 truncate pr-3">{p.client_agency || 'Civil Infrastructure'}</span>
                      <span className="text-[#C88A2E] shrink-0">{t.projects.viewDetails}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      );
    }

    if (sec.id === 'fleet' && equipment.length > 0) {
      return (
        <section key="fleet" id="fleet" className="py-20 lg:py-24 bg-[#0B0F17] text-white">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 mb-10">
              <div>
                <div className="inline-flex items-center gap-2.5 text-[11px] font-extrabold tracking-[0.15em] uppercase text-[#E4B05A]">
                  <span className="w-6 h-0.5 bg-[#E4B05A]" />
                  {t.fleet.eyebrow}
                </div>
                <h2 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight mt-3">
                  {t.fleet.title}
                </h2>
                <p className="text-sm text-slate-400 mt-2.5 max-w-xl">
                  {t.fleet.desc}
                </p>
              </div>
              <button
                onClick={() => {
                  setInq((prev) => ({ ...prev, service_type: 'Equipment / Fleet Inquiry' }));
                  scrollTo('contact');
                }}
                className="h-11 px-5 rounded-xl border border-white/25 hover:bg-white/10 text-xs font-bold text-white transition cursor-pointer self-start md:self-auto"
              >
                {t.fleet.cta}
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-7">
                <img
                  src={equipment[0]?.image_url || '/images/fleet-machinery.jpg'}
                  alt="R.P. Builders Heavy Fleet"
                  onError={(e) => { e.currentTarget.src = '/images/fleet-machinery.jpg'; }}
                  className="w-full h-[320px] sm:h-[420px] object-cover rounded-2xl border border-white/10"
                />
              </div>
              <div className="lg:col-span-5 space-y-3.5">
                {equipment.map((eq) => (
                  <div key={eq.id} className="bg-[#141B29] border border-[#243045] rounded-2xl p-5 flex items-center justify-between gap-4">
                    <div>
                      <h4 className="text-sm sm:text-[15px] font-extrabold text-white">{eq.name}</h4>
                      <p className="text-xs text-slate-400 mt-1 leading-relaxed">{eq.description}</p>
                    </div>
                    {eq.quantity_label && (
                      <span className="px-3 py-1 rounded-full bg-amber-500/15 text-[#E4B05A] text-[10.5px] font-extrabold shrink-0 whitespace-nowrap">
                        {eq.quantity_label}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      );
    }

    if (sec.id === 'team') {
      return (
        <section key="team" id="team" className="py-20 lg:py-24 max-w-7xl mx-auto px-5 sm:px-8 lg:px-12">
          <div className="inline-flex items-center gap-2.5 text-[11px] font-extrabold tracking-[0.15em] uppercase text-[#C88A2E]">
            <span className="w-6 h-0.5 bg-[#C88A2E]" />
            {t.team.eyebrow}
          </div>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-[#0B0F17] tracking-tight mt-3">
            {t.team.title}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mt-9">
            {team.map((m) => (
              <div key={m.id} className="bg-white border border-[#E5E1D8] rounded-2xl p-6 flex items-start gap-4">
                {m.photo_url ? (
                  <img src={m.photo_url} alt={m.name} className="w-16 h-16 rounded-xl object-cover border border-[#E5E1D8] shrink-0" />
                ) : (
                  <div className="w-16 h-16 rounded-xl bg-[#0B0F17] text-[#E4B05A] font-extrabold text-lg flex items-center justify-center shrink-0">
                    {m.initials || 'RP'}
                  </div>
                )}
                <div className="min-w-0">
                  <h4 className="text-sm sm:text-base font-extrabold text-[#0B0F17]">{m.name}</h4>
                  <div className="text-xs font-bold text-[#C88A2E] mt-0.5">{m.role}</div>
                  <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">{m.bio}</p>
                </div>
              </div>
            ))}
          </div>

          {testimonials.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mt-10">
              {testimonials.map((t) => (
                <div key={t.id} className="bg-[#0B0F17] text-white rounded-2xl p-7 border border-slate-800">
                  <p className="text-sm text-slate-200 leading-relaxed italic">“{t.quote}”</p>
                  <div className="mt-4 pt-4 border-t border-white/10 text-xs">
                    <span className="font-extrabold text-white">{t.author_name}</span>
                    {t.organization && <span className="text-[#E4B05A]"> · {t.organization}</span>}
                  </div>
                </div>
              ))}
            </div>
          )}

          {Array.isArray(settings.partners) && settings.partners.length > 0 && (
            <div className="mt-12 bg-white border border-[#E5E1D8] rounded-2xl px-7 py-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="text-[11px] font-extrabold tracking-[0.12em] uppercase text-slate-500">
                {isNe ? t.team.partnersLabel : (settings.partners_label || t.team.partnersLabel)}
              </div>
              <div className="flex flex-wrap gap-x-8 gap-y-2 text-xs sm:text-sm font-extrabold text-slate-700">
                {settings.partners.map((pt, i) => <span key={i}>{pt}</span>)}
              </div>
            </div>
          )}
        </section>
      );
    }

    if (sec.id === 'notices' && notices.length > 0) {
      return (
        <section key="notices" id="notices" className="py-16 bg-amber-50/60 border-y border-amber-200/70">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12">
            <div className="flex items-center gap-2 text-xs font-extrabold tracking-[0.14em] uppercase text-[#9A6719] mb-4">
              <Megaphone className="w-4 h-4" /> {t.notices.heading}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {notices.map((n) => (
                <div key={n.id} className="bg-white border border-amber-200 rounded-2xl p-5">
                  <div className="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider mb-2">
                    <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900">{n.notice_type}</span>
                    <span className="text-slate-400 font-mono">{n.date_bs}</span>
                  </div>
                  <h4 className="text-sm font-extrabold text-[#0B0F17]">{n.title}</h4>
                  <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{n.summary || n.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      );
    }

    if (sec.id === 'contact') {
      return (
        <section key="contact" id="contact" className="py-20 lg:py-24 bg-white border-t border-[#EAE6DD]">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12">
            <div className="inline-flex items-center gap-2.5 text-[11px] font-extrabold tracking-[0.15em] uppercase text-[#C88A2E]">
              <span className="w-6 h-0.5 bg-[#C88A2E]" />
              {t.contact.eyebrow}
            </div>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-[#0B0F17] tracking-tight mt-3 mb-10">
              {t.contact.title}
            </h2>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-5 bg-[#0B0F17] text-white rounded-3xl p-7 sm:p-9 border border-slate-800 space-y-5">
                <div className="pb-4 border-b border-white/10">
                  <div className="text-[10.5px] font-extrabold text-[#E4B05A] tracking-[0.12em] uppercase">{t.contact.headOffice}</div>
                  <div className="text-sm sm:text-base font-bold mt-1 flex items-start gap-2">
                    <MapPin className="w-4 h-4 text-[#E4B05A] mt-0.5 shrink-0" />
                    <span>{settings.address}</span>
                  </div>
                  {settings.registered_office && (
                    <div className="text-xs text-slate-400 mt-1.5 pl-6">
                      {t.contact.regOffice}: {settings.registered_office}
                    </div>
                  )}
                </div>

                {(settings.phone || settings.whatsapp) && (
                  <div className="pb-4 border-b border-white/10">
                    <div className="text-[10.5px] font-extrabold text-[#E4B05A] tracking-[0.12em] uppercase">{t.contact.phone}</div>
                    <div className="text-sm sm:text-base font-bold mt-1 flex items-center gap-2">
                      <Phone className="w-4 h-4 text-[#E4B05A]" />
                      <a href={`tel:${settings.phone || settings.whatsapp}`} className="hover:text-[#E4B05A]">
                        {settings.phone || settings.whatsapp}
                      </a>
                    </div>
                  </div>
                )}

                {settings.email && (
                  <div className="pb-4 border-b border-white/10">
                    <div className="text-[10.5px] font-extrabold text-[#E4B05A] tracking-[0.12em] uppercase">{t.contact.email}</div>
                    <div className="text-sm sm:text-base font-bold mt-1 flex items-center gap-2">
                      <Mail className="w-4 h-4 text-[#E4B05A]" />
                      <a href={`mailto:${settings.email}`} className="hover:text-[#E4B05A] break-all">
                        {settings.email}
                      </a>
                    </div>
                  </div>
                )}

                <div>
                  <div className="text-[10.5px] font-extrabold text-[#E4B05A] tracking-[0.12em] uppercase">{t.contact.hours}</div>
                  <div className="text-sm font-bold mt-1 flex items-center gap-2">
                    <Clock className="w-4 h-4 text-[#E4B05A]" />
                    <span>{settings.office_hours}</span>
                  </div>
                </div>

                {settings.map_embed_url && (
                  <div className="rounded-xl overflow-hidden border border-white/15 h-44 bg-slate-900">
                    <iframe
                      title="Office Map"
                      src={settings.map_embed_url}
                      className="w-full h-full border-0"
                      loading="lazy"
                    />
                  </div>
                )}
              </div>

              <div className="lg:col-span-7 bg-[#F7F6F2] border border-[#E5E1D8] rounded-3xl p-7 sm:p-10">
                <h3 className="text-xl font-extrabold text-[#0B0F17]">{t.contact.formTitle}</h3>
                <p className="text-xs sm:text-sm text-slate-500 mt-1 mb-6">
                  {t.contact.formDesc}
                </p>

                {sentOk && (
                  <div className="mb-5 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>{t.contact.sentOk}</span>
                  </div>
                )}

                <form onSubmit={handleInquiry} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-800 mb-1.5">{t.contact.name}</label>
                      <input
                        type="text"
                        required
                        value={inq.full_name}
                        onChange={(e) => setInq({ ...inq, full_name: e.target.value })}
                        placeholder={t.contact.namePh}
                        className="w-full h-11 px-3.5 rounded-xl bg-white border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#C88A2E]/40 focus:border-[#0B0F17]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-800 mb-1.5">{t.contact.org}</label>
                      <input
                        type="text"
                        value={inq.organization}
                        onChange={(e) => setInq({ ...inq, organization: e.target.value })}
                        placeholder={t.contact.orgPh}
                        className="w-full h-11 px-3.5 rounded-xl bg-white border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#C88A2E]/40 focus:border-[#0B0F17]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-800 mb-1.5">{t.contact.phoneLbl}</label>
                      <input
                        type="tel"
                        required
                        value={inq.phone}
                        onChange={(e) => setInq({ ...inq, phone: e.target.value })}
                        placeholder="+977 98XXXXXXXX"
                        className="w-full h-11 px-3.5 rounded-xl bg-white border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#C88A2E]/40 focus:border-[#0B0F17]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-800 mb-1.5">{t.contact.emailLbl}</label>
                      <input
                        type="email"
                        value={inq.email}
                        onChange={(e) => setInq({ ...inq, email: e.target.value })}
                        placeholder={t.contact.emailPh}
                        className="w-full h-11 px-3.5 rounded-xl bg-white border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#C88A2E]/40 focus:border-[#0B0F17]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-800 mb-1.5">{t.contact.serviceType}</label>
                    <select
                      value={inq.service_type}
                      onChange={(e) => setInq({ ...inq, service_type: e.target.value })}
                      className="w-full h-11 px-3.5 rounded-xl bg-white border border-slate-300 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#C88A2E]/40 focus:border-[#0B0F17]"
                    >
                      {services.map((s) => <option key={s.id} value={s.title}>{isNe ? (s.title_np || s.title) : s.title}</option>)}
                      <option value="Equipment / Fleet Inquiry">{t.contact.optFleet}</option>
                      <option value="Joint Venture / Tender">{t.contact.optJv}</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-800 mb-1.5">{t.contact.message}</label>
                    <textarea
                      required
                      rows={4}
                      value={inq.message}
                      onChange={(e) => setInq({ ...inq, message: e.target.value })}
                      placeholder={t.contact.messagePh}
                      className="w-full p-3.5 rounded-xl bg-white border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#C88A2E]/40 focus:border-[#0B0F17]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={sending}
                    className="w-full h-12 rounded-xl bg-[#C88A2E] hover:bg-[#b57b24] text-white font-bold text-sm inline-flex items-center justify-center gap-2 shadow-md transition cursor-pointer disabled:opacity-50"
                  >
                    <span>{sending ? t.contact.submitting : t.contact.submit}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </form>
              </div>
            </div>
          </div>
        </section>
      );
    }

    return null;
  };

  if (loading && !data) {
    return (
      <div className="min-h-screen bg-[#0B0F17] text-white flex flex-col items-center justify-center gap-3">
        <img src="/logo.png" alt="R.P. Builders" className="w-14 h-14 rounded-2xl border border-amber-400/40 animate-pulse" />
        <div className="text-xs font-bold tracking-widest uppercase text-[#E4B05A]">{t.loading}</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F6F2] text-slate-900 pb-14 lg:pb-0">
      {/* Top Utility Bar */}
      <div className="hidden md:block bg-[#0B0F17] text-slate-300 text-[11.5px] border-b border-white/10">
        <div className="max-w-7xl mx-auto px-8 lg:px-12 h-9 flex items-center justify-between">
          <div className="flex items-center gap-5">
            <span className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#E4B05A]" />
              {settings.address}
            </span>
            {settings.email && <span>{settings.email}</span>}
            {settings.phone && <span>{settings.phone}</span>}
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => switchLang('en')}
              className={`px-2.5 py-0.5 rounded font-bold transition cursor-pointer ${!isNe ? 'bg-[#E4B05A] text-[#0B0F17]' : 'text-slate-300 hover:text-white'}`}
            >
              EN
            </button>
            <button
              onClick={() => switchLang('ne')}
              className={`px-2.5 py-0.5 rounded font-bold transition cursor-pointer ${isNe ? 'bg-[#E4B05A] text-[#0B0F17]' : 'text-slate-300 hover:text-white'}`}
            >
              नेपाली
            </button>
          </div>
        </div>
      </div>

      {/* Main Sticky Navigation */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#E8E4DC]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12 h-[74px] flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-3 min-w-0">
            <img
              src={settings.logo_url || '/logo.png'}
              alt="R.P. Builders Logo"
              onError={(e) => { e.currentTarget.src = '/logo.png'; }}
              className="w-11 h-11 rounded-xl object-cover bg-[#08090A] border border-[#0B0F17] shrink-0"
            />
            <div className="min-w-0">
              <div className="text-base font-extrabold tracking-tight text-[#0B0F17] leading-none truncate">
                {isNe
                  ? (settings.brand_name_np || 'आर. पी. विल्डर्स प्रा. लि.')
                  : (settings.brand_name?.replace(/\s*PVT\.?\s*LTD\.?/i, '') || 'R.P. BUILDERS')}
              </div>
              <div className="text-[10.5px] font-bold text-[#9A6719] mt-1 truncate">
                {isNe
                  ? (settings.brand_name || 'R.P. BUILDERS PVT. LTD.')
                  : (settings.brand_name_np || 'आर. पी. विल्डर्स प्रा. लि.')}
              </div>
            </div>
          </Link>

          <nav className="hidden lg:flex items-center gap-7 text-[13px] font-semibold text-slate-700">
            <button onClick={() => scrollTo('hero')} className="hover:text-[#0B0F17] cursor-pointer">{t.nav.home}</button>
            <button onClick={() => scrollTo('about')} className="hover:text-[#0B0F17] cursor-pointer">{t.nav.about}</button>
            <button onClick={() => scrollTo('services')} className="hover:text-[#0B0F17] cursor-pointer">{t.nav.services}</button>
            <button onClick={() => scrollTo('projects')} className="hover:text-[#0B0F17] cursor-pointer">{t.nav.projects}</button>
            <button onClick={() => scrollTo('fleet')} className="hover:text-[#0B0F17] cursor-pointer">{t.nav.fleet}</button>
            <button onClick={() => scrollTo('team')} className="hover:text-[#0B0F17] cursor-pointer">{t.nav.team}</button>
            <button onClick={() => scrollTo('contact')} className="hover:text-[#0B0F17] cursor-pointer">{t.nav.contact}</button>
          </nav>

          <div className="hidden lg:flex items-center gap-2.5">
            <div className="inline-flex rounded-lg border border-slate-300 overflow-hidden text-[11px] font-bold">
              <button
                onClick={() => switchLang('en')}
                className={`px-2.5 h-10 transition cursor-pointer ${!isNe ? 'bg-[#0B0F17] text-white' : 'bg-white text-slate-700 hover:bg-slate-50'}`}
              >
                EN
              </button>
              <button
                onClick={() => switchLang('ne')}
                className={`px-2.5 h-10 transition cursor-pointer ${isNe ? 'bg-[#0B0F17] text-white' : 'bg-white text-slate-700 hover:bg-slate-50'}`}
              >
                नेपाली
              </button>
            </div>
            <button
              onClick={() => scrollTo('contact')}
              className="h-10 px-5 rounded-lg bg-[#C88A2E] hover:bg-[#b57b24] text-xs font-bold text-white inline-flex items-center transition cursor-pointer"
            >
              {t.nav.quote}
            </button>
          </div>

          <div className="flex lg:hidden items-center gap-2">
            <button
              onClick={() => switchLang(isNe ? 'en' : 'ne')}
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-[11px] font-extrabold text-[#0B0F17] cursor-pointer"
            >
              {isNe ? 'EN' : 'नेपाली'}
            </button>
            <button
              onClick={() => setMenuOpen((v) => !v)}
              className="p-2 rounded-lg text-[#0B0F17] hover:bg-slate-100 cursor-pointer"
              aria-label="Toggle Menu"
            >
              {menuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer (Public visitors only — NO login button shown) */}
        {menuOpen && (
          <div className="lg:hidden bg-[#0B0F17] text-white px-6 py-6 space-y-4 border-t border-slate-800">
            {[
              ['hero', t.mobNav.hero],
              ['about', t.mobNav.about],
              ['services', t.mobNav.services],
              ['projects', t.mobNav.projects],
              ['fleet', t.mobNav.fleet],
              ['team', t.mobNav.team],
              ['contact', t.mobNav.contact],
            ].map(([id, lbl]) => (
              <button
                key={id}
                onClick={() => scrollTo(id)}
                className="block w-full text-left text-lg font-extrabold hover:text-[#E4B05A] cursor-pointer"
              >
                {lbl}
              </button>
            ))}
            <div className="pt-4 border-t border-white/10">
              <button onClick={() => scrollTo('contact')} className="w-full h-11 rounded-xl bg-[#C88A2E] font-bold text-sm cursor-pointer">
                {t.nav.quote}
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Dynamic CMS-Ordered Sections */}
      {sectionOrder.map((sec) => renderSection(sec))}

      {/* Editorial Footer */}
      <footer className="bg-[#080B11] text-slate-300 border-t-2 border-[#C88A2E]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12 py-14 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10 border-b border-white/10">
          <div>
            <div className="flex items-center gap-3">
              <img
                src={settings.logo_url || '/logo.png'}
                alt="R.P. Builders"
                onError={(e) => { e.currentTarget.src = '/logo.png'; }}
                className="w-11 h-11 rounded-xl object-cover bg-[#08090A] border border-amber-400/40"
              />
              <div>
                <div className="text-base font-extrabold text-white">{settings.brand_name?.replace(/\s*PVT\.?\s*LTD\.?/i, '') || 'R.P. BUILDERS'}</div>
                <div className="text-[10.5px] font-bold text-[#E4B05A]">{settings.brand_name_np}</div>
              </div>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed mt-4 max-w-xs">{settings.footer_text}</p>
            {(settings.facebook_url || settings.linkedin_url) && (
              <div className="flex gap-3 mt-4 text-xs font-bold text-[#E4B05A]">
                {settings.facebook_url && <a href={settings.facebook_url} target="_blank" rel="noreferrer" className="hover:underline inline-flex items-center gap-1">Facebook <ExternalLink className="w-3 h-3" /></a>}
                {settings.linkedin_url && <a href={settings.linkedin_url} target="_blank" rel="noreferrer" className="hover:underline inline-flex items-center gap-1">LinkedIn <ExternalLink className="w-3 h-3" /></a>}
              </div>
            )}
          </div>

          <div>
            <div className="text-xs font-extrabold tracking-widest uppercase text-white mb-4">{t.footer.company}</div>
            <div className="space-y-2.5 text-xs text-slate-400 flex flex-col items-start">
              <button onClick={() => scrollTo('about')} className="hover:text-white cursor-pointer">{t.footer.aboutUs}</button>
              <button onClick={() => scrollTo('projects')} className="hover:text-white cursor-pointer">{t.footer.projects}</button>
              <button onClick={() => scrollTo('fleet')} className="hover:text-white cursor-pointer">{t.footer.fleet}</button>
              <button onClick={() => scrollTo('team')} className="hover:text-white cursor-pointer">{t.footer.team}</button>
            </div>
          </div>

          <div>
            <div className="text-xs font-extrabold tracking-widest uppercase text-white mb-4">{t.footer.services}</div>
            <div className="space-y-2.5 text-xs text-slate-400">
              {services.slice(0, 5).map((s) => <div key={s.id}>{isNe ? (s.title_np || s.title) : s.title}</div>)}
            </div>
          </div>

          <div>
            <div className="text-xs font-extrabold tracking-widest uppercase text-white mb-4">{t.footer.contactCol}</div>
            <p className="text-xs text-slate-400 leading-relaxed mb-3">{settings.address}</p>
            {settings.phone && <p className="text-xs text-slate-300 font-semibold mb-1">{settings.phone}</p>}
            {settings.email && <p className="text-xs text-slate-400 break-all mb-4">{settings.email}</p>}
            <button
              onClick={() => scrollTo('contact')}
              className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-[#C88A2E] hover:bg-[#b57b24] text-xs font-bold text-white transition cursor-pointer"
            >
              <span>{t.footer.quoteBtn}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12 py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-500">
          <span>© २०८३ {isNe ? (settings.brand_name_np || 'आर. पी. विल्डर्स प्रा. लि.') : (settings.brand_name || 'R.P. Builders Pvt. Ltd.')} · {t.footer.rights}</span>
          <span>{t.footer.devBy} <strong className="text-slate-300">Nirmala Tech Innovations</strong></span>
        </div>
      </footer>

      {/* Mobile Sticky Action Bar (NO login link shown) */}
      <div className="fixed bottom-0 inset-x-0 lg:hidden bg-[#0B0F17] text-white h-14 grid grid-cols-2 border-t border-white/15 z-40 text-xs font-bold">
        {settings.phone ? (
          <a href={`tel:${settings.phone}`} className="flex items-center justify-center gap-1.5 border-r border-white/10">
            <Phone className="w-3.5 h-3.5 text-[#E4B05A]" /> {t.mobileBar.call}
          </a>
        ) : (
          <button onClick={() => scrollTo('about')} className="flex items-center justify-center gap-1.5 border-r border-white/10 cursor-pointer">
            {t.mobileBar.about}
          </button>
        )}
        <button onClick={() => scrollTo('contact')} className="flex items-center justify-center gap-1.5 text-[#E4B05A] cursor-pointer">
          <Mail className="w-3.5 h-3.5" /> {t.mobileBar.inquiry}
        </button>
      </div>

      {/* Project Detail Modal */}
      {selectedProject && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setSelectedProject(null)}
        >
          <div
            className="bg-white rounded-3xl max-w-2xl w-full overflow-hidden shadow-2xl max-h-[90vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative h-60 sm:h-72 bg-slate-900 shrink-0">
              <img
                src={selectedProject.cover_image || '/images/project-highway.jpg'}
                alt={selectedProject.title}
                className="w-full h-full object-cover"
              />
              <button
                onClick={() => setSelectedProject(null)}
                aria-label={t.projects.close}
                className="absolute top-4 right-4 w-9 h-9 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 sm:p-8 overflow-y-auto space-y-4">
              <div className="flex flex-wrap gap-2 text-[10.5px] font-extrabold uppercase tracking-wider">
                <span className={`px-2.5 py-1 rounded-full ${selectedProject.status === 'completed' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                  {selectedProject.status === 'completed' ? t.projects.completed : t.projects.ongoing}
                </span>
                {Number(selectedProject.is_jv) === 1 && (
                  <span className="px-2.5 py-1 rounded-full bg-blue-100 text-blue-800">{t.projects.jv}</span>
                )}
                {selectedProject.fiscal_year_bs && (
                  <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">{selectedProject.fiscal_year_bs}</span>
                )}
              </div>
              <div>
                <h3 className="text-2xl font-extrabold text-[#0B0F17]">{isNe ? (selectedProject.title_np || selectedProject.title) : selectedProject.title}</h3>
                {!isNe && selectedProject.title_np && <div className="text-sm font-semibold text-[#9A6719] mt-0.5">{selectedProject.title_np}</div>}
                {isNe && selectedProject.title_np && <div className="text-sm font-semibold text-[#9A6719] mt-0.5">{selectedProject.title}</div>}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-[#F7F6F2] p-4 rounded-xl border border-[#E5E1D8]">
                <div><span className="text-slate-500 block">{t.projects.location}</span><strong>{selectedProject.location || 'Nepal'}</strong></div>
                <div><span className="text-slate-500 block">{t.projects.clientRef}</span><strong>{selectedProject.client_agency || 'Public / Private Sector'}</strong></div>
              </div>
              <p className="text-sm text-slate-700 leading-relaxed">{selectedProject.details || selectedProject.summary}</p>
              <button
                onClick={() => {
                  setInq((prev) => ({ ...prev, service_type: selectedProject.title }));
                  setSelectedProject(null);
                  scrollTo('contact');
                }}
                className="w-full h-11 rounded-xl bg-[#C88A2E] hover:bg-[#b57b24] text-white font-bold text-sm cursor-pointer"
              >
                {t.projects.inquireSimilar}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
