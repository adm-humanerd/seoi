import React, { useState, useEffect } from 'react';

interface TutorialStep {
  targetId: string;
  title: string;
  content: string;
}

const STEPS: TutorialStep[] = [
  {
    targetId: 'welcome',
    title: '환영합니다! 👋',
    content: 'SEO-i는 당신의 문체를 복제하여 글쓰기를 도와주는 AI 도구입니다. 튜토리얼을 통해 사용법을 익히거나, 바로 시작해보세요.',
  },
  {
    targetId: 'knowledge-panel',
    title: '1. 소스 관리 (Knowledge)',
    content: '가장 먼저 할 일입니다. 내가 썼던 글이나 참고할 자료를 여기에 추가하세요. "말투 학습용"으로 설정하면 AI가 내 스타일을 배웁니다.',
  },
  {
    targetId: 'style-panel',
    title: '2. 스타일 분석 (Style DNA)',
    content: '소스가 모이면 "분석 실행" 버튼을 누르세요. AI가 나의 어조, 자주 쓰는 단어, 문장 구조를 분석하여 프로필을 만듭니다.',
  },
  {
    targetId: 'generator-panel',
    title: '3. 콘텐츠 생성 (Generator)',
    content: '분석이 끝나면 주제만 입력하세요. 내 문체 그대로 블로그, 인스타그램, 스크립트 등 다양한 콘텐츠를 순식간에 만들어줍니다.',
  },
];

export const TutorialOverlay: React.FC = () => {
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const isCompleted = localStorage.getItem('tutorial_completed');
    if (!isCompleted) {
      // Delay slightly to allow UI to render
      setTimeout(() => setIsVisible(true), 1000);
    }
  }, []);

  // Effect to handle visual highlighting of target elements
  useEffect(() => {
    if (!isVisible) return;

    const currentStep = STEPS[currentStepIndex];
    
    // Clean up previous highlights
    document.querySelectorAll('.tutorial-highlight').forEach(el => {
      el.classList.remove('tutorial-highlight');
    });

    if (currentStep.targetId && currentStep.targetId !== 'welcome') {
      const el = document.getElementById(currentStep.targetId);
      if (el) {
        el.classList.add('tutorial-highlight');
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }

    // Cleanup on unmount or step change
    return () => {
      document.querySelectorAll('.tutorial-highlight').forEach(el => {
        el.classList.remove('tutorial-highlight');
      });
    };
  }, [currentStepIndex, isVisible]);

  const handleNext = () => {
    if (currentStepIndex < STEPS.length - 1) {
      setCurrentStepIndex(prev => prev + 1);
    } else {
      completeTutorial();
    }
  };

  const handleQuickStart = () => {
    // Skip to the Generator step
    const generatorIndex = STEPS.findIndex(step => step.targetId === 'generator-panel');
    if (generatorIndex !== -1) {
      setCurrentStepIndex(generatorIndex);
    }
  };

  const completeTutorial = () => {
    setIsVisible(false);
    localStorage.setItem('tutorial_completed', 'true');
    // Final cleanup
    document.querySelectorAll('.tutorial-highlight').forEach(el => {
      el.classList.remove('tutorial-highlight');
    });
  };

  const handleSkip = () => {
    completeTutorial();
  };

  if (!isVisible) return null;

  const currentStep = STEPS[currentStepIndex];

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-brand-black/60 backdrop-blur-sm transition-opacity"></div>
      
      <div className="relative bg-white rounded-xl shadow-2xl border border-slate-200 max-w-md w-full p-6 m-4 animate-[slideIn_0.3s_ease-out] z-[101]">
        <div className="flex items-center justify-between mb-4">
          <span className="text-xs font-bold text-brand-sage uppercase tracking-wider">
            Tutorial {currentStepIndex + 1} / {STEPS.length}
          </span>
          <button onClick={handleSkip} className="text-slate-400 hover:text-brand-black text-sm">
            Skip
          </button>
        </div>

        <h3 className="text-xl font-bold text-brand-black mb-2">{currentStep.title}</h3>
        <p className="text-slate-600 mb-6 leading-relaxed">
          {currentStep.content}
        </p>

        <div className="flex justify-end gap-3">
           {currentStepIndex === 0 && (
             <button 
               onClick={handleQuickStart}
               className="px-4 py-2.5 bg-white text-brand-black border border-slate-200 font-bold rounded-lg hover:bg-slate-50 transition-all shadow-sm text-sm"
             >
               ⚡️ Quick Start
             </button>
           )}
           <button 
             onClick={handleNext}
             className="px-6 py-2.5 bg-brand-black text-white font-bold rounded-lg hover:bg-slate-800 transition-all shadow-lg flex items-center gap-2 text-sm"
           >
             {currentStepIndex === STEPS.length - 1 ? '시작하기' : '다음'}
             <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
           </button>
        </div>
      </div>
    </div>
  );
};