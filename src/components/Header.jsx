import React from 'react';
import { Camera, Clock, ShieldCheck, Lock, Sparkles, UserCheck } from 'lucide-react';

export default function Header({ currentStage, isAdminMode, onToggleAdmin, cutoffInfo }) {
  return (
    <header className="w-full border-b border-white/10 bg-slate-950/80 backdrop-blur-md sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex items-center justify-between">
        
        {/* Brand Logo */}
        <div className="flex items-center gap-3 cursor-pointer" onClick={() => window.location.reload()}>
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-pink-500 via-purple-500 to-amber-400 p-0.5 shadow-lg shadow-pink-500/20">
            <div className="w-full h-full bg-slate-950 rounded-[10px] flex items-center justify-center">
              <Camera className="w-5 h-5 text-pink-400" />
            </div>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold tracking-tight text-white font-heading">
                Polaroid<span className="text-pink-500">Snapzz</span>
              </h1>
              <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-pink-500/10 text-pink-400 border border-pink-500/20">
                Campus Print
              </span>
            </div>
            <p className="text-xs text-slate-400 hidden sm:block">Turn your digital memories into aesthetic Polaroids</p>
          </div>
        </div>

        {/* 5 PM Cutoff Delivery Badge */}
        {cutoffInfo && !isAdminMode && (
          <div className="hidden md:flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-medium">
            <Clock className="w-3.5 h-3.5 text-amber-400 animate-pulse" />
            <span>
              Fast campus delivery <strong className="text-emerald-400">within 1–2 days</strong>!
            </span>
          </div>
        )}

        {/* Action Controls */}
        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-1.5 text-xs text-emerald-400 px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Secure 256-Bit</span>
          </div>

          <button
            onClick={onToggleAdmin}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all border ${
              isAdminMode
                ? 'bg-purple-600 text-white border-purple-400 shadow-lg shadow-purple-600/30'
                : 'bg-white/5 hover:bg-white/10 text-slate-300 border-white/10'
            }`}
          >
            <Lock className="w-3.5 h-3.5" />
            <span>{isAdminMode ? 'Customer Store' : 'Admin Portal'}</span>
          </button>
        </div>

      </div>
    </header>
  );
}
