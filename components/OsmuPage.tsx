
import React, { useState, useEffect, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ContentType, DigitalTwinProfile, GeneratedContent, SourceMaterial } from '../types.ts';
import { useSubscription } from '../contexts/SubscriptionContext.tsx';
import { editorStyles, markdownToHtml, getCleanTextFromHtml } from '../utils/editorUtils.ts';
import { useAuth } from '../contexts/AuthContext.tsx';
import { addHistoryToDB, triggerContentWebhook, fetchHistory, fetchHistoryItem, updateHistoryInDB } from '../services/databaseService.ts';
import { generateContent } from '../services/geminiService.ts';
import { EditorSkin } from './planner/PlannerSkins.tsx';
import { useNotification } from '../contexts/NotificationContext.tsx';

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
  const { notify } = useNotification();
  const { incrementUsage } = useSubscription();

  const [sourceContent, setSourceContent] = useState('');
  const [targetType, setTargetType] = useState<ContentType>(ContentType.INSTAGRAM);
  const [localIsGenerating, setLocalIsGenerating] = useState(false);
  const [charCount, setCharCount] = useState(0);
  
  // Track the ID of the currently generated/edited content to update it instead of creating duplicates
  const [currentResultId, setCurrentResultId] = useState<string | null>(null);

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

  // Reset Result ID when target type changes to ensure we create new content for new types
  useEffect(() => {
     setCurrentResultId(null);
  }, [targetType]);

  const currentConfig = useMemo(() => OSMU_TARGETS.find(t => t.id === targetType) || OSMU_TARGETS[0], [targetType]);

  // Helper to Calculate Length based on content type
  // Defined outside hook to be used in onUpdate (Note: stale closure in onUpdate is handled by useEffect below)
  const calculateLength = (editorInstance: any) => {
    if (!editorInstance) return 0;
    
    // For Threads/Twitter, calculate the max length of a single block separated by HR
    if (targetType === ContentType.THREADS || targetType === ContentType.X_TWITTER) {
       let maxBlockLength = 0;
       let currentBlockLength = 0;
       
       editorInstance.state.doc.forEach((node: any) => {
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
    return editorInstance.getText().length;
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
      // NOTE: We manually call calculateLength inside component body context to ensure latest targetType is used? 
      // Actually useEditor creates a closure. So we update state here, but might be stale.
      // We rely on the useEffect below to fix the count on type change.
      // For real-time typing accuracy, we would need to refactor calculateLength or use a ref for targetType.
      // But for now, user mainly types in one mode.
      setCharCount(calculateLength(editor));
    },
  });

  // Dynamic Editor Props Update (Key Handling for Thread Box Selection)
  useEffect(() => {
    if (!editor) return;

    editor.setOptions({
      editorProps: {
        attributes: {
          class: 'prose max-w-none focus:outline-none min-h-[100px] text-sm leading-relaxed bg-transparent',
        },
        handleKeyDown: (view, event) => {
          // Custom "Select All" logic for Threads/X (Box Selection)
          if ((event.ctrlKey || event.metaKey) && event.key === 'a') {
             const isThreadMode = targetType === ContentType.THREADS || targetType === ContentType.X_TWITTER;
             
             if (isThreadMode) {
                 event.preventDefault();
                 const { state } = view;
                 const { doc, selection } = state;
                 const { $from } = selection;
                 
                 let startPos = 0;
                 let endPos = doc.content.size;

                 // Find closest HR before cursor (Start of Box)
                 doc.nodesBetween(0, $from.pos, (node, pos) => {
                     if (node.type.name === 'horizontalRule') {
                         startPos = pos + node.nodeSize;
                     }
                 });
                 
                 // Find closest HR after cursor (End of Box)
                 let foundEnd = false;
                 doc.nodesBetween($from.pos, doc.content.size, (node, pos) => {
                     if (foundEnd) return false;
                     if (node.type.name === 'horizontalRule') {
                         endPos = pos;
                         foundEnd = true;
                     }
                 });

                 editor.commands.setTextSelection({ from: startPos, to: endPos });
                 return true;
             }
          }
          return false;
        }
      }
    });
    
    // Also update char count immediately on type change
    setCharCount(calculateLength(editor));

  }, [editor, targetType]);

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
        [CRITICAL: LONG CONTENT ADAPTATION]
        The Source Content is LONG. Do NOT just summarize the first paragraph.
        1. **READ FULLY**: Understand the entire narrative arc (Beginning -> Middle -> End).
        2. **EXTRACT CORE**: Identify the central insight and the specific conclusion/ending.
        3. **PRESERVE ENDING**: The transformed content MUST include the final conclusion or lesson from the source.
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
            - **CRITICAL**: Use '---' (Horizontal Rule) to split content into multiple posts (Thread Boxes).
            - **Structure**:
              - Box 1: The Hook + Context (Why this matters).
              - Box 2~N: The Core Arguments (Split logically).
              - Last Box: The strong Conclusion/Takeaway.
            - **Constraint**: Each box must be under 500 characters.
            - **Constraint**: Do NOT add numbering like '(1/3)'. Just use '---'.
            - **Tone**: Conversational, "Let me tell you a story" vibe.
            `;
            break;
        case ContentType.X_TWITTER:
            prompt += `
            [TARGET: TWITTER/X THREAD]
            - **CRITICAL**: Use '---' (Horizontal Rule) to split content into multiple posts.
            - **Constraint**: Each post MUST be strictly under 280 characters.
            - **Structure**:
              - Post 1: Viral Hook.
              - Middle Posts: Value bombs (1 idea per post).
              - Last Post: Summary + CTA.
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
        
        // Final Polish & State Update
        if (editor && !editor.isDestroyed) {
            const html = markdownToHtml(contentAccumulator);
            editor.commands.setContent(html);
            setCharCount(calculateLength(editor));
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
            
            // Set ID so subsequent saves update this item
            setCurrentResultId(newId);
            
            if (onContentCreated) onContentCreated(historyItem);
        }
        
    } catch (e) {
        console.error(e);
        alert("변환하는 중에 문제가 생겼어요.");
    } finally {
        setLocalIsGenerating(false);
    }
  };

  const handleManualSave = async () => {
    if (!user || !editor) return;
    
    // Safety check: is there actual content?
    const content = editor.getHTML();
    const plainText = editor.getText().trim();
    
    if (!plainText) {
       notify('warning', "저장할 내용이 없습니다.");
       return;
    }

    try {
       if (currentResultId) {
          // Update existing item generated in this session
          const updatedItem: GeneratedContent = {
             id: currentResultId,
             originalTopic: `[OSMU] ${currentConfig.label} 변환`,
             contentType: targetType,
             content: content,
             createdAt: Date.now(), // Update timestamp? Optional.
             profileId: activeProfile?.id
          };
          await updateHistoryInDB(user.id, updatedItem);
          await triggerContentWebhook(user.id, updatedItem, 'post.updated');
          notify('success', '내용이 저장되었습니다.');
       } else {
          // New Manual Entry (User didn't generate, just typed)
          const newId = self.crypto.randomUUID ? self.crypto.randomUUID() : Date.now().toString();
          const newItem: GeneratedContent = {
             id: newId,
             originalTopic: `[OSMU] ${currentConfig.label} 직접 작성`,
             contentType: targetType,
             content: content,
             createdAt: Date.now(),
             profileId: activeProfile?.id
          };
          await addHistoryToDB(user.id, newItem);
          await triggerContentWebhook(user.id, newItem, 'post.created');
          setCurrentResultId(newId);
          notify('success', '새로운 기록으로 저장되었습니다.');
       }
    } catch (e) {
       console.error(e);
       notify('error', '저장 중 오류가 발생했습니다.');
    }
  };

  // Improved Copy Logic
  const handleCopy = () => {
    if (!editor) return;
    const html = editor.getHTML();
    const cleanText = getCleanTextFromHtml(html);
    
    navigator.clipboard.writeText(cleanText).then(() => {
        notify('success', '형식을 유지하여 복사했습니다.');
    }).catch(() => {
        notify('error', '복사에 실패했습니다.');
    });
  };

  const handleExit = () => {
      navigate('/app/history');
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
                onClick={handleExit}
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
            <div className="w-full lg:w-1/3 bg-white border-r border-slate-200 flex flex-col">
                
                {/* Scrollable Content Area */}
                <div className="flex-1 overflow-y-auto p-6 space-y-8 custom-scrollbar">
                    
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
                </div>

                {/* Sticky Footer for Action */}
                <div className="p-6 border-t border-slate-100 bg-white z-10 shrink-0">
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
                                onClick={handleCopy}
                                className="text-xs font-bold text-brand-black bg-white px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 flex items-center gap-1 shadow-sm"
                            >
                                <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
                                복사하기
                            </button>
                            <button 
                                onClick={handleManualSave}
                                className="text-xs font-bold text-white bg-brand-black px-3 py-1.5 rounded-lg shadow-sm hover:bg-slate-800 flex items-center gap-1"
                            >
                                <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"></path><polyline points="17 21 17 13 7 13 7 21"></polyline><polyline points="7 3 7 8 15 8"></polyline></svg>
                                저장하기
                            </button>
                        </div>
                    </div>

                    {/* Replaced local wrapper with stable external component */}
                    <EditorSkin 
                        type={targetType} 
                        profileName={activeProfile?.name} 
                        charCount={charCount} 
                        editor={editor}
                    >
                        <EditorContent editor={editor} />
                    </EditorSkin>
                    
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
