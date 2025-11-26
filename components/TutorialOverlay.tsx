
import React, { useState, useEffect, useCallback } from 'react';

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
    targetId: 'tutorial-kb-input-area',
    title: '1. 소스 추가 (Knowledge)',
    content: '먼저 [지식 베이스]에 평소 작성했던 글이나 참고 자료를 입력하세요. "말투 학습용"으로 설정하면 AI가 내 스타일을 배웁니다.',
  },
  {
    targetId: 'tutorial-persona-section',
    title: '2. 페르소나 설정 (Persona)',
    content: '사이드바에서 업무용(LinkedIn)과 개인용(Instagram) 등 목적에 따라 여러 페르소나(부캐)를 만들고 전환할 수 있습니다. 각 페르소나는 서로 다른 말투를 가집니다.',
  },
  {
    targetId: 'tutorial-style-btn',
    title: '3. 스타일 분석 (Style DNA)',
    content: '소스가 충분히 모였다면 [분석 시작] 버튼을 눌러주세요. AI가 선택된 페르소나의 문체(Tone & Manner)를 학습하여 프로필을 완성합니다.',
  },
  {
    targetId: 'tutorial-gen-input',
    title: '4. 주제 입력 (Topic)',
    content: '분석이 완료되었다면, 생성하고 싶은 콘텐츠의 주제나 아이디어를 간단히 입력하세요.',
  },
  {
    targetId: 'tutorial-gen-submit',
    title: '5. 콘텐츠 생성 (Action)',
    content: '원하는 플랫폼(블로그, 인스타 등)을 선택하고 [작성하기]를 누르면, 내 말투 그대로 콘텐츠가 완성됩니다!',
  },
];

interface TutorialOverlayProps {
  isOpen: boolean;
  onClose: () => void;
}

export const TutorialOverlay: React.FC<TutorialOverlayProps> = ({ isOpen, onClose }) => {
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [targetRect, setTargetRect] = useState<DOMRect | null>(null);

  // Reset step index when tutorial opens
  useEffect(() => {
    if (isOpen) {
      setCurrentStepIndex(0);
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
      el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
      // Add a small delay to allow scroll to finish before calculating rect
      setTimeout(() => {
        setTargetRect(el.getBoundingClientRect());
      }, 400); 
    } else {
      setTargetRect(null);
    }
  }, [currentStepIndex, isOpen]);

  useEffect(() => {
    updateTargetRect();
    window.addEventListener('resize', updateTargetRect);
    window.addEventListener('scroll', updateTargetRect, true); // Capture scroll events

    return () => {
      window.removeEventListener('resize', updateTargetRect);
      window.removeEventListener('scroll', updateTargetRect, true);
    };
  }, [updateTargetRect]);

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

  if (!isOpen) return null;

  const currentStep = STEPS[currentStepIndex];
  
  // Spotlight Style
  // We use a huge box-shadow to dim the rest of the screen
  const spotlightStyle: React.CSSProperties = targetRect
    ? {
        position: 'fixed',
        top: targetRect.top,
        left: targetRect.left,
        width: targetRect.width,
        height: targetRect.height,
        borderRadius: '8px',
        boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.7)',
        zIndex: 100,
        pointerEvents: 'none', // Allow clicks to pass through if needed, but visually blocked
        transition: 'all 0.4s ease',
      }
    : {
        // Fallback or Welcome step (no specific spotlight, just full dim via separate overlay or this trick centered)
        display: 'none', 
      };

  // Determine Tooltip Position
  // Default to center if no rect, else place relative to rect
  let tooltipStyle: React.CSSProperties = {
    position: 'fixed',
    top: '50%',
    left: '50%',
    transform: 'translate(-50%, -50%)',
    zIndex: 102, // Above spotlight
    maxWidth: '400px',
    width: '90%',
  };

  if (targetRect) {
    const spaceTop = targetRect.top;
    const spaceBottom = window.innerHeight - targetRect.bottom;
    const spaceLeft = targetRect.left;
    const spaceRight = window.innerWidth - targetRect.right;

    // Logic to find best placement
    if (spaceBottom > 250) {
      tooltipStyle = {
        position: 'fixed',
        top: targetRect.bottom + 20,
        left: targetRect.left + targetRect.width / 2,
        transform: 'translateX(-50%)',
        zIndex: 102,
        width: '320px',
      };
    } else if (spaceTop > 250) {
      tooltipStyle = {
        position: 'fixed',
        bottom: window.innerHeight - targetRect.top + 20,
        left: targetRect.left + targetRect.width / 2,
        transform: 'translateX(-50%)',
        zIndex: 102,
        width: '320px',
      };
    } else if (spaceRight > 350) {
      tooltipStyle = {
        position: 'fixed',
        top: targetRect.top,
        left: targetRect.right + 20,
        zIndex: 102,
        width: '320px',
      };
    } else {
       // Fallback to center if tight
       tooltipStyle = {
        position: 'fixed',
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
        zIndex: 102,
        width: '320px',
      };
    }
  }

  return (
    <>
      {/* 1. Dark Backdrop for Welcome Step (when no spotlight) */}
      {!targetRect && (
        <div className="fixed inset-0 z-[100] bg-brand-black/70 backdrop-blur-sm transition-opacity"></div>
      )}

      {/* 2. Spotlight Element */}
      {targetRect && <div className="spotlight-overlay" style={spotlightStyle}></div>}

      {/* 3. Tooltip / Modal Content */}
      <div 
        className="bg-white rounded-xl shadow-2xl border border-slate-200 p-6 animate-[slideIn_0.3s_ease-out]"
        style={tooltipStyle}
      >
        <div className="flex items-center justify-between mb-4">
          <span className="text-xs font-bold text-brand-sage uppercase tracking-wider">
            Step {currentStepIndex + 1} / {STEPS.length}
          </span>
          <button onClick={handleSkip} className="text-slate-400 hover:text-brand-black text-sm font-medium">
            Skip
          </button>
        </div>

        <h3 className="text-xl font-bold text-brand-black mb-2">{currentStep.title}</h3>
        <p className="text-slate-600 mb-6 leading-relaxed text-sm">
          {currentStep.content}
        </p>

        <div className="flex justify-end gap-3">
           <button 
             onClick={handleNext}
             className="px-5 py-2.5 bg-brand-black text-white font-bold rounded-lg hover:bg-slate-800 transition-all shadow-lg flex items-center gap-2 text-sm"
           >
             {currentStepIndex === STEPS.length - 1 ? '시작하기' : '다음'}
             <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
           </button>
        </div>
        
        {/* Tooltip Arrow (Simple visual) if relative */}
        {targetRect && (
           <div className="hidden md:block absolute w-4 h-4 bg-white transform rotate-45 border-l border-t border-slate-200 -z-10" 
             style={{
               top: tooltipStyle.top ? '-8px' : 'auto',
               bottom: tooltipStyle.bottom ? '-8px' : 'auto',
               left: '50%',
               marginLeft: '-8px'
             }}
           ></div>
        )}
      </div>
    </>
  );
};
