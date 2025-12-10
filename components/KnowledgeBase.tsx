
import React, { useState, useRef, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { SourceMaterial, SourceCategory, DigitalTwinProfile } from '../types.ts';
import { processUploadedFile } from '../services/geminiService.ts';
import { useNotification } from '../contexts/NotificationContext.tsx';
import { useSubscription } from '../contexts/SubscriptionContext.tsx';
import { fetchSourceItem } from '../services/databaseService.ts';

interface KnowledgeBaseProps {
  sources: SourceMaterial[];
  profiles?: DigitalTwinProfile[];
  onAddSource: (source: SourceMaterial) => void;
  onUpdateSource: (source: SourceMaterial) => void;
  onDeleteSources: (ids: string[]) => void;
  viewMode?: 'widget' | 'full'; 
  activeProfileId?: string | null; 
  isMobile?: boolean;
  showGuidance?: boolean; 
}

type InputTab = 'FILE' | 'TEXT';

export const KnowledgeBase: React.FC<KnowledgeBaseProps> = ({ 
  sources, 
  profiles = [],
  onAddSource, 
  onUpdateSource, 
  onDeleteSources, 
  viewMode = 'full',
  activeProfileId = null,
  isMobile = false,
  showGuidance = false
}) => {
  const { notify } = useNotification();
  const { subscription } = useSubscription();
  const [category, setCategory] = useState<SourceCategory>('STYLE');
  const [activeTab, setActiveTab] = useState<InputTab>('FILE');
  
  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  
  // Inputs
  const [textInput, setTextInput] = useState('');
  const [titleInput, setTitleInput] = useState('');
  
  // UI States
  const [processingStatus, setProcessingStatus] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isLoadingContent, setIsLoadingContent] = useState(false);
  
  // Mobile Modal State
  const [showMobileInput, setShowMobileInput] = useState(false);
  
  // Selection
  const [itemsToDelete, setItemsToDelete] = useState<string[] | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const isWidget = viewMode === 'widget';
  
  // Map Profile ID to Name for Global View
  const profileNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    profiles.forEach(p => {
       if (p.id) map[p.id] = p.name || 'Unknown';
    });
    return map;
  }, [profiles]);

  // Filter sources based on selected Category Tab AND Search
  const displaySources = useMemo(() => {
    let result = sources.filter(source => {
      // 1. Profile Filter
      if (activeProfileId) {
          if (source.metadata?.profileId !== activeProfileId) return false;
      }
      // 2. Category Filter (Important for Grid View)
      if (!isWidget && source.category !== category) return false;

      // 3. Search Filter
      const matchesSearch = !searchQuery || 
        source.title.toLowerCase().includes(searchQuery.toLowerCase());

      return matchesSearch;
    });

    if (isWidget && !searchQuery) {
        return result.slice(0, 3);
    }

    return result;
  }, [sources, searchQuery, activeProfileId, category, isWidget]);

  // Calculate Storage Usage
  const storageUsage = useMemo(() => {
    return sources.reduce((acc, source) => {
        if (source.metadata?.size && typeof source.metadata.size === 'number') {
            return acc + source.metadata.size;
        }
        return acc + (source.content ? new Blob([source.content]).size : 0);
    }, 0);
  }, [sources]);

  const storageLimit = subscription.storageLimit || 100 * 1024 * 1024;
  const usagePercentage = Math.min(100, (storageUsage / storageLimit) * 100);
  const isStorageFull = storageUsage >= storageLimit;

  const clearError = () => {
    setErrorMessage(null);
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setTitleInput('');
    setTextInput('');
    clearError();
    setActiveTab('FILE');
    if (isMobile) setShowMobileInput(false);
  };

  const handleEditClick = async (source: SourceMaterial) => {
    setIsLoadingContent(true);
    try {
       let fullContent = source.content;
       if (!fullContent) {
          const fetched = await fetchSourceItem(source.id);
          if (fetched) fullContent = fetched.content;
       }
       setEditingId(source.id);
       setTitleInput(source.title);
       setTextInput(fullContent);
       setCategory(source.category); // Switch tab to editing item's category
       setActiveTab('TEXT');
       clearError();
       if (isMobile) setShowMobileInput(true);
    } catch (e) {
       console.error(e);
       setErrorMessage("내용을 불러오는데 실패했습니다.");
    } finally {
       setIsLoadingContent(false);
    }
  };

  const handleDeleteClick = (id: string) => {
    setItemsToDelete([id]);
  };

  const confirmDelete = () => {
    if (itemsToDelete && itemsToDelete.length > 0) {
      onDeleteSources(itemsToDelete);
      if (editingId && itemsToDelete.includes(editingId)) {
        handleCancelEdit();
      }
      setItemsToDelete(null);
    }
  };

  const cancelDelete = () => {
    setItemsToDelete(null);
  };

  const checkStorageLimit = (newSize: number) => {
    if (storageUsage + newSize > storageLimit) {
      // Toss UX: "저장 용량이 부족합니다" 대신 구체적인 상황 설명
      setErrorMessage(`용량을 모두 사용했어요. (${(storageLimit / (1024*1024)).toFixed(0)}MB 제한)`);
      return false;
    }
    return true;
  };

  const handleSaveText = () => {
    if (!titleInput.trim()) { setErrorMessage("제목을 입력해주세요."); return; }
    if (!textInput.trim()) { setErrorMessage("내용을 입력해주세요."); return; }

    const contentSize = new Blob([textInput]).size;

    if (editingId) {
      const originalSource = sources.find(s => s.id === editingId);
      if (originalSource) {
        onUpdateSource({
          ...originalSource,
          title: titleInput,
          content: textInput,
          category: category,
          lastModified: Date.now(),
        });
      }
      setEditingId(null);
    } else {
      if (!checkStorageLimit(contentSize)) return;

      const newId = self.crypto.randomUUID ? self.crypto.randomUUID() : Date.now().toString();
      onAddSource({
        id: newId,
        title: titleInput,
        content: textInput,
        type: 'text',
        category: category,
        dateAdded: Date.now(),
        metadata: { profileId: activeProfileId, size: contentSize } 
      });
    }
    setTextInput('');
    setTitleInput('');
    clearError();
    if (isMobile) setShowMobileInput(false);
  };

  const processFiles = async (files: FileList | File[]) => {
    const fileArray = Array.from(files);
    if (fileArray.length === 0) return;

    if (isStorageFull) {
       setErrorMessage(`저장 공간이 꽉 찼어요. 기존 파일을 정리하거나 플랜을 업그레이드해주세요.`);
       return;
    }

    setErrorMessage(null);
    const failedFiles: string[] = [];
    
    const validFiles: File[] = [];
    const oversizedFiles: string[] = [];

    fileArray.forEach(file => {
      if (file.size <= 10 * 1024 * 1024) { 
        validFiles.push(file);
      } else {
        oversizedFiles.push(file.name);
      }
    });

    if (oversizedFiles.length > 0 && validFiles.length === 0) {
       setErrorMessage(`${oversizedFiles.length}개 파일이 너무 커요 (10MB 제한): ${oversizedFiles.join(', ')}`);
       if (fileInputRef.current) fileInputRef.current.value = '';
       return;
    }

    const CONCURRENCY = 3;
    let processedCount = 0;

    for (let i = 0; i < validFiles.length; i += CONCURRENCY) {
      const chunk = validFiles.slice(i, i + CONCURRENCY);
      setProcessingStatus(`파일을 분석하고 있어요 (${processedCount + 1}~${Math.min(processedCount + chunk.length, validFiles.length)}/${validFiles.length})...`);
      
      await Promise.all(chunk.map(async (file) => {
        try {
          const { title, content } = await processUploadedFile(file);
          const contentSize = new Blob([content]).size;
          
          if (!checkStorageLimit(contentSize)) {
             throw new Error("STORAGE_LIMIT_EXCEEDED");
          }

          const newId = self.crypto.randomUUID ? self.crypto.randomUUID() : Date.now().toString() + Math.random().toString(36).substring(2, 9);
          onAddSource({
            id: newId,
            title: title,
            content: content,
            type: 'file',
            category: category,
            dateAdded: Date.now(),
            metadata: { profileId: activeProfileId, size: contentSize }
          });
        } catch (error: any) {
             if (error.message === "STORAGE_LIMIT_EXCEEDED") {
                setErrorMessage("용량이 부족해 일부 파일은 저장하지 못했어요.");
             } else {
                failedFiles.push(file.name);
             }
        }
      }));
      processedCount += chunk.length;
    }

    setProcessingStatus(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    
    let msg = "";
    if (oversizedFiles.length > 0) msg += `너무 큰 파일(10MB↑): ${oversizedFiles.join(', ')}. `;
    if (failedFiles.length > 0) msg += `실패한 파일: ${failedFiles.join(', ')}`;
    
    if (msg) setErrorMessage(msg.trim());
    if (isMobile) setShowMobileInput(false);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    await processFiles(files);
  };

  const handleDragOver = (e: React.DragEvent) => { e.preventDefault(); setIsDragging(true); };
  const handleDragLeave = (e: React.DragEvent) => { e.preventDefault(); setIsDragging(false); };
  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault(); setIsDragging(false);
    if (activeTab === 'FILE') {
        const files = e.dataTransfer.files;
        if (files && files.length > 0) await processFiles(files);
    }
  };

  // Reusable Input Form Render Function
  const renderInputForm = () => (
    <div className={`space-y-4 ${showGuidance ? 'relative' : ''}`}>
        {showGuidance && (
           <div className="absolute -inset-2 rounded-xl border-2 border-brand-sage animate-ping opacity-20 pointer-events-none"></div>
        )}
        
        {/* Input Tabs */}
        <div className="flex bg-slate-50 p-1 rounded-lg">
          <button 
            onClick={() => setActiveTab('FILE')}
            className={`flex-1 py-2 text-xs font-bold rounded-md transition-all ${activeTab === 'FILE' ? 'bg-white text-brand-black shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}
          >
            파일 업로드
          </button>
          <button 
            onClick={() => setActiveTab('TEXT')}
            className={`flex-1 py-2 text-xs font-bold rounded-md transition-all ${activeTab === 'TEXT' ? 'bg-white text-brand-black shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}
          >
            텍스트 직접 입력
          </button>
        </div>

        {/* Tab Content */}
        <div className="min-h-[120px] relative">
          {isLoadingContent && (
             <div className="absolute inset-0 z-10 bg-white/80 flex items-center justify-center">
                <div className="w-6 h-6 border-2 border-brand-sage border-t-transparent rounded-full animate-spin"></div>
             </div>
          )}
          
          {/* 1. File Upload */}
          {activeTab === 'FILE' && (
            <div 
              className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-colors group relative h-full flex flex-col items-center justify-center overflow-hidden 
                ${isDragging ? 'bg-brand-sage/5 border-brand-sage' : 
                  isStorageFull ? 'border-red-200 bg-red-50 hover:bg-red-50 cursor-not-allowed' : 
                  'border-slate-200 hover:border-brand-sage/50 hover:bg-slate-50'}`}
              onClick={() => !isStorageFull && !processingStatus && fileInputRef.current?.click()}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
            >
                {/* Processing Overlay */}
                {processingStatus && (
                   <div className="absolute inset-0 bg-white/95 z-20 flex flex-col items-center justify-center animate-[fadeIn_0.2s_ease-out] rounded-xl cursor-default">
                      <div className="relative w-12 h-12 mb-3">
                         <svg className="animate-spin w-full h-full text-brand-sage" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none"></circle>
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                         </svg>
                      </div>
                      <p className="text-sm font-bold text-brand-black animate-pulse">{processingStatus}</p>
                      <p className="text-[10px] text-slate-400 mt-1">잠시만 기다려주세요...</p>
                   </div>
                )}

                <input ref={fileInputRef} type="file" multiple className="hidden" onChange={handleFileUpload} disabled={isStorageFull || !!processingStatus} />
                <div className="flex flex-col items-center justify-center gap-3 pointer-events-none">
                  <div className={`p-3 border rounded-full transition-colors shadow-sm ${isStorageFull ? 'bg-red-100 border-red-200 text-red-500' : 'bg-white border-slate-100 text-slate-400 group-hover:text-brand-sage group-hover:border-brand-sage/30'}`}>
                      {isStorageFull ? (
                        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/></svg>
                      ) : (
                        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
                      )}
                  </div>
                  <div className="text-center">
                    <p className={`text-sm font-bold transition-colors ${isStorageFull ? 'text-red-600' : 'text-slate-700 group-hover:text-brand-black'}`}>
                      {isStorageFull ? '저장 공간이 가득 찼어요' : (isMobile ? '터치하여 파일 선택' : '클릭 또는 파일 드래그')}
                    </p>
                    <p className={`text-[10px] mt-1 ${isStorageFull ? 'text-red-400' : 'text-slate-400'}`}>
                      {isStorageFull ? '더 많은 파일을 올리려면 플랜을 업그레이드하세요.' : 'PDF, Word, PPT, 이미지 등 (최대 10MB)'}
                    </p>
                  </div>
                </div>
            </div>
          )}

          {/* 2. Text Input */}
          {activeTab === 'TEXT' && (
             <div className="space-y-3 animate-[fadeIn_0.2s_ease-out]">
                <input 
                  type="text" 
                  placeholder="제목 (예: 내 블로그 글 모음)" 
                  value={titleInput} 
                  onChange={(e) => setTitleInput(e.target.value)} 
                  className="w-full px-4 py-3 border border-slate-200 rounded-xl text-sm font-medium outline-none focus:border-brand-black focus:ring-1 focus:ring-brand-black transition-colors" 
                  disabled={isStorageFull && !editingId}
                />
                <div className="relative">
                  <textarea 
                    placeholder="내용을 붙여넣거나 직접 작성하세요..." 
                    value={textInput} 
                    onChange={(e) => setTextInput(e.target.value)} 
                    className={`w-full px-4 py-3 border rounded-xl text-sm font-medium h-32 resize-none outline-none transition-colors custom-scrollbar ${isStorageFull && !editingId ? 'bg-slate-50 border-slate-200' : 'border-slate-200 focus:border-brand-black focus:ring-1 focus:ring-brand-black'}`}
                    disabled={isStorageFull && !editingId}
                  />
                  {isStorageFull && !editingId && (
                    <div className="absolute inset-0 flex items-center justify-center bg-white/50 backdrop-blur-[1px] rounded-xl">
                       <Link to="/pricing" className="text-xs font-bold text-red-500 bg-white border border-red-200 px-3 py-1.5 rounded-lg shadow-sm hover:bg-red-50">
                          용량이 부족해요! 업그레이드하기 →
                       </Link>
                    </div>
                  )}
                </div>
                <div className="flex justify-end gap-2">
                   {editingId && <button onClick={handleCancelEdit} className="px-4 py-2 text-xs text-slate-500 font-bold hover:text-brand-black">취소</button>}
                   <button 
                      onClick={handleSaveText} 
                      disabled={isStorageFull && !editingId}
                      className="px-5 py-2 bg-brand-black text-white text-xs font-bold rounded-lg hover:bg-slate-800 transition-colors disabled:opacity-50"
                   >
                      {editingId ? '수정 완료' : '저장하기'}
                   </button>
                </div>
             </div>
          )}
        </div>
    </div>
  );

  return (
    <>
      <div className={`bg-white rounded-2xl shadow-sm border border-slate-200 h-full flex flex-col transition-all ${isWidget ? 'border-0 shadow-none' : isMobile ? '' : 'p-6'} ${activeProfileId && !isMobile ? 'border-l-4 border-l-brand-sage' : ''}`}>
        
        {/* Header - Desktop Only or Widget */}
        {!isMobile && !isWidget && (
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-xl font-bold text-brand-black flex items-center gap-2">
                <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-brand-sage"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/></svg>
                {activeProfileId ? (
                   <span>{profileNameMap[activeProfileId] || 'Unknown'} 지식 베이스</span>
                ) : (
                   <span>전체 소스 관리</span>
                )}
              </h2>
              <div className="flex items-center gap-4 mt-2">
                 <p className="text-xs text-slate-500">
                    {activeProfileId 
                       ? `${profileNameMap[activeProfileId]}의 스타일과 지식을 학습시킬 데이터를 관리합니다.` 
                       : '모든 페르소나의 학습 데이터를 통합 관리합니다.'}
                 </p>
                 {/* Storage Bar */}
                 <div className="flex items-center gap-2 bg-slate-50 px-3 py-1.5 rounded-full border border-slate-100">
                    <div className="w-20 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                       <div 
                          className={`h-full rounded-full transition-all duration-500 ${usagePercentage > 90 ? 'bg-red-500' : 'bg-brand-sage'}`} 
                          style={{ width: `${usagePercentage}%` }}
                       ></div>
                    </div>
                    <span className={`text-[10px] font-bold ${usagePercentage > 90 ? 'text-red-500' : 'text-slate-500'}`}>
                       {(storageUsage / (1024*1024)).toFixed(1)}MB / {(storageLimit / (1024*1024)).toFixed(0)}MB
                    </span>
                 </div>
              </div>
            </div>
            {activeProfileId && (
               <div className="flex flex-col items-end">
                 <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Active Profile</span>
                 <span className="text-sm font-bold text-brand-black">{profileNameMap[activeProfileId] || 'Unknown'}</span>
               </div>
            )}
          </div>
        )}

        {isWidget && (
           <div className="bg-white border-b border-slate-100 px-5 py-4 flex justify-between items-center shrink-0">
             <div className="flex items-center gap-2">
               <span className="w-2 h-2 rounded-full bg-brand-sage"></span>
               <h3 className="font-bold text-sm text-slate-800">지식 베이스</h3>
             </div>
             <Link to="/app/sources" className="text-[11px] font-bold text-slate-400 hover:text-brand-black transition-colors bg-slate-50 px-2 py-1 rounded">전체 관리</Link>
           </div>
        )}

        <div className={`${isWidget ? 'p-5' : ''} flex-1 flex flex-col min-h-0`}>
          
          {/* Storage Full Banner */}
          {isStorageFull && !isWidget && (
            <div className="mb-6 p-4 bg-red-50 border border-red-100 rounded-xl flex flex-col sm:flex-row items-center justify-between gap-3 animate-[pulse_3s_infinite]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-red-100 rounded-full flex items-center justify-center text-red-500 shrink-0">
                  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
                </div>
                <div className="text-center sm:text-left">
                  <h4 className="text-sm font-bold text-red-800">저장 공간이 가득 찼어요!</h4>
                  <p className="text-xs text-red-600 mt-0.5">더 많은 지식을 학습시키려면 플랜을 업그레이드하세요.</p>
                </div>
              </div>
              <Link to="/pricing" className="px-5 py-2.5 bg-red-600 text-white text-xs font-bold rounded-lg hover:bg-red-700 shadow-sm transition-colors whitespace-nowrap">
                지금 업그레이드
              </Link>
            </div>
          )}

          {errorMessage && (
            <div className="mb-4 p-3 bg-red-50 text-red-600 text-xs font-medium rounded-lg border border-red-100 flex items-center justify-between animate-[shake_0.3s_ease-in-out]">
               <div className="flex items-center gap-2">
                 <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                 <span className="truncate max-w-[200px]">{errorMessage}</span>
               </div>
               <button onClick={clearError} className="opacity-50 hover:opacity-100">✕</button>
            </div>
          )}

          {/* Main Visual Tabs (Not in Widget) */}
          {!isWidget && (
             <div className="flex gap-4 mb-6">
                <button 
                   onClick={() => { setCategory('STYLE'); handleCancelEdit(); }}
                   className={`flex-1 py-4 px-6 rounded-2xl border-2 transition-all flex flex-col items-center gap-2 group ${category === 'STYLE' ? 'border-brand-sage bg-brand-sage/5' : 'border-slate-100 hover:border-slate-200 bg-white'}`}
                >
                   <div className={`w-10 h-10 rounded-full flex items-center justify-center text-xl transition-colors ${category === 'STYLE' ? 'bg-brand-sage text-white' : 'bg-slate-100 text-slate-400 group-hover:bg-slate-200'}`}>🎭</div>
                   <div className="text-center">
                      <div className={`text-sm font-bold ${category === 'STYLE' ? 'text-brand-sage' : 'text-slate-600'}`}>스타일 학습용 (Style)</div>
                      <div className="text-[10px] text-slate-400 mt-1">내 말투와 어조를 분석할 데이터</div>
                   </div>
                </button>
                <button 
                   onClick={() => { setCategory('KNOWLEDGE'); handleCancelEdit(); }}
                   className={`flex-1 py-4 px-6 rounded-2xl border-2 transition-all flex flex-col items-center gap-2 group ${category === 'KNOWLEDGE' ? 'border-blue-500 bg-blue-50/50' : 'border-slate-100 hover:border-slate-200 bg-white'}`}
                >
                   <div className={`w-10 h-10 rounded-full flex items-center justify-center text-xl transition-colors ${category === 'KNOWLEDGE' ? 'bg-blue-500 text-white' : 'bg-slate-100 text-slate-400 group-hover:bg-slate-200'}`}>🧠</div>
                   <div className="text-center">
                      <div className={`text-sm font-bold ${category === 'KNOWLEDGE' ? 'text-blue-600' : 'text-slate-600'}`}>지식 참조용 (Knowledge)</div>
                      <div className="text-[10px] text-slate-400 mt-1">글의 소재나 근거로 사용할 데이터</div>
                   </div>
                </button>
             </div>
          )}

          {/* INPUT AREA (Desktop Only - Mobile uses Modal) */}
          {!isMobile && (
            <div id="kb-input-section" className="mb-8">
               {renderInputForm()}
            </div>
          )}

          {/* SEARCH & LIST */}
          <div className="flex-1 flex flex-col min-h-0">
             <div className="mb-4 px-1 relative">
                <input 
                  type="text" 
                  placeholder="소스 검색..." 
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium focus:outline-none focus:bg-white focus:ring-1 focus:ring-brand-black transition-all"
                />
                <svg className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
             </div>

             <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar md:pb-0 relative">
                {isLoadingContent && editingId && (
                   <div className="absolute inset-0 bg-white/50 backdrop-blur-sm z-20 flex items-center justify-center rounded-xl">
                      <div className="w-8 h-8 border-4 border-brand-sage border-t-transparent rounded-full animate-spin"></div>
                   </div>
                )}
                
                {displaySources.length > 0 ? (
                  <div className={`grid gap-3 pb-2 ${isWidget ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3'}`}>
                      {displaySources.map((source) => (
                        <div 
                           key={source.id} 
                           className={`
                              relative p-4 rounded-xl border-2 transition-all group flex flex-col gap-3 min-h-[120px] bg-white
                              ${editingId === source.id ? 'border-brand-black shadow-md' : 'border-slate-100 hover:border-slate-300 hover:shadow-sm'}
                              ${source.category === 'STYLE' && !editingId ? 'hover:border-brand-sage/50' : ''}
                              ${source.category === 'KNOWLEDGE' && !editingId ? 'hover:border-blue-300' : ''}
                           `}
                        >
                            {/* Card Header */}
                            <div className="flex justify-between items-start">
                               <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold ${source.category === 'STYLE' ? 'bg-brand-sage/10 text-brand-sage' : 'bg-blue-50 text-blue-600'}`}>
                                  {source.type === 'file' && <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>}
                                  {source.type === 'url' && <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>}
                                  {source.type === 'text' && <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>}
                               </div>
                               
                               <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                  <button 
                                    onClick={() => handleEditClick(source)}
                                    className="p-1.5 text-slate-400 hover:text-brand-black hover:bg-slate-100 rounded-md transition-colors"
                                  >
                                    <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                                  </button>
                                  <button 
                                    onClick={() => handleDeleteClick(source.id)} 
                                    className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-md transition-colors"
                                  >
                                    <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                                  </button>
                               </div>
                            </div>

                            {/* Card Body */}
                            <div className="flex-1">
                               <h4 
                                 className="text-sm font-bold text-slate-700 line-clamp-2 leading-snug cursor-pointer hover:text-brand-black mb-1"
                                 onClick={() => handleEditClick(source)}
                               >
                                 {source.title}
                               </h4>
                               <div className="text-[10px] text-slate-400">
                                  {new Date(source.dateAdded).toLocaleDateString()}
                               </div>
                            </div>

                            {/* Card Footer: Badges */}
                            <div className="flex items-center gap-2 pt-2 border-t border-slate-50">
                               <span className={`text-[9px] px-1.5 py-0.5 rounded font-bold uppercase tracking-wide ${source.category === 'STYLE' ? 'bg-brand-sage/10 text-brand-sage' : 'bg-blue-50 text-blue-600'}`}>
                                  {source.category === 'STYLE' ? 'Style' : 'Know.'}
                               </span>
                               {source.metadata?.profileId && !activeProfileId && (
                                  <span className="text-[9px] font-bold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded flex items-center gap-1 truncate max-w-[100px]">
                                     <span className="w-1 h-1 rounded-full bg-slate-400"></span>
                                     {profileNameMap[source.metadata.profileId] || 'Unknown'}
                                  </span>
                               )}
                            </div>
                        </div>
                      ))}
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center py-20 text-slate-400 gap-4">
                      <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center">
                        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
                      </div>
                      <div className="text-center">
                         <p className="text-sm font-bold text-slate-600 mb-1">
                            {category === 'STYLE' ? '아직 학습한 문체가 없어요.' : '참고할 지식 소스가 없어요.'}
                         </p>
                         <p className="text-xs text-slate-400">
                            {category === 'STYLE' ? '평소에 쓰신 글을 추가하면 AI가 문체를 배울 수 있어요.' : '글감으로 사용할 자료(PDF, URL)를 추가해보세요.'}
                         </p>
                      </div>
                  </div>
                )}
             </div>
          </div>
        </div>
      </div>
      
      {/* Mobile FAB */}
      {isMobile && !showMobileInput && (
         <button 
            onClick={() => setShowMobileInput(true)}
            className={`fixed bottom-6 right-6 w-14 h-14 bg-brand-sage text-brand-black rounded-full shadow-xl flex items-center justify-center z-40 hover:scale-105 active:scale-95 transition-transform ${showGuidance ? 'animate-bounce' : ''}`}
         >
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
         </button>
      )}

      {/* Mobile Input Modal */}
      {showMobileInput && (
         <div className="fixed inset-0 z-[100] flex items-end justify-center sm:items-center p-4">
            <div className="absolute inset-0 bg-brand-black/60 backdrop-blur-sm transition-opacity" onClick={() => setShowMobileInput(false)}></div>
            <div className="relative bg-white rounded-t-2xl sm:rounded-2xl w-full max-w-lg shadow-2xl p-6 animate-[slideIn_0.3s_ease-out] mb-0 sm:mb-0">
               <div className="flex justify-between items-center mb-6">
                  <h3 className="text-lg font-bold text-brand-black flex items-center gap-2">
                     {editingId ? '소스 수정' : '새 소스 추가'}
                     <span className={`text-[10px] px-2 py-0.5 rounded font-bold uppercase ${category === 'STYLE' ? 'bg-brand-sage/10 text-brand-sage' : 'bg-blue-50 text-blue-600'}`}>
                        {category}
                     </span>
                  </h3>
                  <button onClick={() => setShowMobileInput(false)} className="p-2 text-slate-400 hover:text-brand-black">✕</button>
               </div>
               
               {/* Category Switcher in Modal */}
               {!editingId && (
                  <div className="flex gap-2 mb-4">
                     <button onClick={() => setCategory('STYLE')} className={`flex-1 py-2 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-2 ${category === 'STYLE' ? 'bg-brand-sage/10 text-brand-sage ring-1 ring-brand-sage' : 'bg-slate-50 text-slate-500'}`}>
                        <span>🎭</span> 스타일
                     </button>
                     <button onClick={() => setCategory('KNOWLEDGE')} className={`flex-1 py-2 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-2 ${category === 'KNOWLEDGE' ? 'bg-blue-50 text-blue-600 ring-1 ring-blue-200' : 'bg-slate-50 text-slate-500'}`}>
                        <span>🧠</span> 지식
                     </button>
                  </div>
               )}

               {renderInputForm()}
            </div>
         </div>
      )}

      {itemsToDelete && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-brand-black/20 backdrop-blur-sm animate-[fadeIn_0.2s_ease-out]">
           <div className="bg-white rounded-xl p-6 max-w-sm w-full shadow-2xl border border-slate-100">
              <div className="w-12 h-12 bg-red-50 rounded-full flex items-center justify-center text-red-500 mb-4 mx-auto">
                 <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
              </div>
              <h3 className="font-bold text-lg text-center mb-2">정말 삭제하시겠어요?</h3>
              <p className="text-sm text-slate-600 text-center mb-6">선택한 소스가 영구적으로 삭제됩니다.<br/>이 작업은 되돌릴 수 없어요.</p>
              <div className="flex gap-3">
                 <button onClick={cancelDelete} className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 rounded-lg text-sm font-bold text-slate-600 transition-colors">취소</button>
                 <button onClick={confirmDelete} className="flex-1 py-2.5 bg-brand-red text-white rounded-lg text-sm font-bold hover:bg-red-600 transition-colors shadow-lg shadow-red-200">삭제</button>
              </div>
           </div>
        </div>
      )}
    </>
  );
};
