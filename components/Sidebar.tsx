
import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AppLogo } from './AppLogo.tsx';
import { DigitalTwinProfile, UserSubscription } from '../types.ts';

interface NavLinkItem {
  id: string;
  path: string;
  icon: React.ReactNode;
  label: string;
}

interface SidebarProps {
  user: any;
  subscription: UserSubscription;
  profiles: DigitalTwinProfile[];
  activeProfileId: string | null;
  onProfileChange: (id: string) => void;
  onAddProfile: () => void;
  onDeleteProfile: (id: string) => void;
  onUpdateProfileName: (id: string, name: string) => void;
  onShowProfile: () => void;
  onShowTutorial: () => void;
  onShowFeedback: () => void;
  onNavigateAdmin: () => void;
  navLinks: NavLinkItem[];
}

export const Sidebar: React.FC<SidebarProps> = ({
  user,
  subscription,
  profiles,
  activeProfileId,
  onProfileChange,
  onAddProfile,
  onUpdateProfileName,
  onShowProfile,
  onShowTutorial,
  onShowFeedback,
  navLinks
}) => {
  const location = useLocation();
  const [editingProfileId, setEditingProfileId] = useState<string | null>(null);

  const startEditing = (e: React.MouseEvent, profile: DigitalTwinProfile) => {
    e.stopPropagation();
    const newName = prompt("새 이름 입력", profile.name);
    if (newName && profile.id) {
        onUpdateProfileName(profile.id, newName);
    }
  };

  return (
    <div className="h-full flex flex-col bg-white border-r border-slate-200">
      {/* Header */}
      <div className="h-16 flex items-center px-6 border-b border-slate-100">
        <Link to="/app">
            <AppLogo className="h-6 w-auto" />
        </Link>
      </div>

      {/* Profile Selector */}
      <div className="p-4" id="sidebar-persona-selector">
        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 block">
            Persona
        </label>
        <div className="space-y-1">
            {profiles.map(profile => (
                <div 
                    key={profile.id}
                    onClick={() => onProfileChange(profile.id!)}
                    className={`group flex items-center justify-between px-3 py-2 rounded-lg cursor-pointer transition-all ${activeProfileId === profile.id ? 'bg-brand-black text-white shadow-md' : 'text-slate-500 hover:bg-slate-50'}`}
                >
                    <div className="flex items-center gap-3 overflow-hidden">
                        <div className={`w-6 h-6 rounded flex items-center justify-center text-xs font-bold ${activeProfileId === profile.id ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-500'}`}>
                            {profile.name?.charAt(0)}
                        </div>
                        <span className="font-bold text-sm truncate">{profile.name}</span>
                    </div>
                    
                    <button 
                        onClick={(e) => startEditing(e, profile)}
                        className={`p-1 rounded opacity-0 group-hover:opacity-100 transition-opacity ${activeProfileId === profile.id ? 'hover:bg-white/20 text-white' : 'hover:bg-slate-200 text-slate-400'}`}
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                    </button>
                </div>
            ))}
            <button 
                onClick={onAddProfile}
                className="w-full flex items-center gap-3 px-3 py-2 text-slate-400 hover:text-brand-sage hover:bg-slate-50 rounded-lg transition-colors text-sm font-bold"
            >
                <div className="w-6 h-6 rounded border-2 border-dashed border-current flex items-center justify-center">+</div>
                <span>New Persona</span>
            </button>
        </div>
      </div>

      <div className="h-px bg-slate-100 my-2 mx-4"></div>

      {/* Navigation */}
      <nav className="flex-1 px-4 space-y-1 overflow-y-auto">
        {navLinks.map(link => {
            const isActive = location.pathname === link.path;
            return (
                <Link
                    key={link.id}
                    id={link.id}
                    to={link.path}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all group ${isActive ? 'bg-brand-sage/10 text-brand-black font-bold' : 'text-slate-500 font-medium hover:bg-slate-50 hover:text-slate-700'}`}
                >
                    <span className={isActive ? 'text-brand-sage' : 'text-slate-400 group-hover:text-slate-600'}>{link.icon}</span>
                    <span>{link.label}</span>
                </Link>
            );
        })}
      </nav>

      {/* Footer / User */}
      <div className="p-4 border-t border-slate-100">
         <div className="bg-slate-50 rounded-xl p-3 border border-slate-100">
            <div className="flex items-center gap-3 mb-3 cursor-pointer hover:opacity-80" onClick={onShowProfile}>
                <div className="w-8 h-8 rounded-full bg-brand-black text-white flex items-center justify-center text-xs font-bold">
                    {user?.email?.charAt(0).toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                    <div className="text-xs font-bold text-brand-black truncate">{user?.email?.split('@')[0]}</div>
                    <div className="text-[10px] text-brand-sage font-bold uppercase">{subscription.tier} Plan</div>
                </div>
                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-slate-400"><path d="M9 18l6-6-6-6"/></svg>
            </div>
            
            <div className="grid grid-cols-2 gap-2">
                <button onClick={onShowTutorial} className="text-[10px] py-1.5 bg-white border border-slate-200 rounded text-slate-500 font-bold hover:border-brand-black hover:text-brand-black transition-colors">
                    가이드
                </button>
                <button onClick={onShowFeedback} className="text-[10px] py-1.5 bg-white border border-slate-200 rounded text-slate-500 font-bold hover:border-brand-black hover:text-brand-black transition-colors">
                    피드백
                </button>
            </div>
         </div>
      </div>
    </div>
  );
};
