

import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../contexts/AuthContext.tsx';
import { submitFeedback } from '../services/databaseService.ts';
import { SurveyType } from '../types.ts';

interface FeedbackModalProps {
  isOpen: boolean;
  onClose: () => void;
  surveyType?: SurveyType;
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

// --- QUESTION SETS ---

// 1. GENERAL (Default / Manual Trigger)
const GENERAL_QUESTIONS: Question[] = [
  { id: 'persona', step: 1, type: 'CHOICE', title: '현재 어떤 목적으로 글을 쓰시나요?', options: ['CEO / 창업가', '마케터', '크리에이터', '직장인', '기타'] },
  { id: 'style_match', step: 2, type: 'CHOICE', title: '생성된 글의 \'말투(Tone)\' 만족도는?', options: ['90% 이상 (완벽)', '70% (수정 필요)', '50% 미만 (부자연스러움)'] },
  { id: 'feature_request', step: 3, type: 'TEXT', title: '필요한 기능이 있다면 알려주세요.', placeholder: '예: 자동 포스팅, 이미지 생성...' },
  { id: 'nps', step: 4, type: 'SCALE', title: 'SEO-i를 추천할 의향이 있으신가요?', options: [] }
];

// 2. EARLY USER (Usage > 5) - Focus: Onboarding & First Impression
const EARLY_QUESTIONS: Question[] = [
  { 
    id: 'first_impression', 
    step: 1, 
    type: 'CHOICE', 
    title: '지금까지 5개의 글을 생성해보셨네요! 첫인상은 어땠나요?', 
    options: ['🤩 생각보다 훨씬 똑똑하다!', '😮 신기하지만 아직 낯설다.', '🤔 기대했던 것과는 좀 다르다.', '😓 사용하기 어렵다.']
  },
  { 
    id: 'discovery', 
    step: 2, 
    type: 'CHOICE', 
    title: 'SEO-i를 어떤 경로로 알게 되셨나요?', 
    options: ['검색/블로그', 'SNS (인스타/트위터)', '지인 추천', '뉴스레터/커뮤니티', '기타']
  },
  { 
    id: 'friction', 
    step: 3, 
    type: 'CHOICE', 
    title: '사용하면서 가장 헷갈리거나 불편했던 점은?', 
    options: ['지식 소스(PDF/URL) 올리는 법', '원하는 말투로 안 나옴', '메뉴 찾기가 어려움', '딱히 없음 (쉬웠음)']
  },
  { 
    id: 'pain_point', 
    step: 4, 
    type: 'CHOICE', 
    title: 'SEO-i로 가장 해결하고 싶은 문제는?', 
    options: ['글쓰기 시간 단축', '매번 다른 주제 찾기', '일관된 톤앤매너 유지', '플랫폼별 포맷 변환']
  }
];

// 3. POWER USER (Usage > 20) - Focus: Retention, Value, Pricing
const POWER_QUESTIONS: Question[] = [
  { 
    id: 'efficiency', 
    step: 1, 
    type: 'CHOICE', 
    title: '벌써 20개 넘게 작성하셨군요! 글쓰기 시간이 얼마나 단축됐나요?', 
    options: ['획기적으로 단축됨 (50% 이상)', '어느 정도 빨라짐 (30%)', '비슷함 (퀄리티업 목적)', '오히려 더 걸림 (수정하느라)']
  },
  { 
    id: 'retention', 
    step: 2, 
    type: 'CHOICE', 
    title: '만약 내일 SEO-i 서비스를 못 쓰게 된다면?', 
    options: ['매우 아쉬울 것 같다 😭 (대체재 없음)', '조금 아쉽다 🙁 (불편해짐)', '상관없다 😐 (다른 툴 쓰면 됨)']
  },
  { 
    id: 'content_logic', 
    step: 3, 
    type: 'CHOICE', 
    title: '생성된 글의 \'논리적 흐름\'은 어떤가요?', 
    options: ['매우 자연스러움', '대체로 무난함', '가끔 문맥이 끊김', '깊이가 얕음 (수박 겉핥기)']
  },
  { 
    id: 'value_price', 
    step: 4, 
    type: 'CHOICE', 
    title: '현재 제공하는 가치 대비 가격(Pro 3.9만)은 적절한가요?', 
    options: ['매우 저렴함 (혜자)', '적당함', '약간 비쌈', '너무 비쌈']
  },
  { 
    id: 'feature_request_deep', 
    step: 5, 
    type: 'TEXT', 
    title: '전문적인 글쓰기를 위해 꼭 필요한 기능이 있다면?', 
    placeholder: '구체적으로 적어주시면 개발 우선순위에 반영됩니다.' 
  },
  { 
    id: 'nps', 
    step: 6, 
    type: 'SCALE', 
    title: '동료나 친구에게 SEO-i를 추천할 의향이 있으신가요?', 
    options: [] 
  }
];

export const FeedbackModal: React.FC<FeedbackModalProps> = ({ isOpen, onClose, surveyType = 'GENERAL' }) => {
  const { user } = useAuth();
  const [showIntro, setShowIntro] = useState(true);
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, any>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCompleted, setIsCompleted] = useState(false);
  const [textInput, setTextInput] = useState('');

  // Select Questions based on Survey Type
  const questions = useMemo(() => {
    switch (surveyType) {
      case 'EARLY': return EARLY_QUESTIONS;
      case 'POWER': return POWER_QUESTIONS;
      default: return GENERAL_QUESTIONS;
    }
  }, [surveyType]);

