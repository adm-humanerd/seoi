import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import { ContentType, DigitalTwinProfile, GeneratedContent } from '../types.ts';
import { useSubscription } from '../contexts/SubscriptionContext.tsx';

interface ContentGeneratorProps {
  profile: DigitalTwinProfile | null;
  profiles?: DigitalTwinProfile[]; // Added for mapping IDs to names in history list
  onGenerate: (topic: string, type: ContentType) => Promise<void>;
  isGenerating: boolean;
  history: GeneratedContent[];
  onUpdateContent: (content: GeneratedContent) => void;
  onDeleteContent: (id: string) => void;
  viewMode?: 'widget' | 'full'; 
}

// SNS Platform Definition
type SnsPlatform = 'INSTAGRAM_CAPTION' | 'X_TWITTER' | 'THREADS' | 'FACEBOOK' | 'LINKEDIN';

const SNS_PLATFORMS: { id: SnsPlatform; label: string; limitDesc: string; icon: string }[] = [
  { id: 'INSTAGRAM_CAPTION', label: 'Instagram', limitDesc: '약 2,200자, 해시태그 포함', icon: '📸' },
  { id: 'X_TWITTER', label: 'X (Twitter)', limitDesc: '최대 280자, 핵심 요약', icon: '🐦' },
  { id: 'THREADS', label: 'Threads', limitDesc: '최대 500자, 스레드 형식', icon: '🧵' },
  { id: 'FACEBOOK', label: 'Facebook', limitDesc: '자유로운 길이, 친근한 톤', icon: '📘' },
  { id: 'LINKEDIN', label: 'LinkedIn', limitDesc: '전문적인 인사이트, 비즈니스 톤', icon: '💼' },
];

