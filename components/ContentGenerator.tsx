
import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { ContentType, DigitalTwinProfile, GeneratedContent } from '../types.ts';
import { useSubscription } from '../contexts/SubscriptionContext.tsx';
// Removed ReactMarkdown as we want an editable textarea now

interface ContentGeneratorProps {
  profile: DigitalTwinProfile | null;
  profiles?: DigitalTwinProfile[];
  onGenerate: (topic: string, type: ContentType) => Promise<boolean>; // Return success status
  isGenerating: boolean;
  history: GeneratedContent[];
  onUpdateContent: (content: GeneratedContent) => void;
  onDeleteContent: (id: string) => void;
  viewMode?: 'widget' | 'full'; 
  initialTopic?: string; 
}

// Minimalist Icons for Ghost Toolbar
const ICONS = {
  BLOG: <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>,
  INSTA: <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2" y="2" width="20" height="20" rx="5" ry="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/></svg>,
  LINKEDIN: <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z"/><rect x="2" y="9" width="4" height="12"/><circle cx="4" cy="4" r="2"/></svg>,
  YOUTUBE: <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.4 19c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.33 29 29 0 0 0-.46-5.33z"/><polygon points="9.75 15.02 15.5 11.75 9.75 8.48 9.75 15.02"/></svg>,
  MAIL: <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>
};

const CONTENT_TYPES = [
  { id: ContentType.BLOG, label: 'Blog Post', icon: ICONS.BLOG },
  { id: ContentType.INSTAGRAM, label: 'Instagram', icon: ICONS.INSTA },
  { id: ContentType.LINKEDIN, label: 'LinkedIn', icon: ICONS.LINKEDIN },
  { id: ContentType.YOUTUBE_SCRIPT, label: 'YouTube', icon: ICONS.YOUTUBE },
  { id: ContentType.EMAIL, label: 'Email', icon: ICONS.MAIL },
];

