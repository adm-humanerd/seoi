
import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ContentType, DigitalTwinProfile, GeneratedContent, SourceMaterial } from '../types.ts';
import { useSubscription } from '../contexts/SubscriptionContext.tsx';
import { editorStyles, markdownToHtml } from '../utils/editorUtils.ts';
import { useAuth } from '../contexts/AuthContext.tsx';
import { addHistoryToDB } from '../services/databaseService.ts';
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
  { id: ContentType.INSTAGRAM, label: 'Instagram', icon: '📸', desc: 'Visual hook + Hashtags' },
  { id: ContentType.LINKEDIN, label: 'LinkedIn', icon: '💼', desc: 'Professional insight' },
  { id: ContentType.X_THREAD, label: 'X (Twitter)', icon: '🧵', desc: 'Short, punchy thread' },
  { id: ContentType.BLOG, label: 'Blog Post', icon: '📝', desc: 'Structured article' },
  { id: ContentType.YOUTUBE_SCRIPT, label: 'YouTube', icon: '🎬', desc: 'Spoken script' },
  { id: ContentType.EMAIL, label: 'Email', icon: '✉️', desc: 'Personal newsletter' },
  { id: ContentType.PRESS_RELEASE, label: 'Press Release', icon: '📰', desc: 'Formal announcement' },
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
  const [streamedContent, setStreamedContent] = useState('');
  const [showHelp, setShowHelp] = useState(false);
  const [localIsGenerating, setLocalIsGenerating] = useState(false); // Local state for immediate feedback
  
  // Load initial state
  useEffect(() => {
    if (location.state?.sourceContent) {
      setSourceContent(location.state.sourceContent);
    }
    if (location.state?.targetType) {
      setTargetType(location.state.targetType);
    }
  }, [location.state]);

  // Tiptap Editor
  const editor = useEditor({
    extensions: [
      StarterKit,
      ImageExtension.configure({ inline: true }),
      LinkExtension.configure({ openOnClick: false }),
      Placeholder.configure({ placeholder: "변환된 콘텐츠가 여기에 표시됩니다..." }),
    ],
    editorProps: {
      attributes: {
        class: 'prose max-w-none focus:outline-none min-h-[400px]',
      },
    },
  });

  const handleTransform = async () => {
    if (!activeProfile) {
        alert("먼저 페르소나를 선택해주세요.");
        return;
    }
    if (!sourceContent.trim()) {
        alert("변환할 원본 내용을 입력해주세요.");
        return;
    }
    
    setLocalIsGenerating(true);
    setStreamedContent('');
    if (editor) editor.commands.clearContent();

    const prompt = `
      [OSMU Transformation Task]
      Please rewrite the following source content into a ${targetType} format.
      
      [Source Content]:
      ${sourceContent}
      
      [Constraints]:
      - Maintain the persona: ${activeProfile.name}
      - Tone: ${activeProfile.tone.join(', ')}
      - Format: Optimize strictly for ${targetType} (e.g., use emojis/hashtags for Insta, professional spacing for LinkedIn).
      - Language: Same language as source.
    `;

    let contentAccumulator = "";
    try {
        await generateContent(
            activeProfile,
            [], 
            prompt,
            targetType,
            (chunk) => {
                contentAccumulator += chunk;
                setStreamedContent(prev => prev + chunk);
                // Simple update for stream feeling, accurate update comes at end
                if (editor && !editor.isDestroyed) {
                   // Just append text for now to avoid cursor jumping, or debounced update
                   // For now we do a simple replace which might be jarring but works
                   // Better UX: Only update at end, but user wants to see it typing.
                   // Editor might not support partial markdown stream well.
                   // We'll update the editor content only periodically or at the end.
                }
            }
        );
        
        // Finalize editor content
        if (editor && !editor.isDestroyed) {
            const html = markdownToHtml(contentAccumulator);
            editor.commands.setContent(html);
        }
        
        // Save to DB
        if (user) {
            const newId = self.crypto.randomUUID ? self.crypto.randomUUID() : Date.now().toString();
            const historyItem: GeneratedContent = {
                id: newId,
                originalTopic: `[OSMU] ${sourceContent.substring(0, 30)}...`,
                contentType: targetType,
                content: contentAccumulator,
                createdAt: Date.now(),
                profileId: activeProfile.id
            };
            await addHistoryToDB(user.id, historyItem);
            incrementUsage();
            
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
      // If we already saved automatically (above), we just exit. 
      // But if user edited, we save again.
      if(editor && user && activeProfile) {
          const content = editor.getHTML();
          const newId = self.crypto.randomUUID ? self.crypto.randomUUID() : Date.now().toString();
          
          const historyItem = {
              id: newId,
              originalTopic: `[OSMU Edited] ${sourceContent.substring(0, 20)}...`,
              contentType: targetType,
              content: content,
              createdAt: Date.now(),
              profileId: activeProfile.id
          };

          await addHistoryToDB(user.id, historyItem);
          incrementUsage();
          if (onContentCreated) onContentCreated(historyItem);
          navigate('/app/history');
      }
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
            <button onClick={() => setShowHelp(!showHelp)} className="text-slate-400 hover:text-brand-sage">
               <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
            </button>
        </div>
        <button onClick={() => navigate(-1)} className="text-xs font-bold text-slate-400 hover:text-brand-black">
            닫기
        </button>
      </div>

      {showHelp && (
         <div className="bg-brand-sage/10 px-6 py-3 text-xs text-brand-black font-medium border-b border-brand-sage/20 animate-[slideIn_0.2s_ease-out]">
            💡 <strong>One Source Multi Use:</strong> 왼쪽 상자에 기존 글을 넣고, 가운데에서 포맷을 선택한 뒤 '변환하기'를 누르면 오른쪽에 새로운 글이 생성됩니다.
         </div>
      )}

      <div className="flex-1 flex flex-col lg:flex-row min-h-0">
        
        {/* LEFT: Source Material */}
        <div className="w-full lg:w-1/3 border-b lg:border-b-0 lg:border-r border-slate-200 bg-slate-50 flex flex-col">
            <div className="px-4 py-3 border-b border-slate-200 bg-slate-100/50 flex justify-between items-center">
                <span className="text-[10px] font-bold uppercase text-slate-400 tracking-wider">Step 1. 원본 소스</span>
                {sourceContent && (
                   <button onClick={() => setSourceContent('')} className="text-[10px] text-slate-400 hover:text-red-500">지우기</button>
                )}
            </div>
            <div className="flex-1 p-4 overflow-y-auto custom-scrollbar relative group">
                <textarea 
                    className="w-full h-full bg-transparent border-none resize-none outline-none text-sm text-slate-600 leading-relaxed font-mono focus:ring-0"
                    value={sourceContent}
                    onChange={(e) => setSourceContent(e.target.value)}
                    placeholder="여기에 변환하고 싶은 글, 보고서, 기사 내용을 붙여넣으세요..."
                />
                {!sourceContent && (
                   <div className="absolute inset-0 pointer-events-none flex items-center justify-center opacity-30">
                      <div className="text-4xl text-slate-300">📋</div>
                   </div>
                )}
            </div>
        </div>

        {/* CENTER: Controls */}
        <div className="bg-white border-b lg:border-b-0 lg:border-r border-slate-200 p-6 flex lg:flex-col items-center justify-center gap-6 z-10 shadow-sm min-w-[200px]">
            <div className="w-full">
                <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2 text-center lg:text-left">Step 2. 타겟 포맷</div>
                <div className="relative w-full">
                    <select 
                        value={targetType}
                        onChange={(e) => setTargetType(e.target.value as ContentType)}
                        className="w-full appearance-none bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm font-bold text-brand-black focus:ring-2 focus:ring-brand-sage focus:border-transparent outline-none cursor-pointer"
                    >
                        {OSMU_TARGETS.map(t => (
                            <option key={t.id} value={t.id}>{t.icon} {t.label}</option>
                        ))}
                    </select>
                    <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">▼</div>
                </div>
            </div>

            <button 
                onClick={handleTransform}
                disabled={!sourceContent || localIsGenerating}
                className={`
                    w-full py-3.5 rounded-xl font-bold text-white shadow-lg transition-all flex items-center justify-center gap-2 transform active:scale-95
                    ${(!sourceContent || localIsGenerating) ? 'bg-slate-300 cursor-not-allowed' : 'bg-gradient-to-r from-brand-sage to-emerald-600 hover:shadow-brand-sage/30 hover:-translate-y-0.5'}
                `}
            >
                {localIsGenerating ? (
                    <><span className="animate-spin w-4 h-4 border-2 border-white/30 border-t-white rounded-full"></span> 변환 중...</>
                ) : (
                    <>
                       <span>⚡️</span>
                       <span>Step 3. 변환하기</span>
                    </>
                )}
            </button>
            
            {/* Visual Arrow */}
            <div className="hidden lg:block text-slate-200 text-2xl animate-pulse">
               ➔
            </div>
        </div>

        {/* RIGHT: Result Editor */}
        <div className="flex-1 flex flex-col min-w-0 bg-white relative">
            <div className="px-4 py-3 border-b border-slate-100 flex justify-between items-center">
                <span className="text-[10px] font-bold uppercase text-slate-400 tracking-wider">변환 결과 (Editable)</span>
                {editor && !editor.isEmpty && (
                   <button 
                       onClick={handleSaveAndExit}
                       className="text-xs font-bold text-white bg-brand-black px-3 py-1.5 rounded-lg hover:bg-slate-800 transition-colors shadow-md"
                   >
                       저장 후 목록으로
                   </button>
                )}
            </div>
            <div className="flex-1 overflow-y-auto p-6 custom-scrollbar relative">
                {localIsGenerating && !streamedContent && (
                   <div className="absolute inset-0 flex flex-col items-center justify-center z-10 bg-white/50 backdrop-blur-sm">
                      <div className="w-10 h-10 border-4 border-slate-100 border-t-brand-sage rounded-full animate-spin mb-3"></div>
                      <p className="text-sm font-bold text-slate-500 animate-pulse">AI가 문체를 분석하여 변환 중입니다...</p>
                   </div>
                )}
                
                {/* Streaming Preview (Overlay) - Shows while typing if needed, 
                    but here we primarily use editor. 
                    However, Tiptap might lag with fast streams. 
                    Let's just show editor content.
                */}
                <div className={localIsGenerating ? 'opacity-50 pointer-events-none' : ''}>
                   <EditorContent editor={editor} />
                </div>
            </div>
        </div>

      </div>
    </div>
  );
};
