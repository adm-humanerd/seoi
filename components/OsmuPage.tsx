
import React, { useState, useEffect, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ContentType, DigitalTwinProfile, GeneratedContent, SourceMaterial } from '../types.ts';
import { useSubscription } from '../contexts/SubscriptionContext.tsx';
import { editorStyles, markdownToHtml } from '../utils/editorUtils.ts';
import { useAuth } from '../contexts/AuthContext.tsx';
import { addHistoryToDB, triggerContentWebhook } from '../services/databaseService.ts';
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
  { id: ContentType.INSTAGRAM, label: 'Instagram', icon: '📸', desc: '비주얼 훅 + 해시태그 (요약형)', limit: 2200 },
  { id: ContentType.LINKEDIN, label: 'LinkedIn', icon: '💼', desc: '전문적인 인사이트 (논리형)', limit: 3000 },
  { id: ContentType.X_THREAD, label: 'X (Twitter)', icon: '🧵', desc: '짧고 강렬한 스레드 (분절형)', limit: 280 },
  { id: ContentType.THREADS, label: 'Threads', icon: '🌀', desc: '편안한 대화형 (단일형)', limit: 500 },
  { id: ContentType.BLOG, label: 'Blog Post', icon: '📝', desc: '구조화된 아티클 (긴글형)', limit: 0 },
  { id: ContentType.YOUTUBE_SCRIPT, label: 'YouTube', icon: '🎬', desc: '구어체 대본 (스크립트)', limit: 0 },
  { id: ContentType.SHORT_FORM_SCRIPT, label: 'Shorts/Reels', icon: '📱', desc: '숏폼 대본 (Reels/Shorts)', limit: 0 },
  { id: ContentType.PODCAST_SCRIPT, label: 'Podcast', icon: '🎙️', desc: '팟캐스트 (대화형)', limit: 0 },
  { id: ContentType.EMAIL, label: 'Email', icon: '✉️', desc: '개인화된 뉴스레터 (서신형)', limit: 0 },
  { id: ContentType.PRESS_RELEASE, label: 'Press Release', icon: '📰', desc: '공식 보도자료 (건조체)', limit: 0 },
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
  const [charCount, setCharCount] = useState(0);

  // Load initial state
  useEffect(() => {
    if (location.state?.sourceContent) {
      setSourceContent(location.state.sourceContent);
    }
    if (location.state?.targetType) {
      const passedType = location.state.targetType;
      // Default mapping logic if needed
      if (passedType === ContentType.BLOG) setTargetType(ContentType.INSTAGRAM);
      else if (passedType === ContentType.INSTAGRAM) setTargetType(ContentType.BLOG);
      else setTargetType(passedType);
    }
  }, [location.state]);

  const currentConfig = useMemo(() => OSMU_TARGETS.find(t => t.id === targetType) || OSMU_TARGETS[0], [targetType]);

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
        class: 'prose max-w-none focus:outline-none min-h-[100px] text-sm leading-relaxed bg-transparent',
      },
    },
    onUpdate: ({ editor }) => {
      // Manual character count
      setCharCount(editor.getText().length);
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
            - **CRITICAL**: Do NOT add numbering like '(1/3)' or '1/'.
            - **Length**: Keep it under 500 characters to fit in a SINGLE post.
            - **Structure**: Write as one continuous block of text. Do not split into a thread chain unless specifically asked.
            - **Formatting**: Use clean line breaks. Use conversational, casual tone.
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
        await generateContent(
            activeProfile,
            [], 
            prompt,
            targetType,
            (chunk) => {
                contentAccumulator += chunk;
                if (editor && !editor.isDestroyed) {
                   // Simple progressive update
                   if (contentAccumulator.length % 20 === 0 || chunk.includes('\n')) {
                      const html = markdownToHtml(contentAccumulator);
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
        
        if (user) {
            const newId = self.crypto.randomUUID ? self.crypto.randomUUID() : Date.now().toString();
            const historyItem: GeneratedContent = {
                id: newId,
                originalTopic: `[OSMU] ${currentConfig.label} 변환`,
                contentType: targetType,
                content: contentAccumulator,
                createdAt: Date.now(),
                profileId: activeProfile.id
            };
            await addHistoryToDB(user.id, historyItem);
            incrementUsage();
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

  // --- NATIVE SKIN RENDERERS ---

  const renderCharacterCount = () => {
    const limit = currentConfig.limit;
    if (limit === 0) return null; // No limit

    const percentage = (charCount / limit) * 100;
    const isNearLimit = percentage >= 90;
    const isOverLimit = percentage > 100;

    return (
      <div className={`text-[10px] font-mono font-bold px-3 py-2 text-right transition-colors ${isOverLimit ? 'text-red-500 animate-pulse' : isNearLimit ? 'text-orange-500' : 'text-slate-400'}`}>
        {charCount} / {limit}
      </div>
    );
  };

  const NativeSkinWrapper = ({ children }: { children?: React.ReactNode }) => {
    const profileInitials = activeProfile?.name?.slice(0, 1).toUpperCase() || 'M';
    
    // 1. THREADS SKIN
    if (targetType === ContentType.THREADS) {
      return (
        <div className="w-full max-w-[500px] mx-auto bg-white border border-slate-200 rounded-xl shadow-sm p-0 font-sans text-[15px]">
          {/* Header */}
          <div className="p-4 pb-0 flex gap-3">
            <div className="flex flex-col items-center gap-2">
               <div className="w-9 h-9 rounded-full bg-brand-black text-white flex items-center justify-center font-bold text-sm shrink-0">
                  {profileInitials}
               </div>
               <div className="w-[2px] flex-1 bg-slate-100 rounded-full my-1"></div>
            </div>
            <div className="flex-1 min-w-0 pb-4">
               <div className="flex justify-between items-center mb-1">
                  <span className="font-bold text-brand-black text-sm">{activeProfile?.name || 'username'}</span>
                  <div className="flex items-center gap-3">
                     <span className="text-slate-400 text-xs">now</span>
                     <button className="text-brand-black">•••</button>
                  </div>
               </div>
               <div className="text-brand-black leading-relaxed">
                  {children}
               </div>
               <div className="flex gap-4 mt-3 text-brand-black">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"></path></svg>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/></svg>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>
               </div>
            </div>
          </div>
          {/* Footer - small loop for visual consistency */}
          <div className="flex gap-3 px-4 pb-4">
             <div className="flex flex-col items-center gap-2">
               <div className="w-4 h-4 rounded-full bg-slate-100 shrink-0"></div>
             </div>
             <div className="text-slate-400 text-sm">Add to thread...</div>
          </div>
          <div className="border-t border-slate-100">
             {renderCharacterCount()}
          </div>
        </div>
      );
    }

    // 2. LINKEDIN SKIN
    if (targetType === ContentType.LINKEDIN) {
      return (
        <div className="w-full max-w-[550px] mx-auto bg-white border border-slate-300 rounded-lg shadow-sm font-sans">
           <div className="p-3 border-b border-slate-100 flex items-center justify-between bg-[#F3F2EF] rounded-t-lg">
              <h4 className="font-bold text-slate-600 text-sm">Create a post</h4>
              <button className="text-slate-500 hover:bg-slate-200 p-1 rounded-full"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button>
           </div>
           <div className="p-4">
              <div className="flex items-center gap-3 mb-4">
                 <div className="w-12 h-12 rounded-full bg-brand-black text-white flex items-center justify-center font-bold text-lg">
                    {profileInitials}
                 </div>
                 <div>
                    <div className="font-bold text-sm text-slate-800 flex items-center gap-1">
                        {activeProfile?.name || 'Name'} 
                        <span className="text-xs font-normal text-slate-500">• You</span>
                    </div>
                    <button className="flex items-center gap-1 text-xs text-slate-600 font-bold border border-slate-600 rounded-full px-2 py-0.5 mt-0.5 hover:bg-slate-100 hover:border-slate-800 transition-colors">
                       <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>
                       <span>Anyone</span>
                       <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><polyline points="6 9 12 15 18 9"/></svg>
                    </button>
                 </div>
              </div>
              <div className="min-h-[150px] text-slate-800 leading-relaxed text-[15px] linkedin-content">
                 {children}
              </div>
              <div className="flex items-center gap-4 mt-6 pt-2 border-t border-slate-100 text-slate-500">
                 <button className="p-2 hover:bg-slate-100 rounded-full"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg></button>
                 <button className="p-2 hover:bg-slate-100 rounded-full"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg></button>
                 <button className="p-2 hover:bg-slate-100 rounded-full"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"/></svg></button>
                 <div className="flex-1"></div>
                 {renderCharacterCount()}
              </div>
           </div>
        </div>
      );
    }

    // 3. INSTAGRAM SKIN
    if (targetType === ContentType.INSTAGRAM) {
      return (
        <div className="w-full max-w-[400px] mx-auto bg-white border border-slate-200 rounded-xl shadow-sm font-sans overflow-hidden">
           {/* Header */}
           <div className="flex items-center justify-between p-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                 <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-yellow-400 via-red-500 to-purple-500 p-[2px]">
                    <div className="w-full h-full bg-white rounded-full p-[2px]">
                       <div className="w-full h-full bg-slate-200 rounded-full flex items-center justify-center text-[10px] font-bold">
                          {profileInitials}
                       </div>
                    </div>
                 </div>
                 <span className="font-bold text-sm text-brand-black">{activeProfile?.name || 'username'}</span>
              </div>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/></svg>
           </div>
           
           {/* Visual Placeholder for Image */}
           <div className="w-full aspect-square bg-slate-100 flex flex-col items-center justify-center text-slate-300 gap-2">
              <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
              <span className="text-xs font-bold text-slate-300">Image Preview</span>
           </div>

           {/* Actions */}
           <div className="p-3">
              <div className="flex justify-between mb-3">
                 <div className="flex gap-4 text-brand-black">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg>
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"></path></svg>
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>
                 </div>
                 <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2-2z"/></svg>
              </div>
              <div className="font-bold text-sm mb-2 text-brand-black">128 likes</div>
              <div className="text-sm leading-snug">
                 <span className="font-bold mr-2 text-brand-black">{activeProfile?.name || 'user'}</span>
                 <span className="text-brand-black inline-block w-full">
                    {children}
                 </span>
              </div>
              {renderCharacterCount()}
           </div>
        </div>
      );
    }

    // 4. X (TWITTER) SKIN
    if (targetType === ContentType.X_THREAD) {
      return (
        <div className="w-full max-w-[500px] mx-auto bg-white border border-slate-200 rounded-xl shadow-sm p-4 font-sans">
           <div className="flex gap-3">
              <div className="w-10 h-10 rounded-full bg-brand-black text-white flex items-center justify-center font-bold text-sm shrink-0">
                 {profileInitials}
              </div>
              <div className="flex-1 min-w-0">
                 <div className="flex items-center gap-1 mb-0.5">
                    <span className="font-bold text-brand-black text-[15px]">{activeProfile?.name || 'Name'}</span>
                    <span className="text-slate-500 text-[15px]">@{activeProfile?.name?.replace(/\s+/g, '').toLowerCase() || 'handle'}</span>
                    <span className="text-slate-500 text-[15px]">· 1m</span>
                 </div>
                 <div className="text-[15px] text-brand-black leading-normal mb-3">
                    {children}
                 </div>
                 
                 {/* Tweet Actions */}
                 <div className="flex justify-between text-slate-500 max-w-[80%]">
                    <div className="flex items-center gap-1 group cursor-pointer hover:text-blue-500">
                       <div className="p-2 rounded-full group-hover:bg-blue-50">
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"></path></svg>
                       </div>
                       <span className="text-xs">2</span>
                    </div>
                    <div className="flex items-center gap-1 group cursor-pointer hover:text-green-500">
                       <div className="p-2 rounded-full group-hover:bg-green-50">
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>
                       </div>
                       <span className="text-xs">5</span>
                    </div>
                    <div className="flex items-center gap-1 group cursor-pointer hover:text-pink-500">
                       <div className="p-2 rounded-full group-hover:bg-pink-50">
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg>
                       </div>
                       <span className="text-xs">24</span>
                    </div>
                    <div className="flex items-center gap-1 group cursor-pointer hover:text-blue-500">
                       <div className="p-2 rounded-full group-hover:bg-blue-50">
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><line x1="4" y1="9" x2="20" y2="9"/><line x1="4" y1="15" x2="20" y2="15"/><line x1="10" y1="3" x2="8" y2="21"/><line x1="16" y1="3" x2="14" y2="21"/></svg>
                       </div>
                       <span className="text-xs">120</span>
                    </div>
                 </div>
              </div>
           </div>
           <div className="border-t border-slate-100 mt-2">
              {renderCharacterCount()}
           </div>
        </div>
      );
    }

    // Default (Blog, Email etc.)
    return (
      <div className="w-full h-full relative flex flex-col">
         <div className="flex-1">
            {children}
         </div>
         <div className="border-t border-slate-100 mt-4">
            {renderCharacterCount()}
         </div>
      </div>
    );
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
         <div className="bg-brand-sage/10 px-6 py-3 text-xs text-brand-black font-medium border-b border-brand-sage/20 flex justify-between items-center animate-[slideDown_0.2s_ease-out]">
            <span>💡 <strong>Tip:</strong> 긴 블로그 글을 넣으면, 플랫폼에 맞는 포맷(길이, 톤, 해시태그)으로 자동 변환해줍니다.</span>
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
                         {currentConfig.desc}
                         {currentConfig.limit > 0 && <span className="block mt-1 text-slate-400">Max {currentConfig.limit} chars</span>}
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

        {/* COL 3: Result (Native Preview) */}
        <div className="flex-1 flex flex-col border-t lg:border-t-0 lg:border-l border-slate-200 bg-slate-100/50 m-0 lg:m-4 lg:rounded-2xl shadow-inner overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex justify-between items-center bg-white sticky top-0 z-10">
                <div className="flex items-center gap-2">
                   <div className="w-6 h-6 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center text-xs font-bold">3</div>
                   <span className="text-sm font-bold text-slate-700">미리보기 (Preview)</span>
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
            
            <div className="flex-1 overflow-y-auto p-6 custom-scrollbar relative flex flex-col items-center">
                <div className="w-full max-w-[600px] transition-all">
                   <NativeSkinWrapper>
                      <EditorContent editor={editor} />
                   </NativeSkinWrapper>
                </div>
                
                {/* Empty State / Generating Overlay */}
                {localIsGenerating && (
                   <div className="absolute inset-0 bg-white/50 backdrop-blur-sm z-20 flex items-center justify-center">
                      <div className="bg-brand-black text-white text-xs font-bold px-4 py-2 rounded-full shadow-lg animate-pulse flex items-center gap-2">
                         <span className="w-2 h-2 bg-green-400 rounded-full"></span>
                         {targetType} 스타일로 변환 중...
                      </div>
                   </div>
                )}
            </div>
        </div>

      </div>
    </div>
  );
};
