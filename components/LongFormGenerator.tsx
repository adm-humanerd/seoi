
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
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
  generateBlogSection, 
  generateBlogMetadata, 
  generateBlogThumbnail 
} from '../services/geminiService.ts';
import { addHistoryToDB } from '../services/databaseService.ts';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useSubscription } from '../contexts/SubscriptionContext.tsx';

interface LongFormGeneratorProps {
  profiles: DigitalTwinProfile[];
  sources: SourceMaterial[];
  activeProfileId: string | null;
}

export const LongFormGenerator: React.FC<LongFormGeneratorProps> = ({ profiles, sources, activeProfileId }) => {
  const { user } = useAuth();
  const { incrementUsage } = useSubscription();
  const navigate = useNavigate();
  
  const [state, setState] = useState<LongFormState>({
    step: 'TOPIC',
    topic: '',
    outline: [],
    generatedSections: {},
    progress: 0
  });

  const [isProcessing, setIsProcessing] = useState(false);
  const [currentProcessingSection, setCurrentProcessingSection] = useState<string | null>(null);

  const activeProfile = profiles.find(p => p.id === activeProfileId);

  // STEP 1: Generate Outline
  const handleGenerateOutline = async () => {
    if (!state.topic.trim() || !activeProfile) return;
    setIsProcessing(true);
    try {
      const outline = await generateBlogOutline(state.topic, activeProfile);
      setState(prev => ({ ...prev, step: 'OUTLINE', outline }));
    } catch (e) {
      alert("목차 생성에 실패했습니다. 다시 시도해주세요.");
      console.error(e);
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
    setState(prev => ({
      ...prev,
      outline: [...prev.outline, { id: Date.now().toString(), title: "New Section", description: "Details here..." }]
    }));
  };

  // STEP 2: Generate Content (Loop)
  const handleStartGeneration = async () => {
    setState(prev => ({ ...prev, step: 'GENERATING', progress: 0 }));
    let completedText = "";
    const generatedSections: Record<string, string> = {};

    for (let i = 0; i < state.outline.length; i++) {
      const item = state.outline[i];
      setCurrentProcessingSection(item.title);
      
      try {
        const sectionContent = await generateBlogSection(
          state.topic,
          item,
          activeProfile!,
          completedText.slice(-2000), // Context: last 2000 chars
          sources
        );
        generatedSections[item.id] = sectionContent;
        completedText += `\n\n## ${item.title}\n\n${sectionContent}`;
        
        setState(prev => ({ 
          ...prev, 
          generatedSections,
          progress: ((i + 1) / state.outline.length) * 80 
        }));
      } catch (e) {
        console.error(`Error generating section ${item.title}`, e);
        // Continue to next section even if one fails
      }
    }

    // Finalize: Intro/Outro/Title
    setCurrentProcessingSection("Finalizing (Intro, Outro, Title)...");
    try {
      const meta = await generateBlogMetadata(completedText, activeProfile!);
      setState(prev => ({
        ...prev,
        finalTitle: meta.title,
        finalIntro: meta.intro,
        finalOutro: meta.outro,
        summary: meta.summary,
        progress: 90
      }));

      // Generate Thumbnail
      setCurrentProcessingSection("Generating Thumbnail...");
      const thumb = await generateBlogThumbnail(state.topic, meta.summary);
      
      setState(prev => ({
        ...prev,
        thumbnailUrl: thumb || undefined,
        step: 'REVIEW',
        progress: 100
      }));
    } catch (e) {
      console.error("Metadata generation failed", e);
      setState(prev => ({ ...prev, step: 'REVIEW', progress: 100 }));
    } finally {
      setIsProcessing(false);
      setCurrentProcessingSection(null);
    }
  };

  // STEP 3: Save & Edit
  const handleSaveAndEdit = async () => {
    if (!user) return;

    // Assemble Full Post
    const fullContent = `
# ${state.finalTitle}

${state.thumbnailUrl ? `<img src="${state.thumbnailUrl}" alt="${state.topic}" />` : ''}

> **Summary**
> ${state.summary}

---

${state.finalIntro}

---

${state.outline.map(item => `
## ${item.title}

${state.generatedSections[item.id] || ''}
`).join('\n')}

---

## Conclusion
${state.finalOutro}
    `.trim();

    // 1. Add to History
    const historyItem: GeneratedContent = {
      id: Date.now().toString(),
      originalTopic: state.topic,
      contentType: ContentType.BLOG,
      content: fullContent,
      createdAt: Date.now()
    };
    await addHistoryToDB(user.id, historyItem);
    incrementUsage();

    // 2. Navigate to Editor (passing content via state)
    // We can't directly inject into BlogEditorPage without saving first usually,
    // but we can utilize the history or a draft mechanism. 
    // For simplicity, we'll save as a "Draft Post" in the blog table.
    try {
       // Ideally use savePost from blogService, but let's just redirect user to History or Dashboard
       // Or better: Redirect to /blog/new with state
       navigate('/app/history'); // User can copy/edit from history for now
    } catch (e) {
       console.error(e);
    }
  };

  if (!activeProfile) {
    return (
      <div className="flex flex-col items-center justify-center h-full p-8 text-center bg-white rounded-xl shadow-sm border border-slate-200">
        <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mb-4 text-slate-400">
          <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
        </div>
        <h3 className="text-xl font-bold text-brand-black mb-2">페르소나가 필요합니다</h3>
        <p className="text-slate-500 mb-6">Long-Form Writer를 사용하려면 먼저 스타일 분석이 완료된 프로필을 선택해주세요.</p>
        <button onClick={() => navigate('/app/style')} className="px-6 py-2 bg-brand-black text-white rounded-full font-bold">스타일 설정하기</button>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200 h-full flex flex-col overflow-hidden">
      {/* Header / Stepper */}
      <div className="bg-slate-50 px-6 py-4 border-b border-slate-200 flex justify-between items-center">
        <div>
          <h2 className="text-xl font-bold text-brand-black flex items-center gap-2">
            <span className="text-2xl">✍️</span> Long-Form Writer
          </h2>
          <p className="text-xs text-slate-500 mt-1">AI와 함께 호흡하며 완성하는 심층 블로그 작성기</p>
        </div>
        <div className="flex items-center gap-2 text-xs font-bold text-slate-400">
          <span className={state.step === 'TOPIC' ? 'text-brand-sage' : ''}>1. 기획</span>
          <span>→</span>
          <span className={state.step === 'OUTLINE' ? 'text-brand-sage' : ''}>2. 목차</span>
          <span>→</span>
          <span className={state.step === 'GENERATING' ? 'text-brand-sage' : ''}>3. 집필</span>
          <span>→</span>
          <span className={state.step === 'REVIEW' ? 'text-brand-sage' : ''}>4. 완성</span>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-6">
        
        {/* STEP 1: TOPIC */}
        {state.step === 'TOPIC' && (
          <div className="max-w-2xl mx-auto mt-10 space-y-6">
            <div className="text-center mb-8">
              <h3 className="text-2xl font-bold text-brand-black mb-2">어떤 글을 쓰고 싶으신가요?</h3>
              <p className="text-slate-500">주제를 입력하면 AI가 최적의 목차를 제안합니다.</p>
            </div>
            
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-2">주제 (Topic)</label>
              <input 
                type="text" 
                value={state.topic} 
                onChange={(e) => setState(prev => ({ ...prev, topic: e.target.value }))}
                placeholder="예: 퍼스널 브랜딩을 위한 글쓰기 전략 5가지"
                className="w-full px-4 py-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-brand-sage focus:border-transparent outline-none text-lg"
              />
            </div>

            <div className="bg-brand-sage/5 p-4 rounded-xl border border-brand-sage/20 flex items-center gap-3">
               <div className="w-10 h-10 rounded-full bg-brand-sage text-white flex items-center justify-center font-bold text-sm">DNA</div>
               <div>
                  <div className="text-xs font-bold text-brand-sage uppercase">Writing As</div>
                  <div className="font-bold text-brand-black">{activeProfile.name}</div>
               </div>
            </div>

            <button 
              onClick={handleGenerateOutline} 
              disabled={isProcessing || !state.topic}
              className="w-full py-4 bg-brand-black text-white text-lg font-bold rounded-xl hover:bg-slate-800 disabled:opacity-50 shadow-lg flex justify-center items-center gap-2"
            >
               {isProcessing ? (
                 <>
                   <span className="animate-spin w-5 h-5 border-2 border-white/30 border-t-white rounded-full"></span>
                   목차 구성 중...
                 </>
               ) : '목차 제안받기 →'}
            </button>
          </div>
        )}

        {/* STEP 2: OUTLINE */}
        {state.step === 'OUTLINE' && (
          <div className="max-w-3xl mx-auto space-y-6">
            <div className="flex justify-between items-end mb-4">
               <div>
                  <h3 className="text-xl font-bold text-brand-black">목차 구성 (Outline)</h3>
                  <p className="text-sm text-slate-500">AI가 제안한 목차입니다. 내용을 수정하거나 순서를 변경하세요.</p>
               </div>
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
                      placeholder="챕터 제목"
                    />
                    <textarea 
                      value={item.description}
                      onChange={(e) => updateOutlineItem(index, 'description', e.target.value)}
                      className="w-full bg-transparent text-sm text-slate-600 outline-none resize-none h-12 placeholder:text-slate-300"
                      placeholder="이 챕터에서 다룰 핵심 내용..."
                    />
                  </div>
                  <button onClick={() => removeOutlineItem(index)} className="text-slate-300 hover:text-red-500 p-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                  </button>
                </div>
              ))}
            </div>

            <div className="flex gap-4 pt-6">
              <button 
                onClick={() => setState(prev => ({ ...prev, step: 'TOPIC' }))}
                className="flex-1 py-3 border border-slate-300 text-slate-600 font-bold rounded-xl hover:bg-slate-50"
              >
                뒤로
              </button>
              <button 
                onClick={handleStartGeneration}
                className="flex-[2] py-3 bg-brand-black text-white font-bold rounded-xl hover:bg-slate-800 shadow-lg"
              >
                집필 시작하기 (Start Writing)
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: GENERATING */}
        {state.step === 'GENERATING' && (
          <div className="max-w-2xl mx-auto mt-20 text-center space-y-8">
             <div className="relative w-24 h-24 mx-auto">
                <svg className="animate-spin w-full h-full text-brand-sage/20" viewBox="0 0 24 24">
                   <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none"></circle>
                   <path className="opacity-75 text-brand-sage" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                <div className="absolute inset-0 flex items-center justify-center font-bold text-brand-sage text-sm">
                   {Math.round(state.progress)}%
                </div>
             </div>
             
             <div>
                <h3 className="text-2xl font-bold text-brand-black mb-2">글을 작성하고 있습니다...</h3>
                <p className="text-slate-500 animate-pulse">{currentProcessingSection || "준비 중..."}</p>
             </div>

             <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden max-w-sm mx-auto">
                <div className="h-full bg-brand-sage transition-all duration-500" style={{ width: `${state.progress}%` }}></div>
             </div>
             
             <div className="text-xs text-slate-400 bg-slate-50 p-4 rounded-lg inline-block text-left">
                <p>✓ 목차 분석 완료</p>
                <p>✓ 페르소나 스타일 로딩</p>
                <p>👉 섹션별 본문 생성 중 (순차 진행)</p>
                <p className="opacity-50">☐ 서론 및 결론 작성</p>
                <p className="opacity-50">☐ 썸네일 생성</p>
             </div>
          </div>
        )}

        {/* STEP 4: REVIEW */}
        {state.step === 'REVIEW' && (
           <div className="max-w-4xl mx-auto flex gap-8 h-full">
              {/* Preview */}
              <div className="flex-1 bg-white border border-slate-200 rounded-xl shadow-lg p-8 overflow-y-auto custom-scrollbar">
                 {state.thumbnailUrl && (
                    <img src={state.thumbnailUrl} alt="Thumbnail" className="w-full h-64 object-cover rounded-xl mb-8 shadow-sm" />
                 )}
                 
                 <h1 className="text-4xl font-extrabold text-brand-black mb-6 leading-tight">{state.finalTitle}</h1>
                 
                 <div className="bg-slate-50 p-6 rounded-xl mb-8 border-l-4 border-brand-sage text-sm text-slate-600 italic">
                    <h4 className="font-bold text-brand-sage mb-2 not-italic">📝 Key Takeaways</h4>
                    <ReactMarkdown>{state.summary || ''}</ReactMarkdown>
                 </div>

                 <div className="prose prose-slate max-w-none prose-headings:font-bold prose-headings:text-brand-black">
                    <div className="text-lg leading-relaxed mb-8 font-medium text-slate-700">
                      <ReactMarkdown>{state.finalIntro || ''}</ReactMarkdown>
                    </div>
                    
                    <hr className="my-8 border-slate-100" />
                    
                    {state.outline.map(item => (
                       <div key={item.id} className="mb-8">
                          <h2 className="text-2xl font-bold mb-4">{item.title}</h2>
                          <ReactMarkdown>{state.generatedSections[item.id] || ''}</ReactMarkdown>
                       </div>
                    ))}
                    
                    <hr className="my-8 border-slate-100" />
                    
                    <div className="bg-brand-black/5 p-6 rounded-xl">
                       <h3 className="text-xl font-bold mb-3">Conclusion</h3>
                       <ReactMarkdown>{state.finalOutro || ''}</ReactMarkdown>
                    </div>
                 </div>
              </div>

              {/* Sidebar Actions */}
              <div className="w-64 flex-shrink-0 space-y-4">
                 <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                    <h4 className="font-bold text-brand-black mb-2">완료되었습니다!</h4>
                    <p className="text-xs text-slate-500 mb-4">
                       총 {state.outline.length}개의 챕터와 서론/결론이 생성되었습니다.
                    </p>
                    <button 
                       onClick={handleSaveAndEdit}
                       className="w-full py-3 bg-brand-black text-white font-bold rounded-lg hover:bg-slate-800 shadow-lg mb-2"
                    >
                       저장하기
                    </button>
                    <button 
                       onClick={() => setState({ step: 'TOPIC', topic: '', outline: [], generatedSections: {}, progress: 0 })}
                       className="w-full py-2 bg-white border border-slate-300 text-slate-600 font-bold rounded-lg hover:bg-slate-50"
                    >
                       새로 만들기
                    </button>
                 </div>
              </div>
           </div>
        )}
      </div>
    </div>
  );
};
