import React from 'react';
import { PublicNavbar } from '../components/PublicNavbar.tsx';

export const BlogPage: React.FC = () => {
  const posts = [
    { id: 1, title: "AI로 나만의 글쓰기 스타일 복제하는 법", desc: "디지털 트윈 기술을 활용하여 블로그 작성 시간을 10분의 1로 줄이는 방법을 소개합니다.", date: "2024. 03. 15" },
    { id: 2, title: "콘텐츠 마케팅의 미래: Personal AI", desc: "단순한 자동화가 아닌, 개인화된 AI 에이전트가 마케팅 시장을 어떻게 바꾸고 있을까요?", date: "2024. 03. 10" },
    { id: 3, title: "Gemini Pro vs GPT-4: 한국어 작문 비교", desc: "SEO-i가 구글의 최신 모델을 선택한 이유와 한국어 글쓰기 성능에 대한 심층 분석.", date: "2024. 02. 28" },
  ];

  return (
    <div className="min-h-screen bg-white">
      <PublicNavbar />
      <section className="py-20 px-6 max-w-4xl mx-auto">
        <h1 className="text-4xl font-extrabold text-brand-black mb-12">Blog</h1>
        <div className="space-y-12">
          {posts.map(post => (
            <div key={post.id} className="group cursor-pointer">
              <span className="text-sm text-slate-400 mb-2 block">{post.date}</span>
              <h2 className="text-2xl font-bold text-brand-black mb-3 group-hover:text-brand-red transition-colors">{post.title}</h2>
              <p className="text-slate-600 leading-relaxed">{post.desc}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};