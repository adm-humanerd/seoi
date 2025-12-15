
import React, { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate, useLocation } from 'react-router-dom';

interface TutorialStep {
  targetId: string;
  title: string;
  content: string;
  position?: 'top' | 'bottom' | 'left' | 'right' | 'center';
}

// Define steps per route
const PAGE_STEPS: Record<string, TutorialStep[]> = {
  '/app': [
    {
      targetId: 'welcome', // Placeholder for general welcome (centered)
      title: 'SEO-i 스튜디오에 오신 것을 환영합니다 👋',
      content: '이곳은 당신의 문체와 지식을 학습한 AI 파트너와 함께 글을 쓰는 공간입니다. 각 페이지에 처음 접속할 때마다 핵심 기능을 알려드릴게요.',
      position: 'center',
    },
    {
      targetId: 'sidebar-persona-selector',
      title: '1. 페르소나 (Identity)',
      content: '가장 먼저 "누구로서" 글을 쓸지 정의합니다. 업무용(진지함), 개인용(친근함) 등 다양한 자아(Persona)를 만들어 관리할 수 있습니다.',
      position: 'right',
    },
    {
      targetId: 'nav-sources',
      title: '2. 지식 베이스로 이동',
      content: 'AI에게 내 문체를 가르치려면 데이터가 필요합니다. "지식 베이스" 메뉴로 이동해보세요.',
      position: 'right',
    }
  ],
  '/app/sources': [
    {
      targetId: 'kb-input-section',
      title: '데이터 업로드',
      content: '평소에 쓴 글(PDF, Word, 블로그 링크)을 이곳에 업로드하세요. 데이터가 많을수록 AI가 당신을 더 잘 따라합니다.',
      position: 'bottom',
    },
    {
      targetId: 'nav-style',
      title: '스타일 분석하러 가기',
      content: '데이터를 올렸다면, 이제 AI가 이를 분석할 차례입니다. "스타일 DNA" 메뉴로 이동하세요.',
      position: 'right',
    }
  ],
  '/app/style': [
    {
      targetId: 'style-analyze-btn',
      title: '🧬 DNA 추출 (필수)',
      content: '가장 중요한 단계입니다! 이 버튼을 눌러야만 업로드한 데이터를 바탕으로 페르소나가 생성됩니다. 데이터가 변경되면 꼭 "재분석"을 해주세요.',
      position: 'left',
    },
    {
      targetId: 'style-dna-panel',
      title: '분석 리포트',
      content: '분석이 완료되면 이곳에 당신의 어조, 자주 쓰는 단어, 문장 습관이 시각화됩니다.',
      position: 'left',
    },
    {
      targetId: 'nav-generate',
      title: '글쓰기 시작',
      content: '이제 준비된 페르소나로 글을 써봅시다. "에디터" 메뉴로 이동하세요.',
      position: 'right',
    }
  ],
  '/app/generate': [
    {
      targetId: 'gen-intent-selector',
      title: '포맷 및 모드 선택',
      content: '원하는 포맷을 선택하세요. 특히 "블로그"에서 "ACE 모드"를 켜면, 목차 수립부터 시작하는 전문적인 긴 글(Long-Form) 작성이 가능합니다.',
      position: 'bottom',
    },
    {
      targetId: 'gen-topic-input',
      title: '주제 입력 (Zen Mode)',
      content: '쓰고 싶은 주제를 입력하면, 당신의 디지털 트윈이 초안을 완성합니다. Shift+Enter로 줄을 바꿀 수 있습니다.',
      position: 'top',
    }
  ],
  '/app/planner': [
    {
      targetId: 'root', // Generic positioning
      title: '콘텐츠 기획소',
      content: '하나의 주제로 여러 개의 콘텐츠(블로그, SNS 등)를 한 번에 기획하고 관리하는 곳입니다. "새 주제 기획하기"를 눌러보세요.',
      position: 'center',
    }
  ]
};

interface TutorialOverlayProps {
  isOpen: boolean; // Global "Onboarding Mode" enabled
  onClose: () => void; // User explicitly wants to quit tutorial entirely
  onRequestOpenSidebar?: () => void;
}

