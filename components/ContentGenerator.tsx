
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
  const { subscription, canGenerate, upgradeToPlan } = useSubscription();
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

  // View Modal State
  const [viewingItem, setViewingItem] = useState<GeneratedContent | null>(null);

  const isWidget = viewMode === 'widget';
  const isExpired = subscription.status === 'EXPIRED';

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
      // If deleting the item currently being viewed, close the modal
      if (viewingItem?.id === itemToDelete) {
        setViewingItem(null);
      }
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
            .meta { color: #888; font-size: 12px; margin-bottom: 30px; }
          </style>
        </head>
        <body>
          <h1>${item.originalTopic}</h1>
          <div class="meta">Type: ${item.contentType} | Generated: ${new Date(item.createdAt).toLocaleString()} | Length: ${item.content.length} chars</div>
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
    // Close view modal if open
    setViewingItem(null);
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
  
  // Usage Limit Logic
  const isUnlimited = subscription.tier === 'ADMIN' || subscription.tier === 'TEAM';
  const usagePercentage = isUnlimited ? 0 : Math.min(100, (subscription.usageCount / (subscription.usageLimit || 1)) * 100);

  return (
    <>
      <div className={`bg-white rounded-xl shadow-sm border border-slate-200 h-full flex flex-col relative overflow-hidden ${isWidget ? 'p-0 border-0 shadow-none' : 'p-6'}`}>
        
        {/* Expired Overlay */}
        {isExpired && (
          <div className="absolute inset-0 z-50 bg-white/80 backdrop-blur-sm flex flex-col items-center justify-center text-center p-6 animate-[fadeIn_0.5s_ease-out]">
            <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mb-4 text-brand-red">
               <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
            </div>
            <h3 className="text-2xl font-bold text-brand-black mb-2">무료 체험이 만료되었습니다</h3>
            <p className="text-slate-600 mb-6 max-w-sm">
              14일간의 무료 체험이 종료되었습니다.<br/>
              계속해서 SEO-i의 강력한 기능을 사용하시려면<br/>
              유료 플랜으로 업그레이드해주세요.
            </p>
            <button 
              onClick={() => navigate('/pricing')}
              className="px-8 py-3 bg-brand-black text-white font-bold rounded-full hover:bg-slate-800 transition-all shadow-lg hover:-translate-y-1"
            >
              플랜 업그레이드하기
            </button>
          </div>
        )}

        {/* Header - Hidden in Widget Mode if needed, but keeping for consistency */}
        {!isWidget && (
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-xl font-bold text-brand-black flex items-center gap-2">
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-brand-sage"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
                AI Content Generator
              </h2>
              <p className="text-sm text-slate-500 mt-1">
                디지털 트윈 프로필을 기반으로 맞춤형 콘텐츠를 생성합니다.
              </p>
            </div>
          </div>
        )}

        <div className="flex flex-col h-full overflow-hidden">
          {/* Input Area */}
          <div className={`flex-shrink-0 ${isWidget ? '' : 'mb-8'}`}>
            <div id="tutorial-gen-input" className="bg-brand-light/30 rounded-xl p-4 border border-slate-200">
               <div className="flex items-center gap-2 mb-3 overflow-x-auto pb-2 no-scrollbar">
                  {typeOptions.map((type) => (
                    <button
                      key={type.id}
                      onClick={() => setSelectedType(type.id)}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition-all whitespace-nowrap ${selectedType === type.id ? 'bg-brand-black text-white shadow-md' : 'bg-white text-slate-500 border border-slate-200 hover:border-brand-black'}`}
                    >
                      <span>{type.icon}</span>
                      <span>{type.label}</span>
                    </button>
                  ))}
               </div>

               <div className="relative">
                 <textarea
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    placeholder="무엇을 쓰고 싶으신가요? (예: 2024년 마케팅 트렌드에 대한 인사이트)"
                    className="w-full h-24 p-4 rounded-lg border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-brand-sage resize-none text-sm shadow-inner"
                    disabled={isGenerating || isExpired}
                 />
                 {draftExists && !topic && (
                    <button 
                      onClick={handleLoadDraft}
                      className="absolute right-3 bottom-3 text-xs text-brand-sage hover:underline bg-white/80 px-2 py-1 rounded"
                    >
                      임시저장 불러오기
                    </button>
                 )}
               </div>

               <div className="flex justify-between items-center mt-3">
                  <div className="text-xs text-slate-400 font-medium">
                     {profile ? (
                       <span className="text-brand-sage flex items-center gap-1 font-bold">
                         <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/></svg>
                         적용된 페르소나: {profile.name}
                       </span>
                     ) : (
                       <span className="text-slate-400">스타일 분석 전 (기본 모드)</span>
                     )}
                  </div>
                  <div className="flex gap-2">
                    <button 
                       onClick={handleSaveDraft}
                       className="px-3 py-1.5 text-xs font-bold text-slate-500 hover:bg-slate-100 rounded transition-colors"
                       disabled={isGenerating || isExpired || !topic}
                    >
                       {draftSaved ? '저장됨!' : '임시저장'}
                    </button>
                    <button
                      id="tutorial-gen-submit"
                      onClick={handleSubmit}
                      disabled={isGenerating || isExpired || !topic}
                      className="px-4 py-1.5 bg-brand-black text-white text-xs font-bold rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-all flex items-center gap-2 shadow-lg shadow-brand-sage/20"
                    >
                      {isGenerating ? (
                        <>
                          <svg className="animate-spin h-3 w-3 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                          생성 중...
                        </>
                      ) : (
                        <>
                           <span>작성하기</span>
                           <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>
                        </>
                      )}
                    </button>
                  </div>
               </div>
            </div>
          </div>

          {/* Recent Generation / Output Area */}
          <div className="flex-1 overflow-y-auto mt-6 pr-2">
            {!isWidget && (
               <div className="flex items-center justify-between mb-4 border-b border-slate-100 pb-2">
                  <h3 className="font-bold text-slate-700">Recent Generated</h3>
                  <div className="flex gap-2">
                     <select
                        value={filterType}
                        onChange={(e) => setFilterType(e.target.value as ContentType | 'ALL')}
                        className="text-xs px-2 py-1.5 border border-slate-200 rounded-md bg-white text-slate-600 focus:outline-none focus:ring-1 focus:ring-brand-black cursor-pointer"
                     >
                        <option value="ALL">All Types</option>
                        {typeOptions.map((type) => (
                           <option key={type.id} value={type.id}>
                              {type.label}
                           </option>
                        ))}
                     </select>
                  </div>
               </div>
            )}
            
            {displayedHistory.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-40 text-slate-400 border-2 border-dashed border-slate-100 rounded-xl">
                 <p className="text-sm">생성된 콘텐츠가 여기에 표시됩니다.</p>
              </div>
            ) : (
              <div className="space-y-6 pb-10">
                 {displayedHistory.map((item) => (
                    <div key={item.id} className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm hover:shadow-md transition-shadow group">
                       <div className="flex justify-between items-start mb-3">
                          <div className="flex items-center gap-2">
                             <span className="text-[10px] font-bold px-2 py-0.5 bg-brand-light text-brand-black rounded uppercase">{item.contentType}</span>
                             <span className="text-xs text-slate-400">{new Date(item.createdAt).toLocaleDateString()} {new Date(item.createdAt).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
                          </div>
                          <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                             <button onClick={() => handleCopy(item.content, item.id)} className="p-1.5 text-slate-400 hover:text-brand-sage rounded hover:bg-brand-sage/10 transition-colors" title="복사">
                                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
                             </button>
                             <button onClick={() => handleShare(item)} className="p-1.5 text-slate-400 hover:text-brand-black rounded hover:bg-slate-100 transition-colors" title="공유">
                                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>
                             </button>
                             <button onClick={() => handleExportPdf(item)} className="p-1.5 text-slate-400 hover:text-brand-black rounded hover:bg-slate-100 transition-colors" title="PDF 저장">
                                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="12" y1="18" x2="12" y2="12"/><line x1="9" y1="15" x2="15" y2="15"/></svg>
                             </button>
                             <button onClick={() => handleEditClick(item)} className="p-1.5 text-slate-400 hover:text-brand-black rounded hover:bg-slate-100 transition-colors" title="수정">
                                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                             </button>
                             <button onClick={() => handleDeleteClick(item.id)} className="p-1.5 text-slate-400 hover:text-red-500 rounded hover:bg-red-50 transition-colors" title="삭제">
                                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                             </button>
                          </div>
                       </div>
                       
                       <h4 className="font-bold text-brand-black mb-2 line-clamp-1">{item.originalTopic}</h4>
                       
                       {editingContentId === item.id ? (
                         <div className="mt-2 animate-[fadeIn_0.2s_ease-out]">
                           <textarea 
                             value={editedContent}
                             onChange={(e) => setEditedContent(e.target.value)}
                             className="w-full h-40 p-2 border rounded text-sm bg-slate-50 focus:ring-1 focus:ring-brand-sage outline-none resize-y"
                           />
                           <div className="flex justify-end gap-2 mt-2">
                              <button onClick={() => setEditingContentId(null)} className="px-3 py-1 text-xs font-bold text-slate-500 bg-white border border-slate-300 rounded hover:bg-slate-50">취소</button>
                              <button onClick={() => handleSaveEdit(item)} className="px-3 py-1 text-xs font-bold text-white bg-brand-black rounded hover:bg-slate-800">저장</button>
                           </div>
                         </div>
                       ) : (
                         <div className="relative cursor-pointer group/content" onClick={() => setViewingItem(item)}>
                            <div className="prose prose-sm max-w-none text-slate-600 line-clamp-4 leading-relaxed text-sm group-hover/content:text-slate-800 transition-colors">
                               <ReactMarkdown>{item.content}</ReactMarkdown>
                            </div>
                            <div className="absolute bottom-0 left-0 w-full h-8 bg-gradient-to-t from-white to-transparent pointer-events-none group-hover/content:from-brand-light/20"></div>
                            <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover/content:opacity-100 transition-opacity bg-white/30 backdrop-blur-[1px]">
                               <span className="text-xs font-bold bg-brand-black text-white px-3 py-1.5 rounded-full shadow-lg">전체 보기</span>
                            </div>
                         </div>
                       )}

                       {copiedId === item.id && (
                          <div className="mt-2 text-[10px] text-brand-sage font-bold flex items-center gap-1 animate-[fadeIn_0.2s_ease-out]">
                             <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                             클립보드에 복사되었습니다.
                          </div>
                       )}
                       {sharedId === item.id && (
                          <div className="mt-2 text-[10px] text-brand-black font-bold flex items-center gap-1 animate-[fadeIn_0.2s_ease-out]">
                             <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                             링크가 복사되었습니다.
                          </div>
                       )}
                    </div>
                 ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {itemToDelete && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-brand-black/40 backdrop-blur-sm transition-opacity" onClick={cancelDelete}></div>
          <div className="relative bg-white rounded-lg shadow-xl border border-slate-200 max-w-sm w-full p-6 animate-[slideIn_0.2s_ease-out]">
            <h3 className="text-lg font-bold text-brand-black mb-2">콘텐츠 삭제</h3>
            <p className="text-sm text-slate-600 mb-6">
              정말로 이 콘텐츠를 삭제하시겠습니까?<br/>
              삭제된 내용은 복구할 수 없습니다.
            </p>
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

      {/* View Details Modal */}
      {viewingItem && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-brand-black/60 backdrop-blur-sm transition-opacity" onClick={() => setViewingItem(null)}></div>
          <div className="relative bg-white rounded-xl shadow-2xl border border-slate-200 max-w-2xl w-full flex flex-col max-h-[85vh] animate-[slideIn_0.2s_ease-out]">
            
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between shrink-0">
               <div>
                  <div className="flex items-center gap-2 mb-1">
                     <span className="text-[10px] font-bold text-brand-black bg-slate-100 px-2 py-0.5 rounded uppercase tracking-wide">
                        {viewingItem.contentType}
                     </span>
                     <span className="text-xs text-slate-400">
                        {new Date(viewingItem.createdAt).toLocaleDateString()}
                     </span>
                  </div>
                  <h3 className="text-lg font-bold text-brand-black line-clamp-1">{viewingItem.originalTopic}</h3>
               </div>
               <div className="flex gap-2">
                  <button onClick={() => handleEditClick(viewingItem)} className="p-2 text-slate-400 hover:text-brand-black hover:bg-slate-100 rounded-full transition-colors" title="수정">
                     <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                  </button>
                  <button onClick={() => setViewingItem(null)} className="p-2 text-slate-400 hover:text-brand-red hover:bg-red-50 rounded-full transition-colors">
                     <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                  </button>
               </div>
            </div>
            
            {/* Modal Body */}
            <div className="p-6 overflow-y-auto flex-1">
               <div className="prose prose-slate max-w-none">
                  <ReactMarkdown>{viewingItem.content}</ReactMarkdown>
               </div>
            </div>
            
            {/* Modal Footer */}
            <div className="px-6 py-4 border-t border-slate-100 bg-slate-50 rounded-b-xl flex justify-between items-center shrink-0">
               <div className="text-xs text-slate-400">
                  {viewingItem.content.length} characters
               </div>
               <div className="flex gap-2">
                  <button 
                     onClick={() => handleCopy(viewingItem.content, viewingItem.id)} 
                     className="px-4 py-2 bg-white border border-slate-300 text-slate-700 text-sm font-bold rounded-lg hover:bg-slate-50 flex items-center gap-2"
                  >
                     <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
                     {copiedId === viewingItem.id ? '복사됨!' : '내용 복사'}
                  </button>
                  <button 
                     onClick={() => setViewingItem(null)}
                     className="px-4 py-2 bg-brand-black text-white text-sm font-bold rounded-lg hover:bg-slate-800"
                  >
                     닫기
                  </button>
               </div>
            </div>

          </div>
        </div>
      )}
    </>
  );
};
