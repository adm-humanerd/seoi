import React, { useState, useRef, useMemo, ErrorInfo, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { SourceMaterial, SourceCategory, DigitalTwinProfile } from '../types.ts';
import { extractContentFromUrl, processUploadedFile } from '../services/geminiService.ts';

interface KnowledgeBaseProps {
  sources: SourceMaterial[];
  profiles?: DigitalTwinProfile[]; // Added to map ID to Name in Global View
  onAddSource: (source: SourceMaterial) => void;
  onUpdateSource: (source: SourceMaterial) => void;
  onDeleteSources: (ids: string[]) => void;
  viewMode?: 'widget' | 'full'; 
  activeProfileId?: string | null; 
}

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

class FileUploadErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(_: Error): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("File upload component error:", error, errorInfo);
  }

  handleRetry = () => {
    this.setState({ hasError: false });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex flex-col items-center justify-center p-6 border-2 border-dashed border-red-200 bg-red-50 rounded-lg min-h-[160px]">
          <p className="text-brand-red font-bold mb-1">오류 발생</p>
          <button 
            onClick={this.handleRetry}
            className="px-4 py-2 bg-white border border-red-200 text-brand-red rounded-md text-sm font-bold hover:bg-red-50 transition-colors"
          >
            재시도
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export const KnowledgeBase: React.FC<KnowledgeBaseProps> = ({ 
  sources, 
  profiles = [],
  onAddSource, 
  onUpdateSource, 
  onDeleteSources, 
  viewMode = 'full',
  activeProfileId = null
}) => {
  const [category, setCategory] = useState<SourceCategory>('STYLE');
  const [listFilter, setListFilter] = useState<'ALL' | SourceCategory>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  
  // Inputs
  const [textInput, setTextInput] = useState('');
  const [titleInput, setTitleInput] = useState('');
  const [urlInput, setUrlInput] = useState('');
  
  // UI States
  const [isTextExpanded, setIsTextExpanded] = useState(false);
  const [processingStatus, setProcessingStatus] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [validationErrors, setValidationErrors] = useState<{title?: string; text?: string; url?: string;}>({});
  const [isDragging, setIsDragging] = useState(false);
  
  // Selection
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [itemsToDelete, setItemsToDelete] = useState<string[] | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const inputFormRef = useRef<HTMLDivElement>(null);
  const titleInputRef = useRef<HTMLInputElement>(null);

  const isWidget = viewMode === 'widget';
  
  // Map Profile ID to Name for Global View
  const profileNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    profiles.forEach(p => {
       if (p.id) map[p.id] = p.name || 'Unnamed';
    });
    return map;
  }, [profiles]);

  const filteredSources = useMemo(() => {
    let result = sources.filter(source => {
      // 1. Profile Filter (Strict Separation)
      // If a profile is active, ONLY show sources belonging to that profile.
      // If no profile is active (Global View), show ALL sources.
      if (activeProfileId) {
          if (source.metadata?.profileId !== activeProfileId) return false;
      }
      
      // 2. Category Filter
      const matchesCategory = listFilter === 'ALL' || source.category === listFilter;
      
      // 3. Search Filter
      const matchesSearch = !searchQuery || 
        source.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
        source.content.toLowerCase().includes(searchQuery.toLowerCase());

      return matchesCategory && matchesSearch;
    });

    if (isWidget && !searchQuery) {
        return result.slice(0, 10); // Show slightly more in widget
    }
    return result;
  }, [sources, listFilter, searchQuery, isWidget, activeProfileId]);

  const clearError = () => {
    setErrorMessage(null);
    setValidationErrors({});
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setTitleInput('');
    setTextInput('');
    clearError();
    setCategory('STYLE');
    setIsTextExpanded(false);
  };

  const handleEditClick = (source: SourceMaterial) => {
    // Expand text area for editing
    setEditingId(source.id);
    setTitleInput(source.title);
    setTextInput(source.content);
    setCategory(source.category);
    setIsTextExpanded(true);
    clearError();
    
    setTimeout(() => {
      inputFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      titleInputRef.current?.focus();
    }, 100);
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

  const handleSaveText = () => {
    const errors: { title?: string; text?: string } = {};
    if (!titleInput.trim()) errors.title = "제목을 입력해주세요.";
    if (!textInput.trim()) errors.text = "내용을 입력해주세요.";

    if (Object.keys(errors).length > 0) {
      setValidationErrors(errors);
      return;
    }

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
      setIsTextExpanded(false);
    } else {
      onAddSource({
        id: Date.now().toString(),
        title: titleInput,
        content: textInput,
        type: 'text',
        category: category,
        dateAdded: Date.now(),
        // profileId will be injected by App.tsx wrapper if active, 
        // but we can pass explicit meta here if we wanted to enforce it inside component too.
        // relying on onAddSource prop logic from App.tsx is safer for consistency.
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
      setValidationErrors({ url: "URL을 입력해주세요." });
      return;
    }
    
    const invalidUrls: string[] = [];
    for (const url of urls) {
       try {
         const parsedUrl = new URL(url);
         if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
            invalidUrls.push(url);
         }
       } catch {
         invalidUrls.push(url);
       }
    }

    if (invalidUrls.length > 0) {
      setValidationErrors({ url: `유효하지 않은 URL이 포함되어 있습니다.` });
      return;
    }
    
    setValidationErrors({});
    setErrorMessage(null);
    
    const failedUrls: string[] = [];
    let processedCount = 0;

    for (const url of urls) {
       setProcessingStatus(`URL 분석 중 (${processedCount + 1}/${urls.length})...`);
       try {
         const { title, content, links } = await extractContentFromUrl(url);
         onAddSource({
           id: Date.now().toString() + Math.random().toString(36).substring(2, 5),
           title: title || url,
           content: content,
           type: 'url',
           category: category,
           dateAdded: Date.now(),
           metadata: { 
             url: url, 
             links,
             profileId: activeProfileId 
           }
         });
       } catch (error: any) {
         failedUrls.push(url);
       }
       processedCount++;
    }

    setProcessingStatus(null);
    if (failedUrls.length > 0) {
      setErrorMessage(`${failedUrls.length}개의 URL 처리 실패`);
    } else {
      setUrlInput('');
    }
  };

  const processFiles = async (files: FileList | File[]) => {
    const fileArray = Array.from(files);
    if (fileArray.length === 0) return;

    setErrorMessage(null);
    const failedFiles: string[] = [];
    const validFiles = fileArray.filter(file => file.size <= 10 * 1024 * 1024);

    if (validFiles.length === 0) return;

    const CONCURRENCY = 3;
    let processedCount = 0;

    for (let i = 0; i < validFiles.length; i += CONCURRENCY) {
      const chunk = validFiles.slice(i, i + CONCURRENCY);
      setProcessingStatus(`파일 처리 중 (${processedCount + 1}~${Math.min(processedCount + chunk.length, validFiles.length)}/${validFiles.length})...`);
      
      await Promise.all(chunk.map(async (file) => {
        try {
          const { title, content } = await processUploadedFile(file);
          onAddSource({
            id: Date.now().toString() + Math.random().toString(36).substring(2, 9),
            title: title,
            content: content,
            type: 'file',
            category: category,
            dateAdded: Date.now(),
            metadata: { profileId: activeProfileId }
          });
        } catch (error: any) {
             failedFiles.push(file.name);
        }
      }));
      processedCount += chunk.length;
    }

    setProcessingStatus(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (failedFiles.length > 0) {
      setErrorMessage(`처리 실패: ${failedFiles.join(', ')}`);
    }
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
    const files = e.dataTransfer.files;
    if (files && files.length > 0) await processFiles(files);
  };

  return (
    <>
      <div className={`bg-white rounded-xl shadow-sm border border-slate-200 h-full flex flex-col ${isWidget ? 'border-0 shadow-none' : 'p-6'}`}>
        {!isWidget && (
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-bold text-brand-black flex items-center gap-2">
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-brand-sage"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/></svg>
              {activeProfileId ? '프로필 전용 소스 관리' : '전체 소스 관리 (통합)'}
            </h2>
            {activeProfileId && (
               <span className="text-xs bg-brand-black text-white px-2 py-1 rounded-full font-bold">
                 Active: {profileNameMap[activeProfileId] || 'Current'}
               </span>
            )}
          </div>
        )}

        {isWidget && (
           <div className="bg-white border-b border-slate-100 px-4 py-3 flex justify-between items-center">
             <h3 className="font-bold text-sm text-slate-700">등록된 소스</h3>
             <Link to="/app/sources" className="text-[10px] font-bold text-slate-400 hover:text-brand-black transition-colors">전체 관리</Link>
           </div>
        )}

        <div className={`${isWidget ? 'p-4' : ''} flex-1 flex flex-col min-h-0`}>
          {errorMessage && (
            <div className="mb-4 p-2 bg-red-50 text-brand-red text-xs rounded border border-red-100 flex items-center justify-between">
               <span>{errorMessage}</span>
               <button onClick={clearError}>✕</button>
            </div>
          )}

          {/* INPUT AREA (Widget & Full) */}
          <div ref={inputFormRef} className="space-y-3 mb-6">
            
            {/* Category Toggle */}
            <div className="flex gap-2 mb-2">
                 <button onClick={() => setCategory('STYLE')} className={`flex-1 py-1.5 rounded text-xs font-bold border transition-all ${category === 'STYLE' ? 'bg-brand-sage text-white border-brand-sage shadow-sm' : 'bg-white border-slate-200 text-slate-500 hover:border-slate-300'}`}>🎭 스타일 소스 (말투)</button>
                 <button onClick={() => setCategory('KNOWLEDGE')} className={`flex-1 py-1.5 rounded text-xs font-bold border transition-all ${category === 'KNOWLEDGE' ? 'bg-slate-600 text-white border-slate-600 shadow-sm' : 'bg-white border-slate-200 text-slate-500 hover:border-slate-300'}`}>🧠 지식 소스 (내용)</button>
            </div>

            {/* 1. FILE UPLOAD (Primary) */}
            <div 
              className={`border-2 border-dashed rounded-lg p-4 text-center cursor-pointer hover:bg-slate-50 transition-colors group relative ${isDragging ? 'bg-brand-sage/10 border-brand-sage' : 'border-slate-200'}`}
              onClick={() => fileInputRef.current?.click()}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
            >
                <input ref={fileInputRef} type="file" multiple className="hidden" onChange={handleFileUpload} />
                <div className="flex flex-col items-center gap-1 pointer-events-none">
                  <div className="p-2 bg-slate-100 rounded-full text-slate-400 group-hover:text-brand-black group-hover:bg-white transition-colors">
                     <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
                  </div>
                  <p className="text-xs font-bold text-slate-600">파일을 드래그하거나 클릭하여 업로드</p>
                  <p className="text-[10px] text-slate-400">지원: PDF, DOCX, PPTX, 이미지</p>
                  {!activeProfileId && !isWidget && (
                    <p className="text-[10px] text-orange-500 mt-1 font-medium">⚠️ 주의: 프로필이 선택되지 않았습니다. (미할당)</p>
                  )}
                  {activeProfileId && (
                     <p className="text-[10px] text-brand-sage mt-1 font-bold">Adding to: {profileNameMap[activeProfileId]}</p>
                  )}
                </div>
                {processingStatus && (
                  <div className="absolute inset-0 bg-white/90 flex items-center justify-center font-bold text-brand-sage text-xs rounded-lg backdrop-blur-sm animate-pulse">
                    {processingStatus}
                  </div>
                )}
            </div>

            {/* 2. URL INPUT (Secondary) */}
            <div className="flex gap-2">
                <input 
                  type="text" 
                  placeholder="URL 입력 (기사, 유튜브 등)..." 
                  value={urlInput} 
                  onChange={(e) => setUrlInput(e.target.value)} 
                  className="flex-1 pl-3 pr-2 py-2 border border-slate-200 rounded-lg text-xs bg-slate-50 focus:bg-white focus:ring-1 focus:ring-brand-sage outline-none transition-all"
                  onKeyDown={(e) => { if(e.key === 'Enter') handleUrlAdd(); }}
                />
                <button 
                  onClick={handleUrlAdd} 
                  disabled={!urlInput}
                  className="px-3 py-2 bg-white border border-slate-200 text-slate-600 rounded-lg text-xs font-bold hover:bg-slate-50 hover:text-brand-black disabled:opacity-50 transition-colors"
                >
                  추가
                </button>
            </div>

            {/* 3. DIRECT TEXT INPUT (Collapsible) */}
            <div className="border border-slate-200 rounded-lg overflow-hidden bg-white">
               <button 
                 onClick={() => setIsTextExpanded(!isTextExpanded)}
                 className="w-full px-3 py-2 text-left text-xs font-bold text-slate-500 bg-slate-50 hover:bg-slate-100 flex items-center justify-between transition-colors"
               >
                 <span>텍스트 직접 입력</span>
                 <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={`transform transition-transform ${isTextExpanded ? 'rotate-180' : ''}`}><polyline points="6 9 12 15 18 9"/></svg>
               </button>
               
               {isTextExpanded && (
                 <div className="p-3 space-y-2 animate-[slideIn_0.1s_ease-out]">
                    <input 
                      type="text" 
                      placeholder="제목" 
                      value={titleInput} 
                      onChange={(e) => setTitleInput(e.target.value)} 
                      ref={titleInputRef} 
                      className="w-full px-3 py-2 border border-slate-200 rounded text-xs outline-none focus:border-brand-sage transition-colors" 
                    />
                    <textarea 
                      placeholder="내용을 여기에 붙여넣으세요..." 
                      value={textInput} 
                      onChange={(e) => setTextInput(e.target.value)} 
                      className="w-full px-3 py-2 border border-slate-200 rounded text-xs h-24 resize-y outline-none focus:border-brand-sage transition-colors" 
                    />
                    <div className="flex justify-end gap-2">
                       {editingId && <button onClick={handleCancelEdit} className="px-3 py-1.5 text-xs text-slate-500 hover:text-brand-black">취소</button>}
                       <button onClick={handleSaveText} className="px-3 py-1.5 bg-brand-black text-white text-xs font-bold rounded hover:bg-slate-800 transition-colors">{editingId ? '수정' : '텍스트 저장'}</button>
                    </div>
                 </div>
               )}
            </div>
          </div>

          {/* LIST & SEARCH */}
          <div className="flex-1 flex flex-col min-h-0">
             {/* Search Bar */}
             <div className="mb-3 px-1">
                <div className="relative">
                   <input 
                      type="text" 
                      placeholder="소스 검색..." 
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-brand-sage"
                   />
                   <svg className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                </div>
             </div>

             <div className="flex-1 overflow-y-auto pr-1">
                {filteredSources.length > 0 && (
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2 px-1">등록된 소스 목록</div>
                )}
                <ul className="space-y-2">
                    {filteredSources.map((source) => {
                      const profileName = source.metadata?.profileId ? profileNameMap[source.metadata.profileId] : 'Global';
                      
                      return (
                      <li key={source.id} className={`bg-white border-b border-slate-100 last:border-0 p-2 hover:bg-slate-50 transition-colors group ${editingId === source.id ? 'bg-brand-sage/5' : ''}`}>
                          <div className="flex justify-between items-start">
                            <div className="flex items-center gap-3 overflow-hidden">
                                <span className={`text-[10px] font-bold w-5 h-5 flex items-center justify-center rounded-full flex-shrink-0 ${source.category === 'STYLE' ? 'bg-brand-sage text-white' : 'bg-slate-200 text-slate-500'}`}>
                                  {source.category === 'STYLE' ? 'S' : 'K'}
                                </span>
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2">
                                    <p 
                                      className="text-xs font-medium text-slate-700 truncate cursor-pointer hover:text-brand-black transition-colors"
                                      onClick={() => handleEditClick(source)}
                                    >
                                      {source.title}
                                    </p>
                                    {/* Show Profile Badge only if viewing ALL sources (no active profile selected) */}
                                    {!activeProfileId && (
                                       <span className={`text-[9px] px-1.5 py-0.5 rounded ${source.metadata?.profileId ? 'bg-slate-100 text-slate-500' : 'bg-orange-50 text-orange-400'}`}>
                                          {profileName}
                                       </span>
                                    )}
                                  </div>
                                  {source.metadata?.url && <a href={source.metadata.url} target="_blank" rel="noreferrer" className="text-[10px] text-slate-400 hover:text-brand-sage truncate block">{new URL(source.metadata.url).hostname}</a>}
                                </div>
                            </div>
                            <div className="flex gap-1 ml-2 flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                                <button onClick={() => handleDeleteClick(source.id)} className="text-slate-300 hover:text-red-500 p-1"><svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button>
                            </div>
                          </div>
                      </li>
                    )})}
                    {filteredSources.length === 0 && (
                      <div className="text-center py-8 text-xs text-slate-400 flex flex-col items-center gap-2">
                          <div className="w-8 h-8 rounded-full bg-slate-50 flex items-center justify-center">
                            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
                          </div>
                          {activeProfileId ? '이 프로필에 등록된 소스가 없습니다.' : '등록된 소스가 없습니다.'}
                      </div>
                    )}
                </ul>
             </div>
          </div>
        </div>
      </div>
      
      {/* Delete Modal */}
      {itemsToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-brand-black/40 backdrop-blur-sm">
           <div className="bg-white rounded-lg p-6 max-w-sm w-full shadow-xl">
              <h3 className="font-bold text-lg mb-2">소스를 삭제하시겠습니까?</h3>
              <p className="text-sm text-slate-600 mb-6">이 작업은 되돌릴 수 없습니다.</p>
              <div className="flex justify-end gap-3">
                 <button onClick={cancelDelete} className="px-4 py-2 bg-slate-100 rounded text-sm font-bold text-slate-600">취소</button>
                 <button onClick={confirmDelete} className="px-4 py-2 bg-brand-red text-white rounded text-sm font-bold">삭제</button>
              </div>
           </div>
        </div>
      )}
    </>
  );
};