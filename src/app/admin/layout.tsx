'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  Users,
  User,
  History,
  LogOut,
  Menu,
  X,
} from 'lucide-react';

export default function AdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const pathname = usePathname();
  const router = useRouter();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const navigation = [
    { name: 'Dashboard', href: '/admin/dashboard', icon: LayoutDashboard },
    { name: 'Kelola User', href: '/admin/kelola-user', icon: Users },
    { name: 'Riwayat AI', href: '/admin/history', icon: History },
    { name: 'Profile Admin', href: '/admin/profile', icon: User },
  ];

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('access_token');
    localStorage.removeItem('user');
    document.cookie = 'access_token=; path=/; max-age=0; SameSite=Lax';
    router.replace('/login');
  };

  return (
    <div className="min-h-screen bg-[#070b19] text-slate-200 flex flex-col md:flex-row">
      <aside className="hidden md:flex flex-col w-64 bg-[#0c142b] border-r border-slate-800/80 p-5 justify-between shrink-0 h-screen sticky top-0">
        <div className="space-y-8">
          <div className="flex items-center space-x-3 px-2">
            <img
              src="/logo-edumate.png"
              alt="EduMate AI"
              className="w-10 h-10 object-contain shrink-0"
            />
            <div>
              <h2 className="font-bold text-white text-base tracking-tight leading-tight">
                EduMate Admin
              </h2>
              <span className="text-[10px] text-cyan-400 font-semibold uppercase tracking-wider block">
                Panel Kontrol
              </span>
            </div>
          </div>

          <nav className="space-y-1.5">
            {navigation.map((item) => {
              const IconComp = item.icon;
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center space-x-3 px-4 py-3 rounded-2xl text-xs font-semibold transition-all ${isActive
                      ? 'bg-gradient-to-r from-blue-600 to-cyan-500 text-white shadow-lg shadow-cyan-950/50'
                      : 'text-slate-400 hover:text-white hover:bg-[#070b19]'
                    }`}
                >
                  <IconComp
                    className={`w-4 h-4 ${isActive ? 'text-white' : 'text-slate-400'
                      }`}
                  />
                  <span>{item.name}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="w-full bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30 text-xs font-semibold py-2.5 rounded-xl flex items-center justify-center space-x-2 cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>Keluar</span>
        </button>
      </aside>

      <div className="md:hidden bg-[#0c142b] border-b border-slate-800 p-4 flex items-center justify-between sticky top-0 z-40">
        <div className="flex items-center space-x-2">
          <img
            src="/logo-edumate.png"
            alt="EduMate AI"
            className="w-7 h-7 object-contain shrink-0"
          />
          <span className="font-bold text-white text-sm">EduMate Admin</span>
        </div>

        <button
          type="button"
          onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          className="p-2 rounded-xl bg-[#070b19] text-slate-300 border border-slate-700/60"
        >
          {isMobileMenuOpen ? (
            <X className="w-5 h-5" />
          ) : (
            <Menu className="w-5 h-5" />
          )}
        </button>
      </div>

      {isMobileMenuOpen && (
        <div className="md:hidden bg-[#0c142b] border-b border-slate-800 p-4 space-y-2 animate-fadeIn z-30">
          {navigation.map((item) => {
            const IconComp = item.icon;
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setIsMobileMenuOpen(false)}
                className={`flex items-center space-x-3 px-4 py-3 rounded-xl text-xs font-semibold ${isActive
                    ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                    : 'text-slate-400 hover:bg-[#070b19]'
                  }`}
              >
                <IconComp className="w-4 h-4" />
                <span>{item.name}</span>
              </Link>
            );
          })}

          <button
            type="button"
            onClick={handleLogout}
            className="w-full mt-2 bg-rose-500/10 text-rose-300 border border-rose-500/30 text-xs font-semibold py-2.5 rounded-xl flex items-center justify-center space-x-2"
          >
            <LogOut className="w-4 h-4" />
            <span>Keluar</span>
          </button>
        </div>
      )}

      <main className="flex-1 p-4 lg:p-8 max-w-7xl mx-auto w-full overflow-y-auto">
        {children}
      </main>
    </div>
  );
}