
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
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
  viewMode?: 'widget' | 'full'; 
}

export const ContentGenerator: React.FC<ContentGeneratorProps> = ({ profile, onGenerate, isGenerating, history, onUpdateContent, onDeleteContent, viewMode = 'full' }) => {
  const { subscription } = useSubscription();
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
  const [itemToDelete, setItemToDelete] = useState<string | null>(null);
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
    await new Promise(resolve => setTimeout(resolve, 600));
    const shareUrl = `https://seo-i.app/s/${item.id.slice(-8)}`;
    
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Content: ${item.originalTopic}`,
          text: item.content.substring(0, 300) + (item.content.length > 300 ? '...' : ''),
          url: shareUrl,
        });
      } catch (err) {}
    } else {
      try {
        await navigator.clipboard.writeText(shareUrl);
        setSharedId(item.id);
        setTimeout(() => setSharedId(null), 2000);
      } catch (e) {}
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
          <div class="meta">Type: ${item.contentType} | Generated: ${new Date(item.createdAt).toLocaleString()}</div>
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

  const displayedHistory = isWidget 
      ? history.slice(0, 3) 
      : (filterType === 'ALL' ? history : history.filter(item => item.contentType === filterType));
  
  const isUnlimited = subscription.tier === 'ADMIN' || subscription.tier === 'TEAM';
  
  return (
    <>
      <div className={`bg-white rounded-xl shadow-sm border border-slate-200 h-full flex flex-col relative overflow-hidden ${isWidget ? 'p-0 border-0 shadow-none' : 'p-6'}`}>
        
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

        {/* Input Area */}
        <div className={`flex-shrink-0 ${isWidget ? '' : 'mb-8'}`}>
            <div id="tutorial-gen-input" className="bg-white rounded-xl border border-slate-200 shadow-sm relative overflow-hidden group focus-within:ring-2 focus-within:ring-brand-black focus-within:border-brand-black transition-all">
               
               {/* Context Header - The Stage */}
               <div className="px-4 py-2 bg-brand-black text-white flex items-center justify-between">
                  <div className="flex items-center gap-2">
                     <span className="text-[10px] font-bold opacity-60 uppercase tracking-widest">Writing as</span>
                     {profile ? (
                       <span className="text-xs font-bold flex items-center gap-1.5 bg-white/10 px-2 py-0.5 rounded-full">
                         <div className="w-1.5 h-1.5 rounded-full bg-brand-sage animate-pulse"></div>
                         {profile.name}
                       </span>
                     ) : (
                       <span className="text-xs font-bold text-white/40">No Persona</span>
                     )}
                  </div>
                  <div className="flex gap-2">
                    <button 
                       onClick={handleSaveDraft}
                       className="text-[10px] font-bold text-white/60 hover:text-white transition-colors"
                       disabled={isGenerating || isExpired || !topic}
                    >
                       {draftSaved ? 'SAVED' : 'SAVE DRAFT'}
                    </button>
                    {draftExists && !topic && (
                        <button onClick={handleLoadDraft} className="text-[10px] font-bold text-brand-sage hover:underline">
                           LOAD
                        </button>
                     )}
                  </div>
               </div>
               
               {/* Type Selector - Pinned Top */}
               <div className="px-3 pt-3 flex items-center gap-2 overflow-x-auto pb-2 no-scrollbar border-b border-slate-50">
                  {typeOptions.map((type) => (
                    <button
                      key={type.id}
                      onClick={() => setSelectedType(type.id)}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition-all whitespace-nowrap border ${selectedType === type.id ? 'bg-brand-sage/10 text-brand-sage border-brand-sage' : 'bg-white text-slate-500 border-slate-200 hover:border-slate-300'}`}
                    >
                      <span className={selectedType === type.id ? 'grayscale-0' : 'grayscale opacity-50'}>{type.icon}</span>
                      <span>{type.label}</span>
                    </button>
                  ))}
               </div>

               <div className="p-4">
                 <textarea
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    placeholder="무엇을 쓰고 싶으신가요? 주제나 핵심 내용을 입력하세요..."
                    className="w-full h-24 bg-transparent border-0 focus:ring-0 resize-none text-base placeholder:text-slate-300 leading-relaxed font-medium"
                    disabled={isGenerating || isExpired}
                 />
                 
                 <div className="flex justify-end mt-2 pt-2 border-t border-slate-50">
                    <button
                      id="tutorial-gen-submit"
                      onClick={handleSubmit}
                      disabled={isGenerating || isExpired || !topic}
                      className="px-6 py-2 bg-brand-black text-white text-sm font-bold rounded-full hover:bg-slate-800 disabled:opacity-50 transition-all flex items-center gap-2 shadow-lg shadow-brand-black/10 hover:-translate-y-0.5"
                    >
                      {isGenerating ? (
                        <>
                          <span className="animate-spin h-3 w-3 border-2 border-white/30 border-t-white rounded-full"></span>
                          Generating...
                        </>
                      ) : (
                        <>
                           <span>Generate</span>
                           <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14"/><path d="M12 5l7 7-7 7"/></svg>
                        </>
                      )}
                    </button>
                 </div>
               </div>
            </div>
        </div>

        {/* History List */}
        <div className="flex-1 overflow-y-auto mt-2 pr-2">
            {!isWidget && (
               <div className="flex items-center justify-between mb-4 border-b border-slate-100 pb-2">
                  <h3 className="font-bold text-slate-700 text-sm">Recent Activity</h3>
                  <select
                    value={filterType}
                    onChange={(e) => setFilterType(e.target.value as ContentType | 'ALL')}
                    className="text-xs px-2 py-1 border border-slate-200 rounded bg-white text-slate-600 focus:outline-none"
                  >
                    <option value="ALL">All Types</option>
                    {typeOptions.map((type) => (
                        <option key={type.id} value={type.id}>{type.label}</option>
                    ))}
                  </select>
               </div>
            )}
            
            {displayedHistory.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-40 text-slate-400 border-2 border-dashed border-slate-100 rounded-xl">
                 <p className="text-sm">No content generated yet.</p>
              </div>
            ) : (
              <div className="space-y-4 pb-10">
                 {displayedHistory.map((item) => (
                    <div key={item.id} className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm hover:shadow-md transition-all group">
                       <div className="flex justify-between items-start mb-2">
                          <div className="flex items-center gap-2">
                             <span className="text-[10px] font-bold px-2 py-0.5 bg-slate-100 text-slate-600 rounded uppercase">{item.contentType}</span>
                             <span className="text-[10px] text-slate-400">{new Date(item.createdAt).toLocaleDateString()}</span>
                          </div>
                          <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                             <button onClick={() => handleCopy(item.content, item.id)} className="p-1 text-slate-400 hover:text-brand-sage" title="Copy">
                                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
                             </button>
                             <button onClick={() => handleDeleteClick(item.id)} className="p-1 text-slate-400 hover:text-red-500" title="Delete">
                                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                             </button>
                          </div>
                       </div>
                       
                       <h4 className="font-bold text-sm text-brand-black mb-2 line-clamp-1">{item.originalTopic}</h4>
                       
                       {editingContentId === item.id ? (
                         <div className="mt-2">
                           <textarea 
                             value={editedContent}
                             onChange={(e) => setEditedContent(e.target.value)}
                             className="w-full h-32 p-2 border rounded text-xs bg-slate-50 focus:ring-1 focus:ring-brand-sage outline-none resize-y"
                           />
                           <div className="flex justify-end gap-2 mt-2">
                              <button onClick={() => setEditingContentId(null)} className="px-2 py-1 text-xs font-bold text-slate-500 bg-white border border-slate-200 rounded hover:bg-slate-50">Cancel</button>
                              <button onClick={() => handleSaveEdit(item)} className="px-2 py-1 text-xs font-bold text-white bg-brand-black rounded hover:bg-slate-800">Save</button>
                           </div>
                         </div>
                       ) : (
                         <div className="relative cursor-pointer group/content" onClick={() => setViewingItem(item)}>
                            <div className="prose prose-sm max-w-none text-slate-500 line-clamp-3 text-xs group-hover/content:text-slate-700 transition-colors">
                               <ReactMarkdown>{item.content}</ReactMarkdown>
                            </div>
                            <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover/content:opacity-100 transition-opacity bg-white/50 backdrop-blur-[1px]">
                               <span className="text-[10px] font-bold bg-brand-black text-white px-2 py-1 rounded shadow-sm">View Full</span>
                            </div>
                         </div>
                       )}

                       {copiedId === item.id && (
                          <div className="mt-2 text-[10px] text-brand-sage font-bold flex items-center gap-1 animate-[fadeIn_0.2s_ease-out]">
                             Copied!
                          </div>
                       )}
                    </div>
                 ))}
              </div>
            )}
        </div>
      </div>

      {/* View Modal */}
      {viewingItem && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-brand-black/60 backdrop-blur-sm transition-opacity" onClick={() => setViewingItem(null)}></div>
          <div className="relative bg-white rounded-xl shadow-2xl border border-slate-200 max-w-2xl w-full flex flex-col max-h-[85vh] animate-[slideIn_0.2s_ease-out]">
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
                  <button onClick={() => handleEditClick(viewingItem)} className="p-2 text-slate-400 hover:text-brand-black hover:bg-slate-100 rounded-full transition-colors" title="Edit">
                     <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                  </button>
                  <button onClick={() => setViewingItem(null)} className="p-2 text-slate-400 hover:text-brand-red hover:bg-red-50 rounded-full transition-colors">
                     <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                  </button>
               </div>
            </div>
            
            <div className="p-6 overflow-y-auto flex-1">
               <div className="prose prose-slate max-w-none">
                  <ReactMarkdown>{viewingItem.content}</ReactMarkdown>
               </div>
            </div>
            
            <div className="px-6 py-4 border-t border-slate-100 bg-slate-50 rounded-b-xl flex justify-between items-center shrink-0">
               <div className="text-xs text-slate-400">
                  {viewingItem.content.length} characters
               </div>
               <div className="flex gap-2">
                  <button 
                     onClick={() => handleCopy(viewingItem.content, viewingItem.id)} 
                     className="px-4 py-2 bg-white border border-slate-300 text-slate-700 text-sm font-bold rounded-lg hover:bg-slate-50 flex items-center gap-2"
                  >
                     {copiedId === viewingItem.id ? 'Copied!' : 'Copy Text'}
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
          <div className="relative bg-white rounded-lg shadow-xl border border-slate-200 max-w-sm w-full p-6">
            <h3 className="text-lg font-bold text-brand-black mb-2">Delete Content?</h3>
            <p className="text-sm text-slate-600 mb-6">This action cannot be undone.</p>
            <div className="flex justify-end gap-3">
              <button onClick={cancelDelete} className="px-4 py-2 bg-white text-slate-700 border border-slate-300 rounded-md text-sm font-bold">Cancel</button>
              <button onClick={confirmDelete} className="px-4 py-2 bg-brand-red text-white rounded-md text-sm font-bold">Delete</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
