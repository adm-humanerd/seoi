import React, { useState, useRef, useMemo, ReactNode, ErrorInfo } from 'react';
import { Link } from 'react-router-dom';
import { SourceMaterial, SourceCategory } from '../types.ts';
import { extractContentFromUrl, processUploadedFile } from '../services/geminiService.ts';

interface KnowledgeBaseProps {
  sources: SourceMaterial[];
  onAddSource: (source: SourceMaterial) => void;
  onUpdateSource: (source: SourceMaterial) => void;
  onDeleteSources: (ids: string[]) => void;
  viewMode?: 'widget' | 'full'; // Added viewMode
}

// Fix: Define explicit types for ErrorBoundary props and state
interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

// Fix: Extend React.Component explicitly to resolve 'state', 'setState', 'props' access issues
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
          <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-red-500 mb-3">
            <circle cx="12" cy="12" r="10"></circle>
            <line x1="12" y1="8" x2="12" y2="12"></line>
            <line x1="12" y1="16" x2="12.01" y2="16"></line>
          </svg>
          <p className="text-brand-red font-bold mb-1">오류가 발생했습니다</p>
          <p className="text-sm text-slate-600 mb-4">파일 업로드 영역을 불러오는 데 실패했습니다.</p>
          <button 
            onClick={this.handleRetry}
            className="px-4 py-2 bg-white border border-red-200 text-brand-red rounded-md text-sm font-bold hover:bg-red-50 transition-colors"
          >
            다시 시도하기
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}

