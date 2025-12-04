
import React from 'react';
import { Link, useLocation } from 'react-router-dom';

interface BottomNavProps {
  onShowProfile: () => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({ onShowProfile }) => {
  const location = useLocation();
  const currentPath = location.pathname;

  const navItems = [
    { 
      path: '/app', 
      label: '홈', 
      icon: (isActive: boolean) => (
        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill={isActive ? "currentColor" : "none"} stroke="currentColor" strokeWidth={isActive ? "0" : "2"} className={isActive ? "text-brand-black" : "text-slate-400"}>
          <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path>
          <polyline points="9 22 9 12 15 12 15 22"></polyline>
        </svg>
      )
    },
    { 
      path: '/app/sources', 
      label: '지식', 
      icon: (isActive: boolean) => (
        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={isActive ? "2.5" : "2"} className={isActive ? "text-brand-black" : "text-slate-400"}>
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
          <polyline points="14 2 14 8 20 8"></polyline>
          <line x1="16" y1="13" x2="8" y2="13"></line>
          <line x1="16" y1="17" x2="8" y2="17"></line>
          <polyline points="10 9 9 9 8 9"></polyline>
        </svg>
      )
    },
    { 
      path: '/app/generate', 
      label: '생성', 
      isFab: true,
      icon: (isActive: boolean) => (
        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="text-white">
          <line x1="12" y1="5" x2="12" y2="19"></line>
          <line x1="5" y1="12" x2="19" y2="12"></line>
        </svg>
      )
    },
    { 
      path: '/app/history', 
      label: '기록', 
      icon: (isActive: boolean) => (
        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={isActive ? "2.5" : "2"} className={isActive ? "text-brand-black" : "text-slate-400"}>
          <circle cx="12" cy="12" r="10"></circle>
          <polyline points="12 6 12 12 16 14"></polyline>
        </svg>
      )
    },
    { 
      label: 'MY', 
      action: onShowProfile,
      icon: (isActive: boolean) => (
        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={isActive ? "2.5" : "2"} className={isActive ? "text-brand-black" : "text-slate-400"}>
          <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
          <circle cx="12" cy="7" r="4"></circle>
        </svg>
      )
    },
  ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 bg-white/90 backdrop-blur-lg border-t border-slate-200 pb-safe pt-2 z-50 md:hidden transition-all duration-300">
      <div className="flex justify-around items-end h-14 pb-2">
        {navItems.map((item, idx) => {
          const isActive = item.path === currentPath || (item.path === '/app' && currentPath === '/app/');
          
          if (item.isFab) {
            return (
              <Link 
                key={idx} 
                to={item.path!} 
                className="relative -top-5"
              >
                <div className="w-14 h-14 bg-brand-black rounded-full shadow-lg shadow-brand-black/30 flex items-center justify-center transform transition-transform active:scale-95">
                  {item.icon(isActive)}
                </div>
              </Link>
            );
          }

          if (item.action) {
             return (
                <button
                  key={idx}
                  onClick={item.action}
                  className="flex flex-col items-center justify-center w-full gap-1 active:scale-95 transition-transform"
                >
                  {item.icon(false)}
                  <span className="text-[10px] font-medium text-slate-500">{item.label}</span>
                </button>
             );
          }

          return (
            <Link
              key={idx}
              to={item.path!}
              className="flex flex-col items-center justify-center w-full gap-1 active:scale-95 transition-transform"
            >
              {item.icon(isActive)}
              <span className={`text-[10px] font-medium ${isActive ? 'text-brand-black font-bold' : 'text-slate-500'}`}>
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
};
