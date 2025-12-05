
import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { DigitalTwinProfile, UserSubscription } from '../types.ts';
import { AppLogo } from './AppLogo.tsx';
import { BillingNotification } from './BillingNotification.tsx';
import tippy from 'tippy.js';
import 'tippy.js/dist/tippy.css';

interface SidebarProps {
  user: any;
  subscription: UserSubscription;
  profiles: DigitalTwinProfile[];
  activeProfileId: string | null;
  onProfileChange: (id: string) => void;
  onAddProfile: () => void;
  onDeleteProfile: (id: string) => void; 
  onShowProfile: () => void;
  onShowTutorial: () => void;
  onShowFeedback: () => void;
  onNavigateAdmin: () => void;
  navLinks: { id: string; path: string; icon: React.ReactNode; label: string }[];
}

export const Sidebar: React.FC<SidebarProps> = ({
  user,
  subscription,
  profiles,
  activeProfileId,
  onProfileChange,
  onAddProfile,
  onDeleteProfile,
  onShowProfile,
  onShowTutorial,
  onShowFeedback,
  onNavigateAdmin,
  navLinks
}) => {
  const location = useLocation();

  const handleDeleteClick = (e: React.MouseEvent, id: string) => {
    e.stopPropagation(); 
    onDeleteProfile(id);
  };

  // Setup tooltips for collapsed state elements
  const setupTooltip = (content: string) => (node: HTMLElement | null) => {
    if (node) {
      tippy(node, {
        content,
        placement: 'right',
        arrow: true,
        theme: 'light',
        delay: [500, 0], // Show delay for better UX
      });
    }
  };

  return (
    <aside className="w-20 lg:w-64 bg-slate-50 border-r border-slate-200 flex flex-col justify-between shrink-0 transition-all duration-300 z-20">
      
      {/* Top: Logo & Persona Selector */}
      <div className="p-4">
         <div className="mb-8 flex items-center justify-center lg:justify-start">
            <div className="lg:hidden">
               <AppLogo variant="icon" className="h-8 w-auto" />
            </div>
            <div className="hidden lg:block">
               <AppLogo variant="full" className="h-8 w-auto" />
            </div>
         </div>

         {/* Persona Switcher */}
         <div id="sidebar-persona-selector" className="mb-2">
            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2 hidden lg:block px-2">
               Persona
            </div>
            
            <div className="space-y-1">
               {profiles.map(profile => (
                  <div key={profile.id} className="relative group/profile">
                     <button
                        ref={setupTooltip(profile.name || 'Unknown')}
                        onClick={() => onProfileChange(profile.id!)}
                        className={`w-full flex items-center justify-center lg:justify-start gap-3 p-2 rounded-xl transition-all ${activeProfileId === profile.id ? 'bg-white shadow-sm ring-1 ring-slate-200' : 'hover:bg-slate-200/50'}`}
                     >
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 font-bold text-xs transition-colors ${activeProfileId === profile.id ? 'bg-brand-black text-white' : 'bg-slate-200 text-slate-500'}`}>
                           {(profile.name || '?').charAt(0)}
                        </div>
                        <span className={`text-sm font-medium truncate hidden lg:block ${activeProfileId === profile.id ? 'text-brand-black' : 'text-slate-500'}`}>
                           {profile.name || 'Unknown'}
                        </span>
                        {activeProfileId === profile.id && (
                           <div className="w-1.5 h-1.5 rounded-full bg-brand-sage ml-auto hidden lg:block"></div>
                        )}
                     </button>
                     
                     <button
                        onClick={(e) => handleDeleteClick(e, profile.id!)}
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all opacity-0 group-hover/profile:opacity-100 hidden lg:block"
                        title="Delete Persona"
                     >
                        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                     </button>
                  </div>
               ))}
               
               <button 
                  ref={setupTooltip("New Persona")}
                  onClick={onAddProfile}
                  className="w-full flex items-center justify-center lg:justify-start gap-3 p-2 rounded-xl hover:bg-slate-200/50 text-slate-400 hover:text-slate-600 transition-all group"
               >
                  <div className="w-8 h-8 rounded-full border border-slate-300 border-dashed flex items-center justify-center shrink-0 text-slate-400 group-hover:border-slate-400 transition-colors">
                     <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                  </div>
                  <span className="text-xs font-bold hidden lg:block">New Persona</span>
               </button>
            </div>
         </div>
      </div>

      {/* Middle: Navigation */}
      <div className="flex-1 px-4 py-2 overflow-y-auto overflow-x-hidden custom-scrollbar">
         <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2 hidden lg:block px-2 mt-4">
            Menu
         </div>
         <nav className="space-y-1">
            {navLinks.map((link) => (
               <Link 
                  key={link.path}
                  id={link.id}
                  ref={setupTooltip(link.label)}
                  to={link.path}
                  className={`flex items-center justify-center lg:justify-start gap-3 p-2 rounded-xl transition-all ${location.pathname === link.path ? 'bg-brand-black text-white shadow-md' : 'text-slate-500 hover:bg-slate-100 hover:text-brand-black'}`}
               >
                  <div className="w-8 h-8 flex items-center justify-center shrink-0">
                     {link.icon}
                  </div>
                  <span className="text-sm font-bold hidden lg:block">
                     {link.label}
                  </span>
               </Link>
            ))}
            
            {/* Connect Menu Item */}
            <Link 
               key="connect"
               id="nav-connect"
               ref={setupTooltip('Connect')}
               to="/app/connect"
               className={`flex items-center justify-center lg:justify-start gap-3 p-2 rounded-xl transition-all ${location.pathname === '/app/connect' ? 'bg-brand-black text-white shadow-md' : 'text-slate-500 hover:bg-slate-100 hover:text-brand-black'}`}
            >
               <div className="w-8 h-8 flex items-center justify-center shrink-0">
                  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>
               </div>
               <span className="text-sm font-bold hidden lg:block">
                  Connect
               </span>
            </Link>
         </nav>
      </div>

      {/* Bottom: Profile & Settings */}
      <div className="p-4 border-t border-slate-200 bg-slate-50/50">
         
         <BillingNotification />

         <button 
            ref={setupTooltip(user?.email || 'Profile')}
            onClick={onShowProfile}
            className="w-full flex items-center justify-center lg:justify-start gap-3 p-2 rounded-xl hover:bg-white hover:shadow-sm transition-all"
         >
            <div className="w-8 h-8 rounded-full bg-brand-sage text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-sm">
               {user?.email?.charAt(0).toUpperCase()}
            </div>
            <div className="text-left overflow-hidden hidden lg:block">
               <div className="text-xs font-bold text-brand-black truncate w-32">{user?.email?.split('@')[0]}</div>
               <div className="text-[10px] text-slate-500 truncate">{subscription.tier} Plan</div>
            </div>
         </button>
         
         <div className="mt-2 flex gap-1 justify-center lg:justify-start">
            <button 
               ref={setupTooltip("Tutorial")}
               onClick={onShowTutorial}
               className="p-1.5 text-slate-400 hover:text-brand-black hover:bg-white rounded-lg transition-colors" 
            >
               <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
            </button>
            <button 
               ref={setupTooltip("Feedback")}
               onClick={onShowFeedback}
               className="p-1.5 text-slate-400 hover:text-brand-black hover:bg-white rounded-lg transition-colors" 
            >
               <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
            </button>
            <Link 
               ref={setupTooltip("Changelog")}
               to="/changelog"
               className="p-1.5 text-slate-400 hover:text-brand-black hover:bg-white rounded-lg transition-colors" 
            >
               <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>
            </Link>
            {subscription.tier === 'ADMIN' && (
               <button 
                  ref={setupTooltip("Admin Dashboard")}
                  onClick={onNavigateAdmin}
                  className="p-1.5 text-purple-400 hover:text-purple-600 hover:bg-purple-50 rounded-lg transition-colors" 
               >
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
               </button>
            )}
         </div>
      </div>
    </aside>
  );
};
