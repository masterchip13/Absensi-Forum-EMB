import React, { useState } from 'react';
import { User, UserRole } from '../types';
import { StorageService } from '../data/storage';
import { TutWuriLogo, MarchingBandLogo } from './Logos';
import { Shield, UserCheck, Users, ClipboardCheck, ArrowRight, Eye, EyeOff, AlertCircle } from 'lucide-react';

interface LoginViewProps {
  onLoginSuccess: (user: User) => void;
}

export const LoginView: React.FC<LoginViewProps> = ({ onLoginSuccess }) => {
  const [roleTab, setRoleTab] = useState<UserRole>('pelatih');
  const [username, setUsername] = useState('coach');
  const [password, setPassword] = useState('coach123');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const existingUsers = StorageService.getUsers();
  const asistenAccounts = existingUsers.filter(u => u.role === 'asisten_pelatih' && u.active !== false);
  const pembinaAccounts = existingUsers.filter(u => u.role === 'pembina' && u.active !== false);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const users = StorageService.getUsers();
    const cleanUser = username.trim().toLowerCase();

    const matchedInRole = users.find(
      u => u.username.toLowerCase() === cleanUser &&
           u.password === password &&
           (u.role === roleTab || (roleTab === 'pelatih' && (u.role as string) === 'coach'))
    );

    const found = matchedInRole || users.find(
      u => u.username.toLowerCase() === cleanUser && u.password === password
    );

    if (found) {
      if (found.active === false) {
        setErrorMsg('Akun Anda dinonaktifkan oleh Administrator. Silakan hubungi admin.');
        return;
      }
      StorageService.setCurrentUser(found);
      onLoginSuccess(found);
    } else {
      const roleLabel =
        roleTab === 'admin'
          ? 'Administrator'
          : roleTab === 'asisten_pelatih'
          ? 'Asisten Pelatih'
          : roleTab === 'pembina'
          ? 'Pembina'
          : 'Pelatih';
      setErrorMsg(`Username atau kata sandi ${roleLabel} tidak sesuai.`);
    }
  };

  const selectRoleTab = (nextRole: UserRole) => {
    setRoleTab(nextRole);
    setErrorMsg(null);
    if (nextRole === 'pelatih') {
      setUsername('coach');
      setPassword('coach123');
    } else if (nextRole === 'admin') {
      setUsername('admin');
      setPassword('admin123');
    } else if (nextRole === 'pembina') {
      if (pembinaAccounts.length > 0) {
        setUsername(pembinaAccounts[0].username);
        setPassword(pembinaAccounts[0].password || '');
      } else {
        setUsername('');
        setPassword('');
      }
    } else {
      if (asistenAccounts.length > 0) {
        setUsername(asistenAccounts[0].username);
        setPassword(asistenAccounts[0].password || '');
      } else {
        setUsername('');
        setPassword('');
      }
    }
  };

  const setPreset = (role: UserRole, user: string, pass: string) => {
    setRoleTab(role);
    setUsername(user);
    setPassword(pass);
    setErrorMsg(null);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-center items-center px-4 py-8 font-sans">
      <div className="w-full max-w-md bg-slate-900 rounded-2xl border border-slate-800 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-6 pt-7 pb-5 text-center border-b border-slate-800">
          <div className="flex items-center justify-center gap-3 mb-4">
            <TutWuriLogo className="w-11 h-11" />
            <MarchingBandLogo className="w-11 h-11" />
          </div>
          <h1 className="text-lg font-bold tracking-tight text-white leading-snug">
            Absensi Marching Band
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Forum Ekstrakurikuler · Presensi QR & Rekapitulasi Laporan
          </p>
        </div>

        {/* Segmented Role Switcher (Pelatih, Asisten, Pembina, Admin) */}
        <div className="px-6 pt-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 bg-slate-950 p-1 rounded-xl border border-slate-800 gap-1">
            <button
              type="button"
              onClick={() => selectRoleTab('pelatih')}
              className={`py-2 px-2 rounded-lg text-xs font-semibold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                roleTab === 'pelatih'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5 shrink-0" />
              <span>Pelatih</span>
            </button>

            <button
              type="button"
              onClick={() => selectRoleTab('asisten_pelatih')}
              className={`py-2 px-2 rounded-lg text-xs font-semibold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                roleTab === 'asisten_pelatih'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Users className="w-3.5 h-3.5 shrink-0" />
              <span>Asisten</span>
            </button>

            <button
              type="button"
              onClick={() => selectRoleTab('pembina')}
              className={`py-2 px-2 rounded-lg text-xs font-semibold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                roleTab === 'pembina'
                  ? 'bg-violet-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <ClipboardCheck className="w-3.5 h-3.5 shrink-0" />
              <span>Pembina</span>
            </button>

            <button
              type="button"
              onClick={() => selectRoleTab('admin')}
              className={`py-2 px-2 rounded-lg text-xs font-semibold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                roleTab === 'admin'
                  ? 'bg-amber-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Shield className="w-3.5 h-3.5 shrink-0" />
              <span>Admin</span>
            </button>
          </div>
        </div>

        {/* Form */}
        <form onSubmit={handleLogin} className="p-6 space-y-4">
          {errorMsg && (
            <div className="p-3 bg-rose-950/70 border border-rose-800 rounded-xl text-rose-200 text-xs font-medium flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Username
            </label>
            <input
              type="text"
              required
              autoComplete="username"
              placeholder={
                roleTab === 'admin'
                  ? 'Masukkan username admin'
                  : roleTab === 'asisten_pelatih'
                  ? 'Masukkan username asisten'
                  : roleTab === 'pembina'
                  ? 'Masukkan username pembina'
                  : 'Masukkan username pelatih'
              }
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-sm text-white placeholder:text-slate-500 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/30 focus:outline-none transition"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Kata Sandi
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-3.5 pr-10 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-sm text-white placeholder:text-slate-500 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/30 focus:outline-none font-mono transition"
              />
              <button
                type="button"
                onClick={() => setShowPassword(prev => !prev)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-200 cursor-pointer"
                aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Quick Presets */}
          <div className="pt-1">
            <span className="text-[11px] text-slate-400 font-medium block mb-2">
              {roleTab === 'asisten_pelatih' && asistenAccounts.length === 0
                ? 'Akun Asisten dibuat oleh Administrator melalui menu Kelola Akun.'
                : roleTab === 'pembina' && pembinaAccounts.length === 0
                ? 'Akun Pembina hanya dapat ditambahkan oleh Administrator melalui menu Kelola Akun.'
                : 'Akses Cepat Akun:'}
            </span>
            <div className="flex flex-wrap gap-1.5">
              {roleTab === 'admin' && (
                <button
                  type="button"
                  onClick={() => setPreset('admin', 'admin', 'admin123')}
                  className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-lg text-[11px] font-medium transition cursor-pointer"
                >
                  Administrator (admin)
                </button>
              )}
              {roleTab === 'pelatih' && (
                <>
                  <button
                    type="button"
                    onClick={() => setPreset('pelatih', 'coach', 'coach123')}
                    className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-lg text-[11px] font-medium transition cursor-pointer"
                  >
                    Coach Hendra (coach)
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreset('pelatih', 'coach2', 'coach123')}
                    className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-lg text-[11px] font-medium transition cursor-pointer"
                  >
                    Coach Rizky (coach2)
                  </button>
                </>
              )}
              {roleTab === 'pembina' && pembinaAccounts.slice(0, 2).map(p => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPreset('pembina', p.username, p.password || '')}
                  className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-lg text-[11px] font-medium transition cursor-pointer"
                >
                  {p.name.split(',')[0]} ({p.username})
                </button>
              ))}
              {roleTab === 'asisten_pelatih' && asistenAccounts.slice(0, 2).map(a => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => setPreset('asisten_pelatih', a.username, a.password || '')}
                  className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-lg text-[11px] font-medium transition cursor-pointer"
                >
                  {a.name.split(',')[0]} ({a.username})
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            className={`w-full py-2.5 rounded-xl font-semibold text-sm transition flex items-center justify-center gap-2 cursor-pointer ${
              roleTab === 'admin'
                ? 'bg-amber-600 hover:bg-amber-500 text-white'
                : roleTab === 'asisten_pelatih'
                ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                : roleTab === 'pembina'
                ? 'bg-violet-600 hover:bg-violet-500 text-white'
                : 'bg-blue-600 hover:bg-blue-500 text-white'
            }`}
          >
            <span>
              Masuk{' '}
              {roleTab === 'admin'
                ? 'Administrator'
                : roleTab === 'asisten_pelatih'
                ? 'Asisten Pelatih'
                : roleTab === 'pembina'
                ? 'Pembina'
                : 'Pelatih'}
            </span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      </div>

      <p className="text-[11px] text-slate-500 mt-6 text-center">
        © 2026 Forum Ekstrakurikuler Marching Band
      </p>
    </div>
  );
};
