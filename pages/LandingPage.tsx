
import React from 'react';
import { Link } from 'react-router-dom';
import { PublicNavbar } from '../components/PublicNavbar.tsx';

export const LandingPage: React.FC = () => {
  return (
    <div className="min-h-screen bg-white">
      <PublicNavbar />
      
      {/* Hero Section */}
      <section className="pt-20 pb-32 px-6 max-w-7xl mx-auto text-center">
        <div className="inline-block px-4 py-1.5 rounded-full bg-brand-sage/10 text-brand-black font-semibold text-sm mb-6 border border-brand-sage/20">
          ✨ 당신의 문체를 복제하는 AI 디지털 트윈
        </div>
        <h1 className="text-5xl md:text-7xl font-extrabold text-brand-black tracking-tight mb-8 leading-tight">
          글쓰기의 <span className="text-brand-red">본질</span>만 남기세요.<br/>
          스타일은 <span className="relative inline-block">
            SEO-i
            <svg className="absolute w-full h-3 -bottom-1 left-0 text-brand-sage opacity-40" viewBox="0 0 100 10" preserveAspectRatio="none">
              <path d="M0 5 Q 50 10 100 5" stroke="currentColor" strokeWidth="8" fill="none" />
            </svg>
          </span>가 완성합니다.
        </h1>
        <p className="text-xl text-slate-600 max-w-2xl mx-auto mb-10 leading-relaxed">
          블로그, 영상 스크립트, 뉴스레터까지. 당신이 작성했던 글을 학습하여
          가장 '나'다운 콘텐츠를 3초 만에 생성하세요.
        </p>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
          <Link 
            to="/login"
            className="px-8 py-4 bg-brand-black text-white text-lg font-bold rounded-full hover:bg-slate-800 transition-all shadow-xl hover:shadow-2xl hover:-translate-y-1 w-full sm:w-auto"
          >
            14일 무료 체험 시작하기
          </Link>
          <Link 
            to="/pricing"
            className="px-8 py-4 bg-white text-brand-black border border-slate-200 text-lg font-bold rounded-full hover:bg-slate-50 transition-all w-full sm:w-auto"
          >
            요금제 보기
          </Link>
        </div>
        <p className="mt-4 text-sm text-slate-400">카드 등록 없이 바로 시작하세요.</p>
      </section>

      {/* Feature Section Placeholder */}
      <section className="py-24 bg-brand-light/30 border-t border-slate-100">
        <div className="max-w-7xl mx-auto px-6">
          <div className="grid md:grid-cols-3 gap-12 text-center">
            <div className="p-6">
              <div className="w-14 h-14 bg-brand-sage/20 rounded-2xl flex items-center justify-center mx-auto mb-6 text-2xl">🧬</div>
              <h3 className="text-xl font-bold mb-3">완벽한 스타일 복제</h3>
              <p className="text-slate-600">단 몇 개의 글만으로 당신의 어조, 자주 쓰는 단어, 문장 구조를 완벽하게 분석합니다.</p>
            </div>
            <div className="p-6">
              <div className="w-14 h-14 bg-brand-red/10 rounded-2xl flex items-center justify-center mx-auto mb-6 text-2xl">🧠</div>
              <h3 className="text-xl font-bold mb-3">지식 베이스 연동</h3>
              <p className="text-slate-600">PDF, URL, 유튜브 영상을 학습시켜 팩트에 기반한 전문적인 콘텐츠를 생성하세요.</p>
            </div>
            <div className="p-6">
              <div className="w-14 h-14 bg-brand-black/10 rounded-2xl flex items-center justify-center mx-auto mb-6 text-2xl">⚡</div>
              <h3 className="text-xl font-bold mb-3">압도적인 생산성</h3>
              <p className="text-slate-600">아이디어만 입력하세요. 블로그, 인스타그램, 스크립트 등 7가지 포맷으로 변환해드립니다.</p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
