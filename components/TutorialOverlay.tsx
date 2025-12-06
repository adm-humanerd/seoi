
import React, { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate, useLocation } from 'react-router-dom';

interface TutorialStep {
  targetId: string;
  title: string;
  content: string;
  position?: 'top' | 'bottom' | 'left' | 'right' | 'center';
  path?: string; // The route where this step SHOULD appear
  actionType?: 'next' | 'navigate'; // 'navigate' means we wait for user to change route
}

const STEPS: TutorialStep[] = [
  // Step 0: Welcome (Dashboard)
  {
    targetId: 'welcome',
    title: 'SEO-i 스튜디오에 오신 것을 환영합니다 👋',
    content: '이곳은 당신의 문체와 지식을 학습한 AI 파트너, "디지털 트윈"과 함께 글을 쓰는 공간입니다. 가장 나다운 콘텐츠를 만드는 방법을 1분 만에 알려드릴게요.',
    position: 'center',
    path: '/app',
    actionType: 'next'
  },
  // Step 1: Persona (Dashboard)
  {
    targetId: 'sidebar-persona-selector',
    title: '1. 페르소나 (Identity)',
    content: '가장 먼저 "누구로서" 글을 쓸지 정의합니다. 업무용(진지함), 개인용(친근함) 등 다양한 자아(Persona)를 만들어 관리할 수 있습니다.',
    position: 'right',
    path: '/app',
    actionType: 'next'
  },
  // Step 2: Nav to Sources (Dashboard -> Sources)
  {
    targetId: 'nav-sources',
    title: '2. 지식 베이스로 이동',
    content: '좌측의 "지식 베이스" 메뉴를 클릭해보세요. AI에게 당신의 문체와 지식을 학습시키는 가장 중요한 공간입니다.',
    position: 'right',
    path: '/app',
    actionType: 'navigate' // User must click link
  },
  // Step 3: Sources Input (Sources Page)
  {
    targetId: 'kb-input-section',
    title: '데이터 학습 (Input)',
    content: '여기에 평소 쓴 글(PDF, 블로그 링크)을 업로드하세요. "스타일 학습용"으로 올리면 AI가 당신의 말투와 습관을 분석합니다.',
    position: 'bottom',
    path: '/app/sources',
    actionType: 'next'
  },
  // Step 4: Nav to Style (Sources -> Style)
  {
    targetId: 'nav-style',
    title: '3. 스타일 DNA 확인',
    content: '분석된 결과를 확인하러 가볼까요? "스타일 DNA" 메뉴를 클릭해주세요.',
    position: 'right',
    path: '/app/sources', // Current page
    actionType: 'navigate'
  },
  // Step 5: Analyze Button (Style Page) - NEW VITAL STEP
  {
    targetId: 'style-analyze-btn',
    title: '4. DNA 추출 (필수)',
    content: '가장 중요한 단계입니다! 이 "분석 시작" 버튼을 눌러야만 AI가 데이터를 학습하고 당신의 페르소나를 생성합니다. (새로운 파일을 업로드 했다면 반드시 "재분석"을 실행해주세요.)',
    position: 'left',
    path: '/app/style',
    actionType: 'next'
  },
  // Step 6: Style Panel (Style Page)
  {
    targetId: 'style-dna-panel',
    title: '분석 리포트 확인',
    content: '분석이 완료되면 이곳에 당신의 어조(Tone), 자주 쓰는 단어, 문장 호흡이 시각화됩니다. 데이터가 쌓일수록 "진짜 나"와 비슷해집니다.',
    position: 'center', // Center avoids clipping off-screen
    path: '/app/style',
    actionType: 'next'
  },
  // Step 7: Nav to Generate (Style -> Generate)
  {
    targetId: 'nav-generate',
    title: '5. 글쓰기 시작',
    content: '이제 준비된 페르소나로 글을 써봅시다. "에디터" 메뉴로 이동하세요.',
    position: 'right',
    path: '/app/style',
    actionType: 'navigate'
  },
  // Step 8: Intent Selector (Generate Page)
  {
    targetId: 'gen-intent-selector',
    title: '포맷 선택',
    content: '블로그, 인스타그램, 링크드인 등 원하는 형식을 선택하세요. AI가 각 채널에 맞는 구조로 당신의 생각을 정리해줍니다.',
    position: 'bottom',
    path: '/app/generate',
    actionType: 'next'
  },
  // Step 9: Zen Input (Generate Page)
  {
    targetId: 'gen-topic-input',
    title: 'Zen Mode 에디터',
    content: '준비 완료! 이곳에 쓰고 싶은 주제를 입력하면, 당신의 디지털 트윈이 초안을 완성합니다. 지금 바로 시작해보세요!',
    position: 'top',
    path: '/app/generate',
    actionType: 'next'
  },
];

