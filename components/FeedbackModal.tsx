

import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../contexts/AuthContext.tsx';
import { submitFeedback } from '../services/databaseService.ts';

interface FeedbackModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type QuestionType = 'CHOICE' | 'TEXT' | 'SCALE';

interface Question {
  id: string;
  step: number;
  type: QuestionType;
  title: string;
  options?: string[];
  placeholder?: string;
}

const QUESTIONS: Question[] = [
  // Step 1: Acquisition
  {
    id: 'persona',
    step: 1,
    type: 'CHOICE',
    title: '현재 어떤 목적으로 글을 쓰시나요?',
    options: ['CEO / 창업가', '마케터 (브랜드/콘텐츠)', '크리에이터 / 인플루언서', '직장인 (보고서/이메일)', '학생 / 취준생', '기타']
  },
  {
    id: 'discovery',
    step: 2,
    type: 'CHOICE',
    title: 'SEO-i를 어떻게 처음 알게 되셨나요?',
    options: ['검색 (구글/네이버)', 'SNS (인스타그램/링크드인)', '지인 추천', '커뮤니티 / 뉴스레터', '기타']
  },
  {
    id: 'pain_point',
    step: 3,
    type: 'CHOICE',
    title: '기존 글쓰기에서 가장 힘들었던 점은 무엇인가요?',
    options: ['아이디어 고갈 (소재 없음)', '첫 문장 시작 (백지 공포증)', '톤앤매너(말투) 유지 실패', '시간 부족', '플랫폼별 포맷 변환(OSMU)']
  },
  
  // Step 2: Activation
  {
    id: 'first_impression',
    step: 4,
    type: 'CHOICE',
    title: '첫 스타일 분석 결과를 보고 든 생각은?',
    options: ['🤩 와, 내 특징을 정확히 잡았네!', '🤔 음, 얼추 맞긴 한데 좀 평범한데?', '😓 이게 나라고? 전혀 아닌데...', '아직 분석해보지 않음']
  },
  {
    id: 'style_match',
    step: 5,
    type: 'CHOICE',
    title: '생성된 글의 \'말투(Tone)\'는 얼마나 자연스러운가요?',
    options: ['90% 이상 (수정 불필요)', '70% (약간의 수정 필요)', '50% (반반, 꽤 고쳐야 함)', '30% 미만 (너무 기계적임)']
  },

  // Step 3: Usage & Quality
  {
    id: 'content_logic',
    step: 6,
    type: 'CHOICE',
    title: '글의 \'내용 전개(논리)\'는 어떤가요?',
    options: ['탄탄함 (그대로 써도 됨)', '무난함 (흐름은 나쁘지 않음)', '깊이가 얕음 (수박 겉핥기)', '팩트가 틀림', '너무 장황함']
  },
  {
    id: 'efficiency',
    step: 7,
    type: 'CHOICE',
    title: 'SEO-i 사용 후, 글쓰기 시간이 얼마나 단축됐나요?',
    options: ['확실히 단축됨 (50% 이상)', '조금 빨라짐 (20~30%)', '비슷함', '오히려 더 걸림 (수정하느라)']
  },
  {
    id: 'friction',
    step: 8,
    type: 'CHOICE',
    title: '앱 사용 중 가장 불편했던 기능은?',
    options: ['소스(PDF/URL) 업로드 및 관리', '에디터 사용성 (수정/저장)', '생성 속도가 느림', '메뉴 찾기가 어려움', '모바일 화면이 불편함', '불편함 없음']
  },

  // Step 4: Value & Retention
  {
    id: 'retention',
    step: 9,
    type: 'CHOICE',
    title: '만약 SEO-i 서비스가 내일 사라진다면?',
    options: ['매우 아쉬울 것 같다 😭', '조금 아쉽다 🙁', '별로 상관없다 😐']
  },
  {
    id: 'value_price',
    step: 10,
    type: 'CHOICE',
    title: '현재 제공되는 기능 대비 가격(Pro 3.9만)은 어떤가요?',
    options: ['혜자 (매우 저렴함)', '적당함', '비쌈 (기능 대비 비쌈)', '잘 모르겠음']
  },
  {
    id: 'feature_request',
    step: 11,
    type: 'TEXT',
    title: '개발팀이 딱 하나만 더 만들어준다면? (소원 수리)',
    placeholder: '예: 크롬 확장앱, 자동 포스팅 기능, 이미지 생성 강화 등...'
  },

  // Step 5: Referral
  {
    id: 'nps',
    step: 12,
    type: 'SCALE',
    title: '주변 동료에게 SEO-i를 추천할 의향이 있으신가요?',
    options: [] // 0-10 scale handled in render
  }
];

