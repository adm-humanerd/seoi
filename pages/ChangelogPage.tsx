
import React, { useEffect } from 'react';
import { Helmet } from 'react-helmet-async';
import { PublicNavbar } from '../components/PublicNavbar.tsx';

type ChangeType = 'NEW' | 'IMPROVE' | 'FIX';

interface ChangeItem {
  type: ChangeType;
  content: string;
}

interface Release {
  version: string;
  date: string;
  title: string;
  description: string;
  changes: ChangeItem[];
}

const RELEASES: Release[] = [
  {
    version: '1.5.0',
    date: '2025-12-10',
    title: 'Content Planner (Strategy Center)',
    description: '단발성 글쓰기를 넘어, 캠페인 단위로 콘텐츠를 기획하고 관리하는 전략적 도구가 추가되었습니다.',
    changes: [
      { type: 'NEW', content: '콘텐츠 기획소(Planner) 오픈: 캠페인 생성 및 Mother-Baby 콘텐츠 트리 구조화' },
      { type: 'NEW', content: '드래그 앤 드롭(Drag & Drop) 기반의 콘텐츠 순서 변경 및 위계 관리 기능' },
      { type: 'IMPROVE', content: '마더 콘텐츠(Mother Node) 기반 원클릭 하위 콘텐츠 확장 기능' },
      { type: 'NEW', content: '기획안 전체 내보내기(Export to Markdown) 지원' }
    ]
  },
  {
    version: '1.4.0',
    date: '2025-12-7',
    title: 'Deep Refine (ACE Mode) Engine',
    description: '단순 생성을 넘어선 비평과 수정을 거치는 에이전트 시스템(Agentic Workflow)이 도입되었습니다.',
    changes: [
      { type: 'NEW', content: 'ACE Mode (Deep Polish) 추가: 작성(Draft) -> 비평(Critique) -> 수정(Refine) 3단계 파이프라인 적용' },
      { type: 'IMPROVE', content: 'Gemini 3 Pro 모델을 활용한 문체 검증(Contrasting) 로직 강화' },
      { type: 'IMPROVE', content: '에디터 생성 상태 메시지 고도화 (현재 작동 중인 에이전트 표시)' }
    ]
  },
  {
    version: '1.3.0',
    date: '2025-12-06',
    title: 'Enterprise & Developer Experience',
    description: '기업 고객을 위한 엔터프라이즈 플랜과 개발자를 위한 API 콘솔이 도입되었습니다.',
    changes: [
      { type: 'NEW', content: 'Connect Console 오픈: Webhook 및 API Key 발급 관리 기능 추가' },
      { type: 'NEW', content: 'Developer Docs 페이지: API 연동 가이드 및 문서 제공' },
      { type: 'NEW', content: 'Paddle V2 결제 시스템 연동 (구독 관리 고도화)' },
      { type: 'NEW', content: '관리자 대시보드: NPS 및 피드백 모니터링 시스템 구축' },
      { type: 'IMPROVE', content: 'Supabase Edge Functions를 통한 보안 강화 (SHA-256 Key Hashing)' }
    ]
  },
  {
    version: '1.2.0',
    date: '2025-11-20',
    title: 'Long-Form & OSMU Studio',
    description: '긴 호흡의 글쓰기와 멀티 채널 확장을 위한 강력한 도구가 추가되었습니다.',
    changes: [
      { type: 'NEW', content: 'Long-Form Writer: 기획→목차→집필→편집 4단계 프로세스 도입' },
      { type: 'NEW', content: 'OSMU (One Source Multi Use) Studio: 콘텐츠 포맷 자동 변환 기능' },
      { type: 'NEW', content: '스마트 에디터 업그레이드: 슬래시(/) 커맨드 및 이미지 드래그 앤 드롭 지원' },
      { type: 'IMPROVE', content: 'Tiptap 에디터 기반의 마크다운 렌더링 성능 개선' }
    ]
  },
  {
    version: '1.1.0',
    date: '2025-11-05',
    title: 'Visual Update & UX Improvements',
    description: '사용자 경험을 개선하고 시각적 요소를 강화했습니다.',
    changes: [
      { type: 'NEW', content: '튜토리얼 오버레이: 신규 사용자를 위한 가이드 시스템' },
      { type: 'NEW', content: '모바일 반응형 디자인 전면 개편 (Bottom Navigation)' },
      { type: 'IMPROVE', content: '피드백 모달 및 데이터 수집 파이프라인 구축' },
      { type: 'FIX', content: '지식 베이스(Source) 업로드 시 간헐적 파일 파싱 오류 수정' }
    ]
  },
  {
    version: '1.0.0',
    date: '2025-10-15',
    title: 'SEO-i Official Launch',
    description: '당신의 문체를 학습하는 AI, SEO-i 서비스가 정식 런칭되었습니다.',
    changes: [
      { type: 'NEW', content: '스타일 DNA 분석 엔진 (Stochastic Variance Logic) 탑재' },
      { type: 'NEW', content: 'Zen Mode 생성 에디터' },
      { type: 'NEW', content: 'PDF/URL 기반 지식 베이스(Knowledge Base)' },
      { type: 'NEW', content: '다중 페르소나(Multi-Persona) 관리 시스템' }
    ]
  }
];

