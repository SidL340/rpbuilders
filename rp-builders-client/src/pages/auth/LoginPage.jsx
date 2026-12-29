import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useCompany } from '../../contexts/CompanyContext';
import { authAPI } from '../../services/api';
import { Lock, User, ArrowRight, ArrowLeft, ShieldCheck, Eye, EyeOff, KeyRound, Smartphone } from 'lucide-react';
import toast from 'react-hot-toast';

export default function LoginPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);

  // Two-Factor Auth Step 2
  const [tempToken, setTempToken] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [useRecovery, setUseRecovery] = useState(false);

  // One-Time First-Run Setup (ONLY when DB has zero users!)
  const [needsSetup, setNeedsSetup] = useState(false);
  const [setupForm, setSetupForm] = useState({ name: '', username: '', email: '', password: '', confirmPassword: '' });

  const { login, verify2fa } = useAuth();
  const { company } = useCompany();
  const navigate = useNavigate();

  useEffect(() => {
    authAPI.setupStatus()
      .then((res) => { if (res.data?.data?.needs_setup) setNeedsSetup(true); })
      .catch(() => {});
  }, []);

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
      if (res.requires_2fa && res.temp_token) {
        setTempToken(res.temp_token);
        setOtpCode('');
        setUseRecovery(false);
        toast.success('Password verified! Enter your 6-digit Authenticator code.');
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

  const handleVerify2fa = async (e) => {
    e.preventDefault();
    const clean = String(otpCode || '').trim();
    if (!clean) return toast.error(useRecovery ? 'Enter a recovery code' : 'Enter the 6-digit code');
    try {
      setLoading(true);
      const res = await verify2fa(tempToken, clean);
      if (!res.success) {
        toast.error(res.message || 'Invalid verification code');
        return;
      }
      if (res.used_recovery_code) {
        toast(`Signed in with recovery code (${res.recovery_codes_remaining} left).`, { icon: '⚠️' });
      } else {
        toast.success('Two-factor login successful!');
      }
      navigate('/portal', { replace: true });
    } finally {
      setLoading(false);
    }
  };

  const handleFirstRunSetup = async (e) => {
    e.preventDefault();
    if (!setupForm.username.trim() || setupForm.password.length < 8) {
      return toast.error('Username and password (minimum 8 characters) are required');
    }
    if (setupForm.password !== setupForm.confirmPassword) {
      return toast.error('Passwords do not match');
    }
    try {
      setLoading(true);
      const res = await authAPI.setup({
        name: setupForm.name || 'Administrator',
        username: setupForm.username.trim(),
        email: setupForm.email.trim(),
        password: setupForm.password,
      });
      if (res.data?.success) {
        toast.success('Admin account created! Sign in now and enable 2FA.');
        setNeedsSetup(false);
        setSetupForm({ name: '', username: '', email: '', password: '', confirmPassword: '' });
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Setup failed');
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
          {needsSetup ? (
            <>
              <div className="mb-7">
                <div className="text-[11px] font-extrabold tracking-[0.14em] uppercase text-emerald-700">
                  One-Time Initialization
                </div>
                <h2 className="text-3xl font-extrabold text-[#0B0F17] tracking-tight mt-1.5">
                  Create Admin Account
                </h2>
                <p className="text-sm text-slate-500 mt-2">
                  No users exist yet. Create your private administrator login (this screen locks permanently afterward).
                </p>
              </div>
              <form onSubmit={handleFirstRunSetup} className="space-y-3.5 text-sm">
                <input type="text" required placeholder="Full Name" value={setupForm.name} onChange={(e) => setSetupForm({ ...setupForm, name: e.target.value })} className="w-full h-11 px-4 bg-slate-50 border border-slate-300 rounded-xl" />
                <input type="text" required placeholder="Admin Username" value={setupForm.username} onChange={(e) => setSetupForm({ ...setupForm, username: e.target.value })} className="w-full h-11 px-4 bg-slate-50 border border-slate-300 rounded-xl" />
                <input type="email" placeholder="Email (optional)" value={setupForm.email} onChange={(e) => setSetupForm({ ...setupForm, email: e.target.value })} className="w-full h-11 px-4 bg-slate-50 border border-slate-300 rounded-xl" />
                <input type="password" required minLength={8} placeholder="Password (min 8 chars)" value={setupForm.password} onChange={(e) => setSetupForm({ ...setupForm, password: e.target.value })} className="w-full h-11 px-4 bg-slate-50 border border-slate-300 rounded-xl" />
                <input type="password" required minLength={8} placeholder="Confirm Password" value={setupForm.confirmPassword} onChange={(e) => setSetupForm({ ...setupForm, confirmPassword: e.target.value })} className="w-full h-11 px-4 bg-slate-50 border border-slate-300 rounded-xl" />
                <button type="submit" disabled={loading} className="w-full h-12 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-xl cursor-pointer disabled:opacity-50">
                  {loading ? 'Creating...' : 'Create Administrator & Lock Setup'}
                </button>
              </form>
            </>
          ) : tempToken ? (
            <>
              <div className="mb-8">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold tracking-[0.14em] uppercase text-emerald-700">
                  <Smartphone className="w-4 h-4" />
                  Two-Factor Authentication
                </div>
                <h2 className="text-3xl font-extrabold text-[#0B0F17] tracking-tight mt-1.5">
                  {useRecovery ? 'Enter Recovery Code' : 'Authenticator Code'}
                </h2>
                <p className="text-sm text-slate-500 mt-2">
                  {useRecovery
                    ? 'Enter one of your unused 8-character recovery codes (XXXX-XXXX).'
                    : 'Open Google Authenticator, Microsoft Authenticator, or Authy and enter the 6-digit code.'}
                </p>
              </div>
              <form onSubmit={handleVerify2fa} className="space-y-4">
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    required
                    autoFocus
                    autoComplete="one-time-code"
                    inputMode={useRecovery ? 'text' : 'numeric'}
                    maxLength={useRecovery ? 12 : 6}
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    placeholder={useRecovery ? 'XXXX-XXXX' : '123456'}
                    className="w-full h-14 pl-10 pr-4 bg-slate-50 border border-slate-300 rounded-xl text-center text-xl font-mono font-extrabold tracking-[0.25em] text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-700 focus:bg-white"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full h-12 bg-[#0B0F17] hover:bg-[#192233] text-white font-bold text-sm rounded-xl flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <span>{loading ? 'Verifying...' : 'Verify & Open Portal'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <div className="flex items-center justify-between text-xs pt-2">
                  <button
                    type="button"
                    onClick={() => { setUseRecovery(v => !v); setOtpCode(''); }}
                    className="font-bold text-blue-700 hover:underline cursor-pointer"
                  >
                    {useRecovery ? 'Use 6-digit Authenticator app' : 'Use a Recovery Code'}
                  </button>
                  <button
                    type="button"
                    onClick={() => { setTempToken(''); setOtpCode(''); setPassword(''); }}
                    className="font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
                  >
                    Cancel &amp; Back
                  </button>
                </div>
              </form>
            </>
          ) : (
            <>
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
                <strong className="text-[#0B0F17]">Security Notice:</strong> Protected by rate limiting and optional Two-Factor Authenticator (2FA). Default credentials are never stored or shown.
              </div>
            </>
          )}
        </div>

        <div className="text-center text-xs text-slate-400 pt-4 border-t border-slate-100">
          © २०८३ {company?.company_name || 'R.P. Builders Pvt. Ltd.'} · Developed by{' '}
          <span className="text-slate-600 font-semibold">Nirmala Tech Innovations</span>
        </div>
      </div>
    </div>
  );
}