export const FeedbackModal: React.FC<FeedbackModalProps> = ({ isOpen, onClose }) => {
  const { user } = useAuth();
  const [showIntro, setShowIntro] = useState(true);
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, any>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCompleted, setIsCompleted] = useState(false);
  const [textInput, setTextInput] = useState('');

  // Load progress from localStorage on open
  useEffect(() => {
    if (isOpen) {
      const savedDraft = localStorage.getItem(`feedback_draft_${user?.id}`);
      if (savedDraft) {
        try {
          const parsed = JSON.parse(savedDraft);
          const hasAnswers = Object.keys(parsed.answers || {}).length > 0;
          
          setAnswers(parsed.answers || {});
          
          // If we have saved answers, skip intro and go to last step
          if (hasAnswers && !parsed.completed) {
            setShowIntro(false);
            const nextStep = Object.keys(parsed.answers || {}).length;
            setCurrentStepIndex(Math.min(nextStep, QUESTIONS.length - 1));
          } else {
            // Fresh start
            setShowIntro(true);
            setCurrentStepIndex(0);
          }
        } catch (e) {
          console.error("Failed to load feedback draft", e);
          setShowIntro(true);
        }
      } else {
        setShowIntro(true);
        setCurrentStepIndex(0);
        setAnswers({});
      }
    } else {
      // Reset when closed
      setIsCompleted(false);
      setIsSubmitting(false);
    }
  }, [isOpen, user?.id]);

  // Save progress to localStorage whenever answers change
  useEffect(() => {
    if (user?.id && Object.keys(answers).length > 0) {
      localStorage.setItem(`feedback_draft_${user.id}`, JSON.stringify({
        answers,
        completed: isCompleted,
        updatedAt: Date.now()
      }));
    }
  }, [answers, isCompleted, user?.id]);

  const handleStart = () => {
    setShowIntro(false);
  };

  const handleAnswer = async (value: any) => {
    const currentQ = QUESTIONS[currentStepIndex];
    const newAnswers = { ...answers, [currentQ.id]: value };
    setAnswers(newAnswers);

    // If it's the last step, submit
    if (currentStepIndex === QUESTIONS.length - 1) {
      await finalizeSubmission(newAnswers);
    } else {
      // Auto-advance
      setTimeout(() => {
        setCurrentStepIndex(prev => prev + 1);
        setTextInput(''); // Clear text input for next text question if any
      }, 250); // Small delay for visual feedback
    }
  };

  const handleTextSubmit = () => {
    if (!textInput.trim()) return; // Optional: Allow skip? Let's force basic input or just a space
    handleAnswer(textInput);
  };

  const finalizeSubmission = async (finalAnswers: Record<string, any>) => {
    setIsSubmitting(true);
    try {
      if (user) {
        await submitFeedback(user.id, finalAnswers, user.email);
      }
      setIsCompleted(true);
      localStorage.removeItem(`feedback_draft_${user?.id}`); // Clear draft
      setTimeout(() => {
        onClose();
        setIsCompleted(false); // Reset for next time
        setCurrentStepIndex(0);
        setAnswers({});
        setShowIntro(true);
      }, 2500);
    } catch (e) {
      console.error("Feedback submit failed", e);
      alert("제출 중 오류가 발생했습니다. 다시 시도해주세요.");
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  // 1. INTRO SCREEN
  if (showIntro && !isCompleted) {
    return (
      <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
        <div className="absolute inset-0 bg-brand-black/60 backdrop-blur-sm transition-opacity" onClick={onClose}></div>
        <div className="relative bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full overflow-hidden animate-[slideIn_0.3s_ease-out] p-8 text-center">
            <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-6 text-3xl">
              👋
            </div>
            <h2 className="text-2xl font-extrabold text-brand-black mb-3">
              SEO-i를 더 좋게 만들어주세요
            </h2>
            <p className="text-slate-500 mb-8 leading-relaxed">
              사용자님의 솔직한 경험담이 필요합니다.<br/>
              약 1분 정도 소요되는 짧은 설문입니다.
            </p>
            <div className="space-y-3">
              <button 
                onClick={handleStart}
                className="w-full py-3.5 bg-brand-black text-white font-bold rounded-xl hover:bg-slate-800 transition-all shadow-lg hover:-translate-y-0.5"
              >
                설문 시작하기 (1분 소요)
              </button>
              <button 
                onClick={onClose}
                className="w-full py-3 text-slate-400 font-bold hover:text-slate-600 transition-colors text-sm"
              >
                나중에 하기
              </button>
            </div>
        </div>
      </div>
    );
  }

  // 2. MAIN SURVEY & COMPLETION
  const currentQ = QUESTIONS[currentStepIndex];
  const progress = ((currentStepIndex + 1) / QUESTIONS.length) * 100;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-brand-black/60 backdrop-blur-sm transition-opacity" onClick={onClose}></div>
      
      <div className="relative bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full overflow-hidden flex flex-col max-h-[90vh] animate-[slideIn_0.3s_ease-out]">
        
        {isCompleted ? (
          <div className="p-12 text-center flex flex-col items-center justify-center h-80">
            <div className="w-20 h-20 bg-brand-sage text-white rounded-full flex items-center justify-center text-3xl mb-6 shadow-lg animate-[bounce_1s_ease-out]">
              💌
            </div>
            <h2 className="text-2xl font-extrabold text-brand-black mb-2">소중한 의견 감사합니다!</h2>
            <p className="text-slate-500">
              보내주신 피드백을 바탕으로<br/>더 완벽한 에디터가 되겠습니다.
            </p>
          </div>
        ) : (
          <>
            {/* Header with Progress */}
            <div className="bg-slate-50 px-6 py-4 border-b border-slate-100 flex justify-between items-center relative overflow-hidden">
               <div className="absolute bottom-0 left-0 h-1 bg-brand-sage transition-all duration-300 ease-out" style={{ width: `${progress}%` }}></div>
               <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                 Question {currentStepIndex + 1} / {QUESTIONS.length}
               </span>
               <button onClick={onClose} className="text-slate-400 hover:text-brand-black">
                 <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
               </button>
            </div>

            {/* Question Body */}
            <div className="p-8 overflow-y-auto custom-scrollbar">
              <h2 className="text-xl md:text-2xl font-bold text-brand-black mb-8 leading-snug">
                {currentQ.title}
              </h2>

              {/* RENDER: CHOICE */}
              {currentQ.type === 'CHOICE' && (
                <div className="space-y-3">
                  {currentQ.options?.map((option, idx) => (
                    <button
                      key={idx}
                      onClick={() => handleAnswer(option)}
                      className="w-full text-left p-4 rounded-xl border border-slate-200 hover:border-brand-black hover:bg-slate-50 transition-all text-sm md:text-base font-medium text-slate-700 hover:text-brand-black flex items-center justify-between group"
                    >
                      {option}
                      <span className="opacity-0 group-hover:opacity-100 transition-opacity text-brand-black">
                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {/* RENDER: TEXT */}
              {currentQ.type === 'TEXT' && (
                <div className="space-y-4">
                  <textarea
                    autoFocus
                    value={textInput}
                    onChange={(e) => setTextInput(e.target.value)}
                    placeholder={currentQ.placeholder}
                    className="w-full h-32 p-4 border border-slate-300 rounded-xl focus:ring-2 focus:ring-brand-sage focus:border-transparent outline-none resize-none text-base"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleTextSubmit();
                      }
                    }}
                  />
                  <div className="flex justify-end">
                    <button
                      onClick={handleTextSubmit}
                      disabled={!textInput.trim()}
                      className="px-6 py-3 bg-brand-black text-white font-bold rounded-xl hover:bg-slate-800 disabled:opacity-50 transition-all flex items-center gap-2"
                    >
                      다음
                      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
                    </button>
                  </div>
                  <p className="text-xs text-slate-400 text-center">Shift + Enter로 줄바꿈</p>
                </div>
              )}

              {/* RENDER: SCALE (NPS) */}
              {currentQ.type === 'SCALE' && (
                <div>
                   <div className="flex justify-between text-xs text-slate-400 mb-2 font-bold uppercase">
                      <span>절대 안 함 (0)</span>
                      <span>강력 추천 (10)</span>
                   </div>
                   <div className="grid grid-cols-11 gap-1">
                      {Array.from({ length: 11 }, (_, i) => (
                        <button
                          key={i}
                          onClick={() => handleAnswer(i)}
                          className={`aspect-square rounded-lg border border-slate-200 hover:border-brand-black hover:bg-brand-sage hover:text-white transition-all font-bold text-sm md:text-base flex items-center justify-center ${
                             i <= 6 ? 'text-red-500' : i <= 8 ? 'text-yellow-500' : 'text-green-600'
                          }`}
                        >
                          {i}
                        </button>
                      ))}
                   </div>
                   {isSubmitting && (
                     <div className="mt-4 text-center text-sm text-slate-400 animate-pulse">
                        답변 제출 중...
                     </div>
                   )}
                </div>
              )}

            </div>
          </>
        )}
      </div>
    </div>
  );
};