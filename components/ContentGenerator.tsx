import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import { ContentType, DigitalTwinProfile, GeneratedContent } from '../types.ts';
import { useSubscription } from '../contexts/SubscriptionContext.tsx';

interface ContentGeneratorProps {
  profile: DigitalTwinProfile | null;
  onGenerate: (topic: string, type: ContentType) => Promise<void>;
  isGenerating: boolean;
  history: GeneratedContent[];
  onUpdateContent: (content: GeneratedContent) => void;
  onDeleteContent: (id: string) => void;
  viewMode?: 'widget' | 'full'; // Added viewMode
}

const CHAR_LIMITS: Partial<Record<ContentType, number>> = {
  [ContentType.INSTAGRAM]: 2200,
  [ContentType.LINKEDIN]: 3000,
  [ContentType.SOCIAL_MEDIA_POST]: 280,
};

export const ContentGenerator: React.FC<ContentGeneratorProps> = ({ profile, onGenerate, isGenerating, history, onUpdateContent, onDeleteContent, viewMode = 'full' }) => {
  const { subscription, canGenerate } = useSubscription();
  const navigate = useNavigate();
  
  const [topic, setTopic] = useState('');
  const [selectedType, setSelectedType] = useState<ContentType>(ContentType.BLOG);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [sharedId, setSharedId] = useState<string | null>(null);
  const [sharingId, setSharingId] = useState<string | null>(null);
  
  const [filterType, setFilterType] = useState<ContentType | 'ALL'>('ALL');
  const [draftExists, setDraftExists] = useState(false);
  const [draftSaved, setDraftSaved] = useState(false);

  const [editingContentId, setEditingContentId] = useState<string | null>(null);
  const [editedContent, setEditedContent] = useState('');

  // Delete Modal State
  const [itemToDelete, setItemToDelete] = useState<string | null>(null);

  const isWidget = viewMode === 'widget';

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
    await onGenerate(topic, selectedType);
    setTopic('');
    setFilterType('ALL');
  };

  const handleCopy = (content: string, id: string) => {
    navigator.clipboard.writeText(content);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleShare = async (item: GeneratedContent) => {
    setSharingId(item.id);

    // Simulate a shortener service call
    await new Promise(resolve => setTimeout(resolve, 600));
    const shareUrl = `https://seo-i.app/s/${item.id.slice(-8)}`;
    
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Content: ${item.originalTopic}`,
          text: item.content.substring(0, 300) + (item.content.length > 300 ? '...' : ''),
          url: shareUrl,
        });
      } catch (err) { 
        // User cancelled or share failed
      }
    } else {
      // Fallback to copying the link
      try {
        await navigator.clipboard.writeText(shareUrl);
        setSharedId(item.id);
        setTimeout(() => setSharedId(null), 2000);
      } catch (e) {
        console.error("Failed to copy link");
      }
    }
    setSharingId(null);
  };

  const handleDeleteClick = (id: string) => {
    setItemToDelete(id);
  };

  const confirmDelete = () => {
    if (itemToDelete) {
      onDeleteContent(itemToDelete);
      setItemToDelete(null);
    }
  };

  const cancelDelete = () => {
    setItemToDelete(null);
  };

  const handleExportPdf = (item: GeneratedContent) => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;
    printWindow.document.write(`
      <html>
        <head>
          <title>${item.originalTopic}</title>
          <style>
            body { font-family: sans-serif; padding: 40px; color: #333; line-height: 1.6; }
            h1 { color: #313A41; border-bottom: 2px solid #97A07C; padding-bottom: 10px; }
            .content { white-space: pre-wrap; font-size: 14px; }
          </style>
        </head>
        <body>
          <h1>${item.originalTopic}</h1>
          <div class="content">${item.content}</div>
          <script>setTimeout(() => window.print(), 500);</script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  const handleEditClick = (item: GeneratedContent) => {
    setEditingContentId(item.id);
    setEditedContent(item.content);
  };

  const handleSaveEdit = (item: GeneratedContent) => {
    if (!editedContent.trim()) return;
    onUpdateContent({ ...item, content: editedContent });
    setEditingContentId(null);
  };

  const typeOptions = [
    { id: ContentType.BLOG, label: '블로그', icon: '📝' },
    { id: ContentType.INSTAGRAM, label: '인스타그램', icon: '📸' },
    { id: ContentType.LINKEDIN, label: '링크드인', icon: '💼' },
    { id: ContentType.SOCIAL_MEDIA_POST, label: 'SNS 게시물', icon: '📱' },
    { id: ContentType.PRESS_RELEASE, label: '보도자료', icon: '📰' },
    { id: ContentType.YOUTUBE_SCRIPT, label: '유튜브', icon: '🎬' },
    { id: ContentType.PODCAST_SCRIPT, label: '팟캐스트', icon: '🎙️' },
    { id: ContentType.EMAIL, label: '메일', icon: '📧' },
  ];

  // In Widget mode, just show top 3 recent items, ignore filter
  const displayedHistory = isWidget 
      ? history.slice(0, 3) 
      : (filterType === 'ALL' ? history : history.filter(item => item.contentType === filterType));
  
  const limit = CHAR_LIMITS[selectedType];
  const isApproaching = limit ? topic.length >= limit * 0.9 : false;
  const isExceeded = limit ? topic.length > limit : false;

  // Usage Limit Logic
  const isUnlimited = subscription.tier === 'TEAM' || subscription.tier === 'ADMIN';
  const remainingGenerations = Math.max(0, subscription.usageLimit - subscription.usageCount);
  const isLimitReached = remainingGenerations === 0 && !isUnlimited;
  
  // Show warning when low (<=2) and not unlimited
  const showUsageWarning = !isUnlimited && remainingGenerations <= 2;
  const usageRatio = Math.min(100, (subscription.usageCount / subscription.usageLimit) * 100);

  const handleActionClick = () => {
    if (isLimitReached) {
      navigate('/pricing');
    } else {
      handleSubmit();
    }
  };

  const itemToDeleteObj = itemToDelete ? history.find(item => item.id === itemToDelete) : null;

  return (
    <>
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 h-full flex flex-col relative overflow-hidden">
        <div className="flex justify-between items-center mb-6">
           <h2 className="text-xl font-bold text-brand-black flex items-center gap-2">
             <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-brand-red"><path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L12 3Z"/></svg>
             Content Generator
           </h2>
           {isWidget && history.length > 0 && (
             <Link to="/app/history" className="text-xs font-bold text-slate-400 hover:text-brand-black flex items-center gap-1">
               View All
               <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>
             </Link>
           )}
        </div>

        {!profile && (
          <div className="absolute inset-0 z-30 bg-white/90 backdrop-blur-sm flex flex-col items-center justify-center text-center p-8">
            <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mb-4">
              <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-slate-400"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
            </div>
            <h3 className="text-xl font-bold text-brand-black mb-2">스타일 분석 필요</h3>
            <p className="text-slate-500 mb-6 max-w-sm">
              콘텐츠를 생성하려면 먼저 왼쪽의 [Style DNA] 패널에서 스타일 분석을 완료해야 합니다.
            </p>
          </div>
        )}

        <div className="space-y-6 mb-8">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">콘텐츠 형식</label>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              {typeOptions.map((opt) => (
                <button
                  key={opt.id}
                  onClick={() => setSelectedType(opt.id)}
                  disabled={isGenerating}
                  className={`flex items-center gap-2 p-3 rounded-lg border text-sm font-medium transition-all ${
                    selectedType === opt.id
                      ? 'border-brand-black bg-brand-black text-white'
                      : 'border-slate-200 hover:border-brand-sage text-slate-600 hover:bg-brand-light'
                  }`}
                >
                  <span>{opt.icon}</span>
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex justify-between items-end mb-2">
              <label className="block text-sm font-medium text-slate-700">주제</label>
              <div className="flex items-center gap-3">
                {draftExists && (
                  <button onClick={handleLoadDraft} className="text-xs font-medium text-slate-500 hover:text-brand-black transition-colors">
                    불러오기
                  </button>
                )}
                <button 
                  onClick={handleSaveDraft}
                  disabled={!topic.trim()}
                  className={`text-xs font-medium transition-colors ${draftSaved ? 'text-brand-sage' : 'text-slate-500 hover:text-brand-black disabled:opacity-50'}`}
                >
                  {draftSaved ? '저장됨' : '임시 저장'}
                </button>
              </div>
            </div>
            
            <div className="relative">
              <textarea
                id="tutorial-gen-input"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="작성할 주제를 입력하세요..."
                className={`w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-1 h-24 resize-none shadow-sm text-slate-800 disabled:bg-slate-100 transition-colors ${
                  isExceeded 
                    ? 'border-brand-red focus:ring-brand-red' 
                    : isApproaching 
                      ? 'border-orange-400 focus:ring-orange-400'
                      : 'border-slate-300 focus:ring-brand-black focus:border-brand-black'
                }`}
                disabled={isGenerating}
              />
              
              <span className={`absolute bottom-3 left-3 text-xs font-medium bg-white/90 px-2 py-0.5 rounded pointer-events-none transition-colors ${
                isExceeded ? 'text-brand-red font-bold' : isApproaching ? 'text-orange-600 font-bold' : 'text-slate-400'
              }`}>
                {topic.length} {limit ? `/ ${limit}` : ''}
              </span>
              
              {/* Usage Warning Indicator */}
              {showUsageWarning && (
                <div className={`absolute bottom-3 right-[115px] flex items-center gap-2 text-[10px] font-bold px-2 py-1 rounded bg-white/90 shadow-sm border ${remainingGenerations === 0 ? 'text-brand-red border-red-100' : 'text-orange-500 border-orange-100'}`}>
                   {remainingGenerations === 0 ? (
                     <span>한도 초과</span>
                   ) : (
                     <span>{remainingGenerations}회 남음</span>
                   )}
                   <div className="w-10 h-1.5 bg-slate-100 rounded-full overflow-hidden border border-slate-200">
                      <div className={`h-full ${remainingGenerations === 0 ? 'bg-brand-red' : 'bg-orange-400'}`} style={{ width: `${usageRatio}%` }}></div>
                   </div>
                </div>
              )}

              <button
                id="tutorial-gen-submit"
                onClick={handleActionClick}
                disabled={isGenerating || (!topic.trim() && !isLimitReached)}
                className={`absolute bottom-3 right-3 px-4 py-2 bg-brand-black text-white rounded-md text-sm font-medium hover:bg-slate-800 disabled:opacity-50 transition-colors shadow-md flex items-center gap-2 ${remainingGenerations === 0 && !isUnlimited ? 'bg-brand-red hover:bg-red-700' : ''}`}
              >
                {isGenerating ? (
                  <>
                    <svg className="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    <span>생성 중...</span>
                  </>
                ) : (remainingGenerations === 0 && !isUnlimited ? '업그레이드' : '작성하기')}
              </button>
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-hidden flex flex-col">
          <div className="flex justify-between items-center mb-3">
            <h3 className="text-sm font-semibold text-brand-black uppercase tracking-wider">
               {isWidget ? '최근 생성' : '히스토리'}
            </h3>
            {!isWidget && history.length > 0 && (
              <select
                value={filterType}
                onChange={(e) => setFilterType(e.target.value as ContentType | 'ALL')}
                className="text-xs border border-slate-200 rounded-md pl-2 pr-6 py-1 bg-white text-slate-600 focus:outline-none focus:ring-1 focus:ring-brand-black cursor-pointer"
              >
                <option value="ALL">전체</option>
                {typeOptions.map(opt => <option key={opt.id} value={opt.id}>{opt.label}</option>)}
              </select>
            )}
          </div>
          
          <div className="flex-1 overflow-y-auto space-y-4 pr-2">
            {history.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-48 text-slate-400">
                <p>생성된 콘텐츠가 없습니다.</p>
              </div>
            ) : displayedHistory.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-32 text-slate-400 border-2 border-dashed border-slate-100 rounded-lg">
                <p className="text-sm">결과 없음</p>
              </div>
            ) : (
              displayedHistory.map((item, index) => (
                <div 
                  key={item.id} 
                  className={`bg-white rounded-xl border overflow-hidden shadow-sm animate-slide-in transition-all duration-300 ${editingContentId === item.id ? 'border-brand-black ring-1 ring-brand-black' : 'border-slate-200'}`}
                >
                  <div className="bg-slate-50 px-4 py-3 border-b border-slate-100 flex justify-between items-center">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-brand-black bg-white border border-slate-200 px-2 py-0.5 rounded uppercase">{item.contentType}</span>
                      <span className="text-xs text-slate-400">
                        {new Date(item.createdAt).toLocaleDateString()}
                      </span>
                      {isGenerating && index === 0 && (
                        <span className="flex h-2 w-2 relative">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-brand-sage opacity-75"></span>
                          <span className="relative inline-flex rounded-full h-2 w-2 bg-brand-sage"></span>
                        </span>
                      )}
                    </div>
                    
                    <div className="flex items-center gap-1">
                      {editingContentId === item.id ? (
                        <>
                          <button onClick={() => handleSaveEdit(item)} className="text-xs px-2 py-1 bg-brand-black text-white rounded">저장</button>
                          <button onClick={() => setEditingContentId(null)} className="text-xs px-2 py-1 bg-white border rounded">취소</button>
                        </>
                      ) : (
                        <>
                          <button onClick={() => handleEditClick(item)} className="p-1.5 text-slate-500 hover:text-brand-black hover:bg-slate-100 rounded" title="편집">
                            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                          </button>
                          <button onClick={() => handleCopy(item.content, item.id)} className={`p-1.5 rounded ${copiedId === item.id ? 'text-brand-sage' : 'text-slate-500 hover:text-brand-black hover:bg-slate-100'}`} title="복사">
                            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
                          </button>
                          <button 
                            onClick={() => handleShare(item)} 
                            disabled={!!sharingId}
                            className={`p-1.5 rounded transition-colors ${sharedId === item.id ? 'text-brand-sage bg-brand-sage/10' : 'text-slate-500 hover:text-brand-black hover:bg-slate-100'}`}
                            title="공유"
                          >
                            {sharingId === item.id ? (
                                <svg className="animate-spin h-3.5 w-3.5 text-brand-black" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                </svg>
                            ) : sharedId === item.id ? (
                                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                            ) : (
                                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>
                            )}
                          </button>
                          <button onClick={() => handleExportPdf(item)} className="p-1.5 text-slate-500 hover:text-brand-black hover:bg-slate-100 rounded" title="PDF 저장">
                            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                          </button>
                          <button onClick={() => handleDeleteClick(item.id)} className="p-1.5 text-slate-400 hover:text-brand-red hover:bg-red-50 rounded" title="삭제">
                            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="p-5">
                    <p className="text-xs font-semibold text-slate-400 mb-2 uppercase">TOPIC: {item.originalTopic}</p>
                    {editingContentId === item.id ? (
                      <textarea value={editedContent} onChange={(e) => setEditedContent(e.target.value)} className="w-full h-64 p-3 border rounded text-sm resize-y focus:outline-none focus:ring-1 focus:ring-brand-sage" />
                    ) : (
                      <div className="prose prose-sm max-w-none text-brand-black leading-relaxed">
                        <ReactMarkdown>
                          {item.content}
                        </ReactMarkdown>
                        {isGenerating && index === 0 && (
                          <span className="inline-block w-2 h-4 bg-brand-sage ml-1 animate-pulse align-middle"></span>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Custom Modal for Delete Confirmation */}
      {itemToDelete && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-brand-black/40 backdrop-blur-sm transition-opacity" onClick={cancelDelete}></div>
          <div className="relative bg-white rounded-lg shadow-xl border border-slate-200 max-w-md w-full p-6 animate-[slideIn_0.2s_ease-out]">
            <div className="flex items-start gap-4 mb-4">
              <div className="p-3 bg-red-100 rounded-full flex-shrink-0">
                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-brand-red"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
              </div>
              <div>
                <h3 className="text-lg font-bold text-brand-black">콘텐츠 삭제</h3>
                <p className="text-sm text-slate-600 mt-1">
                  {itemToDeleteObj ? (
                    <>
                      '<span className="font-bold text-brand-black">{itemToDeleteObj.originalTopic}</span>' 콘텐츠를 정말 삭제하시겠습니까?
                    </>
                  ) : (
                    "정말로 이 콘텐츠를 삭제하시겠습니까?"
                  )}
                  <br/>삭제된 데이터는 복구할 수 없습니다.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-3">
              <button 
                onClick={cancelDelete}
                className="px-4 py-2 bg-white text-slate-700 border border-slate-300 rounded-md text-sm font-medium hover:bg-slate-50 transition-colors"
              >
                취소
              </button>
              <button 
                onClick={confirmDelete}
                className="px-4 py-2 bg-brand-red text-white rounded-md text-sm font-medium hover:bg-red-700 transition-colors shadow-sm"
              >
                삭제하기
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};