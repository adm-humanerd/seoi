
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { 
  DigitalTwinProfile, 
  SourceMaterial, 
  OutlineItem, 
  LongFormState,
  GeneratedContent,
  ContentType
} from '../types.ts';
import { 
  generateBlogOutline, 
  generateBlogMetadata, 
  generateBlogThumbnail 
} from '../services/geminiService.ts';
import { 
  fetchSourceContents 
} from '../services/databaseService.ts';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useSubscription } from '../contexts/SubscriptionContext.tsx';
import { useNotification } from '../contexts/NotificationContext.tsx';
import { uploadBlogImage, uploadBase64Image } from '../services/blogService.ts';
import { editorStyles, markdownToHtml } from '../utils/editorUtils.ts';
import { createSlashCommandExtension } from './editor/SlashCommand.tsx';
import { apiBaseUrl } from '../services/supabaseClient.ts';

// Tiptap Imports
import { useEditor, EditorContent } from '@tiptap/react';
// @ts-ignore
import { BubbleMenu, FloatingMenu } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import ImageExtension from '@tiptap/extension-image';
import Placeholder from '@tiptap/extension-placeholder';
import LinkExtension from '@tiptap/extension-link';

interface LongFormGeneratorProps {
  profiles: DigitalTwinProfile[];
  sources: SourceMaterial[];
  activeProfileId: string | null;
  onContentCreated?: (item: GeneratedContent) => void;
}

