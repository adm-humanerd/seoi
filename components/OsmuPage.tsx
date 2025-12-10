
import React, { useState, useEffect, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ContentType, DigitalTwinProfile, GeneratedContent, SourceMaterial } from '../types.ts';
import { useSubscription } from '../contexts/SubscriptionContext.tsx';
import { editorStyles, markdownToHtml } from '../utils/editorUtils.ts';
import { useAuth } from '../contexts/AuthContext.tsx';
import { addHistoryToDB, triggerContentWebhook, fetchHistory, fetchHistoryItem } from '../services/databaseService.ts';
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
  { id: ContentType.INSTAGRAM, label: '인스타그램', icon: '📸', desc: '사진과 어울리는 감성적인 글', limit: 2200 },
  { id: ContentType.LINKEDIN, label: '링크드인', icon: '💼', desc: '신뢰를 주는 커리어 인사이트', limit: 3000 },
  { id: ContentType.X_TWITTER, label: 'X (트위터)', icon: '🧵', desc: '짧고 굵게 치고 빠지는 타래', limit: 280 },
  { id: ContentType.THREADS, label: 'Threads', icon: '🌀', desc: '친구에게 말하듯 편안한 독백', limit: 500 },
  { id: ContentType.BLOG, label: '블로그', icon: '📝', desc: '검색에 잘 걸리는 짜임새 있는 글', limit: 0 },
  { id: ContentType.YOUTUBE_SCRIPT, label: '유튜브', icon: '🎬', desc: '구어체로 자연스러운 영상 대본', limit: 0 },
  { id: ContentType.SHORT_FORM_SCRIPT, label: '숏폼 대본', icon: '📱', desc: '1분 안에 시선을 끄는 대본', limit: 0 },
  { id: ContentType.PODCAST_SCRIPT, label: '팟캐스트', icon: '🎙️', desc: '귀로 듣기 편한 오디오 대본', limit: 0 },
  { id: ContentType.EMAIL, label: '이메일', icon: '✉️', desc: '진심을 전하는 뉴스레터', limit: 0 },
  { id: ContentType.PRESS_RELEASE, label: '보도자료', icon: '📰', desc: '깔끔하고 명확한 공식 발표', limit: 0 },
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
  const [charCount, setCharCount] = useState(0);

  // History Picker State
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [historyItems, setHistoryItems] = useState<GeneratedContent[]>([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);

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

  // Helper to Calculate Length based on content type
  const calculateLength = (editor: any) => {
    // For Threads/Twitter, calculate the max length of a single block separated by HR
    if (targetType === ContentType.THREADS || targetType === ContentType.X_TWITTER) {
       let maxBlockLength = 0;
       let currentBlockLength = 0;
       
       editor.state.doc.forEach((node: any) => {
          if (node.type.name === 'horizontalRule') {
             maxBlockLength = Math.max(maxBlockLength, currentBlockLength);
             currentBlockLength = 0;
          } else {
             currentBlockLength += node.textContent.length;
          }
       });
       // Include the last block
       return Math.max(maxBlockLength, currentBlockLength);
    }
    // For others, total length
    return editor.getText().length;
  };

  // Tiptap Editor
  const editor = useEditor({
    extensions: [
      StarterKit,
      ImageExtension.configure({ inline: true }),
      LinkExtension.configure({ openOnClick: false }),
      Placeholder.configure({ placeholder: "변환된 글이 여기에 써져요..." }),
    ],
    editorProps: {
      attributes: {
        class: 'prose max-w-none focus:outline-none min-h-[100px] text-sm leading-relaxed bg-transparent',
      },
    },
    onUpdate: ({ editor }) => {
      setCharCount(calculateLength(editor));
    },
  });

  // Re-calculate char count when targetType changes
  useEffect(() => {
    if (editor) {
       setCharCount(calculateLength(editor));
    }
  }, [targetType]);

  const handleOpenHistory = async () => {
    setShowHistoryModal(true);
    if (user && historyItems.length === 0) {
      setIsLoadingHistory(true);
      try {
        const data = await fetchHistory(user.id);
        setHistoryItems(data);
      } catch (e) {
        console.error("Failed to load history", e);
      } finally {
        setIsLoadingHistory(false);
      }
    }
  };

  const handleSelectHistory = async (id: string) => {
    setIsLoadingHistory(true);
    try {
      const item = await fetchHistoryItem(id);
      if (item && item.content) {
        // Strip HTML to Plain Text for source input
        const tempDiv = document.createElement('div');
        tempDiv.innerHTML = item.content;
        const plainText = tempDiv.textContent || tempDiv.innerText || item.content;
        
        setSourceContent(plainText);
        setShowHistoryModal(false);
      }
    } catch (e) {
      console.error("Failed to fetch history content", e);
      alert("내용을 불러오지 못했습니다.");
    } finally {
      setIsLoadingHistory(false);
    }
  };

  const handleTransform = async () => {
    if (!activeProfile) {
        alert("페르소나를 먼저 선택해주세요.");
        return;
    }
    if (!sourceContent.trim()) {
        alert("바꿀 글을 입력해주세요.");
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
            - **Constraint**: If content exceeds 500 characters, split it into multiple posts separated by '---' (Horizontal Rule).
            - **Structure**: Conversational, stream of thought.
            - **Formatting**: Use clean line breaks.
            `;
            break;
        case ContentType.X_TWITTER:
            prompt += `
            [TARGET: TWITTER/X THREAD]
            - **Constraint**: Split content into multiple posts separated by '---' (Horizontal Rule).
            - **Constraint**: Each post MUST be under 280 characters.
            - **Structure**: Post 1 (Hook) -> Body -> Conclusion.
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
        alert("변환하는 중에 문제가 생겼어요.");
    } finally {
        setLocalIsGenerating(false);
    }
  };

  const handleSaveAndExit = async () => {
      navigate('/app/history');
  };

  const handleAddThread = () => {
    if (editor) {
      editor.chain().focus().setHorizontalRule().createParagraphNear().run();
    }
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
        {(targetType === ContentType.THREADS || targetType === ContentType.X_TWITTER) ? 'Max ' : ''}{charCount} / {limit}
      </div>
    );
  };

  const NativeSkinWrapper = ({ children }: { children?: React.ReactNode }) => {
    const profileInitials = activeProfile?.name?.slice(0, 1).toUpperCase() || 'M';
    const [copiedIndex, setCopiedIndex] = useState<number | null>(null);

    // Calculate segments for copy functionality (for Threads/X)
    const threadSegments = useMemo(() => {
        if (!editor || (targetType !== ContentType.THREADS && targetType !== ContentType.X_TWITTER)) return [];
        
        const segments: { text: string; length: number }[] = [];
        let currentText = "";
        let currentLen = 0;

        editor.state.doc.forEach((node) => {
          if (node.type.name === 'horizontalRule') {
            segments.push({ text: currentText.trim(), length: currentLen });
            currentText = "";
            currentLen = 0;
          } else {
            const txt = node.textContent;
            currentText += txt + "\n\n";
            currentLen += txt.length; 
          }
        });
        segments.push({ text: currentText.trim(), length: currentLen });
        
        return segments;
    }, [editor, charCount, targetType]);

    const handleCopySegment = (text: string, index: number) => {
        navigator.clipboard.writeText(text);
        setCopiedIndex(index);
        setTimeout(() => setCopiedIndex(null), 2000);
    };

    const ThreadCopyBar = () => (
        <div className="flex flex-wrap gap-2 px-4 pb-4 pt-2 border-t border-slate-100 bg-slate-50/50">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider self-center mr-2">
                개별 복사
            </span>
            {threadSegments.map((seg, idx) => (
                <button
                    key={idx}
                    onClick={() => handleCopySegment(seg.text, idx)}
                    className={`text-[10px] px-2.5 py-1.5 rounded-lg border font-bold transition-all flex items-center gap-1.5 ${copiedIndex === idx ? 'bg-green-100 text-green-700 border-green-200' : 'bg-white text-slate-500 border-slate-200 hover:border-slate-300 hover:text-slate-700'}`}
                    title={seg.text.substring(0, 50) + "..."}
                >
                    {copiedIndex === idx ? (
                        <>
                            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4"><polyline points="20 6 9 17 4 12"/></svg>
                            복사됨
                        </>
                    ) : (
                        <>
                            <span>#{idx + 1}</span>
                            <span className="opacity-50">({seg.length}자)</span>
                        </>
                    )}
                </button>
            ))}
        </div>
    );
    
    // 1. THREADS SKIN (Updated)
    if (targetType === ContentType.THREADS) {
      return (
        <div 
          className="w-full max-w-[500px] mx-auto bg-white border border-slate-200 rounded-xl shadow-sm my-8 relative threads-skin overflow-hidden"
          // @ts-ignore
          style={{ '--profile-initial': `"${profileInitials}"` }}
        >
          <style>{`
            .threads-skin .ProseMirror {
               min-height: 100px;
               padding: 16px;
               padding-left: 64px; /* Avatar Gutter */
               position: relative;
            }
            /* First Avatar */
            .threads-skin .ProseMirror::before {
               content: "${profileInitials}";
               position: absolute;
               top: 16px;
               left: 16px;
               width: 36px;
               height: 36px;
               border-radius: 50%;
               background: #000;
               color: #fff;
               display: flex;
               align-items: center;
               justify-content: center;
               font-weight: 700;
               font-size: 14px;
               z-index: 10;
            }
            /* Vertical Connector Line */
            .threads-skin .ProseMirror::after {
               content: "";
               position: absolute;
               top: 56px;
               left: 33px;
               width: 2px;
               bottom: 30px;
               background: #E5E7EB;
               z-index: 0;
            }
            /* Placeholder */
            .threads-skin .ProseMirror p.is-editor-empty:first-child::before {
              color: #9CA3AF;
              content: "스레드 시작하기...";
              float: left;
              height: 0;
              pointer-events: none;
            }
            /* Thread Break (HR) */
            .threads-skin .ProseMirror hr {
               border: none;
               margin: 24px 0 24px -48px; /* Full width + gutter pull */
               width: calc(100% + 48px);
               height: 60px; /* Spacing for next avatar */
               position: relative;
               background: transparent;
               display: block;
            }
            /* Next Avatar on HR */
            .threads-skin .ProseMirror hr::before {
               content: var(--profile-initial);
               position: absolute;
               top: 12px;
               left: 0;
               width: 36px;
               height: 36px;
               border-radius: 50%;
               background: #000;
               color: #fff;
               display: flex;
               align-items: center;
               justify-content: center;
               font-weight: 700;
               font-size: 14px;
               z-index: 10;
               box-shadow: 0 0 0 4px white; /* Mask the line */
            }
            /* Hide line under HR area to look clean */
            .threads-skin .ProseMirror hr::after {
               content: "";
               position: absolute;
               top: -24px;
               left: 17px;
               width: 2px;
               height: 36px;
               background: #E5E7EB;
               z-index: 0;
            }
          `}</style>
          
          <div className="relative z-10">
             {children}
          </div>

          {/* "Add to thread" Action */}
          <div className="flex gap-3 pl-[64px] pb-4 cursor-pointer group opacity-60 hover:opacity-100 transition-opacity" onClick={handleAddThread}>
             <div className="text-slate-400 text-sm flex items-center gap-2">
                <span className="w-5 h-5 rounded-full border border-slate-300 flex items-center justify-center text-[10px]">+</span>
                스레드에 추가
             </div>
          </div>

          <ThreadCopyBar />

          <div className="flex justify-between items-center border-t border-slate-100 px-4 pt-2 pb-2">
             <span className="text-xs text-slate-400">누구에게나 답글 허용</span>
             {renderCharacterCount()}
          </div>
        </div>
      );
    }

    // 2. LINKEDIN SKIN
    if (targetType === ContentType.LINKEDIN) {
      return (
        <div className="w-full max-w-[550px] mx-auto bg-white border border-slate-300 rounded-lg shadow-sm my-8 font-sans">
           <div className="p-3 border-b border-slate-100 flex items-center justify-between bg-[#F3F2EF] rounded-t-lg">
              <h4 className="font-bold text-slate-600 text-sm">게시물 만들기</h4>
              <button className="text-slate-500 hover:bg-slate-200 p-1 rounded-full"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button>
           </div>
           <div className="p-4 bg-white">
              <div className="flex items-center gap-3 mb-4">
                 <div className="w-12 h-12 rounded-full bg-brand-black text-white flex items-center justify-center font-bold text-lg">
                    {profileInitials}
                 </div>
                 <div>
                    <div className="font-bold text-sm text-slate-800 flex items-center gap-1">
                        {activeProfile?.name || 'Name'} 
                        <span className="text-xs font-normal text-slate-500">• 나</span>
                    </div>
                    <button className="flex items-center gap-1 text-xs text-slate-600 font-bold border border-slate-600 rounded-full px-2 py-0.5 mt-0.5 hover:bg-slate-100 hover:border-slate-800 transition-colors">
                       <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="1"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1 4-10 15.3 15.3 0 0 1 4-10z"/></svg>
                       <span>전체 공개</span>
                       <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><polyline points="6 9 12 15 18 9"/></svg>
                    </button>
                 </div>
              </div>
              <div className="min-h-[200px] text-slate-800 leading-relaxed text-[15px] linkedin-content">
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
              <span className="text-xs font-bold text-slate-300">이미지 미리보기</span>
           </div>

           {/* Actions */}
           <div className="p-3">
              <div className="flex justify-between mb-3">
                 <div className="flex gap-4 text-brand-black">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg>
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"></path></svg>
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><line x1="22" y1="2" x2="11" y2="13"></line><polygon points="22 2 15 22 11 13 2 9 22 2"></polygon></svg>
                 </div>
                 <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path></svg>
              </div>
              <div className="font-bold text-sm mb-2">좋아요 1,234개</div>
              <div className="text-sm leading-snug">
                 <span className="font-bold mr-2">{activeProfile?.name || 'username'}</span>
                 {children}
              </div>
              <div className="text-[10px] text-slate-400 mt-2 uppercase">2시간 전</div>
              {renderCharacterCount()}
           </div>
        </div>
      );
    }

    // 4. X (TWITTER) SKIN (Updated)
    if (targetType === ContentType.X_TWITTER) {
      return (
        <div 
          className="w-full max-w-[500px] mx-auto bg-white border border-slate-200 rounded-xl shadow-sm my-8 relative x-skin overflow-hidden"
          // @ts-ignore
          style={{ '--profile-initial': `"${profileInitials}"` }}
        >
          <style>{`
            .x-skin .ProseMirror {
               min-height: 80px;
               padding: 16px;
               padding-left: 68px;
               position: relative;
               font-size: 1.1rem;
            }
            /* First Avatar */
            .x-skin .ProseMirror::before {
               content: "${profileInitials}";
               position: absolute;
               top: 16px;
               left: 16px;
               width: 40px;
               height: 40px;
               border-radius: 50%;
               background: #E2E8F0; /* Slate 200 */
               color: #475569;
               display: flex;
               align-items: center;
               justify-content: center;
               font-weight: 700;
               font-size: 16px;
               z-index: 10;
            }
            /* Vertical Connector Line */
            .x-skin .ProseMirror::after {
               content: "";
               position: absolute;
               top: 60px;
               left: 35px;
               width: 2px;
               bottom: 30px;
               background: #CBD5E1;
               z-index: 0;
            }
            .x-skin .ProseMirror p.is-editor-empty:first-child::before {
              color: #536471;
              content: "무슨 일이 일어나고 있나요?";
              float: left;
              height: 0;
              pointer-events: none;
            }
            /* Thread Break (HR) */
            .x-skin .ProseMirror hr {
               border: none;
               margin: 20px 0 20px -52px;
               width: calc(100% + 52px);
               height: 70px;
               position: relative;
               background: transparent;
               display: block;
            }
            /* Next Avatar on HR */
            .x-skin .ProseMirror hr::before {
               content: var(--profile-initial);
               position: absolute;
               top: 14px;
               left: 0;
               width: 40px;
               height: 40px;
               border-radius: 50%;
               background: #E2E8F0;
               color: #475569;
               display: flex;
               align-items: center;
               justify-content: center;
               font-weight: 700;
               font-size: 16px;
               z-index: 10;
               box-shadow: 0 0 0 4px white;
            }
            .x-skin .ProseMirror hr::after {
               content: "";
               position: absolute;
               top: -20px;
               left: 19px;
               width: 2px;
               height: 34px;
               background: #CBD5E1;
               z-index: 0;
            }
          `}</style>

          <div className="relative z-10">
             {children}
          </div>

          {/* Add Tweet Button Area */}
          <div className="flex items-center gap-3 pl-[68px] pb-4 cursor-pointer group" onClick={handleAddThread}>
             <div className="w-8 h-8 rounded-full bg-blue-400 text-white flex items-center justify-center shadow-sm group-hover:bg-blue-500 transition-colors text-xl font-light">
                +
             </div>
             <span className="text-blue-400 text-sm font-bold group-hover:text-blue-500">다른 게시물 추가하기</span>
          </div>

          <ThreadCopyBar />

          <div className="border-t border-slate-100 flex justify-end pt-2 px-4 pb-2">
             {renderCharacterCount()}
          </div>
        </div>
      );
    }

    // Default Fallback Skin
    return (
        <div className="w-full bg-white border border-slate-200 rounded-xl p-6 font-sans leading-relaxed text-slate-700 min-h-[300px]">
           {children}
           <div className="mt-4 border-t border-slate-100 pt-2">
              {renderCharacterCount()}
           </div>
        </div>
    );
  };

  return (
    <div className="flex flex-col h-full bg-slate-50 relative">
        {/* Header */}
        <div className="bg-white px-6 py-4 border-b border-slate-200 flex justify-between items-center shrink-0">
            <div>
                <h2 className="text-xl font-bold text-brand-black flex items-center gap-2">
                    <span className="text-2xl">✨</span> OSMU 스튜디오
                </h2>
                <p className="text-xs text-slate-500 mt-1">하나의 글을 다양한 플랫폼에 맞게 바꿔드려요.</p>
            </div>
            <button
                onClick={handleSaveAndExit}
                className="text-sm font-bold text-slate-500 hover:text-brand-black transition-colors"
            >
                나가기
            </button>
        </div>

        {/* History Modal */}
        {showHistoryModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-brand-black/60 backdrop-blur-sm transition-opacity" onClick={() => setShowHistoryModal(false)}></div>
            <div className="relative bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full max-h-[80vh] flex flex-col animate-[slideIn_0.2s_ease-out]">
              <div className="p-4 border-b border-slate-100 flex justify-between items-center">
                <h3 className="font-bold text-lg">히스토리에서 불러오기</h3>
                <button onClick={() => setShowHistoryModal(false)} className="text-slate-400 hover:text-brand-black">✕</button>
              </div>
              <div className="flex-1 overflow-y-auto p-2 custom-scrollbar">
                {isLoadingHistory ? (
                  <div className="p-8 text-center text-slate-400 flex flex-col items-center">
                    <span className="w-6 h-6 border-2 border-brand-sage border-t-transparent rounded-full animate-spin mb-2"></span>
                    불러오는 중...
                  </div>
                ) : historyItems.length === 0 ? (
                  <div className="p-8 text-center text-slate-400">기록이 없습니다.</div>
                ) : (
                  <div className="space-y-1">
                    {historyItems.map(item => (
                      <button 
                        key={item.id}
                        onClick={() => handleSelectHistory(item.id)}
                        className="w-full text-left p-3 rounded-lg hover:bg-slate-50 transition-colors flex justify-between items-center group border border-transparent hover:border-slate-100"
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-sm text-brand-black truncate">{item.originalTopic}</div>
                          <div className="text-xs text-slate-400 mt-0.5 flex gap-2">
                            <span className="bg-slate-100 px-1.5 rounded">{item.contentType}</span>
                            <span>{new Date(item.createdAt).toLocaleDateString()}</span>
                          </div>
                        </div>
                        <div className="text-brand-sage text-xs font-bold opacity-0 group-hover:opacity-100 transition-opacity">
                          선택
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        <div className="flex-1 overflow-hidden flex flex-col lg:flex-row">
            {/* LEFT: Source & Config */}
            <div className="w-full lg:w-1/3 bg-white border-r border-slate-200 flex flex-col overflow-y-auto">
                <div className="p-6 space-y-8">
                    
                    {/* Step 1: Source */}
                    <div className="space-y-3">
                        <div className="flex justify-between items-center">
                          <label className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-2">
                              <span className="w-5 h-5 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center text-[10px]">1</span>
                              바꿀 내용
                          </label>
                          <button 
                            onClick={handleOpenHistory}
                            className="text-[10px] font-bold text-brand-sage hover:bg-brand-sage/10 px-2 py-1 rounded transition-colors flex items-center gap-1"
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                            히스토리에서 불러오기
                          </button>
                        </div>
                        <textarea
                            value={sourceContent}
                            onChange={(e) => setSourceContent(e.target.value)}
                            placeholder="여기에 변환할 글을 입력하거나 붙여넣으세요."
                            className="w-full h-48 p-4 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-sage focus:bg-white transition-all resize-none"
                        />
                    </div>

                    {/* Step 2: Target Platform */}
                    <div className="space-y-3">
                        <label className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-2">
                            <span className="w-5 h-5 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center text-[10px]">2</span>
                            변환할 형식
                        </label>
                        <div className="grid grid-cols-2 gap-2">
                            {OSMU_TARGETS.map(target => (
                                <button
                                    key={target.id}
                                    onClick={() => setTargetType(target.id)}
                                    className={`text-left p-3 rounded-xl border transition-all flex flex-col gap-1 ${targetType === target.id ? 'bg-brand-sage/10 border-brand-sage ring-1 ring-brand-sage' : 'bg-white border-slate-200 hover:bg-slate-50'}`}
                                >
                                    <div className="text-lg">{target.icon}</div>
                                    <div className="font-bold text-xs text-brand-black">{target.label}</div>
                                    <div className="text-[10px] text-slate-500 leading-tight">{target.desc}</div>
                                </button>
                            ))}
                        </div>
                    </div>

                    <button
                        onClick={handleTransform}
                        disabled={localIsGenerating || !sourceContent.trim()}
                        className="w-full py-4 bg-brand-black text-white font-bold rounded-xl hover:bg-slate-800 disabled:opacity-50 transition-all shadow-lg flex items-center justify-center gap-2"
                    >
                        {localIsGenerating ? (
                            <>
                                <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                                변환하고 있어요...
                            </>
                        ) : (
                            <>
                                <span>변환하기</span>
                                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"></path><path d="m21 2-2 2 4 4"/></svg>
                            </>
                        )}
                    </button>
                </div>
            </div>

            {/* RIGHT: Preview & Edit */}
            <div className="flex-1 bg-slate-100/50 p-6 overflow-y-auto flex flex-col items-center">
                <div className="w-full max-w-2xl">
                    <div className="flex justify-between items-center mb-4">
                        <label className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-2">
                            <span className="w-5 h-5 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center text-[10px]">3</span>
                            결과 확인
                        </label>
                        <div className="flex gap-2">
                            <button 
                                onClick={handleSaveAndExit}
                                className="text-xs font-bold text-brand-black bg-white px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50"
                            >
                                저장하기
                            </button>
                        </div>
                    </div>

                    <NativeSkinWrapper>
                        <EditorContent editor={editor} />
                    </NativeSkinWrapper>
                    
                    <div className="mt-6 text-center">
                        <p className="text-xs text-slate-400">
                            💡 내용을 직접 수정할 수 있어요.
                        </p>
                    </div>
                </div>
            </div>
        </div>
    </div>
  );
};
