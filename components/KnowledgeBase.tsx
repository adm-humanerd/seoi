

import React, { useState, useRef, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { SourceMaterial, SourceCategory, DigitalTwinProfile } from '../types.ts';
import { extractContentFromUrl, processUploadedFile } from '../services/geminiService.ts';
import { useNotification } from '../contexts/NotificationContext.tsx';
import { useSubscription } from '../contexts/SubscriptionContext.tsx';

interface KnowledgeBaseProps {
  sources: SourceMaterial[];
  profiles?: DigitalTwinProfile[];
  onAddSource: (source: SourceMaterial) => void;
  onUpdateSource: (source: SourceMaterial) => void;
  onDeleteSources: (ids: string[]) => void;
  viewMode?: 'widget' | 'full'; 
  activeProfileId?: string | null; 
}

type InputTab = 'FILE' | 'URL' | 'TEXT';

export const KnowledgeBase: React.FC<KnowledgeBaseProps> = ({ 
  sources, 
  profiles = [],
  onAddSource, 
  onUpdateSource, 
  onDeleteSources, 
  viewMode = 'full',
  activeProfileId = null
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
  const [urlInput, setUrlInput] = useState('');
  
  // UI States
  const [processingStatus, setProcessingStatus] = useState<string | null>(null);
  const [processingDetail, setProcessingDetail] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  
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

  const filteredSources = useMemo(() => {
    let result = sources.filter(source => {
      // 1. Profile Filter (Strict Separation)
      if (activeProfileId) {
          if (source.metadata?.profileId !== activeProfileId) return false;
      }
      // 2. Search Filter
      const matchesSearch = !searchQuery || 
        source.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
        source.content.toLowerCase().includes(searchQuery.toLowerCase());

      return matchesSearch;
    });

    return result;
  }, [sources, searchQuery, activeProfileId]);

  // Calculate Storage Usage (Approximate: 1 char = 1 byte for simplicity, or 2 for Korean safety margin)
  const storageUsage = useMemo(() => {
    return sources.reduce((acc, source) => acc + (new Blob([source.content]).size), 0);
  }, [sources]);

  const storageLimit = subscription.storageLimit || 100 * 1024 * 1024;
  const usagePercentage = Math.min(100, (storageUsage / storageLimit) * 100);
  const isStorageFull = storageUsage >= storageLimit;

  // Widget Logic: Limit to 3 items
  const displaySources = (isWidget && !searchQuery) ? filteredSources.slice(0, 3) : filteredSources;
  const remainingCount = filteredSources.length - displaySources.length;

  const clearError = () => {
    setErrorMessage(null);
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setTitleInput('');
    setTextInput('');
    clearError();
    setCategory('STYLE');
    setActiveTab('FILE'); // Reset to default
  };

  const handleEditClick = (source: SourceMaterial) => {
    setEditingId(source.id);
    setTitleInput(source.title);
    setTextInput(source.content);
    setCategory(source.category);
    setActiveTab('TEXT'); // Switch to Text tab for editing
    clearError();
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
      setErrorMessage(`저장 용량이 부족합니다. (${(storageLimit / (1024*1024)).toFixed(0)}MB 제한)`);
      return false;
    }
    return true;
  };

  const handleSaveText = () => {
    if (!titleInput.trim()) { setErrorMessage("제목을 입력해주세요."); return; }
    if (!textInput.trim()) { setErrorMessage("내용을 입력해주세요."); return; }

    const contentSize = new Blob([textInput]).size;

    if (editingId) {
      // For edit, we ideally check the diff, but for simplicity we assume it fits or simple check
      // Ideally subtract old size add new size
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
        metadata: { profileId: activeProfileId } 
      });
    }
    setTextInput('');
    setTitleInput('');
    clearError();
  };

  const handleUrlAdd = async () => {
    const urls = urlInput.split(/[\n,]+/).map(u => u.trim()).filter(u => u);
    
    if (urls.length === 0) {
      setErrorMessage("URL을 입력해주세요.");
      return;
    }
    
    if (isStorageFull) {
       setErrorMessage(`저장 용량이 가득 찼습니다. 소스를 삭제하거나 플랜을 업그레이드하세요.`);
       return;
    }
    
    setErrorMessage(null);
    const failedUrls: string[] = [];
    let processedCount = 0;

    setUrlInput('');

    for (const url of urls) {
       const isYouTube = url.includes('youtube') || url.includes('youtu.be');
       
       if (isYouTube) {
          notify('info', '영상 분석이 백그라운드에서 시작되었습니다. 완료되면 알림을 보내드립니다.');
          
          extractContentFromUrl(url, category, undefined)
            .then(({ title, content, links }) => {
                if (!checkStorageLimit(new Blob([content]).size)) {
                   notify('error', '용량 부족으로 영상 분석 결과를 저장하지 못했습니다.');
                   return;
                }
                const newId = self.crypto.randomUUID ? self.crypto.randomUUID() : Date.now().toString() + Math.random().toString(36).substring(2, 5);
                onAddSource({
                  id: newId,
                  title: title || url,
                  content: content,
                  type: 'url',
                  category: category,
                  dateAdded: Date.now(),
                  metadata: { url: url, links, profileId: activeProfileId }
                });
                notify('success', `영상 분석 완료: ${title}`);
            })
            .catch(err => {
               console.error(`Background processing failed for ${url}`, err);
               notify('error', `영상 분석 실패: ${url}`);
            });
            
       } else {
          setProcessingStatus(`URL 분석 중... (${processedCount + 1}/${urls.length})`);
          setProcessingDetail(url);
          try {
            const { title, content, links } = await extractContentFromUrl(
               url, 
               category, 
               (progressMsg) => setProcessingStatus(progressMsg)
            );
            
            if (!checkStorageLimit(new Blob([content]).size)) {
               throw new Error("STORAGE_LIMIT_EXCEEDED");
            }

            const newId = self.crypto.randomUUID ? self.crypto.randomUUID() : Date.now().toString() + Math.random().toString(36).substring(2, 5);
            onAddSource({
              id: newId,
              title: title || url,
              content: content,
              type: 'url',
              category: category,
              dateAdded: Date.now(),
              metadata: { url: url, links, profileId: activeProfileId }
            });
          } catch (error: any) {
            console.error(`Failed to process ${url}:`, error);
            if (error.message === "STORAGE_LIMIT_EXCEEDED") {
               setErrorMessage("저장 용량이 부족합니다.");
               break; // Stop processing
            }
            failedUrls.push(url);
          }
       }
       processedCount++;
    }

    setProcessingStatus(null);
    setProcessingDetail(null);
    
    if (failedUrls.length > 0) {
      setErrorMessage(`${failedUrls.length}개의 URL 처리 실패: ${failedUrls.join(', ')}`);
      setUrlInput(failedUrls.join('\n'));
    }
  };

  const processFiles = async (files: FileList | File[]) => {
    const fileArray = Array.from(files);
    if (fileArray.length === 0) return;

    if (isStorageFull) {
       setErrorMessage(`저장 용량이 가득 찼습니다. 소스를 삭제하거나 플랜을 업그레이드하세요.`);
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
       setErrorMessage(`${oversizedFiles.length}개 파일 용량 초과 (10MB 제한): ${oversizedFiles.join(', ')}`);
       if (fileInputRef.current) fileInputRef.current.value = '';
       return;
    }

    const CONCURRENCY = 3;
    let processedCount = 0;

    for (let i = 0; i < validFiles.length; i += CONCURRENCY) {
      const chunk = validFiles.slice(i, i + CONCURRENCY);
      setProcessingStatus(`파일 처리 중 (${processedCount + 1}~${Math.min(processedCount + chunk.length, validFiles.length)}/${validFiles.length})...`);
      
      await Promise.all(chunk.map(async (file) => {
        try {
          const { title, content } = await processUploadedFile(file);
          
          if (!checkStorageLimit(new Blob([content]).size)) {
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
            metadata: { profileId: activeProfileId }
          });
        } catch (error: any) {
             if (error.message === "STORAGE_LIMIT_EXCEEDED") {
                setErrorMessage("저장 용량이 부족하여 일부 파일이 스킵되었습니다.");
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
    if (oversizedFiles.length > 0) msg += `용량 초과(10MB): ${oversizedFiles.join(', ')}. `;
    if (failedFiles.length > 0) msg += `처리 실패: ${failedFiles.join(', ')}`;
    
    if (msg) setErrorMessage(msg.trim());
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

  return (
    <>
      <div className={`bg-white rounded-2xl shadow-sm border border-slate-200 h-full flex flex-col ${isWidget ? 'border-0 shadow-none' : 'p-6'}`}>
        {!isWidget && (
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-xl font-bold text-brand-black flex items-center gap-2">
                <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-brand-sage"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/></svg>
                <span>소스 관리</span>
              </h2>
              <div className="flex items-center gap-4 mt-2">
                 <p className="text-xs text-slate-500">학습할 데이터를 추가하고 관리하세요.</p>
                 {/* Storage Bar */}
                 <div className="flex items-center gap-2 bg-slate-50 px-3 py-1 rounded-full border border-slate-100">
                    <div className="w-20 h-2 bg-slate-200 rounded-full overflow-hidden">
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
          {errorMessage && (
            <div className="mb-4 p-3 bg-red-50 text-red-600 text-xs font-medium rounded-lg border border-red-100 flex items-center justify-between animate-[shake_0.3s_ease-in-out]">
               <div className="flex items-center gap-2">
                 <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                 <span className="truncate max-w-[200px]">{errorMessage}</span>
               </div>
               <button onClick={clearError} className="opacity-50 hover:opacity-100">✕</button>
            </div>
          )}

          {/* INPUT AREA */}
          <div id="tutorial-kb-input-area" className="mb-6 space-y-3">
            
            {/* Category Select */}
            <div className="flex gap-2 mb-2">
                 <button onClick={() => setCategory('STYLE')} className={`flex-1 py-2 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-2 ${category === 'STYLE' ? 'bg-brand-sage/10 text-brand-sage ring-1 ring-brand-sage' : 'bg-slate-50 text-slate-500 hover:bg-slate-100'}`}>
                    <span>🎭</span> 스타일 학습용
                 </button>
                 <button onClick={() => setCategory('KNOWLEDGE')} className={`flex-1 py-2 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-2 ${category === 'KNOWLEDGE' ? 'bg-blue-50 text-blue-600 ring-1 ring-blue-200' : 'bg-slate-50 text-slate-500 hover:bg-slate-100'}`}>
                    <span>🧠</span> 지식 참조용
                 </button>
            </div>

            {/* Input Tabs */}
            <div className="border-b border-slate-200 flex mb-3">
              <button 
                onClick={() => setActiveTab('FILE')}
                className={`px-4 py-2 text-xs font-bold transition-all border-b-2 ${activeTab === 'FILE' ? 'border-brand-black text-brand-black' : 'border-transparent text-slate-400 hover:text-slate-600'}`}
              >
                파일 업로드
              </button>
              <button 
                onClick={() => setActiveTab('URL')}
                className={`px-4 py-2 text-xs font-bold transition-all border-b-2 ${activeTab === 'URL' ? 'border-brand-black text-brand-black' : 'border-transparent text-slate-400 hover:text-slate-600'}`}
              >
                URL 분석
              </button>
              <button 
                onClick={() => setActiveTab('TEXT')}
                className={`px-4 py-2 text-xs font-bold transition-all border-b-2 ${activeTab === 'TEXT' ? 'border-brand-black text-brand-black' : 'border-transparent text-slate-400 hover:text-slate-600'}`}
              >
                텍스트 입력
              </button>
            </div>

            {/* Tab Content */}
            <div className="min-h-[120px]">
              
              {/* 1. File Upload */}
              {activeTab === 'FILE' && (
                <div 
                  className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-colors group relative h-full flex flex-col items-center justify-center ${isDragging ? 'bg-brand-sage/10 border-brand-sage' : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'}`}
                  onClick={() => !isStorageFull && fileInputRef.current?.click()}
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                >
                    <input ref={fileInputRef} type="file" multiple className="hidden" onChange={handleFileUpload} disabled={isStorageFull} />
                    <div className="flex flex-col items-center justify-center gap-2 pointer-events-none">
                      <div className="p-3 bg-white border border-slate-100 rounded-full text-slate-400 group-hover:text-brand-black group-hover:border-slate-300 transition-colors shadow-sm">
                          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
                      </div>
                      <div className="text-center">
                        <p className="text-xs font-bold text-slate-700">{isStorageFull ? '저장 용량 가득 참' : '클릭 또는 파일 드래그'}</p>
                        <p className="text-[10px] text-slate-500 mt-1">PDF, Word, PPT, JSON, 이미지 (최대 10MB)</p>
                      </div>
                    </div>
                </div>
              )}

              {/* 2. URL Input */}
              {activeTab === 'URL' && (
                <div className={`relative bg-white rounded-xl transition-all h-full flex flex-col`}>
                   {processingStatus && (
                      <div className="absolute inset-0 bg-white/95 z-20 rounded-xl flex flex-col items-center justify-center text-center p-4">
                         <span className="animate-spin w-5 h-5 border-2 border-brand-sage border-t-transparent rounded-full mb-2"></span>
                         <span className="text-xs font-bold text-brand-sage">{processingStatus}</span>
                         {processingDetail && (
                            <span className="text-[10px] text-slate-400 mt-1 max-w-full truncate px-4">{processingDetail}</span>
                         )}
                      </div>
                   )}
                   
                   <div className="flex flex-col gap-2">
                      <textarea 
                          placeholder={isStorageFull ? "저장 용량이 부족합니다." : "URL을 입력하세요 (줄바꿈으로 여러 개 입력 가능)"} 
                          value={urlInput} 
                          onChange={(e) => setUrlInput(e.target.value)} 
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm focus:ring-1 focus:ring-brand-black focus:outline-none resize-none h-24 placeholder:text-slate-400"
                          disabled={isStorageFull}
                      />
                      <div className="flex justify-between items-center">
                         <div className="flex gap-2 text-[10px] text-slate-400">
                            <span className="flex items-center gap-1">📺 YouTube</span>
                            <span className="flex items-center gap-1">📝 Blog/News</span>
                         </div>
                         <button 
                            onClick={handleUrlAdd} 
                            disabled={!urlInput.trim() || !!processingStatus || isStorageFull}
                            className="px-4 py-2 bg-brand-black text-white text-xs font-bold rounded-lg hover:bg-slate-800 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                         >
                            분석 및 추가
                         </button>
                      </div>
                   </div>
                </div>
              )}

              {/* 3. Text Input */}
              {activeTab === 'TEXT' && (
                 <div className="space-y-2 animate-[fadeIn_0.2s_ease-out]">
                    <input 
                      type="text" 
                      placeholder="제목을 입력하세요" 
                      value={titleInput} 
                      onChange={(e) => setTitleInput(e.target.value)} 
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs font-bold outline-none focus:border-brand-black transition-colors" 
                      disabled={isStorageFull && !editingId}
                    />
                    <textarea 
                      placeholder="내용을 붙여넣거나 직접 작성하세요..." 
                      value={textInput} 
                      onChange={(e) => setTextInput(e.target.value)} 
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs h-32 resize-none outline-none focus:border-brand-black transition-colors" 
                      disabled={isStorageFull && !editingId}
                    />
                    <div className="flex justify-end gap-2">
                       {editingId && <button onClick={handleCancelEdit} className="px-3 py-1.5 text-xs text-slate-500 font-bold hover:text-brand-black">취소</button>}
                       <button 
                          onClick={handleSaveText} 
                          disabled={isStorageFull && !editingId}
                          className="px-4 py-1.5 bg-brand-black text-white text-xs font-bold rounded-lg hover:bg-slate-800 transition-colors disabled:opacity-50"
                       >
                          {editingId ? '수정 완료' : '저장하기'}
                       </button>
                    </div>
                 </div>
              )}
            </div>

          </div>

          {/* SEARCH & LIST */}
          <div className="flex-1 flex flex-col min-h-0">
             <div className="mb-3 px-1 relative">
                <input 
                  type="text" 
                  placeholder="소스 검색..." 
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-8 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:outline-none focus:bg-white focus:ring-1 focus:ring-brand-black transition-all"
                />
                <svg className="absolute left-3.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
             </div>

             <div className="flex-1 overflow-y-auto pr-1 custom-scrollbar">
                {displaySources.length > 0 ? (
                  <ul className="space-y-2">
                      {displaySources.map((source) => (
                        <li key={source.id} className={`bg-white border border-slate-100 rounded-xl p-3 hover:border-slate-300 hover:shadow-sm transition-all group ${editingId === source.id ? 'ring-2 ring-brand-black border-transparent' : ''}`}>
                            <div className="flex justify-between items-start">
                              <div className="flex items-start gap-3 min-w-0">
                                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 text-xs font-bold ${
                                     source.category === 'STYLE' ? 'bg-brand-sage/10 text-brand-sage' : 'bg-blue-50 text-blue-600'
                                  }`}>
                                    {source.type === 'file' && <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>}
                                    {source.type === 'url' && <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>}
                                    {source.type === 'text' && <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>}
                                  </div>
                                  
                                  <div className="min-w-0 flex-1">
                                    <h4 
                                      className="text-xs font-bold text-slate-700 truncate cursor-pointer hover:text-brand-black mb-0.5"
                                      onClick={() => handleEditClick(source)}
                                    >
                                      {source.title}
                                    </h4>
                                    <div className="flex items-center gap-2 flex-wrap">
                                       <span className={`text-[9px] px-1.5 py-0.5 rounded font-bold uppercase tracking-wide ${source.category === 'STYLE' ? 'bg-slate-100 text-slate-600' : 'bg-blue-50 text-blue-600'}`}>
                                          {source.category === 'STYLE' ? 'Style' : 'Knowledge'}
                                       </span>
                                       {source.metadata?.profileId && !activeProfileId && (
                                          <span className="text-[9px] font-bold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded flex items-center gap-1 truncate max-w-[100px]">
                                             <span className="w-1 h-1 rounded-full bg-slate-400"></span>
                                             {profileNameMap[source.metadata.profileId] || 'Unknown'}
                                          </span>
                                       )}
                                       {source.metadata?.url && (
                                          <a href={source.metadata.url} target="_blank" rel="noreferrer" className="text-[9px] text-slate-400 hover:text-blue-500 hover:underline truncate max-w-[120px] flex items-center gap-1">
                                             {new URL(source.metadata.url).hostname}
                                             <svg xmlns="http://www.w3.org/2000/svg" width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>
                                          </a>
                                       )}
                                    </div>
                                  </div>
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
                        </li>
                      ))}
                  </ul>
                ) : (
                  <div className="flex flex-col items-center justify-center py-12 text-slate-400 gap-3">
                      <div className="w-12 h-12 bg-slate-50 rounded-full flex items-center justify-center">
                        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
                      </div>
                      <p className="text-xs font-medium">등록된 소스가 없습니다</p>
                  </div>
                )}
                
                {isWidget && remainingCount > 0 && (
                    <div className="mt-3 text-center">
                        <Link to="/app/sources" className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-slate-50 border border-slate-100 text-xs font-bold text-slate-500 hover:text-brand-sage hover:border-brand-sage/30 hover:bg-brand-sage/5 transition-all group">
                            <div className="flex -space-x-1">
                                <div className="w-1.5 h-1.5 rounded-full bg-slate-300 group-hover:bg-brand-sage transition-colors"></div>
                                <div className="w-1.5 h-1.5 rounded-full bg-slate-300 group-hover:bg-brand-sage transition-colors opacity-70"></div>
                                <div className="w-1.5 h-1.5 rounded-full bg-slate-300 group-hover:bg-brand-sage transition-colors opacity-40"></div>
                            </div>
                            <span>+{remainingCount}개 더보기</span>
                        </Link>
                    </div>
                )}
             </div>
          </div>
        </div>
      </div>
      
      {itemsToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-brand-black/20 backdrop-blur-sm animate-[fadeIn_0.2s_ease-out]">
           <div className="bg-white rounded-xl p-6 max-w-sm w-full shadow-2xl border border-slate-100">
              <div className="w-12 h-12 bg-red-50 rounded-full flex items-center justify-center text-red-500 mb-4 mx-auto">
                 <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
              </div>
              <h3 className="font-bold text-lg text-center mb-2">소스 삭제</h3>
              <p className="text-sm text-slate-600 text-center mb-6">선택한 소스를 삭제하시겠습니까?<br/>이 작업은 되돌릴 수 없습니다.</p>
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