  // Unique storage key for each survey type to allow multiple surveys over time
  const storageKey = `feedback_draft_${user?.id}_${surveyType}`;

  // Load progress
  useEffect(() => {
    if (isOpen) {
      const savedDraft = localStorage.getItem(storageKey);
      if (savedDraft) {
        try {
          const parsed = JSON.parse(savedDraft);
          const hasAnswers = Object.keys(parsed.answers || {}).length > 0;
          
          setAnswers(parsed.answers || {});
          
          if (hasAnswers && !parsed.completed) {
            setShowIntro(false);
            const nextStep = Object.keys(parsed.answers || {}).length;
            setCurrentStepIndex(Math.min(nextStep, questions.length - 1));
          } else {
            setShowIntro(true);
            setCurrentStepIndex(0);
          }
        } catch (e) {
          setShowIntro(true);
        }
      } else {
        setShowIntro(true);
        setCurrentStepIndex(0);
        setAnswers({});
      }
    } else {
      setIsCompleted(false);
      setIsSubmitting(false);
    }
  }, [isOpen, user?.id, surveyType, questions.length, storageKey]);

  // Save progress
  useEffect(() => {
    if (user?.id && Object.keys(answers).length > 0) {
      localStorage.setItem(storageKey, JSON.stringify({
        answers,
        completed: isCompleted,
        updatedAt: Date.now()
      }));
    }
  }, [answers, isCompleted, user?.id, storageKey]);

  const handleStart = () => {
    setShowIntro(false);
  };

  const handleAnswer = async (value: any) => {
    const currentQ = questions[currentStepIndex];
    const newAnswers = { ...answers, [currentQ.id]: value };
    setAnswers(newAnswers);

    if (currentStepIndex === questions.length - 1) {
      await finalizeSubmission(newAnswers);
    } else {
      setTimeout(() => {
        setCurrentStepIndex(prev => prev + 1);
        setTextInput('');
      }, 250);
    }
  };

  const handleTextSubmit = () => {
    if (!textInput.trim()) return;
    handleAnswer(textInput);
  };

  const finalizeSubmission = async (finalAnswers: Record<string, any>) => {
    setIsSubmitting(true);
    try {
      if (user) {
        // Include survey_type in payload for analytics
        const finalPayload = { ...finalAnswers, _survey_type: surveyType };
        await submitFeedback(user.id, finalPayload, user.email);
        
        // Mark as PERMANENTLY completed for this user & type
        localStorage.setItem(`feedback_done_${user.id}_${surveyType}`, 'true');
      }
      setIsCompleted(true);
      localStorage.removeItem(storageKey); // Clear draft
      setTimeout(() => {
        onClose();
        setIsCompleted(false);
        setCurrentStepIndex(0);
        setAnswers({});
        setShowIntro(true);
      }, 2500);
    } catch (e) {
      console.error("Feedback submit failed", e);
      alert("제출 중 오류가 발생했습니다.");
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  // Intro Content based on Type
  const introTitle = surveyType === 'EARLY' ? "첫 5회 달성 축하드려요! 🎉" 
                   : surveyType === 'POWER' ? "상위 1% 헤비 유저시군요! 🏆"
                   : "SEO-i를 더 좋게 만들어주세요";
                   
  const introDesc = surveyType === 'EARLY' ? "벌써 5개의 글을 만드셨네요.\n잠깐, 첫인상이 어땠는지 30초만 들어볼 수 있을까요?"
                  : surveyType === 'POWER' ? "SEO-i를 가장 잘 활용하는 분의 의견이 필요합니다.\n더 전문적인 기능을 위해 1분만 빌려주세요."
                  : "사용자님의 솔직한 경험담이 필요합니다.\n약 1분 정도 소요되는 짧은 설문입니다.";

  // 1. INTRO SCREEN
  if (showIntro && !isCompleted) {
    return (
      <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
        <div className="absolute inset-0 bg-brand-black/60 backdrop-blur-sm transition-opacity" onClick={onClose}></div>
        <div className="relative bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full overflow-hidden animate-[slideIn_0.3s_ease-out] p-8 text-center">
            <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-6 text-3xl">
              {surveyType === 'POWER' ? '👑' : '👋'}
            </div>
            <h2 className="text-2xl font-extrabold text-brand-black mb-3 whitespace-pre-wrap">
              {introTitle}
            </h2>
            <p className="text-slate-500 mb-8 leading-relaxed whitespace-pre-wrap text-sm">
              {introDesc}
            </p>
            <div className="space-y-3">
              <button 
                onClick={handleStart}
                className="w-full py-3.5 bg-brand-black text-white font-bold rounded-xl hover:bg-slate-800 transition-all shadow-lg hover:-translate-y-0.5"
              >
                설문 시작하기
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

  // 2. MAIN SURVEY
  const currentQ = questions[currentStepIndex];
  const progress = ((currentStepIndex + 1) / questions.length) * 100;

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
            {/* Header */}
            <div className="bg-slate-50 px-6 py-4 border-b border-slate-100 flex justify-between items-center relative overflow-hidden">
               <div className="absolute bottom-0 left-0 h-1 bg-brand-sage transition-all duration-300 ease-out" style={{ width: `${progress}%` }}></div>
               <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                 Question {currentStepIndex + 1} / {questions.length}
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