export const ContentGenerator: React.FC<ContentGeneratorProps> = ({ 
  profile, 
  onGenerate, 
  isGenerating, 
  history, 
  onUpdateContent,
  initialTopic = ''
}) => {
  const { subscription } = useSubscription();
  const navigate = useNavigate();
  
  // States
  const [topic, setTopic] = useState(initialTopic);
  const [selectedType, setSelectedType] = useState<ContentType>(ContentType.BLOG);
  const [viewState, setViewState] = useState<'ZEN' | 'EDITOR'>('ZEN');
  
  // Editor State
  const [editorContent, setEditorContent] = useState('');
  const [activeContentId, setActiveContentId] = useState<string | null>(null);
  
  // UI Interaction States
  const [isFocused, setIsFocused] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [showCopied, setShowCopied] = useState(false);
  
  // Refs
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const editorRef = useRef<HTMLTextAreaElement>(null);

  const isExpired = subscription.status === 'EXPIRED';

  // Load initial topic if provided
  useEffect(() => {
    if (initialTopic) {
      setTopic(initialTopic);
      setViewState('ZEN');
      setIsFocused(true);
      
      setTimeout(() => {
        if (textareaRef.current) {
          textareaRef.current.style.height = 'auto';
          textareaRef.current.style.height = textareaRef.current.scrollHeight + 'px';
          textareaRef.current.focus();
        }
      }, 50);
    }
  }, [initialTopic]);

  // Sync generated content to editor during generation
  useEffect(() => {
    if (history.length > 0) {
      const latest = history[0];
      // If we are currently generating, keep syncing the content
      if (isGenerating && viewState === 'EDITOR') {
        setEditorContent(latest.content);
        setActiveContentId(latest.id);
        
        // Auto scroll to bottom during generation if user hasn't scrolled up?
        // Actually for text generation, better to stay where user is or top. Let's stick to default.
      }
    }
  }, [history, isGenerating, viewState]);

  // Auto-resize Input textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = textareaRef.current.scrollHeight + 'px';
    }
  }, [topic]);

  const handleSubmit = async () => {
    if (!topic.trim()) return;
    
    // Switch to Editor Mode immediately
    setViewState('EDITOR');
    setEditorContent(''); // Clear previous content
    
    // Trigger Generation
    const success = await onGenerate(topic, selectedType);
    
    if (!success) {
      // Revert if failed
      setViewState('ZEN');
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      handleSubmit();
    }
  };

  const handleEditorChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const newContent = e.target.value;
    setEditorContent(newContent);
    
    // Debounced Save (Simple implementation)
    // In a real app, use a debounce hook. Here we just update parent on every few changes or rely on manual save?
    // Let's update the parent `history` item so if they leave the page it's saved.
    if (history.length > 0 && activeContentId) {
       // We should find the item. The active one is usually the first one if we just generated.
       // But safer to find by ID.
       const currentItem = history.find(h => h.id === activeContentId);
       if (currentItem) {
          onUpdateContent({
             ...currentItem,
             content: newContent
          });
       }
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(editorContent);
    setShowCopied(true);
    setTimeout(() => setShowCopied(false), 2000);
  };

  const handleReset = () => {
    setViewState('ZEN');
    setTopic('');
    setEditorContent('');
    setActiveContentId(null);
    setTimeout(() => {
       textareaRef.current?.focus();
    }, 100);
  };

  // --- RENDER: EDITOR MODE ---
  if (viewState === 'EDITOR') {
     return (
        <div className="h-full flex flex-col relative bg-transparent overflow-hidden animate-[fadeIn_0.5s_ease-out]">
           
           {/* Top Bar: Prompt & Actions */}
           <div className="flex-shrink-0 px-6 py-4 bg-white border-b border-slate-100 flex justify-between items-start gap-4 z-20 shadow-sm transition-all">
              <div className="flex-1">
                 <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1 flex items-center gap-2">
                    TOPIC
                    {isGenerating && <span className="text-brand-sage animate-pulse">• Generating...</span>}
                 </div>
                 <div className="flex items-center gap-2">
                    <input 
                       type="text" 
                       value={topic}
                       onChange={(e) => setTopic(e.target.value)}
                       className="w-full text-lg font-bold text-brand-black bg-transparent outline-none placeholder:text-slate-300 truncate"
                       placeholder="주제를 입력하세요"
                    />
                 </div>
              </div>
              
              <div className="flex items-center gap-2">
                 <button 
                    onClick={handleSubmit} 
                    disabled={isGenerating || !topic.trim()}
                    className={`p-2 rounded-full hover:bg-slate-100 transition-colors ${isGenerating ? 'opacity-50 cursor-wait' : ''}`}
                    title="다시 생성하기"
                 >
                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 16h5v5"/></svg>
                 </button>
                 <div className="h-6 w-px bg-slate-200 mx-1"></div>
                 <button 
                    onClick={handleReset}
                    className="px-4 py-2 text-xs font-bold text-slate-500 hover:text-brand-black hover:bg-slate-50 rounded-lg transition-colors"
                 >
                    새로 만들기
                 </button>
                 <button 
                    onClick={handleCopy}
                    className={`px-4 py-2 text-white rounded-lg text-xs font-bold transition-all shadow-md flex items-center gap-2 ${showCopied ? 'bg-green-500' : 'bg-brand-black hover:bg-slate-800'}`}
                 >
                    {showCopied ? (
                       <><svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><polyline points="20 6 9 17 4 12"/></svg> 복사됨</>
                    ) : (
                       <><svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg> 복사하기</>
                    )}
                 </button>
              </div>
           </div>

           {/* Main Editor Area */}
           <div className="flex-1 flex flex-col relative bg-[#FAFAFA]">
              <div className="flex-1 max-w-4xl w-full mx-auto p-6 md:p-8 flex flex-col h-full">
                 <div className="bg-white rounded-xl shadow-sm border border-slate-200 flex-1 flex flex-col relative overflow-hidden">
                    {/* Toolbar (Simple) */}
                    <div className="px-4 py-2 border-b border-slate-50 bg-white flex gap-2 items-center text-xs text-slate-400">
                       <span className="font-bold text-brand-black">{selectedType}</span>
                       <span>•</span>
                       <span>Markdown Editor</span>
                    </div>
                    
                    {/* Textarea */}
                    <textarea
                       ref={editorRef}
                       value={editorContent}
                       onChange={handleEditorChange}
                       placeholder={isGenerating ? "작성 중입니다..." : "내용이 여기에 표시됩니다."}
                       className="flex-1 w-full p-6 md:p-8 resize-none outline-none text-base leading-relaxed text-slate-700 placeholder:text-slate-300 font-sans"
                       spellCheck={false}
                    />
                    
                    {/* Generating Overlay (Subtle) */}
                    {isGenerating && (
                       <div className="absolute bottom-4 right-4 flex items-center gap-2 px-3 py-1.5 bg-brand-sage/10 text-brand-sage rounded-full text-xs font-bold animate-pulse pointer-events-none">
                          <div className="w-2 h-2 bg-brand-sage rounded-full animate-bounce"></div>
                          Thinking...
                       </div>
                    )}
                 </div>
              </div>
           </div>
        </div>
     );
  }

  // --- RENDER: ZEN INPUT MODE ---
  return (
    <div 
      className="h-full flex flex-col relative bg-transparent overflow-hidden"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Ambient Background Aura */}
      {profile && (
        <div 
          className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[120%] h-[120%] rounded-full blur-[120px] -z-10 transition-all duration-1000 pointer-events-none opacity-20 scale-100`}
          style={{ 
             background: 'radial-gradient(circle, rgba(151,160,124,1) 0%, rgba(255,255,255,0) 70%)' 
          }}
        ></div>
      )}

      {/* Zen Input Canvas */}
      <div className="flex-1 flex flex-col justify-center items-center w-full relative z-10 transition-all duration-500">
         <div className="w-full max-w-3xl px-8">
            <textarea
                ref={textareaRef}
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                onFocus={() => setIsFocused(true)}
                onBlur={() => setIsFocused(false)}
                onKeyDown={handleKeyDown}
                placeholder={isFocused ? "" : "무엇을 쓰고 싶으신가요?"}
                className={`
                  w-full bg-transparent border-none outline-none resize-none 
                  text-3xl md:text-4xl font-bold leading-tight text-brand-black placeholder:text-slate-300 placeholder:font-normal
                  text-center transition-all duration-300 ease-out font-serif
                  ${isFocused ? 'min-h-[120px] opacity-100' : 'min-h-[80px] opacity-70 hover:opacity-100'}
                `}
                disabled={isGenerating || isExpired}
            />
            
            {/* Helper Hints */}
            <div className={`text-center transition-all duration-500 delay-100 absolute top-full left-0 right-0 mt-4 pointer-events-none ${isFocused && !topic ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2'}`}>
               <p className="text-slate-400 text-sm mb-4">키워드나 아이디어를 자유롭게 적어보세요.</p>
               <div className="flex justify-center gap-2">
                  <span className="text-[10px] text-slate-400 bg-white/50 px-2 py-1 rounded border border-slate-100">"새로운 프로젝트 기획안"</span>
                  <span className="text-[10px] text-slate-400 bg-white/50 px-2 py-1 rounded border border-slate-100">"오늘 회의 요약"</span>
               </div>
            </div>
         </div>
      </div>

      {/* Ghost Toolbar */}
      <div 
         className={`
            absolute bottom-12 left-0 right-0 flex justify-center z-30 transition-all duration-500 cubic-bezier(0.16, 1, 0.3, 1)
            ${(isFocused || isHovered || topic) ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8 pointer-events-none'}
         `}
      >
         <div className="bg-white/90 backdrop-blur-xl border border-slate-200/60 rounded-2xl shadow-[0_20px_40px_-10px_rgba(0,0,0,0.1)] p-2 flex items-center gap-3 transform hover:scale-[1.02] transition-transform duration-300">
            
            <div className="flex items-center bg-slate-100/50 rounded-xl p-1 gap-1">
               {CONTENT_TYPES.map(type => (
                  <button
                     key={type.id}
                     onClick={() => setSelectedType(type.id)}
                     className={`p-2.5 rounded-lg transition-all duration-200 relative group outline-none focus:ring-2 focus:ring-brand-sage/20 ${selectedType === type.id ? 'bg-white text-brand-black shadow-sm' : 'text-slate-400 hover:bg-white/50 hover:text-slate-600'}`}
                  >
                     {type.icon}
                     <span className="absolute -top-10 left-1/2 -translate-x-1/2 bg-brand-black text-white text-[10px] px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none shadow-lg">
                        {type.label}
                     </span>
                  </button>
               ))}
            </div>

            <div className="w-px h-8 bg-slate-200"></div>

            <button
               id="tutorial-gen-submit"
               onClick={handleSubmit}
               disabled={!topic.trim() || isGenerating}
               className={`
                  flex items-center gap-2 px-6 py-2.5 rounded-xl font-bold text-sm transition-all duration-300
                  ${!topic.trim() 
                     ? 'bg-slate-100 text-slate-300 cursor-not-allowed' 
                     : isGenerating 
                        ? 'bg-brand-black text-white cursor-wait pr-4 pl-4'
                        : 'bg-brand-black text-white hover:bg-slate-800 shadow-md hover:shadow-lg'
                  }
               `}
            >
               {isGenerating ? (
                  <>
                     <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                     <span className="animate-pulse">Starting...</span>
                  </>
               ) : (
                  <>
                     <span>작성하기</span>
                     <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
                  </>
               )}
            </button>
         </div>
      </div>

      {/* Persona Status Indicator */}
      {profile && (
         <div className={`absolute top-6 left-6 transition-all duration-500 ${isFocused ? 'opacity-0' : 'opacity-60 hover:opacity-100'}`}>
            <div className="flex items-center gap-2 px-3 py-1.5 bg-white/50 backdrop-blur-sm rounded-full border border-slate-200/50 shadow-sm cursor-help" title="현재 적용된 페르소나">
               <div className="w-2 h-2 rounded-full bg-brand-sage animate-pulse"></div>
               <span className="text-xs font-bold text-slate-500">{profile.name}</span>
            </div>
         </div>
      )}

      {/* Subscription Blocker */}
      {isExpired && (
        <div className="absolute inset-0 z-50 bg-white/60 backdrop-blur-[2px] flex flex-col items-center justify-center text-center p-6 animate-[fadeIn_0.5s_ease-out]">
          <h3 className="text-xl font-bold text-brand-black mb-2">구독이 필요합니다</h3>
          <button onClick={() => navigate('/pricing')} className="px-6 py-2 bg-brand-black text-white rounded-full text-sm font-bold hover:scale-105 transition-transform shadow-xl">
             플랜 업그레이드
          </button>
        </div>
      )}
    </div>
  );
};
