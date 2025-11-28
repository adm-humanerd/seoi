import React from 'react';
import { Link } from 'react-router-dom';
import { PublicNavbar } from '../components/PublicNavbar.tsx';

export const FeaturesPage: React.FC = () => {
  return (
    <div className="min-h-screen bg-white">
      <PublicNavbar />
      
      <main>
        {/* Hero Section */}
        <section className="pt-20 pb-20 px-6 max-w-7xl mx-auto text-center">
          <h1 className="text-4xl md:text-6xl font-extrabold text-brand-black mb-8 leading-tight">
            단순한 글쓰기 도구가 아닙니다.<br/>
            <span className="text-brand-sage">당신의 디지털 트윈(Digital Twin)</span>입니다.
          </h1>
          <p className="text-xl text-slate-600 max-w-3xl mx-auto mb-12 leading-relaxed">
            SEO-i는 당신이 과거에 썼던 글을 분석하여 문체, 어조, 선호하는 단어까지 학습합니다.<br className="hidden md:block"/>
            나보다 더 나처럼 쓰는 AI 파트너를 경험해보세요.
          </p>
        </section>

        {/* Feature 1: Style Analysis */}
        <section className="py-20 bg-brand-light/30 border-y border-slate-100">
          <div className="max-w-7xl mx-auto px-6 grid md:grid-cols-2 gap-12 items-center">
            <div className="order-2 md:order-1">
               <div className="bg-white p-6 rounded-2xl shadow-xl border border-slate-100 relative">
                  {/* Visual Representation of Style Analysis */}
                  <div className="space-y-4">
                     <div className="flex items-center gap-3 p-3 bg-brand-light/50 rounded-lg border border-brand-sage/20">
                        <div className="w-8 h-8 rounded-full bg-brand-sage flex items-center justify-center text-white text-xs font-bold">DNA</div>
                        <div className="flex-1">
                           <div className="h-2 w-24 bg-slate-200 rounded mb-1"></div>
                           <div className="h-2 w-16 bg-slate-200 rounded"></div>
                        </div>
                        <span className="text-xs font-bold text-brand-sage">분석 완료</span>
                     </div>
                     <div className="grid grid-cols-2 gap-2">
                        <div className="p-3 bg-slate-50 rounded border border-slate-100">
                           <div className="text-xs text-slate-400 mb-1">Tone</div>
                           <div className="font-bold text-brand-black">#전문적인 #차분한</div>
                        </div>
                        <div className="p-3 bg-slate-50 rounded border border-slate-100">
                           <div className="text-xs text-slate-400 mb-1">Structure</div>
                           <div className="font-bold text-brand-black">두괄식, 간결체</div>
                        </div>
                     </div>
                  </div>
               </div>
            </div>
            <div className="order-1 md:order-2">
              <h2 className="text-3xl font-bold text-brand-black mb-4">
                1. 스타일 복제 (Style Cloning)
              </h2>
              <p className="text-slate-600 text-lg leading-relaxed mb-6">
                AI에게 "친절하게 써줘"라고 명령하는 것으로는 부족합니다.
                SEO-i는 당신이 작성했던 기존 콘텐츠(블로그, SNS 등)를 분석하여
                고유의 <strong>Tone & Manner</strong>를 추출합니다.
              </p>
              <ul className="space-y-3">
                <li className="flex items-center gap-2">
                  <svg className="w-5 h-5 text-brand-sage" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path></svg>
                  <span className="text-slate-700">문장 호흡 및 어미 처리 자동 반영</span>
                </li>
                <li className="flex items-center gap-2">
                  <svg className="w-5 h-5 text-brand-sage" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path></svg>
                  <span className="text-slate-700">자주 사용하는 전문 용어 및 어휘 습득</span>
                </li>
                <li className="flex items-center gap-2">
                  <svg className="w-5 h-5 text-brand-sage" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path></svg>
                  <span className="text-slate-700">시간이 지날수록 더 정교해지는 개인화 모델</span>
                </li>
              </ul>
            </div>
          </div>
        </section>

        {/* Feature 2: Knowledge Grounding */}
        <section className="py-20">
          <div className="max-w-7xl mx-auto px-6 grid md:grid-cols-2 gap-12 items-center">
            <div>
              <h2 className="text-3xl font-bold text-brand-black mb-4">
                2. 팩트 기반 생성 (Grounding)
              </h2>
              <p className="text-slate-600 text-lg leading-relaxed mb-6">
                할루시네이션(거짓 정보 생성) 없는 글쓰기를 경험하세요.
                참고하고 싶은 자료를 업로드하면, AI가 해당 내용을 기반으로 글을 작성합니다.
              </p>
              <div className="grid grid-cols-2 gap-4">
                 <div className="bg-slate-50 p-4 rounded-lg border border-slate-100">
                    <div className="font-bold text-brand-black mb-1">📄 문서 업로드</div>
                    <p className="text-sm text-slate-500">PDF, DOCX, PPTX 등 기존 자료를 지식 베이스로 활용</p>
                 </div>
                 <div className="bg-slate-50 p-4 rounded-lg border border-slate-100">
                    <div className="font-bold text-brand-black mb-1">🔗 URL 분석</div>
                    <p className="text-sm text-slate-500">웹페이지 및 유튜브 영상 내용을 실시간으로 참조</p>
                 </div>
              </div>
            </div>
            <div className="relative">
               <div className="absolute inset-0 bg-brand-sage/10 blur-3xl rounded-full"></div>
               <div className="relative bg-white p-6 rounded-2xl shadow-xl border border-slate-100">
                  <div className="flex items-center gap-3 mb-4 border-b border-slate-100 pb-3">
                     <div className="w-10 h-10 bg-red-100 rounded-lg flex items-center justify-center text-brand-red">
                        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
                     </div>
                     <div>
                        <div className="text-sm font-bold text-brand-black">2024_Q1_Report.pdf</div>
                        <div className="text-xs text-brand-sage">지식 소스 연동됨</div>
                     </div>
                  </div>
                  <div className="bg-slate-50 p-4 rounded text-sm text-slate-700 leading-relaxed">
                     "<span className="bg-yellow-100 font-bold">2024년 1분기 보고서</span>에 따르면, 매출은 전분기 대비 15% 성장했습니다..."
                     <div className="mt-2 text-xs text-slate-400 text-right">출처 기반 자동 생성</div>
                  </div>
               </div>
            </div>
          </div>
        </section>

        {/* Feature 3: Multi-Format */}
        <section className="py-20 bg-brand-black text-white">
          <div className="max-w-7xl mx-auto px-6 text-center">
            <h2 className="text-3xl font-bold mb-4">
              3. 원 소스 멀티 유즈 (OSMU)
            </h2>
            <p className="text-slate-300 text-lg mb-12 max-w-2xl mx-auto">
              하나의 아이디어로 모든 채널을 장악하세요. <br/>
              블로그 글을 인스타그램 피드로, 유튜브 대본으로 즉시 변환합니다.
            </p>
            
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
               {[
                  { icon: "📝", title: "Blog Post", desc: "SEO 최적화된 긴 글" },
                  { icon: "📸", title: "Instagram", desc: "감성적인 캡션 + 해시태그" },
                  { icon: "💼", title: "LinkedIn", desc: "전문적인 비즈니스 인사이트" },
                  { icon: "🎬", title: "YouTube", desc: "자연스러운 구어체 대본" }
               ].map((item, idx) => (
                  <div key={idx} className="bg-white/10 backdrop-blur-sm border border-white/10 p-6 rounded-xl hover:bg-white/20 transition-colors">
                     <div className="text-4xl mb-3">{item.icon}</div>
                     <h3 className="font-bold text-lg mb-1">{item.title}</h3>
                     <p className="text-xs text-slate-400">{item.desc}</p>
                  </div>
               ))}
            </div>
          </div>
        </section>

        {/* CTA Section */}
        <section className="py-24 text-center px-6">
          <h2 className="text-3xl md:text-4xl font-extrabold text-brand-black mb-6">
            내 스타일을 가진 AI, 지금 만나보세요.
          </h2>
          <p className="text-slate-600 mb-10 text-lg">
            14일간 무료로 모든 기능을 체험하실 수 있습니다.
          </p>
          <div className="flex justify-center gap-4">
             <Link 
               to="/login"
               className="px-8 py-4 bg-brand-black text-white text-lg font-bold rounded-full hover:bg-slate-800 transition-all shadow-xl hover:shadow-2xl hover:-translate-y-1"
             >
               무료로 시작하기
             </Link>
             <Link 
               to="/pricing"
               className="px-8 py-4 bg-white border border-slate-300 text-brand-black text-lg font-bold rounded-full hover:bg-slate-50 transition-all"
             >
               요금제 보기
             </Link>
          </div>
        </section>
      </main>
    </div>
  );
};