export const ChangelogPage: React.FC = () => {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const getTypeColor = (type: ChangeType) => {
    switch (type) {
      case 'NEW': return 'bg-brand-sage/20 text-brand-black border-brand-sage/30';
      case 'IMPROVE': return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'FIX': return 'bg-orange-50 text-orange-700 border-orange-200';
    }
  };

  return (
    <div className="min-h-screen bg-white text-brand-black">
      <Helmet>
        <title>Changelog | SEO-i 업데이트 소식</title>
        <meta name="description" content="SEO-i의 최신 기능 추가, 개선 사항 및 버그 수정 내역을 확인하세요." />
      </Helmet>

      <PublicNavbar />
      
      <main className="max-w-4xl mx-auto px-6 py-20">
        <div className="text-center mb-16 animate-[fadeIn_0.5s_ease-out]">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-slate-50 text-slate-500 font-bold text-xs mb-6 border border-slate-200">
             Release Notes
          </div>
          <h1 className="text-4xl md:text-5xl font-extrabold text-brand-black mb-6">
            What's New
          </h1>
          <p className="text-xl text-slate-600 max-w-2xl mx-auto leading-relaxed">
            SEO-i는 사용자의 피드백을 바탕으로 매주 진화하고 있습니다.<br/>
            최신 업데이트 내역을 확인해보세요.
          </p>
        </div>

        <div className="relative border-l-2 border-slate-100 ml-4 md:ml-10 space-y-16">
          {RELEASES.map((release, idx) => (
            <div key={idx} className="relative pl-8 md:pl-12 group animate-[slideIn_0.5s_ease-out]" style={{ animationDelay: `${idx * 0.1}s` }}>
              {/* Timeline Dot */}
              <div className="absolute -left-[9px] top-2 w-4 h-4 rounded-full bg-white border-4 border-slate-200 group-hover:border-brand-sage transition-colors"></div>
              
              <div className="flex flex-col sm:flex-row sm:items-baseline gap-4 mb-4">
                <div className="flex items-center gap-3">
                   <span className="text-2xl font-extrabold text-brand-black">{release.version}</span>
                   <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-500 uppercase tracking-wide">
                      {release.date}
                   </span>
                </div>
              </div>

              <h2 className="text-xl font-bold text-brand-black mb-3 group-hover:text-brand-sage transition-colors">
                {release.title}
              </h2>
              <p className="text-slate-500 mb-6 leading-relaxed text-sm md:text-base">
                {release.description}
              </p>

              <ul className="space-y-3">
                {release.changes.map((change, cIdx) => (
                  <li key={cIdx} className="flex items-start gap-3 text-sm">
                    <span className={`flex-shrink-0 px-2 py-0.5 rounded text-[10px] font-bold border ${getTypeColor(change.type)}`}>
                      {change.type}
                    </span>
                    <span className="text-slate-700 leading-relaxed mt-0.5 font-medium">
                      {change.content}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        
        <div className="mt-20 pt-10 border-t border-slate-100 text-center">
           <p className="text-slate-500 mb-6 text-sm">더 필요한 기능이 있으신가요?</p>
           <a 
             href="mailto:contact@seo-i.com" 
             className="inline-flex items-center gap-2 px-6 py-3 bg-white border border-slate-200 rounded-full font-bold text-slate-600 hover:border-brand-black hover:text-brand-black transition-all shadow-sm"
           >
             <span>💡 기능 제안하기</span>
           </a>
        </div>
      </main>
    </div>
  );
};
