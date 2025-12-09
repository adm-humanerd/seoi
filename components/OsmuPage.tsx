
import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ContentType, DigitalTwinProfile, GeneratedContent, SourceMaterial } from '../types.ts';
import { useSubscription } from '../contexts/SubscriptionContext.tsx';
import { editorStyles, markdownToHtml } from '../utils/editorUtils.ts';
import { useAuth } from '../contexts/AuthContext.tsx';
import { addHistoryToDB, triggerContentWebhook } from '../services/databaseService.ts'; // Import Webhook Trigger
import { generateContent } from '../services/geminiService.ts';

// Tiptap Imports
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import ImageExtension from '@tiptap/extension-image';
import LinkExtension from '@tiptap/extension-link';
import Placeholder from '@tiptap/extension-placeholder';

interface OsmuPageProps {
  activeProfile: DigitalTwinProfile | null;
  sources: SourceMaterial[];
  onGenerate: (topic: string, type: ContentType, specificSourceIds?: string[]) => Promise<boolean>;
  isGenerating: boolean;
  onContentCreated?: (item: GeneratedContent) => void;
}

const OSMU_TARGETS = [
  { id: ContentType.INSTAGRAM, label: 'Instagram', icon: '📸', desc: '비주얼 훅 + 해시태그 (요약형)' },
  { id: ContentType.LINKEDIN, label: 'LinkedIn', icon: '💼', desc: '전문적인 인사이트 (논리형)' },
  { id: ContentType.X_THREAD, label: 'X (Twitter)', icon: '🧵', desc: '짧고 강렬한 스레드 (분절형)' },
  { id: ContentType.THREADS, label: 'Threads', icon: '🧵', desc: '스레드 (연속형)' },
  { id: ContentType.BLOG, label: 'Blog Post', icon: '📝', desc: '구조화된 아티클 (긴글형)' },
  { id: ContentType.YOUTUBE_SCRIPT, label: 'YouTube', icon: '🎬', desc: '구어체 대본 (스크립트)' },
  { id: ContentType.SHORT_FORM_SCRIPT, label: 'Shorts/Reels', icon: '📱', desc: '숏폼 대본 (Reels/Shorts)' },
  { id: ContentType.PODCAST_SCRIPT, label: 'Podcast', icon: '🎙️', desc: '팟캐스트 (대화형)' },
  { id: ContentType.EMAIL, label: 'Email', icon: '✉️', desc: '개인화된 뉴스레터 (서신형)' },
  { id: ContentType.PRESS_RELEASE, label: 'Press Release', icon: '📰', desc: '공식 보도자료 (건조체)' },
];

