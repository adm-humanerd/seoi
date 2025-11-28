
import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';

interface TutorialStep {
  targetId: string;
  title: string;
  content: string;
  position?: 'top' | 'bottom' | 'left' | 'right' | 'center';
  path?: string;
}

const STEPS: TutorialStep[] = [
  {
    targetId: 'welcome',
    title: 'SEO-i 스튜디오에 오신 것을 환영합니다.',
    content: '이곳은 당신의 문체와 지식을 완벽하게 학습한 "디지털 트윈"이 글을 대신 써주는 공간입니다. 가장 나다운 글쓰기를 시작하는 방법을 1분 안에 알려드릴게요.',
    position: 'center',
    path: '/app'
  },
  {
    targetId: 'tutorial-persona-section',
    title: '1. 페르소나 (Identity)',
    content: '가장 먼저 "누구로서" 글을 쓸지 정의합니다. 업무용(CEO), 개인용(에세이), SNS용 등 다양한 자아(Persona)를 만들어 관리할 수 있습니다.',
    position: 'right',
    path: '/app'
  },
  {
    targetId: 'nav-sources',
    title: '2. 지식 흡수 (Input)',
    content: 'AI에게 당신의 기존 글(PDF, 블로그 링크)을 먹여주세요. "스타일 학습용"으로 업로드하면 당신의 말투와 어휘 습관을 분석합니다.',
    position: 'right',
    path: '/app'
  },
  {
    targetId: 'nav-style',
    title: '3. DNA 분석 (Analysis)',
    content: '업로드한 데이터를 바탕으로 당신의 문체를 분석하는 곳입니다. 내 글의 특징(톤앤매너, 구조)이 시각화된 리포트로 제공됩니다.',
    position: 'right',
    path: '/app'
  },
  {
    targetId: 'nav-generate',
    title: '4. 생각의 확장 (Expansion)',
    content: '준비는 끝났습니다. 이곳에서 주제 한 줄만 던지면, 학습된 당신의 페르소나가 글을 완성합니다.',
    position: 'right',
    path: '/app'
  },
  {
    targetId: 'tutorial-intent-selector',
    title: '어떤 글을 쓸까요?',
    content: '블로그, 인스타그램, 링크드인 등 원하는 형식을 미리 선택하세요. 형식이 바뀌어도 당신의 문체는 유지됩니다.',
    position: 'bottom',
    path: '/app/generate'
  },
  {
    targetId: 'tutorial-zen-input',
    title: 'Zen Mode 에디터',
    content: '복잡한 설정은 잊으세요. 오직 쓰고 싶은 "주제"나 "핵심 키워드"만 입력하면 됩니다. 나머지는 AI가 알아서 처리합니다.',
    position: 'top',
    path: '/app/generate'
  },
];

interface TutorialOverlayProps {
  isOpen: boolean;
  onClose: () => void;
}