export const TutorialOverlay: React.FC<TutorialOverlayProps> = ({ isOpen, onClose, onRequestOpenSidebar }) => {
  const location = useLocation();
  
  const [currentSteps, setCurrentSteps] = useState<TutorialStep[]>([]);
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [isVisible, setIsVisible] = useState(false);
  const [targetRect, setTargetRect] = useState<DOMRect | null>(null);

  // Normalize path (remove trailing slash)
  const normalizePath = (path: string) => path.replace(/\/+$/, '') || '/';

  // Check route and load steps
  useEffect(() => {
    if (!isOpen) {
      setIsVisible(false);
      return;
    }

    const path = normalizePath(location.pathname);
    const steps = PAGE_STEPS[path];

    // Check if we have steps for this page
    if (steps && steps.length > 0) {
      // Check if already seen
      const seenPaths = JSON.parse(localStorage.getItem('tutorial_seen_paths') || '[]');
      if (!seenPaths.includes(path)) {
        setCurrentSteps(steps);
        setCurrentStepIndex(0);
        setIsVisible(true);
      } else {
        setIsVisible(false); // Already seen this page
      }
    } else {
      setIsVisible(false); // No steps for this page
    }
  }, [location.pathname, isOpen]);

  // Update Target Rect
  const updateTargetRect = useCallback(() => {
    if (!isVisible || currentSteps.length === 0) {
      setTargetRect(null);
      return;
    }

    const currentStep = currentSteps[currentStepIndex];
    
    // Special case for 'welcome' or 'root' -> Center screen (no target element)
    if (currentStep.targetId === 'welcome' || currentStep.targetId === 'root') {
      setTargetRect(null);
      return;
    }

    const el = document.getElementById(currentStep.targetId);
    
    // Sidebar Logic
    if (!el && (currentStep.targetId.startsWith('nav-') || currentStep.targetId.startsWith('sidebar-'))) {
       if (onRequestOpenSidebar && window.innerWidth < 1024) {
          onRequestOpenSidebar();
       }
    }

    if (el) {
      const rect = el.getBoundingClientRect();
      
      // Scroll into view if needed
      const isInViewport = (
        rect.top >= 0 &&
        rect.left >= 0 &&
        rect.bottom <= (window.innerHeight || document.documentElement.clientHeight) &&
        rect.right <= (window.innerWidth || document.documentElement.clientWidth)
      );

      if (!isInViewport) {
         el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
      }

      if (rect.width > 0 && rect.height > 0) {
         setTargetRect(rect);
      } else {
         // Retry opening sidebar if element is hidden
         if (onRequestOpenSidebar && window.innerWidth < 1024) {
            onRequestOpenSidebar();
         }
         setTargetRect(null); 
      }
    } else {
      setTargetRect(null);
    }
  }, [currentStepIndex, currentSteps, isVisible, onRequestOpenSidebar]);

  // Loop to update rect (handles layout shifts/resize)
  useEffect(() => {
    if (!isVisible) return;
    updateTargetRect();
    const intervalId = setInterval(updateTargetRect, 500); 
    window.addEventListener('resize', updateTargetRect);
    window.addEventListener('scroll', updateTargetRect, true); 

    return () => {
      clearInterval(intervalId);
      window.removeEventListener('resize', updateTargetRect);
      window.removeEventListener('scroll', updateTargetRect, true);
    };
  }, [updateTargetRect, isVisible]);

  const handleNext = () => {
    if (currentStepIndex < currentSteps.length - 1) {
      setCurrentStepIndex(prev => prev + 1);
    } else {
      // Finished steps for THIS page
      finishPageTutorial();
    }
  };

  const handlePrev = () => {
    if (currentStepIndex > 0) {
       setCurrentStepIndex(prev => prev - 1);
    }
  };

  const finishPageTutorial = () => {
    const path = normalizePath(location.pathname);
    const seenPaths = JSON.parse(localStorage.getItem('tutorial_seen_paths') || '[]');
    
    if (!seenPaths.includes(path)) {
      seenPaths.push(path);
      localStorage.setItem('tutorial_seen_paths', JSON.stringify(seenPaths));
    }
    
    setIsVisible(false); // Hide overlay, but stay in "onboarding mode" for other pages
  };

  const handleQuitTutorial = () => {
    // Completely disable tutorial globally
    onClose();
  };

  if (!isOpen || !isVisible) return null;

  const currentStep = currentSteps[currentStepIndex];
  
  // Spotlight Style
  const spotlightStyle: React.CSSProperties = targetRect
    ? {
        position: 'fixed',
        top: targetRect.top - 4,
        left: targetRect.left - 4,
        width: targetRect.width + 8,
        height: targetRect.height + 8,
        borderRadius: '12px',
        boxShadow: '0 0 0 9999px rgba(26, 29, 33, 0.85)',
        zIndex: 9999,
        pointerEvents: 'none',
        transition: 'all 0.3s cubic-bezier(0.25, 0.8, 0.25, 1)',
      }
    : { display: 'none' };

  // Tooltip Positioning
  let tooltipStyle: React.CSSProperties = {
    position: 'fixed',
    top: '50%',
    left: '50%',
    transform: 'translate(-50%, -50%)',
    zIndex: 10000,
    maxWidth: '420px',
    width: '90%',
  };

  if (targetRect) {
    const gap = 20;
    const tooltipWidth = 320;
    const preferred = currentStep.position || 'right';
    const docWidth = document.documentElement.clientWidth;
    const docHeight = document.documentElement.clientHeight;
    
    if (preferred === 'right') {
       if (targetRect.right + gap + tooltipWidth > docWidth) {
          tooltipStyle = { position: 'fixed', top: targetRect.bottom + gap, left: targetRect.left, width: tooltipWidth, zIndex: 10000 };
       } else {
          tooltipStyle = { position: 'fixed', top: targetRect.top, left: targetRect.right + gap, width: tooltipWidth, zIndex: 10000 };
       }
    } else if (preferred === 'bottom') {
       tooltipStyle = { position: 'fixed', top: targetRect.bottom + gap, left: targetRect.left + (targetRect.width / 2) - (tooltipWidth / 2), width: tooltipWidth, zIndex: 10000 };
    } else if (preferred === 'top') {
       tooltipStyle = { position: 'fixed', bottom: docHeight - targetRect.top + gap, left: targetRect.left + (targetRect.width / 2) - (tooltipWidth / 2), width: tooltipWidth, zIndex: 10000 };
    } else if (preferred === 'left') {
       tooltipStyle = { position: 'fixed', top: targetRect.top, right: docWidth - targetRect.left + gap, width: tooltipWidth, zIndex: 10000 };
    } else if (preferred === 'center') {
       tooltipStyle = { position: 'fixed', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', zIndex: 10000, maxWidth: '420px', width: '90%' };
    }
  }

  return createPortal(
    <>
      {!targetRect && (
        <div className="fixed inset-0 z-[9999] bg-brand-black/80 backdrop-blur-sm transition-opacity animate-[fadeIn_0.3s]"></div>
      )}

      {targetRect && <div className="spotlight-overlay" style={spotlightStyle}></div>}

      <div 
        className="bg-white rounded-2xl shadow-2xl border border-white/20 p-8 animate-[slideIn_0.4s_ease-out] flex flex-col gap-6"
        style={tooltipStyle}
      >
        <div>
           <div className="flex items-center justify-between mb-4">
             <span className="text-[10px] font-bold text-brand-sage uppercase tracking-widest bg-brand-sage/10 px-2 py-1 rounded">
               Tip {currentStepIndex + 1} / {currentSteps.length}
             </span>
             <button onClick={handleQuitTutorial} className="text-xs font-bold text-slate-300 hover:text-slate-500 transition-colors">
                튜토리얼 끄기
             </button>
           </div>
           <h3 className="text-xl font-extrabold text-brand-black mb-3 leading-snug">{currentStep.title}</h3>
           <p className="text-sm text-slate-600 leading-relaxed">
             {currentStep.content}
           </p>
        </div>

        <div className="flex justify-between items-center pt-4 border-t border-slate-50">
           {currentStepIndex > 0 ? (
              <button 
                onClick={handlePrev}
                className="text-slate-400 font-bold hover:text-brand-black text-sm transition-colors"
              >
                이전
              </button>
           ) : (
             <div></div>
           )}
           
           <button 
             onClick={handleNext}
             className="px-6 py-2.5 bg-brand-black text-white font-bold rounded-xl hover:bg-slate-800 transition-all shadow-lg hover:-translate-y-0.5 flex items-center gap-2 text-sm"
           >
             {currentStepIndex === currentSteps.length - 1 ? '확인 (이 페이지 완료)' : '다음'}
             <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="9 18 15 12 9 6"/></svg>
           </button>
        </div>
      </div>
    </>,
    document.body
  );
};