export const OsmuPage: React.FC<OsmuPageProps> = ({ 
  activeProfile, 
  onGenerate, 
  isGenerating,
  onContentCreated
}) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { incrementUsage } = useSubscription();

  const [sourceContent, setSourceContent] = useState('');
  const [targetType, setTargetType] = useState<ContentType>(ContentType.INSTAGRAM);
  const [localIsGenerating, setLocalIsGenerating] = useState(false);
  const [showHelp, setShowHelp] = useState(true);

  // Load initial state
  useEffect(() => {
    if (location.state?.sourceContent) {
      setSourceContent(location.state.sourceContent);
    }
    if (location.state?.targetType) {
      // Logic: If source was BLOG, target Insta. Else default Insta.
      const passedType = location.state.targetType;
      if (passedType === ContentType.BLOG) setTargetType(ContentType.INSTAGRAM);
      else if (passedType === ContentType.INSTAGRAM) setTargetType(ContentType.BLOG);
      else setTargetType(ContentType.INSTAGRAM);
    }
  }, [location.state]);

  // Tiptap Editor
  const editor = useEditor({
    extensions: [
      StarterKit,
      ImageExtension.configure({ inline: true }),
      LinkExtension.configure({ openOnClick: false }),
      Placeholder.configure({ placeholder: "변환된 결과가 실시간으로 작성됩니다..." }),
    ],
    editorProps: {
      attributes: {
        class: 'prose max-w-none focus:outline-none min-h-[400px] text-sm leading-relaxed',
      },
    },
  });

  const handleTransform = async () => {
    if (!activeProfile) {
        alert("먼저 페르소나를 선택해주세요.");
        return;
    }
    if (!sourceContent.trim()) {
        alert("Step 1에 변환하고 싶은 내용을 입력해주세요.");
        return;
    }
    
    setLocalIsGenerating(true);
    if (editor) editor.commands.setContent(''); // Clear previous content

    // --- Structural Compression Logic ---
    const isLongContent = sourceContent.length > 600;
    
    let prompt = `
      [ROLE]
      You are an expert Social Media Editor acting as the user's Digital Twin.
      
      [PERSONA DNA]
      Name: ${activeProfile.name}
      Tone: ${activeProfile.tone.join(', ')}
      Keywords: ${activeProfile.keywords.join(', ')}
      
      [TASK]
      TRANSMUTE the [SOURCE CONTENT] into a ${targetType} format.
      
      [STRICT FORMATTING RULES - DO NOT IGNORE]
    `;

    // 1. Volume Control (Extraction & Compression)
    if (isLongContent) {
        prompt += `
        [CRITICAL: VOLUME COMPRESSION ACTIVE]
        The Source Content is LONG. Do NOT rewrite it linearly.
        1. **EXTRACT**: Identify the single most important "Core Message" and top 3 supporting points.
        2. **DISCARD**: Remove all introductions, background stories, repetitive examples, and generic conclusions.
        3. **RECONSTRUCT**: Rebuild the content from scratch using ONLY the extracted points in the target format.
        `;
    }

    // 2. Platform Specific Structural Constraints
    switch (targetType) {
        case ContentType.INSTAGRAM:
            prompt += `
            [TARGET: INSTAGRAM CAPTION]
            - **Constraint**: NO Markdown Headers (#, ##). Pure text with line breaks.
            - **Structure**: 
              1. HOOK (1 line, provocative question or statement)
              2. LINE BREAK
              3. BODY (Bullet points with Emojis like 📌, ✨, ✅)
              4. LINE BREAK
              5. CONCLUSION (Emotional/Sentimental)
              6. HASHTAGS (Block of 15 relevant tags)
            `;
            break;
        case ContentType.THREADS:
            prompt += `
            [TARGET: THREADS APP POST]
            - **Constraint**: Threads allows 500 characters per post.
            - **Formatting**: DO NOT use numbering like (1/4) or (1/N) unless strictly necessary due to length.
            - **Structure**: Create a single, impactful post. Only split if the core message absolutely exceeds 500 characters.
            - **Tone**: Conversational, casual, engaging directly with followers. Like talking to a friend.
            `;
            break;
        case ContentType.X_THREAD:
            prompt += `
            [TARGET: TWITTER/X THREAD]
            - **Constraint**: 280 characters limit per post.
            - **Structure**: Break the content into a thread of 5-7 distinct posts.
            - **Format**: Start each post with (1/N), (2/N)... or similar indicators.
            - **Post 1 (The Hook)**: Under 50 chars. Punchy, contrarian.
            - **Body Posts**: One single insight per post. Short sentences. High burstiness.
            `;
            break;
        case ContentType.LINKEDIN:
            prompt += `
            [TARGET: LINKEDIN POST]
            - **Constraint**: NO Markdown Headers (#, ##). Use spacing or CAPITALIZATION for sections.
            - **Structure**: "Broetry" style. One or two sentences per paragraph maximum.
            - **Flow**: Hook (Problem) -> The Turn (Insight) -> The Solution (3 points) -> Call to Action.
            - **Tone**: Professional Leader, Insightful, yet Authentic/Vulnerable.
            - **Constraint**: Do not use hashtags in the middle of text. Only 3-5 at the end.
            `;
            break;
        case ContentType.BLOG:
            prompt += `
            [TARGET: BLOG POST]
            - **Structure**: Standard SEO structure (H2, H3).
            - **Detail**: Expand on the extracted points. Add examples.
            - **Tone**: Informative and Structured.
            `;
            break;
        case ContentType.SHORT_FORM_SCRIPT:
            prompt += `
            [TARGET: SHORT FORM SCRIPT (Reels/Shorts)]
            - **Structure**: Split into [Scene] and (Narration).
            - **0-3s**: Visual Hook (Stop scrolling).
            - **3-15s**: The Core Problem/Question.
            - **15-45s**: Fast-paced explanation/Solution.
            - **45-60s**: Call to Action.
            `;
            break;
        default:
             prompt += `
             [TARGET: ${targetType}]
             - Adapt the structure strictly to the norms of this platform.
             - Maintain the user's voice and quirks.
             `;
    }

    prompt += `
    [SOURCE CONTENT (To be Transmuted)]:
    ${sourceContent}
    `;

    let contentAccumulator = "";
    try {
        // We use isRawInstruction=true to bypass the "Write about:" wrapping in generateContent
        // This ensures the model treats our prompt as a direct engineering instruction.
        await generateContent(
            activeProfile,
            [], 
            prompt,
            targetType,
            (chunk) => {
                contentAccumulator += chunk;
                // Real-time update logic
                if (editor && !editor.isDestroyed) {
                   const html = markdownToHtml(contentAccumulator);
                   // Only update if significantly different to avoid flicker during fast stream
                   if (contentAccumulator.length % 20 === 0 || chunk.includes('\n')) {
                      editor.commands.setContent(html);
                   }
                }
            },
            undefined, // specificSourceIds
            undefined, // experienceContext
            true       // isRawInstruction: ENABLED
        );
        
        // Final Polish
        if (editor && !editor.isDestroyed) {
            const html = markdownToHtml(contentAccumulator);
            editor.commands.setContent(html);
        }
        
        // Save to DB automatically
        if (user) {
            const newId = self.crypto.randomUUID ? self.crypto.randomUUID() : Date.now().toString();
            const historyItem: GeneratedContent = {
                id: newId,
                originalTopic: `[OSMU] ${OSMU_TARGETS.find(t => t.id === targetType)?.label} 변환`,
                contentType: targetType,
                content: contentAccumulator,
                createdAt: Date.now(),
                profileId: activeProfile.id
            };
            await addHistoryToDB(user.id, historyItem);
            incrementUsage();
            
            // Trigger Webhook
            triggerContentWebhook(user.id, historyItem);
            
            if (onContentCreated) onContentCreated(historyItem);
        }
        
    } catch (e) {
        console.error(e);
        alert("변환 중 오류가 발생했습니다.");
    } finally {
        setLocalIsGenerating(false);
    }
  };

  const handleSaveAndExit = async () => {
      navigate('/app/history');
  };

  return (
    <div className="h-full flex flex-col bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
      <style>{editorStyles}</style>
      
      {/* Header */}
      <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center bg-slate-50">
        <div className="flex items-center gap-3">
            <h2 className="text-lg font-bold text-brand-black flex items-center gap-2">
                <span className="text-xl">✨</span> OSMU Studio
            </h2>
            <span className="text-xs font-medium text-slate-500 bg-white px-2 py-1 rounded border border-slate-200">
               One Source Multi Use
            </span>
        </div>
        <button onClick={() => navigate(-1)} className="text-xs font-bold text-slate-400 hover:text-brand-black">
            나가기
        </button>
      </div>

      {showHelp && (
         <div className="bg-brand-sage/10 px-6 py-3 text-xs text-brand-black font-medium border-b border-brand-sage/20 flex justify-between items-center">
            <span>💡 <strong>Tip:</strong> 긴 블로그 글을 넣으면, 인스타용 '카드뉴스 텍스트'나 트위터용 '스레드'로 핵심만 요약해 다시 써줍니다.</span>
            <button onClick={() => setShowHelp(false)} className="text-brand-sage hover:text-brand-black">✕</button>
         </div>
      )}

      <div className="flex-1 flex flex-col lg:flex-row min-h-0 bg-slate-50">
        
        {/* COL 1: Source Material (Input) */}
        <div className="flex-1 flex flex-col border-b lg:border-b-0 lg:border-r border-slate-200 bg-white m-0 lg:m-4 lg:rounded-2xl shadow-sm">
            <div className="px-5 py-4 border-b border-slate-100 flex justify-between items-center">
                <div className="flex items-center gap-2">
                   <div className="w-6 h-6 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center text-xs font-bold">1</div>
                   <span className="text-sm font-bold text-slate-700">원본 내용 (Input)</span>
                </div>
                {sourceContent && (
                   <button onClick={() => setSourceContent('')} className="text-[10px] text-slate-400 hover:text-red-500 font-bold">지우기</button>
                )}
            </div>
            <div className="flex-1 p-4 relative group">
                <textarea 
                    className="w-full h-full bg-transparent border-none resize-none outline-none text-sm text-slate-600 leading-relaxed font-mono focus:ring-0 p-1 custom-scrollbar"
                    value={sourceContent}
                    onChange={(e) => setSourceContent(e.target.value)}
                    placeholder="여기에 변환하고 싶은 글을 붙여넣으세요. (블로그 초안, 보고서, 메모 등)"
                />
            </div>
        </div>

        {/* COL 2: Controls (Middle) */}
        <div className="w-full lg:w-72 flex-shrink-0 p-6 flex flex-col justify-center gap-8 z-10">
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                <div className="flex items-center gap-2 mb-6">
                   <div className="w-6 h-6 rounded-full bg-brand-sage text-white flex items-center justify-center text-xs font-bold">2</div>
                   <span className="text-sm font-bold text-slate-700">채널 선택 (Select)</span>
                </div>
                
                <div className="space-y-4">
                   <div className="space-y-2">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Target Platform</label>
                      <div className="relative">
                          <select 
                              value={targetType}
                              onChange={(e) => setTargetType(e.target.value as ContentType)}
                              className="w-full appearance-none bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm font-bold text-brand-black focus:ring-2 focus:ring-brand-sage focus:border-transparent outline-none cursor-pointer hover:border-slate-300 transition-colors"
                          >
                              {OSMU_TARGETS.map(t => (
                                  <option key={t.id} value={t.id}>{t.icon} {t.label}</option>
                              ))}
                          </select>
                          <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">▼</div>
                      </div>
                      <p className="text-[11px] text-slate-500 px-1 mt-1 leading-tight">
                         {OSMU_TARGETS.find(t => t.id === targetType)?.desc}
                      </p>
                   </div>
                </div>
            </div>

            <button 
                onClick={handleTransform}
                disabled={!sourceContent || localIsGenerating}
                className={`
                    w-full py-4 rounded-2xl font-bold text-white shadow-lg transition-all flex items-center justify-center gap-2 transform active:scale-95 group
                    ${(!sourceContent || localIsGenerating) ? 'bg-slate-300 cursor-not-allowed' : 'bg-brand-black hover:bg-slate-800 hover:-translate-y-1'}
                `}
            >
                {localIsGenerating ? (
                    <><span className="animate-spin w-4 h-4 border-2 border-white/30 border-t-white rounded-full"></span> 변환 중...</>
                ) : (
                    <>
                       <span>변환하기</span>
                       <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="group-hover:translate-x-1 transition-transform"><path d="M5 12h14"/><path d="M12 5l7 7-7 7"/></svg>
                    </>
                )}
            </button>
        </div>

        {/* COL 3: Result (Editor) */}
        <div className="flex-1 flex flex-col border-t lg:border-t-0 lg:border-l border-slate-200 bg-white m-0 lg:m-4 lg:rounded-2xl shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex justify-between items-center bg-white sticky top-0 z-10">
                <div className="flex items-center gap-2">
                   <div className="w-6 h-6 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center text-xs font-bold">3</div>
                   <span className="text-sm font-bold text-slate-700">결과물 (Result)</span>
                </div>
                {editor && !editor.isEmpty && (
                   <button 
                       onClick={handleSaveAndExit}
                       className="text-xs font-bold text-white bg-brand-sage px-4 py-2 rounded-lg hover:bg-opacity-90 transition-colors shadow-sm flex items-center gap-1.5"
                   >
                       <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><polyline points="20 6 9 17 4 12"/></svg>
                       저장 완료
                   </button>
                )}
            </div>
            <div className="flex-1 overflow-y-auto p-6 custom-scrollbar relative">
                <EditorContent editor={editor} />
                
                {/* Empty State / Generating Overlay */}
                {localIsGenerating && (
                   <div className="absolute bottom-6 right-6 bg-brand-black text-white text-xs font-bold px-4 py-2 rounded-full shadow-lg animate-pulse flex items-center gap-2 z-20">
                      <span className="w-2 h-2 bg-green-400 rounded-full"></span>
                      구조 재설계 중...
                   </div>
                )}
            </div>
        </div>

      </div>
    </div>
  );
};