interface TutorialOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  onRequestOpenSidebar?: () => void; // Function to force open sidebar on mobile
}

export const TutorialOverlay: React.FC<TutorialOverlayProps> = ({ isOpen, onClose, onRequestOpenSidebar }) => {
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

  // Normalize path for robust comparison (remove trailing slashes)
  const normalizePath = (path: string) => path.replace(/\/+$/, '') || '/';

  // 1. Auto-Advance on Route Change
  useEffect(() => {
    if (!isOpen) return;

    const currentStep = STEPS[currentStepIndex];
    const nextStep = STEPS[currentStepIndex + 1];

    // If we are on a 'navigate' step, and the location matches the NEXT step's path, advance.
    if (currentStep.actionType === 'navigate' && nextStep && normalizePath(location.pathname) === normalizePath(nextStep.path || '')) {
      setCurrentStepIndex(prev => prev + 1);
    }
  }, [location.pathname, currentStepIndex, isOpen]);


  const updateTargetRect = useCallback(() => {
    if (!isOpen) {
      setTargetRect(null);
      return;
    }
    
    const currentStep = STEPS[currentStepIndex];
    
    // Path Check with Normalization
    if (currentStep.path && currentStep.targetId !== 'welcome') {
       if (normalizePath(currentStep.path) !== normalizePath(location.pathname)) {
         setTargetRect(null);
         return;
       }
    }

    if (currentStep.targetId === 'welcome') {
      setTargetRect(null);
      return;
    }

    const el = document.getElementById(currentStep.targetId);
    
    // Sidebar Logic: If element is missing and it's a sidebar item, try opening sidebar
    if (!el && (currentStep.targetId.startsWith('nav-') || currentStep.targetId.startsWith('sidebar-'))) {
       if (onRequestOpenSidebar && window.innerWidth < 1024) {
          onRequestOpenSidebar();
       }
    }

    if (el) {
      const rect = el.getBoundingClientRect();
      const isInViewport = (
        rect.top >= 0 &&
        rect.left >= 0 &&
        rect.bottom <= (window.innerHeight || document.documentElement.clientHeight) &&
        rect.right <= (window.innerWidth || document.documentElement.clientWidth)
      );

      if (!isInViewport) {
         el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
      }

      // Check visibility
      if (rect.width > 0 && rect.height > 0) {
         setTargetRect(rect);
      } else {
         // If width is 0, it might be hidden in mobile sidebar
         if (onRequestOpenSidebar && window.innerWidth < 1024) {
            onRequestOpenSidebar();
         }
         setTargetRect(null); 
      }
    } else {
      setTargetRect(null);
    }
  }, [currentStepIndex, isOpen, location.pathname, onRequestOpenSidebar]);

  // Loop to update rect (handles layout shifts)
  useEffect(() => {
    if (!isOpen) return;
    updateTargetRect();
    const intervalId = setInterval(updateTargetRect, 250); 
    window.addEventListener('resize', updateTargetRect);
    window.addEventListener('scroll', updateTargetRect, true); 

    return () => {
      clearInterval(intervalId);
      window.removeEventListener('resize', updateTargetRect);
      window.removeEventListener('scroll', updateTargetRect, true);
    };
  }, [currentStepIndex, isOpen, updateTargetRect]);

  const handleNext = () => {
    if (currentStepIndex < STEPS.length - 1) {
      // If manually clicking next on a 'navigate' step, force navigation as fallback
      const currentStep = STEPS[currentStepIndex];
      const nextStep = STEPS[currentStepIndex + 1];
      
      if (currentStep.actionType === 'navigate' && nextStep?.path && normalizePath(location.pathname) !== normalizePath(nextStep.path)) {
         navigate(nextStep.path);
         // The useEffect will pick up the route change and advance index
      } else {
         setCurrentStepIndex(prev => prev + 1);
      }
    } else {
      onClose();
    }
  };

  const handlePrev = () => {
    if (currentStepIndex > 0) {
       const prevStep = STEPS[currentStepIndex - 1];
       // If going back requires routing
       if (prevStep.path && normalizePath(location.pathname) !== normalizePath(prevStep.path)) {
          navigate(prevStep.path);
       }
       setCurrentStepIndex(prev => prev - 1);
    }
  };

  const handleSkip = () => {
    onClose();
  };

  if (!isOpen || !isVisible) return null;

  const currentStep = STEPS[currentStepIndex];
  
  // Spotlight Style (Extreme Z-Index to stay on top)
  const spotlightStyle: React.CSSProperties = targetRect
    ? {
        position: 'fixed',
        top: targetRect.top - 4,
        left: targetRect.left - 4,
        width: targetRect.width + 8,
        height: targetRect.height + 8,
        borderRadius: '12px',
        boxShadow: '0 0 0 9999px rgba(26, 29, 33, 0.85)',
        zIndex: 9999, // Layer Logic: Highest Priority
        pointerEvents: 'none',
        transition: 'all 0.3s cubic-bezier(0.25, 0.8, 0.25, 1)',
      }
    : { display: 'none' };

  // Tooltip Positioning (Above Spotlight)
  let tooltipStyle: React.CSSProperties = {
    position: 'fixed',
    top: '50%',
    left: '50%',
    transform: 'translate(-50%, -50%)',
    zIndex: 10000, // Layer Logic: Above Spotlight
    maxWidth: '420px',
    width: '90%',
  };

  if (targetRect) {
    const gap = 20;
    const tooltipWidth = 320;
    const preferred = currentStep.position || 'right';
    const docWidth = document.documentElement.clientWidth;
    const docHeight = document.documentElement.clientHeight;
    
    // Basic positioning logic with edge detection fallback
    if (preferred === 'right') {
       if (targetRect.right + gap + tooltipWidth > docWidth) {
          // Flip to left or bottom if no space on right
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

  // Use React Portal to render outside of the root div, avoiding parent stacking contexts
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
               Step {currentStepIndex + 1} / {STEPS.length}
             </span>
             <button onClick={handleSkip} className="text-xs font-bold text-slate-300 hover:text-slate-500 transition-colors">
                그만하기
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
           
           {currentStep.actionType === 'navigate' ? (
             <div className="flex items-center gap-3">
                <span className="text-xs text-brand-sage font-bold animate-pulse">👆 메뉴를 클릭하세요</span>
                {/* Fallback button in case user gets stuck */}
                <button 
                  onClick={handleNext}
                  className="px-4 py-2 bg-slate-100 text-slate-400 font-bold rounded-xl hover:bg-slate-200 transition-all text-xs"
                  title="클릭이 안되면 누르세요"
                >
                  넘어가기
                </button>
             </div>
           ) : (
             <button 
               onClick={handleNext}
               className="px-6 py-2.5 bg-brand-black text-white font-bold rounded-xl hover:bg-slate-800 transition-all shadow-lg hover:-translate-y-0.5 flex items-center gap-2 text-sm"
             >
               {currentStepIndex === STEPS.length - 1 ? '시작하기' : '다음'}
               <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="9 18 15 12 9 6"/></svg>
             </button>
           )}
        </div>
      </div>
    </>,
    document.body
  );
};
