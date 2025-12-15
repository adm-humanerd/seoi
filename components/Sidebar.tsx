
import React, { useState, useEffect, useRef } from 'react';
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
  onUpdateProfileName: (id: string, name: string) => void;
  onShowProfile: () => void;
  onShowTutorial: () => void;
  onShowFeedback: () => void;
  onNavigateAdmin: () => void;
  onClose?: () => void;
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
  onUpdateProfileName,
  onShowProfile,
  onShowTutorial,
  onShowFeedback,
  onNavigateAdmin,
  onClose,
  navLinks
}) => {
  const location = useLocation();
  
  // Collapse Logic State
  const [isPinned, setIsPinned] = useState(true);
  const [isHovered, setIsHovered] = useState(false);
  
  // Force expand on mobile to avoid layout issues inside the drawer overlay
  const isMobileView = window.innerWidth < 1024;
  const isExpanded = isMobileView ? true : (isPinned || isHovered);

  // Profile Accordion State
  const [isProfileAccordionOpen, setIsProfileAccordionOpen] = useState(false);

  // Inline Editing State
  const [editingProfileId, setEditingProfileId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const editInputRef = useRef<HTMLInputElement>(null);

  // Permission Check for Connect Page (Business Tier or higher)
  const canAccessConnect = ['BUSINESS', 'TEAM', 'ENTERPRISE', 'ADMIN'].includes(subscription.tier);

  // Active Profile Object
  const activeProfile = profiles.find(p => p.id === activeProfileId);

  const handleDeleteClick = (e: React.MouseEvent, id: string) => {
    e.stopPropagation(); 
    onDeleteProfile(id);
  };

  const handleNavClick = () => {
    if (onClose) onClose();
  };

  // Setup tooltips for collapsed state elements
  const setupTooltip = (content: string) => (node: HTMLElement | null) => {
    if (node && !isExpanded) {
      tippy(node, {
        content,
        placement: 'right',
        arrow: true,
        theme: 'light',
        delay: [100, 0],
      });
    }
  };

  // Start Editing
  const startEditing = (e: React.MouseEvent, profile: DigitalTwinProfile) => {
    e.stopPropagation();
    setEditingProfileId(profile.id!);
    setEditName(profile.name || '');
  };

  // Save Name
  const saveName = (e?: React.MouseEvent | React.KeyboardEvent) => {
    if (e) e.stopPropagation();
    
    if (editingProfileId && editName.trim()) {
      onUpdateProfileName(editingProfileId, editName.trim());
    }
    setEditingProfileId(null);
  };

  const cancelEditing = (e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingProfileId(null);
  };

  // Focus input on edit start
  useEffect(() => {
    if (editingProfileId && editInputRef.current) {
      editInputRef.current.focus();
    }
  }, [editingProfileId]);

  // Close accordion when collapsing sidebar
  useEffect(() => {
    if (!isExpanded) {
      setIsProfileAccordionOpen(false);
    }
  }, [isExpanded]);

  return (
    <aside 
      className={`
        bg-slate-50 border-r border-slate-200 flex flex-col justify-between shrink-0 transition-[width] duration-300 ease-in-out z-20 h-full
        ${isExpanded ? 'w-64' : 'w-20'}
      `}
      onMouseEnter={() => !isPinned && setIsHovered(true)}
      onMouseLeave={() => !isPinned && setIsHovered(false)}
    >
      
      {/* Pin Toggle Button (Desktop Only) */}
      <div className="absolute top-4 right-[-12px] hidden lg:block z-50">
         <button 
            onClick={() => setIsPinned(!isPinned)}
            className="w-6 h-6 bg-white border border-slate-200 rounded-full flex items-center justify-center text-slate-400 hover:text-brand-sage shadow-sm transition-colors hover:scale-110"
            title={isPinned ? "사이드바 접기 (자동 숨김)" : "사이드바 고정"}
         >
            {isPinned ? (
               <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="15 18 9 12 15 6"/></svg>
            ) : (
               <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="9 18 15 12 9 6"/></svg>
            )}
         </button>
      </div>

      {/* Top: Logo & Persona Selector */}
      <div className={`p-4 flex flex-col ${!isExpanded ? 'items-center' : ''}`}>
         <div className="mb-6 flex items-center justify-start h-8 shrink-0">
            <AppLogo variant={isExpanded ? "full" : "icon"} className={isExpanded ? "h-8 w-auto" : "h-8 w-8"} />
         </div>

         {/* Persona Accordion Switcher */}
         <div id="sidebar-persona-selector" className="w-full relative">
            {isExpanded ? (
               // EXPANDED: Accordion Style
               <div className="bg-white rounded-2xl border border-slate-200 shadow-sm transition-all duration-300">
                  {/* 1. Header (Active Profile / Toggle) */}
                  <button 
                     onClick={() => setIsProfileAccordionOpen(!isProfileAccordionOpen)}
                     className="w-full flex items-center gap-3 p-3 text-left hover:bg-slate-50 rounded-2xl transition-colors relative z-10"
                  >
                     <div className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 font-bold text-xs bg-brand-black text-white shadow-sm">
                        {(activeProfile?.name || '?').charAt(0)}
                     </div>
                     <div className="flex-1 min-w-0">
                        <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-0.5">Active Persona</div>
                        <div className="text-sm font-bold text-brand-black truncate">{activeProfile?.name || '페르소나 선택'}</div>
                     </div>
                     <svg 
                        xmlns="http://www.w3.org/2000/svg" 
                        width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" 
                        className={`text-slate-400 transition-transform duration-300 ${isProfileAccordionOpen ? 'rotate-180' : ''}`}
                     >
                        <polyline points="6 9 12 15 18 9"></polyline>
                     </svg>
                  </button>

                  {/* 2. Accordion Body (Other Profiles) */}
                  <div className={`overflow-hidden transition-all duration-300 ease-in-out ${isProfileAccordionOpen ? 'max-h-64 opacity-100 border-t border-slate-100' : 'max-h-0 opacity-0'}`}>
                     <div className="p-2 space-y-1 bg-slate-50/50 rounded-b-2xl overflow-y-auto custom-scrollbar" style={{ maxHeight: '16rem' }}>
                        {profiles.map(profile => (
                           <div key={profile.id} className="relative group/profile">
                              {editingProfileId === profile.id ? (
                                 // Edit Mode
                                 <div className="w-full flex items-center justify-start gap-2 p-2 rounded-xl bg-white shadow-sm ring-1 ring-brand-sage animate-[fadeIn_0.1s_ease-out]">
                                    <input
                                       ref={editInputRef}
                                       type="text"
                                       value={editName}
                                       onChange={(e) => setEditName(e.target.value)}
                                       onKeyDown={(e) => {
                                          if (e.key === 'Enter') saveName(e);
                                          if (e.key === 'Escape') setEditingProfileId(null);
                                       }}
                                       onClick={(e) => e.stopPropagation()}
                                       className="w-full text-sm font-bold text-brand-black bg-transparent outline-none min-w-0"
                                    />
                                    <button onClick={saveName} className="p-1 text-green-600 hover:bg-green-50 rounded">
                                       <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><polyline points="20 6 9 17 4 12"/></svg>
                                    </button>
                                 </div>
                              ) : (
                                 // List Item
                                 <button
                                    onClick={() => { 
                                       onProfileChange(profile.id!); 
                                       setIsProfileAccordionOpen(false); // Close on select
                                       handleNavClick(); 
                                    }}
                                    className={`w-full flex items-center gap-3 p-2 rounded-xl transition-all group/item ${activeProfileId === profile.id ? 'bg-brand-sage/10' : 'hover:bg-white hover:shadow-sm'}`}
                                 >
                                    <div className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 font-bold text-[10px] transition-colors ${activeProfileId === profile.id ? 'bg-brand-sage text-white' : 'bg-white border border-slate-200 text-slate-500'}`}>
                                       {(profile.name || '?').charAt(0)}
                                    </div>
                                    <span className={`text-sm font-medium truncate flex-1 text-left ${activeProfileId === profile.id ? 'text-brand-black font-bold' : 'text-slate-500'}`}>
                                       {profile.name || 'Unknown'}
                                    </span>
                                    
                                    {/* Edit & Delete Actions */}
                                    <div className="flex items-center gap-1 opacity-0 group-hover/profile:opacity-100 transition-opacity">
                                       <div 
                                          onClick={(e) => startEditing(e, profile)}
                                          className="p-1 text-slate-300 hover:text-brand-sage hover:bg-slate-100 rounded cursor-pointer"
                                          title="이름 바꾸기"
                                       >
                                          <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"/></svg>
                                       </div>
                                       {activeProfileId !== profile.id && (
                                          <div
                                             onClick={(e) => handleDeleteClick(e, profile.id!)}
                                             className="p-1 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded cursor-pointer"
                                             title="삭제"
                                          >
                                             <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                                          </div>
                                       )}
                                    </div>
                                 </button>
                              )}
                           </div>
                        ))}
                        
                        <button 
                           onClick={() => { onAddProfile(); handleNavClick(); }}
                           className="w-full flex items-center gap-2 p-2 rounded-xl text-slate-400 hover:text-brand-black hover:bg-white hover:shadow-sm transition-all border-t border-slate-100/50 mt-1"
                        >
                           <div className="w-7 h-7 rounded-full border border-dashed border-slate-300 flex items-center justify-center shrink-0 font-bold text-lg">+</div>
                           <span className="text-xs font-bold">새 페르소나 만들기</span>
                        </button>
                     </div>
                  </div>
               </div>
            ) : (
               // COLLAPSED: Simple Icon
               <div className="flex flex-col items-center gap-2">
                  <button
                     ref={setupTooltip(activeProfile?.name || '프로필 선택')}
                     className="w-10 h-10 rounded-full bg-brand-black text-white flex items-center justify-center font-bold text-sm shadow-md hover:scale-110 transition-transform"
                  >
                     {(activeProfile?.name || '?').charAt(0)}
                  </button>
                  {/* Indicator that more profiles exist */}
                  {profiles.length > 1 && (
                     <div className="w-1.5 h-1.5 bg-slate-300 rounded-full"></div>
                  )}
               </div>
            )}
         </div>
      </div>

      {/* Middle: Navigation (Scrollable Area) */}
      <div className="flex-1 px-4 py-2 overflow-y-auto overflow-x-hidden custom-scrollbar">
         {isExpanded && (
            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2 px-2 mt-4 animate-[fadeIn_0.2s]">
               메뉴
            </div>
         )}
         <nav className="space-y-1">
            {navLinks.filter(link => link.id !== 'nav-longform').map((link) => {
               const isActive = link.path === '/app' 
                  ? location.pathname === '/app' 
                  : location.pathname === link.path || location.pathname.startsWith(link.path + '/');

               return (
                  <Link 
                     key={link.path}
                     id={link.id}
                     ref={setupTooltip(link.label)}
                     to={link.path}
                     onClick={handleNavClick}
                     className={`flex items-center ${isExpanded ? 'justify-start gap-3' : 'justify-center'} p-2 rounded-xl transition-all ${isActive ? 'bg-brand-black text-white shadow-md' : 'text-slate-500 hover:bg-slate-100 hover:text-brand-black'}`}
                  >
                     <div className="w-8 h-8 flex items-center justify-center shrink-0">
                        {link.icon}
                     </div>
                     {isExpanded && (
                        <span className="text-sm font-bold animate-[fadeIn_0.2s]">
                           {link.label}
                        </span>
                     )}
                  </Link>
               );
            })}
            
            {/* Connect Menu Item */}
            {canAccessConnect && (
               <Link 
                  key="connect"
                  id="nav-connect"
                  ref={setupTooltip('외부 연동')}
                  to="/app/connect"
                  onClick={handleNavClick}
                  className={`flex items-center ${isExpanded ? 'justify-start gap-3' : 'justify-center'} p-2 rounded-xl transition-all ${location.pathname === '/app/connect' ? 'bg-brand-black text-white shadow-md' : 'text-slate-500 hover:bg-slate-100 hover:text-brand-black'}`}
               >
                  <div className="w-8 h-8 flex items-center justify-center shrink-0">
                     <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>
                  </div>
                  {isExpanded && (
                     <span className="text-sm font-bold animate-[fadeIn_0.2s]">
                        외부 연동
                     </span>
                  )}
               </Link>
            )}
         </nav>
      </div>

      {/* Bottom: Profile & Settings */}
      <div className={`p-4 border-t border-slate-200 bg-slate-50/50 flex flex-col shrink-0 ${!isExpanded && 'items-center'}`}>
         
         <BillingNotification />

         <button 
            ref={setupTooltip(user?.email || '프로필')}
            onClick={onShowProfile}
            className={`w-full flex items-center ${isExpanded ? 'justify-start gap-3' : 'justify-center'} p-2 rounded-xl hover:bg-white hover:shadow-sm transition-all`}
         >
            <div className="w-8 h-8 rounded-full bg-slate-200 text-slate-500 flex items-center justify-center font-bold text-xs shrink-0 shadow-sm border border-slate-300">
               {user?.email?.charAt(0).toUpperCase()}
            </div>
            {isExpanded && (
               <div className="text-left overflow-hidden animate-[fadeIn_0.2s]">
                  <div className="text-xs font-bold text-brand-black truncate w-32">{user?.email?.split('@')[0]}</div>
                  <div className="text-[10px] text-slate-500 truncate">{subscription.tier} Plan</div>
               </div>
            )}
         </button>
         
         <div className={`mt-2 flex ${isExpanded ? 'gap-1 justify-start' : 'flex-col gap-2'}`}>
            <button 
               ref={setupTooltip("사용법 다시보기")}
               onClick={onShowTutorial}
               className="p-1.5 text-slate-400 hover:text-brand-black hover:bg-white rounded-lg transition-colors" 
            >
               <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
            </button>
            <button 
               ref={setupTooltip("의견 보내기")}
               onClick={onShowFeedback}
               className="p-1.5 text-slate-400 hover:text-brand-black hover:bg-white rounded-lg transition-colors" 
            >
               <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
            </button>
            <Link 
               ref={setupTooltip("새로운 소식")}
               to="/changelog"
               onClick={handleNavClick}
               className="p-1.5 text-slate-400 hover:text-brand-black hover:bg-white rounded-lg transition-colors" 
            >
               <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>
            </Link>
            {subscription.tier === 'ADMIN' && (
               <button 
                  ref={setupTooltip("관리자")}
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
