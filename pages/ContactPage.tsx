
import React, { useEffect } from 'react';
import { PublicNavbar } from '../components/PublicNavbar.tsx';

export const ContactPage: React.FC = () => {
  
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className="min-h-screen bg-white text-brand-black">
      <PublicNavbar />
      
      <main>
        <div className="max-w-4xl mx-auto px-6 py-20">
          <div className="text-center mb-16">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-brand-black/5 text-brand-black font-bold text-xs mb-6">
              <span className="w-2 h-2 rounded-full bg-brand-sage animate-pulse"></span>
              Enterprise Inquiry
            </div>
            <h1 className="text-4xl md:text-5xl font-extrabold text-brand-black mb-6">
              SEO-i Enterprise 도입 문의
            </h1>
            <p className="text-xl text-slate-600 max-w-2xl mx-auto leading-relaxed">
              팀 규모에 맞는 최적의 플랜을 제안해 드립니다.<br/>
              전담 매니저가 24시간 이내에 답변을 드립니다.
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-12 items-start">
            
            {/* Contact Info */}
            <div className="bg-slate-50 p-8 rounded-3xl border border-slate-100">
              <h3 className="text-xl font-bold text-brand-black mb-6">Enterprise 혜택</h3>
              <ul className="space-y-4 text-slate-700 mb-8">
                <li className="flex items-start gap-3">
                  <div className="w-6 h-6 bg-brand-sage/20 text-brand-sage rounded-full flex items-center justify-center font-bold text-xs mt-0.5">✓</div>
                  <div>
                    <span className="font-bold block">무제한 Digital Twin</span>
                    <span className="text-sm text-slate-500">팀원 수 제한 없이 프로필 생성 가능</span>
                  </div>
                </li>
                <li className="flex items-start gap-3">
                  <div className="w-6 h-6 bg-brand-sage/20 text-brand-sage rounded-full flex items-center justify-center font-bold text-xs mt-0.5">✓</div>
                  <div>
                    <span className="font-bold block">On-premise 구축 지원</span>
                    <span className="text-sm text-slate-500">사내 보안 규정에 맞춘 설치형 지원</span>
                  </div>
                </li>
                <li className="flex items-start gap-3">
                  <div className="w-6 h-6 bg-brand-sage/20 text-brand-sage rounded-full flex items-center justify-center font-bold text-xs mt-0.5">✓</div>
                  <div>
                    <span className="font-bold block">전담 매니저 & SLA</span>
                    <span className="text-sm text-slate-500">우선 기술 지원 및 서비스 품질 보장</span>
                  </div>
                </li>
              </ul>
              
              <div className="pt-8 border-t border-slate-200">
                <p className="text-sm font-bold text-slate-500 mb-2">직접 연락하기</p>
                <a href="mailto:enterprise@seo-i.app" className="text-lg font-extrabold text-brand-black hover:text-brand-sage transition-colors">
                  enterprise@seo-i.app
                </a>
              </div>
            </div>

            {/* Simple Form (Simulated for now with mailto action) */}
            <div className="bg-white p-8 rounded-3xl border-2 border-brand-black shadow-xl">
              <h3 className="text-xl font-bold text-brand-black mb-6">문의 남기기</h3>
              <form 
                action="mailto:enterprise@seo-i.app"
                method="post"
                encType="text/plain"
                className="space-y-4"
              >
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-2">회사명</label>
                  <input type="text" name="company" className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-brand-black outline-none" required />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-2">담당자 이메일</label>
                  <input type="email" name="email" className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-brand-black outline-none" required />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-2">문의 내용</label>
                  <textarea name="message" rows={4} className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-brand-black outline-none resize-none" placeholder="도입 규모, 필요한 기능 등을 자유롭게 적어주세요." required></textarea>
                </div>
                <button type="submit" className="w-full py-4 bg-brand-black text-white font-bold rounded-xl hover:bg-slate-800 transition-all shadow-lg mt-2">
                  문의 메일 보내기
                </button>
              </form>
            </div>

          </div>
        </div>
      </main>
    </div>
  );
};
