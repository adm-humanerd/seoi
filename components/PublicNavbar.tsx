
import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext.tsx';
import { AppLogo } from './AppLogo.tsx';

export const PublicNavbar: React.FC = () => {
  const { user } = useAuth();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const location = useLocation();

  // Close menu when route changes
  useEffect(() => {
    setIsMenuOpen(false);
  }, [location]);

  const navLinks = [
    { to: "/about", label: "소개" },
    { to: "/features", label: "기능" },
    { to: "/pricing", label: "가격" },
    { to: "/blog", label: "블로그" },
    { to: "/changelog", label: "업데이트" },
  ];

  return (
    <header className="sticky top-0 z-50 w-full bg-white/90 backdrop-blur-md border-b border-slate-100 transition-all">
      <div className="w-full max-w-7xl mx-auto px-6 h-16 md:h-20 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2 hover:opacity-80 transition-opacity relative z-50">
          <AppLogo className="h-7 md:h-8 w-auto" />
        </Link>
        
        {/* Desktop Menu */}
        <nav className="hidden md:flex items-center gap-8">
          {navLinks.map(link => (
            <Link 
              key={link.to} 
              to={link.to} 
              className="text-sm font-medium text-slate-600 hover:text-brand-black transition-colors"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        {/* Desktop Actions */}
        <div className="hidden md:flex items-center gap-4">
          {user ? (
            <Link 
              to="/app" 
              className="px-5 py-2.5 bg-brand-black text-white text-sm font-bold rounded-full hover:bg-slate-800 transition-all shadow-lg shadow-brand-sage/20"
            >
              스튜디오로 이동
            </Link>
          ) : (
            <>
              <Link to="/login" className="text-sm font-medium text-slate-600 hover:text-brand-black transition-colors">로그인</Link>
              <Link 
                to="/login" 
                className="px-5 py-2.5 bg-brand-black text-white text-sm font-bold rounded-full hover:bg-slate-800 transition-all shadow-lg shadow-brand-sage/20"
              >
                14일 무료 체험
              </Link>
            </>
          )}
        </div>

        {/* Mobile Menu Button */}
        <button 
          className="md:hidden relative z-50 p-2 -mr-2 text-brand-black focus:outline-none"
          onClick={() => setIsMenuOpen(!isMenuOpen)}
          aria-label="Toggle menu"
        >
          {isMenuOpen ? (
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          ) : (
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="18" x2="21" y2="18"/></svg>
          )}
        </button>
      </div>

      {/* Mobile Dropdown Menu */}
      {isMenuOpen && (
        <div className="absolute top-full left-0 w-full bg-white border-b border-slate-200 shadow-2xl md:hidden animate-slide-in overflow-hidden h-[calc(100vh-64px)] sm:h-auto">
          <nav className="flex flex-col p-6 gap-2 h-full overflow-y-auto">
            {navLinks.map(link => (
              <Link 
                key={link.to} 
                to={link.to} 
                className="text-lg font-bold text-slate-700 hover:text-brand-sage transition-colors py-3 border-b border-slate-50 last:border-0"
              >
                {link.label}
              </Link>
            ))}
            
            <div className="mt-6 flex flex-col gap-3">
              {user ? (
                <Link 
                  to="/app" 
                  className="w-full py-4 bg-brand-black text-white text-center font-bold rounded-xl shadow-lg"
                >
                  스튜디오로 이동
                </Link>
              ) : (
                <>
                  <Link 
                    to="/login" 
                    className="w-full py-4 border border-slate-200 text-slate-600 text-center font-bold rounded-xl hover:bg-slate-50"
                  >
                    로그인
                  </Link>
                  <Link 
                    to="/login" 
                    className="w-full py-4 bg-brand-black text-white text-center font-bold rounded-xl shadow-lg"
                  >
                    14일 무료 체험
                  </Link>
                </>
              )}
            </div>
          </nav>
        </div>
      )}
    </header>
  );
};
