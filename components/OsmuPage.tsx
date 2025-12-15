
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ContentType, DigitalTwinProfile, GeneratedContent, SourceMaterial } from '../types.ts';
import { useSubscription } from '../contexts/SubscriptionContext.tsx';
import { editorStyles, markdownToHtml, getCleanTextFromHtml } from '../utils/editorUtils.ts';
import { useAuth } from '../contexts/AuthContext.tsx';
import { addHistoryToDB, triggerContentWebhook, fetchHistory, fetchHistoryItem, updateHistoryInDB } from '../services/databaseService.ts';
import { getGenAI } from '../services/geminiService.ts'; // Import direct for custom schema call
import { generateContent } from '../services/geminiService.ts'; // Keep for standard generation
import { EditorSkin, ThreadDeck } from './planner/PlannerSkins.tsx';
import { useNotification } from '../contexts/NotificationContext.tsx';
import { Type } from '@google/genai';

// Tiptap Imports
import { useEditor, EditorContent, Editor } from '@tiptap/react';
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
  { id: ContentType.X_TWITTER, label: 'X (트위터)', icon: '🧵', desc: '280자 제한, 연결된 타래(Thread)', limit: 280 },
  { id: ContentType.THREADS, label: 'Threads', icon: '🌀', desc: '500자 제한, 자연스러운 독백', limit: 500 },
  { id: ContentType.BLOG, label: '블로그', icon: '📝', desc: '검색에 잘 걸리는 짜임새 있는 글', limit: 0 },
  { id: ContentType.MEMO, label: '메모/요약', icon: '📝', desc: '핵심만 간결하게 정리', limit: 0 },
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

  // Inputs
  const [sourceContent, setSourceContent] = useState('');
  const [targetType, setTargetType] = useState<ContentType>(ContentType.INSTAGRAM);
  
  // Logic State
  const [localIsGenerating, setLocalIsGenerating] = useState(false);
  const [currentResultId, setCurrentResultId] = useState<string | null>(null);
  const [charCount, setCharCount] = useState(0);

  // --- THREAD MODE STATE ---
  // If targetType is Threads or X, we use this array instead of the single editor
  const [threadItems, setThreadItems] = useState<string[]>([]);

  // History Picker State
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [historyItems, setHistoryItems] = useState<GeneratedContent[]>([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);

  // Refs
  const editorRef = useRef<Editor | null>(null);

  // Load initial state
  useEffect(() => {
    if (location.state) {
      if (typeof location.state.sourceContent === 'string') {
        setSourceContent(location.state.sourceContent);
      }
      if (location.state.targetType) {
        setTargetType(location.state.targetType);
      }
    }
  }, [location.state]);

  // Mode Detector
  const isThreadMode = targetType === ContentType.THREADS || targetType === ContentType.X_TWITTER;

  const currentConfig = useMemo(() => OSMU_TARGETS.find(t => t.id === targetType) || OSMU_TARGETS[0], [targetType]);

  // Tiptap Editor (For Single Block Content like Instagram, Blog)
  const editor = useEditor({
    extensions: [
      StarterKit,
      ImageExtension.configure({ inline: true }),
      LinkExtension.configure({ openOnClick: false }),
      Placeholder.configure({ placeholder: "변환된 글이 여기에 써져요..." }),
    ],
    editorProps: {
      attributes: {
        class: 'prose max-w-none focus:outline-none min-h-[300px] text-sm leading-relaxed bg-transparent',
      },
    },
    onUpdate: ({ editor }) => {
      setCharCount(editor.getText().length);
    },
  });

  useEffect(() => {
    if (editor) {
      editorRef.current = editor;
      setCharCount(editor.getText().length);
    }
  }, [editor]);

  // History Handling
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
        const plainText = getCleanTextFromHtml(item.content);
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

  // --- CORE GENERATION LOGIC ---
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
    setCurrentResultId(null); // Reset for new generation

    const sourceLength = sourceContent.length;

    try {
        // --- A. THREAD / X MODE (Array Output) ---
        if (isThreadMode) {
            setThreadItems([]); // Clear previous
            
            // Calculate Constraints
            const charLimit = targetType === ContentType.X_TWITTER ? 280 : 500;
            // Aim for 90% fill rate to prevent fragmentation
            const idealPerPost = Math.floor(charLimit * 0.9); 
            // Calculate minimum posts needed based on 90% fill
            const estimatedThreads = Math.max(1, Math.ceil(sourceLength / idealPerPost));

            const ai = getGenAI();
            const prompt = `
              [ROLE]
              You are an expert Social Media Editor acting as the user's Digital Twin.
              Persona Name: ${activeProfile.name}
              Tone: ${activeProfile.tone.join(', ')}
              
              [TASK]
              Transform the source content into a ${targetType === ContentType.X_TWITTER ? 'Twitter Thread' : 'Threads Thread'}.
              
              [CRITICAL CONSTRAINTS - READ CAREFULLY]
              1. **MAXIMIZE CONTENT PER POST**:
                 - The platform limit is ${charLimit} characters per post.
                 - **Aim to fill at least ${Math.floor(charLimit * 0.8)} characters per post.**
                 - Do NOT create short, fragmented posts (e.g. 50-100 characters). 
                 - Merge related sentences and paragraphs into a single post block.
              
              2. **ESTIMATED COUNT**:
                 - Based on the source length, aim for approximately **${estimatedThreads} posts**.
                 - Ideally, keep it between ${Math.max(1, estimatedThreads - 1)} and ${estimatedThreads + 1} posts.
              
              3. **STRUCTURE**:
                 - Post 1: Strong Hook & Intro.
                 - Middle Posts: Dense body content (merge paragraphs).
                 - Last Post: Conclusion / CTA.
              
              4. **FORMAT**:
                 - Write in Korean (한국어).
                 - Do NOT number the posts (e.g., 1/5) in the text.
                 - Return a JSON Array of strings.
              
              [SOURCE CONTENT]
              ${sourceContent}
            `;

            // Request Structured JSON Output
            const response = await ai.models.generateContent({
                model: 'gemini-2.5-flash',
                contents: prompt,
                config: {
                    responseMimeType: "application/json",
                    responseSchema: {
                        type: Type.ARRAY,
                        items: { type: Type.STRING }
                    }
                }
            });

            const jsonResponse = JSON.parse(response.text || "[]");
            if (Array.isArray(jsonResponse) && jsonResponse.length > 0) {
                setThreadItems(jsonResponse);
            } else {
                // Fallback if empty
                setThreadItems([response.text || "생성 실패"]);
            }

        } else {
            // --- B. STANDARD MODE (Single Editor) ---
            if (editor) editor.commands.setContent('');
            
            let prompt = `
              [ROLE]
              You are an expert Social Media Editor acting as the user's Digital Twin.
              Persona: ${activeProfile.name} (${activeProfile.tone.join(', ')})
              
              [TASK]
              Rewrite the source content into a ${currentConfig.label} format.
              
              [SOURCE CONTENT]
              ${sourceContent}
            `;

            // Platform Specifics
            if (targetType === ContentType.INSTAGRAM) {
                prompt += `\nStructure: Hook -> Emotional Body -> Conclusion -> Hashtags. Use emojis.`;
            } else if (targetType === ContentType.LINKEDIN) {
                prompt += `\nStructure: Professional Hook -> Insight -> Solution -> CTA. Use line breaks.`;
            }

            let contentAccumulator = "";
            await generateContent(
                activeProfile,
                [], 
                prompt,
                targetType,
                (chunk) => {
                    contentAccumulator += chunk;
                    if (editor && !editor.isDestroyed) {
                        const html = markdownToHtml(contentAccumulator);
                        editor.commands.setContent(html);
                    }
                },
                undefined, undefined, true 
            );
            
            if (editor) {
               const html = markdownToHtml(contentAccumulator);
               editor.commands.setContent(html);
            }
        }

        // SAVE TO HISTORY (Common)
        if (user) {
            // For threads, we join with delimiter to save as single string in DB
            const finalContent = isThreadMode 
                ? JSON.stringify(threadItems) // Save as JSON string for structured retrieval later (or join with delimiter)
                : editor?.getHTML() || "";
            
            // Actually for DB compatibility, let's use a delimiter for threads so it renders ok in legacy views
            const dbContent = isThreadMode 
               ? (isThreadMode && Array.isArray(threadItems) && threadItems.length > 0 ? threadItems.join('\n\n---\n\n') : (threadItems[0] || ""))
               : finalContent;

            const newId = self.crypto.randomUUID ? self.crypto.randomUUID() : Date.now().toString();
            const historyItem: GeneratedContent = {
                id: newId,
                originalTopic: `[OSMU] ${currentConfig.label} 변환`,
                contentType: targetType,
                content: dbContent,
                createdAt: Date.now(),
                profileId: activeProfile.id
            };
            await addHistoryToDB(user.id, historyItem);
            incrementUsage();
            triggerContentWebhook(user.id, historyItem);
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
    if (!user) return;
    
    let contentToSave = "";
    
    if (isThreadMode) {
        // Filter out empty strings
        const validThreads = threadItems.filter(t => t.trim() !== "");
        if (validThreads.length === 0) { notify('warning', "저장할 내용이 없습니다."); return; }
        contentToSave = validThreads.join('\n\n---\n\n');
    } else {
        if (!editor || editor.isEmpty) { notify('warning', "저장할 내용이 없습니다."); return; }
        contentToSave = editor.getHTML();
    }

    try {
       if (currentResultId) {
          const updatedItem: GeneratedContent = {
             id: currentResultId,
             originalTopic: `[OSMU] ${currentConfig.label} 변환`,
             contentType: targetType,
             content: contentToSave,
             createdAt: Date.now(),
             profileId: activeProfile?.id
          };
          await updateHistoryInDB(user.id, updatedItem);
          await triggerContentWebhook(user.id, updatedItem, 'post.updated');
          notify('success', '내용이 저장되었습니다.');
       } else {
          const newId = self.crypto.randomUUID ? self.crypto.randomUUID() : Date.now().toString();
          const newItem: GeneratedContent = {
             id: newId,
             originalTopic: `[OSMU] ${currentConfig.label} 직접 작성`,
             contentType: targetType,
             content: contentToSave,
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

  const handleCopy = () => {
    let textToCopy = "";
    
    if (isThreadMode) {
       textToCopy = threadItems.join('\n\n---\n\n');
    } else {
       if (!editor) return;
       const html = editor.getHTML();
       textToCopy = getCleanTextFromHtml(html);
    }
    
    navigator.clipboard.writeText(textToCopy).then(() => {
        notify('success', '전체 내용을 복사했습니다.');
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
                            <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                            히스토리에서 불러오기
                          </button>
                        </div>
                        <textarea
                            value={sourceContent}
                            onChange={(e) => setSourceContent(e.target.value)}
                            placeholder="여기에 변환할 글을 입력하거나 붙여넣으세요."
                            className="w-full h-48 p-4 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-sage focus:bg-white transition-all resize-none"
                        />
                        <div className="text-right text-xs text-slate-400">
                           {sourceContent.length}자
                        </div>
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
                                전체 복사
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

                    {isThreadMode ? (
                        <ThreadDeck
                            type={targetType}
                            profileName={activeProfile?.name}
                            items={threadItems}
                            onItemsChange={setThreadItems}
                        />
                    ) : (
                        <EditorSkin 
                            type={targetType} 
                            profileName={activeProfile?.name} 
                            charCount={charCount} 
                            editor={editor}
                        >
                            <EditorContent editor={editor} />
                        </EditorSkin>
                    )}
                    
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
