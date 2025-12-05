
import React from 'react';
import { Link } from 'react-router-dom';

export const NotFoundPage: React.FC = () => {
  return (
    <div className="min-h-screen bg-[#FDFDFD] flex flex-col items-center justify-center p-6 relative overflow-hidden text-brand-black font-sans">
      
      {/* Abstract Background - "Void" Concept */}
      <div className="absolute inset-0 w-full h-full overflow-hidden pointer-events-none">
         <div className="absolute top-[30%] left-[50%] -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-brand-sage/5 rounded-full blur-[100px]"></div>
         <div className="absolute bottom-0 right-0 w-full h-px bg-gradient-to-r from-transparent via-slate-200 to-transparent"></div>
         
         {/* Floating Elements */}
         <div className="absolute top-[20%] left-[10%] text-slate-200 text-6xl font-mono opacity-20 rotate-12">404</div>
         <div className="absolute bottom-[20%] right-[10%] text-slate-200 text-8xl font-mono opacity-20 -rotate-12">NULL</div>
      </div>

      <div className="relative z-10 text-center max-w-2xl w-full">
        
        <div className="mb-8 inline-block relative">
           <div className="text-[120px] md:text-[160px] font-black leading-none tracking-tighter text-brand-black opacity-10 select-none">
              404
           </div>
           <div className="absolute inset-0 flex items-center justify-center">
              <span className="bg-brand-red/10 text-brand-red px-4 py-1 rounded-full text-xs font-bold border border-brand-red/20 animate-pulse">
                 Context Window Exceeded
              </span>
           </div>
        </div>

        <h2 className="text-3xl md:text-5xl font-extrabold mb-6 tracking-tight">
           이 좌표에는<br/>
           <span className="text-brand-sage">데이터가 없습니다.</span>
        </h2>
        
        <div className="space-y-4 mb-12 text-lg text-slate-600 font-medium">
           <p>
             AI가 환각(Hallucination)을 본 걸까요,<br className="md:hidden"/> 아니면 주소를 잘못 입력하신 걸까요?
           </p>
           <p className="text-sm text-slate-400 font-mono bg-slate-50 inline-block px-3 py-1 rounded border border-slate-100">
             Error: Page_Not_Found_In_Vector_Space
           </p>
        </div>
        
        <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
          <Link 
            to="/" 
            className="w-full sm:w-auto px-8 py-4 bg-white border-2 border-slate-100 rounded-2xl font-bold text-slate-600 hover:border-brand-black hover:text-brand-black transition-all shadow-sm group"
          >
            <span className="group-hover:-translate-x-1 inline-block transition-transform">←</span> 홈으로 탈출
          </Link>
          <Link 
            to="/app" 
            className="w-full sm:w-auto px-8 py-4 bg-brand-black text-white rounded-2xl font-bold hover:bg-slate-800 transition-all shadow-xl hover:shadow-2xl hover:-translate-y-1 flex items-center justify-center gap-2"
          >
            <span>스튜디오 복귀</span>
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><polyline points="20 6 9 17 4 12"/></svg>
          </Link>
        </div>

        <div className="mt-16 border-t border-slate-100 pt-8 text-xs text-slate-400">
           <p>Tip: 주소가 정확한지 다시 한번 확인해보세요.</p>
        </div>
      </div>
    </div>
  );
};