export const LongFormGenerator: React.FC<LongFormGeneratorProps> = ({ profiles, sources, activeProfileId, onContentCreated }) => {
  const { user } = useAuth();
  const { subscription } = useSubscription();
  const { notify } = useNotification();
  const navigate = useNavigate();
  
  const [state, setState] = useState<LongFormState>({
    step: 'TOPIC',
    topic: '',
    outline: [],
    generatedSections: {},
    progress: 0
  });

  const [experienceInput, setExperienceInput] = useState('');
  const [showExperienceInput, setShowExperienceInput] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  
  // Background Job State
  const [isBackgroundJobStarted, setIsBackgroundJobStarted] = useState(false);

  const activeProfile = profiles.find(p => p.id === activeProfileId);
  const isAceMode = ['PRO', 'TEAM', 'BUSINESS', 'ENTERPRISE', 'ADMIN'].includes(subscription.tier);

  // STEP 1: Generate Outline (Client Side)
  const handleGenerateOutline = async () => {
    if (!state.topic.trim() || !activeProfile) return;
    setIsProcessing(true);
    try {
      const outline = await generateBlogOutline(state.topic, activeProfile, experienceInput.trim() || undefined);
      setState(prev => ({ ...prev, step: 'OUTLINE', outline }));
    } catch (e) {
      alert("목차를 만들지 못했어요. 다시 시도해주세요.");
    } finally {
      setIsProcessing(false);
    }
  };

  const updateOutlineItem = (index: number, field: keyof OutlineItem, value: string) => {
    const newOutline = [...state.outline];
    newOutline[index] = { ...newOutline[index], [field]: value };
    setState(prev => ({ ...prev, outline: newOutline }));
  };

  const removeOutlineItem = (index: number) => {
    const newOutline = state.outline.filter((_, i) => i !== index);
    setState(prev => ({ ...prev, outline: newOutline }));
  };

  const addOutlineItem = () => {
    const newId = self.crypto.randomUUID ? self.crypto.randomUUID() : Date.now().toString();
    setState(prev => ({
      ...prev,
      outline: [...prev.outline, { id: newId, title: "새 챕터", description: "내용을 입력하세요..." }]
    }));
  };

  // STEP 2: Start Background Generation (Server Side)
  const handleStartBackgroundGeneration = async () => {
    if (!user || !activeProfile) return;

    setIsProcessing(true);
    
    // Identify relevant sources
    const relevantSources = sources.filter(s => 
       s.category === 'KNOWLEDGE' && 
       s.metadata?.profileId === activeProfileId
    );
    const sourceIds = relevantSources.map(s => s.id);
    let fullSources: SourceMaterial[] = [];
    if (sourceIds.length > 0) {
        fullSources = await fetchSourceContents(sourceIds);
    }

    try {
      const payload = {
        userId: user.id,
        userEmail: user.email,
        profile: activeProfile,
        outline: state.outline,
        topic: state.topic,
        experienceContext: experienceInput,
        isAceMode: isAceMode,
        sources: fullSources,
        // Pass Client API Key for robustness if server env is missing
        apiKey: process.env.API_KEY 
      };

      // Fire request to Edge Function
      const res = await fetch(`${apiBaseUrl}/v1/generate-long-form`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
         // Try to read error message
         let errorMessage = res.statusText;
         try {
            const errData = await res.json();
            errorMessage = errData.error || errorMessage;
         } catch (e) {
            // ignore JSON parse error
         }
         console.warn("Background job trigger warning:", errorMessage);
         notify('error', `작업 시작 실패: ${errorMessage}`);
         return; // Don't advance state if failed
      }
      
      // Update UI immediately on success
      setIsBackgroundJobStarted(true);
      setState(prev => ({ ...prev, step: 'GENERATING' }));
      notify('info', '백그라운드 생성이 시작되었습니다. 이메일로 알림을 드릴게요.');

    } catch (e: any) {
      console.error(e);
      notify('error', `작업 시작 중 오류가 발생했습니다: ${e.message}`);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleReturnHome = () => {
    navigate('/app');
  };

  if (!activeProfile) {
    return (
      <div className="flex flex-col items-center justify-center h-full p-8 text-center bg-white rounded-xl shadow-sm border border-slate-200">
        <h3 className="text-xl font-bold text-brand-black mb-2">페르소나가 필요해요</h3>
        <button onClick={() => navigate('/app/style')} className="px-6 py-2 bg-brand-black text-white rounded-full font-bold">스타일 설정하기</button>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200 h-full flex flex-col overflow-hidden relative">
      
      {/* Header */}
      <div className="bg-slate-50 px-6 py-4 border-b border-slate-200 flex justify-between items-center">
        <div>
          <h2 className="text-xl font-bold text-brand-black flex items-center gap-2">
            <span className="text-2xl">✍️</span> 긴 글 쓰기
          </h2>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-6 bg-white">
        
        {/* STEP 1: TOPIC */}
        {state.step === 'TOPIC' && (
          <div className="max-w-2xl mx-auto mt-10 space-y-6 animate-[fadeIn_0.5s_ease-out]">
            <div className="text-center mb-8">
              <h3 className="text-2xl font-bold text-brand-black mb-2">어떤 글을 써볼까요?</h3>
              <p className="text-slate-500">주제를 입력하면 AI가 목차를 제안해드려요.</p>
            </div>
            
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-2">주제</label>
              <input 
                type="text" 
                value={state.topic} 
                onChange={(e) => setState(prev => ({ ...prev, topic: e.target.value }))}
                placeholder="예: 2025년 마케팅 트렌드 분석"
                className="w-full px-4 py-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-brand-sage focus:border-transparent outline-none text-lg"
              />
            </div>

            <div className="bg-brand-sage/5 p-4 rounded-xl border border-brand-sage/20 flex items-center gap-3">
               <div className="w-10 h-10 rounded-full bg-brand-sage text-white flex items-center justify-center font-bold text-sm">DNA</div>
               <div>
                  <div className="text-xs font-bold text-brand-sage uppercase">작성자</div>
                  <div className="font-bold text-brand-black">{activeProfile.name}</div>
               </div>
            </div>

            <button 
              onClick={handleGenerateOutline} 
              disabled={isProcessing || !state.topic}
              className="w-full py-4 bg-brand-black text-white text-lg font-bold rounded-xl hover:bg-slate-800 disabled:opacity-50 shadow-lg flex justify-center items-center gap-2"
            >
               {isProcessing ? '생각 중...' : '목차 제안받기'}
            </button>
          </div>
        )}

        {/* STEP 2: OUTLINE */}
        {state.step === 'OUTLINE' && (
          <div className="max-w-3xl mx-auto space-y-6 animate-[slideIn_0.3s_ease-out]">
            <div className="flex justify-between items-end mb-4">
               <h3 className="text-xl font-bold text-brand-black">목차 구성</h3>
               <button onClick={addOutlineItem} className="text-xs font-bold text-brand-sage hover:underline">+ 챕터 추가</button>
            </div>

            <div className="space-y-3">
              {state.outline.map((item, index) => (
                <div key={item.id} className="flex gap-3 items-start bg-slate-50 p-4 rounded-xl border border-slate-200 group">
                  <div className="w-6 h-6 bg-slate-200 rounded-full flex items-center justify-center text-xs font-bold text-slate-500 mt-1 flex-shrink-0">
                    {index + 1}
                  </div>
                  <div className="flex-1 space-y-2">
                    <input 
                      type="text" 
                      value={item.title} 
                      onChange={(e) => updateOutlineItem(index, 'title', e.target.value)}
                      className="w-full bg-transparent font-bold text-brand-black outline-none border-b border-transparent focus:border-brand-sage placeholder:text-slate-300"
                    />
                    <textarea 
                      value={item.description}
                      onChange={(e) => updateOutlineItem(index, 'description', e.target.value)}
                      className="w-full bg-transparent text-sm text-slate-600 outline-none resize-none h-12 placeholder:text-slate-300"
                    />
                  </div>
                  <button onClick={() => removeOutlineItem(index)} className="text-slate-300 hover:text-red-500 p-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    ✕
                  </button>
                </div>
              ))}
            </div>

            <div className="flex gap-4 pt-6">
              <button 
                onClick={() => setState(prev => ({ ...prev, step: 'TOPIC' }))}
                className="flex-1 py-3 border border-slate-300 text-slate-600 font-bold rounded-xl"
              >
                이전
              </button>
              <button 
                onClick={handleStartBackgroundGeneration}
                disabled={isProcessing}
                className="flex-[2] py-3 bg-brand-black text-white font-bold rounded-xl hover:bg-slate-800 shadow-lg flex flex-col items-center justify-center leading-tight transition-all active:scale-95 disabled:opacity-50"
              >
                {isProcessing ? (
                   <span>작업 요청 중...</span>
                ) : (
                   <>
                      <span>백그라운드 생성 시작</span>
                      <span className="text-[10px] opacity-70 font-normal">화면을 이탈해도 작업이 계속됩니다</span>
                   </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: BACKGROUND JOB STARTED */}
        {state.step === 'GENERATING' && isBackgroundJobStarted && (
          <div className="max-w-2xl mx-auto mt-20 text-center space-y-8 animate-[fadeIn_0.5s_ease-out]">
             <div className="relative">
                <div className="w-24 h-24 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto text-4xl shadow-lg relative z-10">
                   🚀
                </div>
                <div className="absolute top-0 left-1/2 -translate-x-1/2 w-32 h-32 bg-green-50 rounded-full animate-ping opacity-50"></div>
             </div>
             
             <div>
                <h3 className="text-2xl font-extrabold text-brand-black mb-4">작업이 시작되었습니다!</h3>
                <p className="text-slate-600 text-lg leading-relaxed">
                   AI 파트너가 글을 작성하고 있습니다.<br/>
                   이제 창을 닫으셔도 됩니다.
                </p>
             </div>

             <div className="bg-slate-50 p-6 rounded-2xl border border-slate-200 text-left space-y-4 shadow-sm">
                <div className="flex items-start gap-4">
                   <div className="w-8 h-8 rounded-full bg-white border border-slate-200 flex items-center justify-center text-sm font-bold text-slate-500 shadow-sm flex-shrink-0">1</div>
                   <div className="pt-1">
                      <span className="text-sm font-bold text-brand-black block">자유로운 이탈</span>
                      <span className="text-xs text-slate-500">다른 메뉴로 이동하거나 브라우저를 닫으셔도 작업은 계속됩니다.</span>
                   </div>
                </div>
                <div className="flex items-start gap-4">
                   <div className="w-8 h-8 rounded-full bg-white border border-slate-200 flex items-center justify-center text-sm font-bold text-slate-500 shadow-sm flex-shrink-0">2</div>
                   <div className="pt-1">
                      <span className="text-sm font-bold text-brand-black block">이메일 알림</span>
                      <span className="text-xs text-slate-500">작성이 완료되면 <strong>{user?.email}</strong>로 알림을 보내드립니다.</span>
                   </div>
                </div>
                <div className="flex items-start gap-4">
                   <div className="w-8 h-8 rounded-full bg-white border border-slate-200 flex items-center justify-center text-sm font-bold text-slate-500 shadow-sm flex-shrink-0">3</div>
                   <div className="pt-1">
                      <span className="text-sm font-bold text-brand-black block">히스토리 저장</span>
                      <span className="text-xs text-slate-500">완료된 글은 '히스토리' 메뉴에 자동 저장됩니다.</span>
                   </div>
                </div>
             </div>

             <button 
                onClick={handleReturnHome}
                className="px-8 py-3 bg-brand-black text-white font-bold rounded-xl hover:bg-slate-800 transition-all shadow-lg hover:-translate-y-0.5"
             >
                홈으로 돌아가기
             </button>
          </div>
        )}

      </div>
    </div>
  );
};