export const KnowledgeBase: React.FC<KnowledgeBaseProps> = ({ sources, onAddSource, onUpdateSource, onDeleteSources, viewMode = 'full' }) => {
  const [tab, setTab] = useState<'text' | 'file' | 'url'>('text');
  const [widgetTab, setWidgetTab] = useState<'url' | 'file'>('url'); // State for widget mode tabs
  const [category, setCategory] = useState<SourceCategory>('STYLE');
  const [listFilter, setListFilter] = useState<'ALL' | SourceCategory>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  
  const [editingId, setEditingId] = useState<string | null>(null);

  const [textInput, setTextInput] = useState('');
  const [titleInput, setTitleInput] = useState('');
  const [urlInput, setUrlInput] = useState('');
  
  const [processingStatus, setProcessingStatus] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [validationErrors, setValidationErrors] = useState<{title?: string; text?: string; url?: string;}>({});
  
  // Drag and Drop State
  const [isDragging, setIsDragging] = useState(false);

  // Selection State
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Delete Confirmation State
  const [itemsToDelete, setItemsToDelete] = useState<string[] | null>(null);

  const inputFormRef = useRef<HTMLDivElement>(null);
  const titleInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isProcessing = processingStatus !== null;
  const isWidget = viewMode === 'widget';

  // Filter Logic
  const filteredSources = useMemo(() => {
    let result = sources.filter(source => {
      const matchesCategory = listFilter === 'ALL' || source.category === listFilter;
      const matchesSearch = !searchQuery || 
        source.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
        source.content.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesCategory && matchesSearch;
    });

    // In widget mode, typically we show just recent ones unless user is searching
    if (isWidget && !searchQuery) {
        return result.slice(0, 5); // Show only top 5 recent
    }
    return result;
  }, [sources, listFilter, searchQuery, isWidget]);

  const clearError = () => {
    setErrorMessage(null);
    setValidationErrors({});
  };

  const handleTabChange = (newTab: 'text' | 'file' | 'url') => {
    setTab(newTab);
    clearError();
    if (editingId) handleCancelEdit();
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setTitleInput('');
    setTextInput('');
    clearError();
    setCategory('STYLE'); 
  };

  const handleEditClick = (source: SourceMaterial) => {
    // Widget mode supports basic view/edit but ideally redirects or opens modal. 
    // For now, allow edit if it fits, but if it's widget mode, maybe just alert or simplified edit?
    // Let's keep consistent behavior for now but maybe scroll to form.
    if (isWidget) {
        // In widget mode, we might not have the big form visible. 
        // Ideally we redirect to full page for editing.
        return;
    }

    if (editingId === source.id) {
      handleCancelEdit();
      return;
    }
    setEditingId(source.id);
    setTitleInput(source.title);
    setTextInput(source.content);
    setCategory(source.category);
    setTab('text');
    clearError();
    setTimeout(() => {
      inputFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      titleInputRef.current?.focus();
    }, 100);
  };

  // Selection Handlers
  const toggleSelect = (id: string) => {
    const newSelected = new Set(selectedIds);
    if (newSelected.has(id)) {
      newSelected.delete(id);
    } else {
      newSelected.add(id);
    }
    setSelectedIds(newSelected);
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === filteredSources.length && filteredSources.length > 0) {
      setSelectedIds(new Set());
    } else {
      const allIds = filteredSources.map(s => s.id);
      setSelectedIds(new Set(allIds));
    }
  };

  // Delete Handlers
  const handleDeleteClick = (id: string) => {
    setItemsToDelete([id]);
  };

  const handleBatchDeleteClick = () => {
    if (selectedIds.size > 0) {
      setItemsToDelete(Array.from(selectedIds));
    }
  };

  const confirmDelete = () => {
    if (itemsToDelete && itemsToDelete.length > 0) {
      onDeleteSources(itemsToDelete);
      // If we are currently editing one of the items being deleted, cancel edit mode
      if (editingId && itemsToDelete.includes(editingId)) {
        handleCancelEdit();
      }
      // Clear selection if selected items were deleted
      const newSelected = new Set(selectedIds);
      itemsToDelete.forEach(id => newSelected.delete(id));
      setSelectedIds(newSelected);
      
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
    } else {
      onAddSource({
        id: Date.now().toString(),
        title: titleInput,
        content: textInput,
        type: 'text',
        category: category,
        dateAdded: Date.now(),
      });
    }
    setTextInput('');
    setTitleInput('');
    clearError();
  };

  const handleUrlAdd = async () => {
    // Support multiple URLs separated by newline or comma
    const urls = urlInput.split(/[\n,]+/).map(u => u.trim()).filter(u => u);
    
    if (urls.length === 0) {
      setValidationErrors({ url: "URL을 입력해주세요." });
      return;
    }
    
    // Validate URLs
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
      setValidationErrors({ url: `유효하지 않은 URL이 포함되어 있습니다: ${invalidUrls.slice(0,3).join(', ')}${invalidUrls.length > 3 ? '...' : ''}` });
      return;
    }
    
    setValidationErrors({});
    setErrorMessage(null);
    
    const failedUrls: string[] = [];
    let processedCount = 0;

    for (const url of urls) {
       setProcessingStatus(`URL 분석 중 (${processedCount + 1}/${urls.length}): ${url.substring(0, 30)}...`);
       
       try {
         const { title, content, links } = await extractContentFromUrl(url);
         
         onAddSource({
           id: Date.now().toString() + Math.random().toString(36).substring(2, 5),
           title: title || url,
           content: content,
           type: 'url',
           category: category,
           dateAdded: Date.now(),
           metadata: { url: url, links }
         });
       } catch (error: any) {
         console.error(`Failed URL: ${url}`, error);
         failedUrls.push(url);
       }
       processedCount++;
    }

    setProcessingStatus(null);

    if (failedUrls.length > 0) {
      let msg = `${failedUrls.length}개의 URL 처리 실패`;
      // Check for specific error types if needed, but generic is fine for batch
      if (failedUrls.length === 1) {
         msg += ": 콘텐츠를 추출할 수 없거나 접근이 차단되었습니다.";
      }
      setErrorMessage(msg);
      // Retain failed URLs in input for easier retry
      const separator = isWidget ? ', ' : '\n';
      setUrlInput(failedUrls.join(separator));
    } else {
      setUrlInput(''); // Clear only on full success
    }
  };

  // Updated: Parallel processing with limits for optimization
  const processFiles = async (files: FileList | File[]) => {
    const fileArray = Array.from(files);
    if (fileArray.length === 0) return;

    setErrorMessage(null);
    const failedFiles: string[] = [];
    const oversizedFiles: string[] = [];
    const securityRiskFiles: string[] = [];

    // 1. Validation Phase
    const validFiles = fileArray.filter(file => {
      // 10MB Limit
      if (file.size > 10 * 1024 * 1024) {
        oversizedFiles.push(file.name);
        return false;
      }
      return true;
    });

    if (oversizedFiles.length > 0) {
      // Don't stop entirely, just warn about excluded files
      const msg = `${oversizedFiles.length}개 파일 제외 (10MB 제한): ${oversizedFiles.join(', ')}`;
      setErrorMessage(prev => prev ? `${prev} | ${msg}` : msg);
    }

    if (validFiles.length === 0) return;

    // 2. Parallel Processing Phase (Chunks of 3)
    const CONCURRENCY = 3;
    let processedCount = 0;

    for (let i = 0; i < validFiles.length; i += CONCURRENCY) {
      const chunk = validFiles.slice(i, i + CONCURRENCY);
      setProcessingStatus(`보안 스캔 및 처리 중 (${processedCount + 1}~${Math.min(processedCount + chunk.length, validFiles.length)}/${validFiles.length})...`);
      
      await Promise.all(chunk.map(async (file) => {
        try {
          const { title, content } = await processUploadedFile(file);
          const uniqueId = Date.now().toString() + Math.random().toString(36).substring(2, 9);
          
          onAddSource({
            id: uniqueId,
            title: title,
            content: content,
            type: 'file',
            category: category,
            dateAdded: Date.now(),
          });
        } catch (error: any) {
          console.error(`Failed to process ${file.name}`, error);
          if (error.message === "SECURITY_RISK_SIGNATURE_MISMATCH") {
             securityRiskFiles.push(file.name);
          } else {
             failedFiles.push(file.name);
          }
        }
      }));
      
      processedCount += chunk.length;
    }

    setProcessingStatus(null);
    
    // Cleanup input
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }

    if (failedFiles.length > 0 || securityRiskFiles.length > 0) {
      setErrorMessage(prev => {
        let msg = prev || "";
        if (securityRiskFiles.length > 0) msg += ` | [보안 경고] 파일 형식이 변조되었습니다: ${securityRiskFiles.join(', ')}`;
        if (failedFiles.length > 0) msg += ` | 처리 실패: ${failedFiles.join(', ')}`;
        return msg.startsWith(" | ") ? msg.substring(3) : msg;
      });
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    await processFiles(files);
  };

  // Drag and Drop Handlers
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    if (e.currentTarget.contains(e.relatedTarget as Node)) return;
    setIsDragging(false);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    
    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      await processFiles(files);
    }
  };

  return (
    <>
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 h-full flex flex-col">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold text-brand-black flex items-center gap-2">
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-brand-sage"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/></svg>
              Sources
            </h2>
            {isWidget && (
               <span className="text-xs font-bold px-2 py-0.5 bg-slate-100 rounded-full text-slate-500">{sources.length}</span>
            )}
          </div>
          
          {isWidget && (
            <Link to="/app/sources" className="text-xs font-bold text-slate-400 hover:text-brand-black flex items-center gap-1 transition-colors">
              Manage All
              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>
            </Link>
          )}
        </div>

        {!isWidget && <p className="text-sm text-slate-500 mb-6">학습할 말투(Style) 및 지식(Facts) 소스를 관리합니다.</p>}

        {errorMessage && (
          <div className="mb-4 p-3 bg-red-50 text-brand-red text-sm rounded-md border border-red-100 flex items-center justify-between animate-pulse">
             <span>⚠️ {errorMessage}</span>
             <button onClick={clearError}>✕</button>
          </div>
        )}

        {/* Input Form (Hidden in Widget Mode unless strictly needed, OR simplified) */}
        {!isWidget ? (
          <div 
            ref={inputFormRef} 
            id="tutorial-kb-input-area"
            className={`mb-8 p-4 bg-brand-light/50 rounded-lg border relative transition-all ${editingId ? 'border-brand-sage ring-2 ring-brand-sage/20' : 'border-slate-200'}`}
          >
            {editingId && <div className="absolute -top-3 left-4 bg-brand-black text-white px-3 py-0.5 rounded-full text-xs font-bold shadow-sm">편집 모드</div>}
            {processingStatus && (
              <div className="absolute inset-0 bg-white/90 backdrop-blur-sm z-10 flex flex-col items-center justify-center rounded-lg">
                <svg className="animate-spin h-8 w-8 text-brand-sage mb-2" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                <p className="text-sm font-semibold animate-pulse">{processingStatus}</p>
              </div>
            )}
            
            <div id="tutorial-kb-type-selector" className="mb-4 grid grid-cols-2 gap-2">
              <button onClick={() => setCategory('STYLE')} className={`p-2 rounded-md border text-sm font-medium transition-all ${category === 'STYLE' ? 'bg-brand-sage/10 border-brand-sage text-brand-black ring-1 ring-brand-sage' : 'bg-white hover:bg-slate-50'}`}>
                  🎭 말투 학습용 (Style)
              </button>
              <button onClick={() => setCategory('KNOWLEDGE')} className={`p-2 rounded-md border text-sm font-medium transition-all ${category === 'KNOWLEDGE' ? 'bg-slate-200 border-brand-black text-brand-black ring-1 ring-brand-black/20' : 'bg-white hover:bg-slate-50'}`}>
                  🧠 지식 정보용 (Facts)
              </button>
            </div>

            <div className="flex gap-4 mb-4 border-b border-slate-200 pb-2">
              <button onClick={() => handleTabChange('text')} className={`text-sm font-medium pb-1 ${tab === 'text' ? 'text-brand-black border-b-2 border-brand-black' : 'text-slate-500'}`}>직접 입력</button>
              <button onClick={() => handleTabChange('file')} disabled={!!editingId} className={`text-sm font-medium pb-1 ${tab === 'file' ? 'text-brand-black border-b-2 border-brand-black' : 'text-slate-500'} ${editingId && 'opacity-50'}`}>파일</button>
              <button onClick={() => handleTabChange('url')} disabled={!!editingId} className={`text-sm font-medium pb-1 ${tab === 'url' ? 'text-brand-black border-b-2 border-brand-black' : 'text-slate-500'} ${editingId && 'opacity-50'}`}>URL</button>
            </div>

            {tab === 'text' && (
              <div className="space-y-3">
                <input type="text" placeholder="제목" value={titleInput} onChange={(e) => setTitleInput(e.target.value)} ref={titleInputRef} className={`w-full px-3 py-2 border rounded-md text-sm ${validationErrors.title ? 'border-brand-red bg-red-50' : 'border-slate-300'}`} disabled={isProcessing} />
                <textarea placeholder="내용 입력..." value={textInput} onChange={(e) => setTextInput(e.target.value)} className={`w-full px-3 py-2 border rounded-md text-sm resize-none ${editingId ? 'h-64' : 'h-32'} ${validationErrors.text ? 'border-brand-red bg-red-50' : 'border-slate-300'}`} disabled={isProcessing} />
                <div className="flex gap-2">
                  <button onClick={handleSaveText} disabled={isProcessing} className="flex-1 px-4 py-2 bg-brand-black text-white rounded-md text-sm font-bold hover:bg-slate-800 transition-colors">{editingId ? '수정사항 저장' : '추가하기'}</button>
                  {editingId && <button onClick={handleCancelEdit} className="flex-1 px-4 py-2 border border-slate-300 rounded-md text-sm font-medium hover:bg-slate-50">취소</button>}
                </div>
              </div>
            )}

            {tab === 'file' && (
              <FileUploadErrorBoundary>
                <div 
                  className={`relative border-2 border-dashed rounded-lg p-8 transition-all text-center flex flex-col items-center justify-center min-h-[160px]
                    ${isDragging 
                      ? 'border-brand-sage bg-brand-sage/10 scale-[1.02] shadow-md' 
                      : 'border-slate-300 hover:bg-brand-light'
                    }`}
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                >
                  <input 
                    ref={fileInputRef}
                    type="file" 
                    multiple
                    onChange={handleFileUpload} 
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10" 
                    disabled={isProcessing} 
                  />
                  
                  <div className={`transition-transform duration-200 pointer-events-none ${isDragging ? 'scale-110' : 'scale-100'}`}>
                    {isDragging ? (
                      <div className="text-brand-sage">
                        <svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mx-auto mb-2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
                        <p className="font-bold text-lg">여기에 파일을 놓으세요</p>
                      </div>
                    ) : (
                      <div className="text-slate-400">
                        <svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="mx-auto mb-3"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
                        <p className="text-sm font-medium text-slate-600">클릭 또는 여러 파일을 드래그하여 업로드</p>
                        <p className="text-[10px] text-slate-400 mt-1 flex flex-col items-center gap-1">
                          <span>PDF, DOCX, PPTX, 이미지 지원 (Max 10MB)</span>
                          <span className="flex items-center gap-1 bg-green-50 text-green-600 px-2 py-0.5 rounded-full border border-green-100 font-bold">
                            <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                            Secure Malware Scan
                          </span>
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </FileUploadErrorBoundary>
            )}

            {tab === 'url' && (
              <div className="space-y-3">
                <div className="bg-brand-light p-2 rounded text-xs border border-brand-sage/20 text-brand-black/80">Google Search를 사용하여 URL의 최신 내용을 가져옵니다. 여러 URL을 입력할 수 있습니다.</div>
                <textarea 
                  placeholder="https://example.com&#10;https://another-url.com" 
                  value={urlInput} 
                  onChange={(e) => setUrlInput(e.target.value)} 
                  className={`w-full px-3 py-2 border rounded-md text-sm h-24 resize-y ${validationErrors.url ? 'border-brand-red' : 'border-slate-300'}`} 
                  disabled={isProcessing} 
                />
                {validationErrors.url && <p className="text-xs text-brand-red mt-1">{validationErrors.url}</p>}
                <button onClick={handleUrlAdd} disabled={isProcessing} className="w-full px-4 py-2 bg-brand-red text-white rounded-md text-sm font-medium hover:bg-red-700 transition-colors">URL 추출하기</button>
              </div>
            )}
          </div>
        ) : (
          // Widget Mode Improved Input
          <div className="mb-4">
             {/* Mode Toggles */}
             <div className="flex gap-2 mb-2">
                <button 
                  onClick={() => setWidgetTab('url')} 
                  className={`px-3 py-1 rounded-full text-xs font-bold transition-all ${widgetTab === 'url' ? 'bg-brand-black text-white' : 'bg-slate-100 text-slate-400 hover:bg-slate-200'}`}
                >
                  URL
                </button>
                <button 
                  onClick={() => setWidgetTab('file')}
                  className={`px-3 py-1 rounded-full text-xs font-bold transition-all ${widgetTab === 'file' ? 'bg-brand-black text-white' : 'bg-slate-100 text-slate-400 hover:bg-slate-200'}`}
                >
                  File
                </button>
             </div>

             {widgetTab === 'url' ? (
                <div className="relative">
                  <input 
                    type="text" 
                    placeholder="URL 입력 (여러 개는 콤마로 구분)" 
                    value={urlInput} 
                    onChange={(e) => setUrlInput(e.target.value)} 
                    className="w-full pl-3 pr-10 py-2 border border-slate-200 rounded-lg text-sm bg-slate-50 focus:bg-white focus:ring-1 focus:ring-brand-sage transition-all outline-none"
                    onKeyDown={(e) => { if(e.key === 'Enter') handleUrlAdd(); }}
                  />
                  <button 
                    onClick={handleUrlAdd} 
                    disabled={!urlInput}
                    className="absolute right-1 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-brand-sage disabled:opacity-30"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                  </button>
               </div>
             ) : (
                <div 
                  className={`relative border-2 border-dashed border-slate-200 rounded-lg p-3 text-center transition-all cursor-pointer group ${isDragging ? 'bg-brand-sage/10 border-brand-sage' : 'hover:bg-slate-50 hover:border-slate-300'}`}
                  onClick={() => fileInputRef.current?.click()}
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                >
                   <input 
                      ref={fileInputRef} 
                      type="file" 
                      multiple 
                      className="hidden" 
                      onChange={handleFileUpload} 
                   />
                   <div className="flex flex-col items-center justify-center py-1">
                      <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-slate-400 mb-1 group-hover:text-brand-black"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
                      <p className="text-xs font-bold text-slate-600">파일 업로드 (클릭/드래그)</p>
                      <p className="text-[10px] text-slate-400 mt-0.5 scale-90">PDF, DOCX, PPTX, IMG (Max 10MB)</p>
                   </div>
                </div>
             )}
             
             {processingStatus && <p className="text-xs text-brand-sage mt-2 animate-pulse font-medium text-center">{processingStatus}</p>}
          </div>
        )}

        {/* List Controls (Search + Filter + Batch Action) - Hidden in Widget Mode */}
        {!isWidget && (
          <div className="flex flex-col gap-3 mb-3">
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <input 
                  type="text" 
                  placeholder="소스 검색..." 
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 border border-slate-300 rounded-md text-sm focus:ring-1 focus:ring-brand-sage outline-none"
                />
                <svg className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
              </div>
              <select 
                value={listFilter} 
                onChange={(e) => setListFilter(e.target.value as 'ALL' | SourceCategory)}
                className="px-2 py-1.5 border border-slate-300 rounded-md text-sm bg-white focus:ring-1 focus:ring-brand-sage outline-none"
              >
                <option value="ALL">전체 보기</option>
                <option value="STYLE">말투 (Style)</option>
                <option value="KNOWLEDGE">지식 (Facts)</option>
              </select>
            </div>

            {/* Batch Selection Toolbar */}
            <div className="flex items-center justify-between px-1 h-8">
              <label className="flex items-center gap-2 text-sm text-slate-600 cursor-pointer select-none">
                <input 
                  type="checkbox" 
                  checked={filteredSources.length > 0 && selectedIds.size === filteredSources.length}
                  onChange={toggleSelectAll}
                  className="w-4 h-4 rounded border-slate-300 text-brand-sage focus:ring-brand-sage cursor-pointer"
                  disabled={filteredSources.length === 0}
                />
                <span className="text-xs font-medium">{selectedIds.size > 0 ? `${selectedIds.size}개 선택됨` : '전체 선택'}</span>
              </label>
              
              {selectedIds.size > 0 && (
                <button 
                  onClick={handleBatchDeleteClick}
                  className="text-xs font-bold text-brand-red flex items-center gap-1 bg-red-50 px-2 py-1 rounded hover:bg-red-100 transition-colors"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
                  삭제 ({selectedIds.size})
                </button>
              )}
            </div>
          </div>
        )}

        {/* List */}
        <div className="flex-1 overflow-y-auto">
          <ul className="space-y-2">
              {filteredSources.map((source) => {
                const isSelected = selectedIds.has(source.id);
                return (
                  <li key={source.id} className={`p-3 bg-white rounded-md border transition-all ${editingId === source.id ? 'border-brand-sage bg-brand-light ring-1 ring-brand-sage/30' : (isSelected ? 'border-brand-sage/60 bg-brand-sage/5' : 'border-slate-100 hover:border-brand-sage/50')}`}>
                    <div className="flex items-start gap-3">
                      {/* Checkbox (Hidden in widget if we want super compact, but kept for now) */}
                      {!isWidget && (
                        <div className="pt-1">
                          <input 
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleSelect(source.id)}
                            className="w-4 h-4 rounded border-slate-300 text-brand-sage focus:ring-brand-sage cursor-pointer"
                          />
                        </div>
                      )}

                      <div className="flex-1 min-w-0">
                        <div className="flex justify-between items-start mb-1">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded border flex-shrink-0 ${source.category === 'STYLE' ? 'bg-brand-sage/20 border-brand-sage/30' : 'bg-slate-100 border-slate-200'}`}>{isWidget ? (source.category === 'STYLE' ? 'S' : 'F') : source.category}</span>
                            <p 
                              className="text-sm font-medium truncate max-w-[160px] cursor-pointer hover:text-brand-sage transition-colors"
                              onClick={() => handleEditClick(source)}
                              title={isWidget ? source.title : "클릭하여 수정"}
                            >
                              {source.title}
                            </p>
                          </div>
                          {!isWidget && (
                            <div className="flex gap-1 flex-shrink-0 ml-2">
                              <button onClick={() => handleEditClick(source)} className="p-1 text-slate-400 hover:text-brand-sage"><svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg></button>
                              <button onClick={() => handleDeleteClick(source.id)} className="p-1 text-slate-400 hover:text-brand-red"><svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg></button>
                            </div>
                          )}
                        </div>
                        
                        {/* Citations / Links Display */}
                        {source.metadata?.links && source.metadata.links.length > 0 && (
                          <div className="mb-2 flex flex-wrap gap-1">
                            {source.metadata.links.slice(0, 3).map((link, i) => (
                              <a key={i} href={link} target="_blank" rel="noopener noreferrer" className="text-[10px] text-brand-sage bg-brand-sage/10 px-1.5 py-0.5 rounded hover:underline truncate max-w-[150px]">
                                🔗 {new URL(link).hostname}
                              </a>
                            ))}
                            {source.metadata.links.length > 3 && <span className="text-[10px] text-slate-400">+{source.metadata.links.length - 3}</span>}
                          </div>
                        )}
                        
                        {!isWidget && <p className="text-xs text-slate-500 truncate">{source.content.substring(0, 60)}...</p>}
                      </div>
                    </div>
                  </li>
                );
              })}
              {filteredSources.length === 0 && <li className="text-center py-8 text-slate-400 text-sm">
                {searchQuery ? '검색 결과가 없습니다.' : '등록된 소스가 없습니다.'}
              </li>}
          </ul>
        </div>
      </div>

      {/* Delete Confirmation Modal (Full Mode Only for safety) */}
      {!isWidget && itemsToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-brand-black/40 backdrop-blur-sm transition-opacity" onClick={cancelDelete}></div>
          <div className="relative bg-white rounded-lg shadow-xl border border-slate-200 max-w-md w-full p-6 animate-[slideIn_0.2s_ease-out]">
            <div className="flex items-start gap-4 mb-4">
              <div className="p-3 bg-red-100 rounded-full flex-shrink-0">
                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-brand-red"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
              </div>
              <div>
                <h3 className="text-lg font-bold text-brand-black">소스 삭제</h3>
                <p className="text-sm text-slate-600 mt-1">
                  {itemsToDelete.length > 1 
                    ? `선택한 ${itemsToDelete.length}개의 소스를 삭제하시겠습니까?`
                    : "정말로 이 소스를 삭제하시겠습니까?"}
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