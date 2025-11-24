import React from 'react';
import { Link } from 'react-router-dom';

export const NotFoundPage: React.FC = () => {
  return (
    <div className="min-h-screen bg-brand-light flex flex-col items-center justify-center p-6 relative overflow-hidden">
      {/* Background Decor */}
      <div className="absolute top-[-20%] right-[-10%] w-[600px] h-[600px] bg-brand-sage/10 rounded-full blur-3xl pointer-events-none"></div>
      <div className="absolute bottom-[-20%] left-[-10%] w-[500px] h-[500px] bg-brand-red/5 rounded-full blur-3xl pointer-events-none"></div>

      <div className="relative z-10 text-center max-w-lg">
        <h1 className="text-[120px] md:text-[180px] font-black text-brand-black/5 leading-none select-none">404</h1>
        <div className="mt-[-60px] md:mt-[-90px]">
           <h2 className="text-3xl md:text-4xl font-extrabold text-brand-black mb-4">
            페이지를 찾을 수 없습니다
           </h2>
           <p className="text-slate-500 mb-10 text-lg leading-relaxed">
             죄송합니다. 요청하신 페이지가 존재하지 않거나<br className="hidden md:block"/>
             이동했을 수 있습니다.
           </p>
           
           <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
             <Link 
               to="/" 
               className="w-full sm:w-auto px-8 py-3.5 bg-white border border-slate-300 rounded-full font-bold text-slate-700 hover:bg-slate-50 hover:border-slate-400 transition-all shadow-sm"
             >
               홈으로 이동
             </Link>
             <Link 
               to="/app" 
               className="w-full sm:w-auto px-8 py-3.5 bg-brand-black text-white rounded-full font-bold hover:bg-slate-800 transition-all shadow-lg hover:shadow-xl hover:-translate-y-1"
             >
               대시보드로 가기
             </Link>
           </div>
        </div>
      </div>
    </div>
  );
};