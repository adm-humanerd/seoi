import React, { useState, useMemo } from 'react';
import ReactMarkdown from 'react-markdown';
import { GeneratedContent, ContentType, DigitalTwinProfile } from '../types.ts';

interface HistoryPageProps {
  history: GeneratedContent[];
  profiles?: DigitalTwinProfile[];
  onUpdateContent: (content: GeneratedContent) => void;
  onDeleteContent: (id: string) => void;
}

export const HistoryPage: React.FC<HistoryPageProps> = ({ history, profiles = [], onUpdateContent, onDeleteContent }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<ContentType | 'ALL'>('ALL');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  
  // Modal View State
  const [viewingItem, setViewingItem] = useState<GeneratedContent | null>(null);

  // Profile Map for Quick Lookup
  const profileMap = useMemo(() => {
    const map: Record<string, string> = {};
    profiles.forEach(p => {
       if (p.id) map[p.id] = p.name || 'Unknown';
    });
    return map;
  }, [profiles]);

  // Filter Logic
  const filteredHistory = history.filter(item => {
    const matchesType = filterType === 'ALL' || item.contentType === filterType;
    const matchesSearch = item.originalTopic.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          item.content.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesType && matchesSearch;
  });

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleEditClick = (item: GeneratedContent) => {
    setEditingId(item.id);
    setEditContent(item.content);
    setViewingItem(null); // Close modal if open
  };

  const handleSaveEdit = (item: GeneratedContent) => {
    onUpdateContent({ ...item, content: editContent });
    setEditingId(null);
  };

  const handleDeleteClick = (id: string) => {
    if (confirm("정말로 이 콘텐츠를 삭제하시겠습니까?")) {
      onDeleteContent(id);
      if (viewingItem?.id === id) setViewingItem(null);
    }
  };

  const typeOptions = [
    { id: ContentType.BLOG, label: '블로그' },
    { id: ContentType.INSTAGRAM, label: '인스타그램' },
    { id: ContentType.LINKEDIN, label: '링크드인' },
    { id: ContentType.SOCIAL_MEDIA_POST, label: 'SNS' },
    { id: ContentType.PRESS_RELEASE, label: '보도자료' },
    { id: ContentType.YOUTUBE_SCRIPT, label: '유튜브' },
    { id: ContentType.PODCAST_SCRIPT, label: '팟캐스트' },
    { id: ContentType.EMAIL, label: '메일' },
  ];

  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 h-full flex flex-col">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4">
        <div>
          <h2 className="text-xl font-bold text-brand-black flex items-center gap-2">
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-brand-sage"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
            히스토리 (기록)
          </h2>
          <p className="text-sm text-slate-500 mt-1">지금까지 생성된 모든 콘텐츠를 관리합니다.</p>
        </div>

        <div className="flex flex-col sm:flex-row gap-2 w-full md:w-auto">
          <select 
            value={filterType} 
            onChange={(e) => setFilterType(e.target.value as ContentType | 'ALL')}
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-1 focus:ring-brand-black"
          >
            <option value="ALL">모든 형식</option>
            {typeOptions.map(opt => (
              <option key={opt.id} value={opt.id}>{opt.label}</option>
            ))}
          </select>
          <div className="relative">
            <input 
              type="text" 
              placeholder="검색어 입력..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 pr-4 py-2 border border-slate-300 rounded-lg text-sm w-full focus:outline-none focus:ring-1 focus:ring-brand-black"
            />
            <svg className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar">
        {history.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-slate-400">
             <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mb-4">
                <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"></path><polyline points="13 2 13 9 20 9"></polyline></svg>
             </div>
             <p>생성된 콘텐츠가 없습니다.</p>
          </div>
        ) : filteredHistory.length === 0 ? (
          <div className="flex items-center justify-center h-64 text-slate-500">
            검색 결과가 없습니다.
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4 pb-10">
            {filteredHistory.map((item) => (
              <div 
                key={item.id} 
                className={`bg-white rounded-xl border flex flex-col shadow-sm hover:shadow-md transition-shadow ${editingId === item.id ? 'border-brand-black ring-1 ring-brand-black col-span-1 lg:col-span-2' : 'border-slate-200'}`}
              >
                <div className="px-4 py-3 bg-slate-50 border-b border-slate-100 flex justify-between items-center rounded-t-xl">
                  <div className="flex items-center gap-2 min-w-0">
                    {/* Content Type Badge */}
                    <span className="text-[10px] font-bold text-brand-black bg-white border border-slate-200 px-2 py-0.5 rounded uppercase tracking-wide flex-shrink-0">
                      {item.contentType}
                    </span>
                    
                    {/* Profile Badge (Enhanced Visibility) */}
                    {item.profileId && (
                      <span className="text-[10px] font-bold text-indigo-600 bg-indigo-50 border border-indigo-100 px-2 py-0.5 rounded flex items-center gap-1 truncate max-w-[120px]">
                        <span className="w-1.5 h-1.5 rounded-full bg-indigo-400"></span>
                        {profileMap[item.profileId] || 'Unknown'}
                      </span>
                    )}

                    <span className="text-xs text-slate-400 flex-shrink-0">
                      {new Date(item.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  
                  <div className="flex items-center gap-1">
                    {editingId === item.id ? (
                      <>
                        <button onClick={() => handleSaveEdit(item)} className="text-xs px-3 py-1 bg-brand-black text-white rounded font-bold hover:bg-slate-800">저장</button>
                        <button onClick={() => setEditingId(null)} className="text-xs px-3 py-1 bg-white border border-slate-300 rounded font-medium hover:bg-slate-50">취소</button>
                      </>
                    ) : (
                      <>
                        <button onClick={() => handleEditClick(item)} className="p-1.5 text-slate-500 hover:text-brand-black hover:bg-slate-200 rounded transition-colors" title="수정">
                          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                        </button>
                        <button onClick={() => handleCopy(item.content, item.id)} className={`p-1.5 rounded transition-colors ${copiedId === item.id ? 'text-brand-sage bg-brand-sage/10' : 'text-slate-500 hover:text-brand-black hover:bg-slate-200'}`} title="복사">
                          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
                        </button>
                        <button onClick={() => handleDeleteClick(item.id)} className="p-1.5 text-slate-400 hover:text-brand-red hover:bg-red-50 rounded transition-colors" title="삭제">
                          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                        </button>
                      </>
                    )}
                  </div>
                </div>

                <div className="p-4 flex-1 flex flex-col">
                  <div className="mb-3">
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">주제</p>
                    <h3 className="font-bold text-brand-black line-clamp-2 leading-snug">{item.originalTopic}</h3>
                  </div>
                  
                  {editingId === item.id ? (
                    <textarea 
                      value={editContent} 
                      onChange={(e) => setEditContent(e.target.value)} 
                      className="w-full h-64 p-3 border rounded-md text-sm resize-y focus:outline-none focus:ring-1 focus:ring-brand-sage font-mono bg-slate-50" 
                    />
                  ) : (
                    <div 
                      className="relative cursor-pointer group/content flex-1" 
                      onClick={() => setViewingItem(item)}
                    >
                        <div className="prose prose-sm max-w-none text-slate-600 leading-relaxed line-clamp-[10] group-hover/content:text-slate-800 transition-colors">
                           <ReactMarkdown>{item.content}</ReactMarkdown>
                        </div>
                        <div className="absolute bottom-0 left-0 w-full h-8 bg-gradient-to-t from-white to-transparent pointer-events-none group-hover/content:from-brand-light/20"></div>
                        <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover/content:opacity-100 transition-opacity bg-white/30 backdrop-blur-[1px]">
                           <span className="text-xs font-bold bg-brand-black text-white px-3 py-1.5 rounded-full shadow-lg">전체 보기</span>
                        </div>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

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
                     {copiedId === viewingItem.id ? '복사됨!' : '텍스트 복사'}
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
    </div>
  );
};