export const ContentGenerator: React.FC<ContentGeneratorProps> = ({ profile, profiles = [], onGenerate, isGenerating, history, onUpdateContent, onDeleteContent, viewMode = 'full' }) => {
  const { subscription } = useSubscription();
  const navigate = useNavigate();
  
  const [topic, setTopic] = useState('');
  const [selectedType, setSelectedType] = useState<ContentType>(ContentType.BLOG);
  const [selectedSnsPlatform, setSelectedSnsPlatform] = useState<SnsPlatform>('INSTAGRAM_CAPTION');
  
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [filterType, setFilterType] = useState<ContentType | 'ALL'>('ALL');
  const [draftExists, setDraftExists] = useState(false);
  const [draftSaved, setDraftSaved] = useState(false);
  const [editingContentId, setEditingContentId] = useState<string | null>(null);
  const [editedContent, setEditedContent] = useState('');
  const [itemToDelete, setItemToDelete] = useState<string | null>(null);
  const [viewingItem, setViewingItem] = useState<GeneratedContent | null>(null);

  const isWidget = viewMode === 'widget';
  const isExpired = subscription.status === 'EXPIRED';

  // Profile Map for Quick Lookup
  const profileMap = useMemo(() => {
    const map: Record<string, string> = {};
    profiles.forEach(p => {
       if (p.id) map[p.id] = p.name || 'Unknown';
    });
    return map;
  }, [profiles]);

  useEffect(() => {
    const savedDraft = localStorage.getItem('personaTwin_draft');
    if (savedDraft) {
      setDraftExists(true);
    }
  }, []);

  const handleSaveDraft = () => {
    if (!topic.trim()) return;
    const draftData = { topic, type: selectedType, timestamp: Date.now() };
    localStorage.setItem('personaTwin_draft', JSON.stringify(draftData));
    setDraftExists(true);
    setDraftSaved(true);
    setTimeout(() => setDraftSaved(false), 2000);
  };

  const handleLoadDraft = () => {
    const savedDraft = localStorage.getItem('personaTwin_draft');
    if (savedDraft) {
      try {
        const parsed = JSON.parse(savedDraft);
        setTopic(parsed.topic || '');
        if (parsed.type) setSelectedType(parsed.type);
      } catch (e) {
        console.error("Failed to load draft", e);
      }
    }
  };

  const handleSubmit = async () => {
    if (!topic.trim()) return;

    // Construct a richer prompt based on sub-selections
    let adjustedTopic = topic;
    
    if (selectedType === ContentType.SOCIAL_MEDIA_POST) {
      const platformInfo = SNS_PLATFORMS.find(p => p.id === selectedSnsPlatform);
      if (platformInfo) {
        adjustedTopic = `[Platform: ${platformInfo.label}, Constraints: ${platformInfo.limitDesc}]\nTopic: ${topic}`;
      }
    } else if (selectedType === ContentType.BLOG) {
       adjustedTopic = `[Format: Blog Post (Standard)]\nTopic: ${topic}`;
    }

    await onGenerate(adjustedTopic, selectedType);
    setTopic('');
    setFilterType('ALL');
  };

  const handleCopy = (content: string, id: string) => {
    navigator.clipboard.writeText(content);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleDeleteClick = (id: string) => {
    setItemToDelete(id);
  };

  const confirmDelete = () => {
    if (itemToDelete) {
      onDeleteContent(itemToDelete);
      setItemToDelete(null);
      if (viewingItem?.id === itemToDelete) {
        setViewingItem(null);
      }
    }
  };

  const cancelDelete = () => {
    setItemToDelete(null);
  };

  const handleEditClick = (item: GeneratedContent) => {
    setEditingContentId(item.id);
    setEditedContent(item.content);
    setViewingItem(null);
  };

  const handleSaveEdit = (item: GeneratedContent) => {
    if (!editedContent.trim()) return;
    onUpdateContent({ ...item, content: editedContent });
    setEditingContentId(null);
  };

  // Reorganized Type Options
  const typeGroups = [
    {
      groupName: '블로그 & 아티클',
      options: [
        { id: ContentType.BLOG, label: '블로그 포스트', icon: '📝' },
        { id: ContentType.PRESS_RELEASE, label: '보도자료', icon: '📰' },
      ]
    },
    {
      groupName: '소셜 미디어',
      options: [
        { id: ContentType.SOCIAL_MEDIA_POST, label: 'SNS 게시물', icon: '📱' },
      ]
    },
    {
      groupName: '비즈니스',
      options: [
        { id: ContentType.EMAIL, label: '이메일', icon: '📧' },
      ]
    },
    {
      groupName: '비디오 & 오디오',
      options: [
        { id: ContentType.YOUTUBE_SCRIPT, label: '유튜브 대본', icon: '🎬' },
        { id: ContentType.SHORT_FORM_SCRIPT, label: '숏폼 대본', icon: '🎵' },
        { id: ContentType.PODCAST_SCRIPT, label: '팟캐스트', icon: '🎙️' },
      ]
    }
  ];

  // Flattened for dropdown filter
  const allTypeOptions = typeGroups.flatMap(g => g.options);

  const displayedHistory = isWidget 
      ? history.slice(0, 3) 
      : (filterType === 'ALL' ? history : history.filter(item => item.contentType === filterType));
  
  return (
    <>
      <div className={`bg-white rounded-2xl shadow-sm border border-slate-200 h-full flex flex-col relative overflow-hidden ${isWidget ? 'p-0 border-0 shadow-none' : 'p-6'}`}>
        
        {isExpired && (
          <div className="absolute inset-0 z-50 bg-white/80 backdrop-blur-sm flex flex-col items-center justify-center text-center p-6 animate-[fadeIn_0.5s_ease-out]">
            <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mb-4 text-brand-red">
               <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
            </div>
            <h3 className="text-2xl font-bold text-brand-black mb-2">무료 체험이 만료되었습니다</h3>
            <button 
              onClick={() => navigate('/pricing')}
              className="px-8 py-3 bg-brand-black text-white font-bold rounded-full hover:bg-slate-800 transition-all shadow-lg hover:-translate-y-1 mt-4"
            >
              플랜 업그레이드하기
            </button>
          </div>
        )}

        {/* INPUT AREA */}
        <div className={`flex-shrink-0 ${isWidget ? '' : 'mb-8'}`}>
            <div id="tutorial-gen-input" className="bg-white rounded-2xl border border-slate-200 shadow-lg shadow-slate-200/50 relative overflow-hidden group focus-within:ring-2 focus-within:ring-brand-black focus-within:border-brand-black transition-all">
               
               {/* Header - Persona & Actions */}
               <div className="px-5 py-3 bg-brand-black text-white flex items-center justify-between">
                  <div className="flex items-center gap-2">
                     <span className="text-[10px] font-bold opacity-60 uppercase tracking-widest">Active Persona</span>
                     {profile ? (
                       <span className="text-xs font-bold flex items-center gap-2 bg-white/10 px-3 py-1 rounded-full border border-white/10">
                         <div className="w-1.5 h-1.5 rounded-full bg-brand-sage animate-pulse shadow-[0_0_8px_rgba(151,160,124,1)]"></div>
                         {profile.name}
                       </span>
                     ) : (
                       <span className="text-xs font-bold text-white/40">선택 안됨</span>
                     )}
                  </div>
                  <div className="flex gap-3">
                    <button 
                       onClick={handleSaveDraft}
                       className="text-[10px] font-bold text-white/60 hover:text-white transition-colors"
                       disabled={isGenerating || isExpired || !topic}
                    >
                       {draftSaved ? '저장됨' : '임시 저장'}
                    </button>
                    {draftExists && !topic && (
                        <button onClick={handleLoadDraft} className="text-[10px] font-bold text-brand-sage hover:underline">
                           불러오기
                        </button>
                     )}
                  </div>
               </div>
               
               {/* Type Selector - Horizontal Scroll with Hidden Scrollbar */}
               <div className="border-b border-slate-100 bg-slate-50/50">
                 <div className="px-4 py-3 flex overflow-x-auto scrollbar-hide gap-4 items-center">
                    {typeGroups.map((group, gIdx) => (
                      <div key={gIdx} className="flex items-center gap-2 flex-shrink-0 border-r border-slate-200 pr-4 last:border-0 last:pr-0">
                         {group.options.map((type) => (
                            <button
                              key={type.id}
                              onClick={() => setSelectedType(type.id)}
                              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap border select-none ${
                                selectedType === type.id 
                                   ? 'bg-brand-black text-white border-brand-black shadow-md' 
                                   : 'bg-white text-slate-500 border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                              }`}
                            >
                              <span className={selectedType === type.id ? 'grayscale-0' : 'grayscale opacity-70'}>{type.icon}</span>
                              <span>{type.label}</span>
                            </button>
                         ))}
                      </div>
                    ))}
                 </div>

                 {/* Sub-Selection Area (Conditional) */}
                 <div className="px-4 pb-3 animate-[fadeIn_0.3s_ease-out]">
                    
                    {/* BLOG: Long Form Promo */}
                    {selectedType === ContentType.BLOG && (
                       <div className="flex items-center justify-between bg-brand-sage/10 border border-brand-sage/20 rounded-lg p-3">
                          <div className="flex items-center gap-2">
                             <div className="w-8 h-8 rounded-full bg-brand-sage text-white flex items-center justify-center font-bold">✍️</div>
                             <div className="text-xs">
                                <span className="font-bold text-brand-black block">호흡이 긴 글을 작성하시나요?</span>
                                <span className="text-slate-600">단계별로 완성하는 [긴 글 쓰기] 도구를 추천합니다.</span>
                             </div>
                          </div>
                          <Link to="/app/long-form" className="text-xs font-bold bg-white border border-brand-sage text-brand-sage px-3 py-1.5 rounded-lg hover:bg-brand-sage hover:text-white transition-colors shadow-sm">
                             이동하기 &rarr;
                          </Link>
                       </div>
                    )}

                    {/* SNS: Platform Selector */}
                    {selectedType === ContentType.SOCIAL_MEDIA_POST && (
                       <div className="space-y-2">
                          <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider ml-1">Platform</div>
                          <div className="flex flex-wrap gap-2">
                             {SNS_PLATFORMS.map((platform) => (
                                <button
                                   key={platform.id}
                                   onClick={() => setSelectedSnsPlatform(platform.id)}
                                   className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition-all border ${
                                      selectedSnsPlatform === platform.id
                                         ? 'bg-blue-50 text-blue-600 border-blue-200 ring-1 ring-blue-200'
                                         : 'bg-white text-slate-500 border-slate-200 hover:bg-slate-50'
                                   }`}
                                >
                                   <span>{platform.icon}</span>
                                   <span>{platform.label}</span>
                                </button>
                             ))}
                          </div>
                          {/* Selected Platform Constraints */}
                          <div className="text-[10px] text-slate-400 pl-1">
                             <span className="font-bold text-blue-500">ℹ️ {SNS_PLATFORMS.find(p => p.id === selectedSnsPlatform)?.label}:</span>{' '}
                             {SNS_PLATFORMS.find(p => p.id === selectedSnsPlatform)?.limitDesc}
                          </div>
                       </div>
                    )}
                 </div>
               </div>

               {/* Text Area */}
               <div className="p-4">
                 <textarea
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    placeholder={
                       selectedType === ContentType.BLOG ? "작성하고 싶은 블로그 주제나 핵심 내용을 입력하세요..." :
                       selectedType === ContentType.SOCIAL_MEDIA_POST ? "게시물에 담고 싶은 핵심 메시지나 상황을 입력하세요..." :
                       "무엇을 쓰고 싶으신가요? 주제나 핵심 내용을 입력하세요..."
                    }
                    className="w-full h-28 bg-transparent border-0 focus:ring-0 resize-none text-base placeholder:text-slate-300 leading-relaxed font-medium text-slate-700"
                    disabled={isGenerating || isExpired}
                 />
                 
                 <div className="flex justify-end mt-2 pt-3 border-t border-slate-50">
                    <button
                      id="tutorial-gen-submit"
                      onClick={handleSubmit}
                      disabled={isGenerating || isExpired || !topic}
                      className="px-6 py-2.5 bg-brand-black text-white text-sm font-bold rounded-xl hover:bg-slate-800 disabled:opacity-50 transition-all flex items-center gap-2 shadow-xl shadow-brand-black/10 hover:-translate-y-0.5 active:scale-95"
                    >
                      {isGenerating ? (
                        <>
                          <span className="animate-spin h-4 w-4 border-2 border-white/30 border-t-white rounded-full"></span>
                          생성 중...
                        </>
                      ) : (
                        <>
                           <span>콘텐츠 생성하기</span>
                           <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14"/><path d="M12 5l7 7-7 7"/></svg>
                        </>
                      )}
                    </button>
                 </div>
               </div>
            </div>
        </div>

        {/* HISTORY LIST */}
        <div className="flex-1 overflow-y-auto mt-4 pr-1 custom-scrollbar">
            {!isWidget && (
               <div className="flex items-center justify-between mb-4 border-b border-slate-100 pb-3">
                  <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
                     <span className="w-1.5 h-1.5 rounded-full bg-slate-300"></span>
                     최근 생성 기록
                  </h3>
                  <select
                    value={filterType}
                    onChange={(e) => setFilterType(e.target.value as ContentType | 'ALL')}
                    className="text-xs px-3 py-1.5 border border-slate-200 rounded-lg bg-white text-slate-600 focus:outline-none focus:border-brand-black transition-colors cursor-pointer"
                  >
                    <option value="ALL">모든 형식</option>
                    {allTypeOptions.map((type) => (
                        <option key={type.id} value={type.id}>{type.label}</option>
                    ))}
                  </select>
               </div>
            )}
            
            {displayedHistory.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-40 text-slate-400 border-2 border-dashed border-slate-100 rounded-xl bg-slate-50/50">
                 <p className="text-sm font-medium">아직 생성된 콘텐츠가 없습니다.</p>
                 <p className="text-xs opacity-60 mt-1">위에서 주제를 입력하고 생성을 시작하세요.</p>
              </div>
            ) : (
              <div className="space-y-4 pb-10">
                 {displayedHistory.map((item, index) => {
                    const isNewItem = index === 0 && isGenerating && !item.content; // Detecting the streaming placeholder
                    const isStreaming = index === 0 && isGenerating;

                    return (
                    <div key={item.id} className={`bg-white border border-slate-200 rounded-xl p-5 shadow-sm hover:shadow-md hover:border-brand-black/20 transition-all group ${isStreaming ? 'ring-2 ring-brand-sage/50 border-brand-sage' : ''}`}>
                       <div className="flex justify-between items-start mb-3">
                          <div className="flex items-center gap-2 flex-wrap">
                             <span className="text-[10px] font-bold px-2 py-0.5 bg-slate-100 text-slate-600 rounded border border-slate-200 uppercase tracking-wide">{item.contentType}</span>
                             
                             {/* Profile Badge in History List (Added for visibility) */}
                             {item.profileId && (
                                <span className="text-[10px] font-bold bg-indigo-50 text-indigo-600 border border-indigo-100 px-2 py-0.5 rounded flex items-center gap-1 max-w-[120px] truncate">
                                   <span className="w-1.5 h-1.5 rounded-full bg-indigo-400"></span>
                                   {profileMap[item.profileId] || 'Unknown'}
                                </span>
                             )}

                             <span className="text-[10px] text-slate-400">{new Date(item.createdAt).toLocaleDateString()}</span>
                             {isStreaming && (
                                <span className="flex items-center gap-1 text-[10px] text-brand-sage font-bold bg-brand-sage/10 px-2 py-0.5 rounded-full animate-pulse">
                                   <span className="w-1.5 h-1.5 rounded-full bg-brand-sage"></span>
                                   Generating...
                                </span>
                             )}
                          </div>
                          {!isStreaming && (
                              <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                 <button onClick={() => handleCopy(item.content, item.id)} className="p-1.5 text-slate-400 hover:text-brand-sage hover:bg-slate-50 rounded" title="복사">
                                    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
                                 </button>
                                 <button onClick={() => handleDeleteClick(item.id)} className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded" title="삭제">
                                    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                                 </button>
                              </div>
                          )}
                       </div>
                       
                       <h4 className="font-bold text-sm text-brand-black mb-3 line-clamp-1">{item.originalTopic.replace(/\[Platform:.*?\]\n?/, '')}</h4>
                       
                       {editingContentId === item.id ? (
                         <div className="mt-2 animate-[fadeIn_0.2s_ease-out]">
                           <textarea 
                             value={editedContent}
                             onChange={(e) => setEditedContent(e.target.value)}
                             className="w-full h-40 p-3 border border-brand-sage rounded-lg text-xs bg-white focus:ring-1 focus:ring-brand-sage outline-none resize-y"
                           />
                           <div className="flex justify-end gap-2 mt-2">
                              <button onClick={() => setEditingContentId(null)} className="px-3 py-1.5 text-xs font-bold text-slate-500 bg-white border border-slate-200 rounded-lg hover:bg-slate-50">취소</button>
                              <button onClick={() => handleSaveEdit(item)} className="px-3 py-1.5 text-xs font-bold text-white bg-brand-black rounded-lg hover:bg-slate-800">저장</button>
                           </div>
                         </div>
                       ) : (
                         <div className="relative cursor-pointer group/content" onClick={() => !isStreaming && setViewingItem(item)}>
                            <div className="prose prose-sm max-w-none text-slate-500 line-clamp-3 text-xs leading-relaxed group-hover/content:text-slate-700 transition-colors">
                               {isNewItem ? (
                                  <div className="flex gap-1 items-center h-6">
                                     <span className="w-1.5 h-1.5 bg-brand-sage rounded-full animate-bounce"></span>
                                     <span className="w-1.5 h-1.5 bg-brand-sage rounded-full animate-bounce delay-75"></span>
                                     <span className="w-1.5 h-1.5 bg-brand-sage rounded-full animate-bounce delay-150"></span>
                                  </div>
                               ) : (
                                  <ReactMarkdown>{item.content}</ReactMarkdown>
                               )}
                            </div>
                            {!isStreaming && (
                                <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover/content:opacity-100 transition-opacity bg-white/40 backdrop-blur-[1px]">
                                <span className="text-xs font-bold bg-brand-black text-white px-3 py-1.5 rounded-full shadow-lg transform translate-y-2 group-hover/content:translate-y-0 transition-transform">전체 보기</span>
                                </div>
                            )}
                         </div>
                       )}

                       {copiedId === item.id && (
                          <div className="mt-2 text-[10px] text-brand-sage font-bold flex items-center gap-1 animate-[fadeIn_0.2s_ease-out]">
                             <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><polyline points="20 6 9 17 4 12"/></svg>
                             복사됨!
                          </div>
                       )}
                    </div>
                 )})}
              </div>
            )}
        </div>
      </div>

      {/* View Modal */}
      {viewingItem && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-brand-black/60 backdrop-blur-sm transition-opacity" onClick={() => setViewingItem(null)}></div>
          <div className="relative bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-2xl w-full flex flex-col max-h-[85vh] animate-[slideIn_0.2s_ease-out]">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between shrink-0 bg-slate-50/50 rounded-t-2xl">
               <div>
                  <div className="flex items-center gap-2 mb-1">
                     <span className="text-[10px] font-bold text-brand-black bg-white border border-slate-200 px-2 py-0.5 rounded uppercase tracking-wide">
                        {viewingItem.contentType}
                     </span>
                     {viewingItem.profileId && (
                        <span className="text-[10px] font-bold text-indigo-600 bg-indigo-50 border border-indigo-100 px-2 py-0.5 rounded flex items-center gap-1">
                           <span className="w-1.5 h-1.5 rounded-full bg-indigo-400"></span>
                           {profileMap[viewingItem.profileId] || 'Unknown'}
                        </span>
                     )}
                     <span className="text-xs text-slate-400">
                        {new Date(viewingItem.createdAt).toLocaleDateString()}
                     </span>
                  </div>
                  <h3 className="text-lg font-bold text-brand-black line-clamp-1">{viewingItem.originalTopic.replace(/\[Platform:.*?\]\n?/, '')}</h3>
               </div>
               <div className="flex gap-2">
                  <button onClick={() => handleEditClick(viewingItem)} className="p-2 text-slate-400 hover:text-brand-black hover:bg-slate-100 rounded-full transition-colors" title="수정">
                     <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                  </button>
                  <button onClick={() => setViewingItem(null)} className="p-2 text-slate-400 hover:text-brand-red hover:bg-red-50 rounded-full transition-colors">
                     <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                  </button>
               </div>
            </div>
            
            <div className="p-8 overflow-y-auto flex-1 bg-white">
               <div className="prose prose-slate max-w-none prose-headings:font-bold prose-a:text-brand-sage">
                  <ReactMarkdown>{viewingItem.content}</ReactMarkdown>
               </div>
            </div>
            
            <div className="px-6 py-4 border-t border-slate-100 bg-slate-50 rounded-b-2xl flex justify-between items-center shrink-0">
               <div className="text-xs text-slate-400 font-medium">
                  {viewingItem.content.length} characters
               </div>
               <div className="flex gap-2">
                  <button 
                     onClick={() => handleCopy(viewingItem.content, viewingItem.id)} 
                     className="px-4 py-2.5 bg-white border border-slate-300 text-slate-700 text-sm font-bold rounded-xl hover:bg-slate-50 flex items-center gap-2 shadow-sm"
                  >
                     {copiedId === viewingItem.id ? (
                        <><svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="20 6 9 17 4 12"/></svg> 복사됨</>
                     ) : (
                        <><svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg> 텍스트 복사</>
                     )}
                  </button>
               </div>
            </div>
          </div>
        </div>
      )}
      
      {/* Delete Confirmation */}
      {itemToDelete && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-brand-black/40 backdrop-blur-sm transition-opacity" onClick={cancelDelete}></div>
          <div className="relative bg-white rounded-xl shadow-xl border border-slate-200 max-w-sm w-full p-6 animate-[fadeIn_0.2s_ease-out]">
            <h3 className="text-lg font-bold text-brand-black mb-2">콘텐츠 삭제</h3>
            <p className="text-sm text-slate-600 mb-6">정말로 삭제하시겠습니까? 이 작업은 되돌릴 수 없습니다.</p>
            <div className="flex justify-end gap-3">
              <button onClick={cancelDelete} className="px-4 py-2 bg-slate-100 text-slate-600 rounded-lg text-sm font-bold hover:bg-slate-200 transition-colors">취소</button>
              <button onClick={confirmDelete} className="px-4 py-2 bg-brand-red text-white rounded-lg text-sm font-bold hover:bg-red-600 shadow-lg shadow-red-200 transition-colors">삭제</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};