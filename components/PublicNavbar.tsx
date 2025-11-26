
import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext.tsx';
import { AppLogo } from './AppLogo.tsx';

export const PublicNavbar: React.FC = () => {
  const { user } = useAuth();

  return (
    <nav className="w-full max-w-7xl mx-auto px-6 py-5 flex items-center justify-between">
      <Link to="/" className="flex items-center gap-2 hover:opacity-80 transition-opacity">
        <AppLogo className="h-8 w-auto" />
      </Link>
      
      <div className="hidden md:flex items-center gap-8">
        <Link to="/features" className="text-sm font-medium text-slate-600 hover:text-brand-black transition-colors">기능 소개</Link>
        <Link to="/pricing" className="text-sm font-medium text-slate-600 hover:text-brand-black transition-colors">가격</Link>
        <Link to="/blog" className="text-sm font-medium text-slate-600 hover:text-brand-black transition-colors">블로그</Link>
      </div>

      <div className="flex items-center gap-4">
        {user ? (
          <>
            <Link to="/app" className="text-sm font-medium text-slate-600 hover:text-brand-black transition-colors">대시보드</Link>
            <Link 
              to="/app" 
              className="px-5 py-2.5 bg-brand-black text-white text-sm font-bold rounded-full hover:bg-slate-800 transition-all shadow-lg shadow-brand-sage/20"
            >
              스튜디오로 이동
            </Link>
          </>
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
    </nav>
  );
};