export const TutorialOverlay: React.FC<TutorialOverlayProps> = ({ isOpen, onClose }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [targetRect, setTargetRect] = useState<DOMRect | null>(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setCurrentStepIndex(0);
      setIsVisible(true);
    } else {
      setIsVisible(false);
    }
  }, [isOpen]);

  const updateTargetRect = useCallback(() => {
    if (!isOpen) {
      setTargetRect(null);
      return;
    }
    
    const currentStep = STEPS[currentStepIndex];
    if (currentStep.targetId === 'welcome') {
      setTargetRect(null);
      return;
    }

    const el = document.getElementById(currentStep.targetId);
    if (el) {
      // Check visibility and viewport presence
      const rect = el.getBoundingClientRect();
      const isInViewport = (
        rect.top >= 0 &&
        rect.left >= 0 &&
        rect.bottom <= (window.innerHeight || document.documentElement.clientHeight) &&
        rect.right <= (window.innerWidth || document.documentElement.clientWidth)
      );

      // Only scroll if strictly needed to avoid jank
      if (!isInViewport) {
         el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
      }

      if (rect.width > 0 && rect.height > 0) {
         setTargetRect(rect);
      } else {
         setTargetRect(null); 
      }
    } else {
      setTargetRect(null);
    }
  }, [currentStepIndex, isOpen]);

  // Navigation & Positioning Effect
  useEffect(() => {
    if (!isOpen) return;

    const step = STEPS[currentStepIndex];
    
    // 1. Check if we need to navigate
    if (step.path && location.pathname !== step.path) {
      navigate(step.path);
      // Return to allow navigation to complete before calculating rects
      return;
    }

    // 2. Initial check
    updateTargetRect();

    // 3. Robust tracking loop (Interval + Events)
    // Checks periodically to handle layout shifts (e.g. sidebar animation)
    const intervalId = setInterval(updateTargetRect, 200); 

    window.addEventListener('resize', updateTargetRect);
    window.addEventListener('scroll', updateTargetRect, true); // Capture phase for nested scrolls

    return () => {
      clearInterval(intervalId);
      window.removeEventListener('resize', updateTargetRect);
      window.removeEventListener('scroll', updateTargetRect, true);
    };
  }, [currentStepIndex, isOpen, location.pathname, navigate, updateTargetRect]);

  const handleNext = () => {
    if (currentStepIndex < STEPS.length - 1) {
      setCurrentStepIndex(prev => prev + 1);
    } else {
      onClose();
    }
  };

  const handleSkip = () => {
    onClose();
  };

  if (!isOpen || !isVisible) return null;

  const currentStep = STEPS[currentStepIndex];
  
  // Spotlight Style
  const spotlightStyle: React.CSSProperties = targetRect
    ? {
        position: 'fixed',
        top: targetRect.top - 4, // Padding
        left: targetRect.left - 4,
        width: targetRect.width + 8,
        height: targetRect.height + 8,
        borderRadius: '12px',
        boxShadow: '0 0 0 9999px rgba(26, 29, 33, 0.85)', // Brand Black overlay
        zIndex: 100,
        pointerEvents: 'none',
        transition: 'all 0.3s cubic-bezier(0.25, 0.8, 0.25, 1)', // Snappy yet smooth transition
      }
    : {
        display: 'none', 
      };

  // Tooltip Positioning Logic
  let tooltipStyle: React.CSSProperties = {
    position: 'fixed',
    top: '50%',
    left: '50%',
    transform: 'translate(-50%, -50%)',
    zIndex: 102,
    maxWidth: '420px',
    width: '90%',
  };

  if (targetRect) {
    const gap = 20;
    const tooltipWidth = 320;
    // Default preferred position from step config
    const preferred = currentStep.position || 'right';
    
    // Simple calculation
    if (preferred === 'right') {
       tooltipStyle = {
          position: 'fixed',
          top: targetRect.top,
          left: targetRect.right + gap,
          width: tooltipWidth,
          zIndex: 102,
       };
    } else if (preferred === 'bottom') {
       tooltipStyle = {
          position: 'fixed',
          top: targetRect.bottom + gap,
          left: targetRect.left + (targetRect.width / 2) - (tooltipWidth / 2),
          width: tooltipWidth,
          zIndex: 102,
       };
    } else if (preferred === 'top') {
       tooltipStyle = {
          position: 'fixed',
          bottom: window.innerHeight - targetRect.top + gap,
          left: targetRect.left + (targetRect.width / 2) - (tooltipWidth / 2),
          width: tooltipWidth,
          zIndex: 102,
       };
    } else if (preferred === 'left') {
       tooltipStyle = {
          position: 'fixed',
          top: targetRect.top,
          right: window.innerWidth - targetRect.left + gap,
          width: tooltipWidth,
          zIndex: 102,
       };
    }
  }

  return (
    <>
      {/* 1. Backdrop for 'Welcome' step (no spotlight) */}
      {!targetRect && (
        <div className="fixed inset-0 z-[100] bg-brand-black/80 backdrop-blur-sm transition-opacity animate-[fadeIn_0.3s]"></div>
      )}

      {/* 2. Spotlight Element */}
      {targetRect && <div className="spotlight-overlay" style={spotlightStyle}></div>}

      {/* 3. Card Content */}
      <div 
        className="bg-white rounded-2xl shadow-2xl border border-white/20 p-8 animate-[slideIn_0.4s_ease-out] flex flex-col gap-6"
        style={tooltipStyle}
      >
        <div>
           <div className="flex items-center justify-between mb-2">
             <span className="text-[10px] font-bold text-brand-sage uppercase tracking-widest bg-brand-sage/10 px-2 py-1 rounded">
               Step {currentStepIndex + 1} / {STEPS.length}
             </span>
             {currentStepIndex > 0 && (
                <button onClick={handleSkip} className="text-xs font-bold text-slate-300 hover:text-slate-500 transition-colors">
                   튜토리얼 건너뛰기
                </button>
             )}
           </div>
           <h3 className="text-xl font-extrabold text-brand-black mb-3">{currentStep.title}</h3>
           <p className="text-sm text-slate-600 leading-relaxed">
             {currentStep.content}
           </p>
        </div>

        <div className="flex justify-end gap-3 pt-4 border-t border-slate-50">
           {currentStepIndex > 0 && (
              <button 
                onClick={() => setCurrentStepIndex(prev => prev - 1)}
                className="px-4 py-2 text-slate-400 font-bold hover:text-brand-black text-sm transition-colors"
              >
                이전
              </button>
           )}
           <button 
             onClick={handleNext}
             className="px-6 py-2.5 bg-brand-black text-white font-bold rounded-xl hover:bg-slate-800 transition-all shadow-lg hover:-translate-y-0.5 flex items-center gap-2 text-sm"
           >
             {currentStepIndex === STEPS.length - 1 ? '시작하기' : '다음'}
             <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="9 18 15 12 9 6"/></svg>
           </button>
        </div>
      </div>
    </>
  );
};
