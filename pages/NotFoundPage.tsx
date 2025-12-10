
import React from 'react';
import { Link } from 'react-router-dom';

export const NotFoundPage: React.FC = () => {
  return (
    <div className="min-h-screen bg-brand-light flex flex-col items-center justify-center p-6 text-brand-black font-sans">
      
      {/* Simplified Center Content */}
      <div className="text-center max-w-lg w-full animate-[fadeIn_0.5s_ease-out]">
        
        <div className="mb-6">
           <div className="text-[80px] md:text-[100px] font-black leading-none text-slate-200 select-none">
              404
           </div>
        </div>

        <h2 className="text-2xl md:text-3xl font-extrabold mb-4 tracking-tight">
           데이터가 없는 곳입니다.
        </h2>
        
        <p className="text-slate-500 mb-10 leading-relaxed">
           요청하신 페이지를 찾을 수 없습니다.<br/>
           주소가 정확한지 다시 한번 확인해주세요.
        </p>
        
        <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
          <Link 
            to="/" 
            className="w-full sm:w-auto px-6 py-3 bg-white border border-slate-200 rounded-xl font-bold text-slate-600 hover:border-brand-black hover:text-brand-black transition-all shadow-sm"
          >
            홈으로 가기
          </Link>
          <Link 
            to="/app" 
            className="w-full sm:w-auto px-6 py-3 bg-brand-black text-white rounded-xl font-bold hover:bg-slate-800 transition-all shadow-md flex items-center justify-center gap-2"
          >
            <span>스튜디오로 이동</span>
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="9 18 15 12 9 6"/></svg>
          </Link>
        </div>
      </div>
    </div>
  );
};