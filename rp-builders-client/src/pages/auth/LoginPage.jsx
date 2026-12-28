import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useCompany } from '../../contexts/CompanyContext';
import { Lock, User, ArrowRight, ArrowLeft, ShieldCheck, Eye, EyeOff } from 'lucide-react';
import toast from 'react-hot-toast';

export default function LoginPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const { company } = useCompany();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    const cleanUser = String(username || '').trim();
    const cleanPass = String(password || '').trim();

    if (!cleanUser || !cleanPass) {
      toast.error('Please enter both username and password');
      return;
    }

    try {
      setLoading(true);
      const res = await login(cleanUser, cleanPass);
      if (!res || !res.success) {
        toast.error(res?.message || 'Invalid username or password');
        return;
      }
      toast.success('Welcome to R.P. Builders Portal!');
      navigate('/portal', { replace: true });
    } catch (err) {
      toast.error(err.response?.data?.message || err?.message || 'Invalid username or password');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F6F2] grid grid-cols-1 lg:grid-cols-12">
      {/* Left Architectural Hero Panel */}
      <div className="relative hidden lg:flex lg:col-span-7 bg-[#0B0F17] text-white flex-col justify-between p-12 overflow-hidden">
        <img
          src="/images/hero-bridge.jpg"
          alt="R.P. Builders Infrastructure"
          className="absolute inset-0 w-full h-full object-cover opacity-40"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(155deg, rgba(11,15,23,0.93) 0%, rgba(11,15,23,0.72) 52%, rgba(11,15,23,0.96) 100%)',
          }}
        />

        <div className="relative z-10 flex items-center gap-3.5">
          <img
            src={company?.company_logo_data || '/logo.png'}
            alt="R.P. Builders Logo"
            onError={(e) => { e.currentTarget.src = '/logo.png'; }}
            className="w-12 h-12 rounded-xl object-cover bg-[#08090A] border border-amber-400/40 shrink-0"
          />
          <div>
            <h1 className="text-lg font-extrabold tracking-tight text-white">
              {company?.company_name || 'R.P. BUILDERS PVT. LTD.'}
            </h1>
            <p className="text-xs font-semibold text-[#E4B05A]">
              {company?.company_name_np || 'आर. पी. विल्डर्स प्रा. लि.'} · Chandranigahapur, Rautahat
            </p>
          </div>
        </div>

        <div className="relative z-10 max-w-xl space-y-5">
          <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-[11px] font-extrabold tracking-widest uppercase bg-amber-500/15 border border-amber-400/35 text-[#E4B05A]">
            <span className="w-2 h-2 rounded-full bg-[#E4B05A]" />
            Unified Enterprise Portal
          </span>
          <h2 className="text-4xl xl:text-5xl font-extrabold leading-[1.08] tracking-tight">
            One Login for Your Website CMS &amp; ERP.
          </h2>
          <p className="text-sm text-slate-300 leading-relaxed max-w-lg">
            Manage public company pages, projects, fleet, team, and quote inquiries alongside your
            construction accounting ERP — Day Book, vouchers, past fiscal years, JV sites, and A4 print reports.
          </p>

          <div className="grid grid-cols-2 gap-3.5 pt-3">
            <div className="bg-white/5 border border-white/10 rounded-2xl p-4 backdrop-blur-xs">
              <div className="text-sm font-bold text-white">Website CMS Studio</div>
              <div className="text-xs text-slate-400 mt-1">
                Edit logo, hero, services, projects, photos, team &amp; contact details live.
              </div>
            </div>
            <div className="bg-white/5 border border-white/10 rounded-2xl p-4 backdrop-blur-xs">
              <div className="text-sm font-bold text-white">Accounting &amp; Site ERP</div>
              <div className="text-xs text-slate-400 mt-1">
                Bilingual BS/AD vouchers, past FY import, JV sites, ledgers &amp; formal print.
              </div>
            </div>
          </div>
        </div>

        <div className="relative z-10 flex items-center justify-between text-xs text-slate-400 border-t border-white/10 pt-5">
          <span className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            Encrypted JWT Authentication · All-in-One Hosting
          </span>
          <span>Madhesh Province, Nepal</span>
        </div>
      </div>

      {/* Right Login Card Panel */}
      <div className="lg:col-span-5 bg-white flex flex-col justify-between p-6 sm:p-12">
        <div className="flex items-center justify-between">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-xs font-bold text-slate-600 hover:text-[#0B0F17] transition"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Public Website</span>
          </Link>

          <img
            src={company?.company_logo_data || '/logo.png'}
            alt="Logo"
            onError={(e) => { e.currentTarget.src = '/logo.png'; }}
            className="w-10 h-10 rounded-xl object-cover bg-[#08090A] lg:hidden"
          />
        </div>

        <div className="max-w-md w-full mx-auto my-10">
          <div className="mb-8">
            <div className="text-[11px] font-extrabold tracking-[0.14em] uppercase text-[#C88A2E]">
              Staff Access Only
            </div>
            <h2 className="text-3xl font-extrabold text-[#0B0F17] tracking-tight mt-1.5">
              Sign in to Portal
            </h2>
            <p className="text-sm text-slate-500 mt-2">
              Enter your authorized credentials to open the ERP Accounting &amp; Website CMS.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1.5">
                Username or Email
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  required
                  autoComplete="username"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck="false"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Enter your username"
                  className="w-full h-12 pl-10 pr-4 bg-slate-50 border border-slate-300 rounded-xl text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#C88A2E]/40 focus:border-[#0B0F17] focus:bg-white transition"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type={showPass ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full h-12 pl-10 pr-12 bg-slate-50 border border-slate-300 rounded-xl text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#C88A2E]/40 focus:border-[#0B0F17] focus:bg-white transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
                  aria-label="Toggle password visibility"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full h-12 mt-2 bg-[#0B0F17] hover:bg-[#192233] active:bg-black text-white font-bold text-sm rounded-xl shadow-lg shadow-slate-900/15 flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-50"
            >
              <span>{loading ? 'Authenticating...' : 'Sign In to Software Portal'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="mt-6 p-3.5 rounded-xl bg-[#FAF9F6] border border-[#E5E1D8] text-xs text-slate-600 leading-relaxed">
            <strong className="text-[#0B0F17]">Security Notice:</strong> Default credentials are
            disabled and hidden. Role-based permissions govern access to ERP accounting and CMS editing.
          </div>
        </div>

        <div className="text-center text-xs text-slate-400 pt-4 border-t border-slate-100">
          © २०८३ {company?.company_name || 'R.P. Builders Pvt. Ltd.'} · Developed by{' '}
          <span className="text-slate-600 font-semibold">Nirmala Tech Innovations</span>
        </div>
      </div>
    </div>
  );
}
