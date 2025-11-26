
import React, { useState, useRef, useMemo, ReactNode, ErrorInfo } from 'react';
import { Link } from 'react-router-dom';
import { SourceMaterial, SourceCategory } from '../types.ts';
import { extractContentFromUrl, processUploadedFile } from '../services/geminiService.ts';

interface KnowledgeBaseProps {
  sources: SourceMaterial[];
  onAddSource: (source: SourceMaterial) => void;
  onUpdateSource: (source: SourceMaterial) => void;
  onDeleteSources: (ids: string[]) => void;
  viewMode?: 'widget' | 'full'; 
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
          <p className="text-brand-red font-bold mb-1">Error</p>
          <button 
            onClick={this.handleRetry}
            className="px-4 py-2 bg-white border border-red-200 text-brand-red rounded-md text-sm font-bold hover:bg-red-50 transition-colors"
          >
            Retry
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export const KnowledgeBase: React.FC<KnowledgeBaseProps> = ({ sources, onAddSource, onUpdateSource, onDeleteSources, viewMode = 'full' }) => {
  const [tab, setTab] = useState<'text' | 'file' | 'url'>('text');
  const [widgetTab, setWidgetTab] = useState<'url' | 'file'>('url'); 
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
  const [isDragging, setIsDragging] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [itemsToDelete, setItemsToDelete] = useState<string[] | null>(null);

  const inputFormRef = useRef<HTMLDivElement>(null);
  const titleInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isProcessing = processingStatus !== null;
  const isWidget = viewMode === 'widget';

  const filteredSources = useMemo(() => {
    let result = sources.filter(source => {
      const matchesCategory = listFilter === 'ALL' || source.category === listFilter;
      const matchesSearch = !searchQuery || 
        source.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
        source.content.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesCategory && matchesSearch;
    });
    if (isWidget && !searchQuery) {
        return result.slice(0, 5); 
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
    if (isWidget) return; 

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
      if (editingId && itemsToDelete.includes(editingId)) {
        handleCancelEdit();
      }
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
           metadata: { url: url, links }
         });
       } catch (error: any) {
         failedUrls.push(url);
       }
       processedCount++;
    }

    setProcessingStatus(null);
    if (failedUrls.length > 0) {
      setErrorMessage(`${failedUrls.length}개의 URL 처리 실패`);
      const separator = isWidget ? ', ' : '\n';
      setUrlInput(failedUrls.join(separator));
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
              Knowledge Sources
            </h2>
          </div>
        )}

        {isWidget && (
           <div className="bg-white border-b border-slate-100 px-4 py-3 flex justify-between items-center">
             <h3 className="font-bold text-sm text-slate-700">Sources</h3>
             <Link to="/app/sources" className="text-[10px] font-bold text-slate-400 hover:text-brand-black transition-colors">Manage All</Link>
           </div>
        )}

        <div className={`${isWidget ? 'p-4' : ''} flex-1 flex flex-col min-h-0`}>
          {errorMessage && (
            <div className="mb-4 p-2 bg-red-50 text-brand-red text-xs rounded border border-red-100 flex items-center justify-between">
               <span>{errorMessage}</span>
               <button onClick={clearError}>✕</button>
            </div>
          )}

          {/* Widget Input (Simplified) */}
          {isWidget && (
            <div className="mb-4">
               <div className="flex gap-2 mb-2">
                  <button onClick={() => setWidgetTab('url')} className={`flex-1 py-1.5 rounded text-xs font-bold transition-colors ${widgetTab === 'url' ? 'bg-brand-black text-white' : 'bg-slate-50 text-slate-500 hover:bg-slate-100'}`}>URL</button>
                  <button onClick={() => setWidgetTab('file')} className={`flex-1 py-1.5 rounded text-xs font-bold transition-colors ${widgetTab === 'file' ? 'bg-brand-black text-white' : 'bg-slate-50 text-slate-500 hover:bg-slate-100'}`}>File</button>
               </div>
               
               {widgetTab === 'url' ? (
                  <div className="relative group">
                    <input 
                      type="text" 
                      placeholder="Paste URL..." 
                      value={urlInput} 
                      onChange={(e) => setUrlInput(e.target.value)} 
                      className="w-full pl-3 pr-8 py-2 border border-slate-200 rounded text-xs bg-slate-50 focus:bg-white focus:ring-1 focus:ring-brand-sage outline-none transition-all"
                      onKeyDown={(e) => { if(e.key === 'Enter') handleUrlAdd(); }}
                    />
                    <button onClick={handleUrlAdd} disabled={!urlInput} className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-brand-sage disabled:opacity-30 transition-colors">
                      <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                    </button>
                  </div>
               ) : (
                  <div 
                    className={`border border-dashed border-slate-300 rounded p-3 text-center cursor-pointer hover:bg-slate-50 transition-colors group ${isDragging ? 'bg-brand-sage/10 border-brand-sage' : ''}`}
                    onClick={() => fileInputRef.current?.click()}
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                  >
                     <input ref={fileInputRef} type="file" multiple className="hidden" onChange={handleFileUpload} />
                     <p className="text-[10px] text-slate-500 font-medium group-hover:text-brand-black transition-colors">Click to Upload</p>
                  </div>
               )}
               {processingStatus && <p className="text-[10px] text-brand-sage mt-1 animate-pulse font-medium">{processingStatus}</p>}
            </div>
          )}

          {/* Full Page Input */}
          {!isWidget && (
            <div ref={inputFormRef} className={`mb-6 p-4 bg-slate-50 rounded-lg border border-slate-200 relative`}>
              {/* Category Toggles */}
              <div className="flex gap-2 mb-3">
                 <button onClick={() => setCategory('STYLE')} className={`flex-1 py-1.5 rounded text-xs font-bold border transition-all ${category === 'STYLE' ? 'bg-brand-sage text-white border-brand-sage shadow-md' : 'bg-white border-slate-200 text-slate-500 hover:border-slate-300'}`}>🎭 Style Source</button>
                 <button onClick={() => setCategory('KNOWLEDGE')} className={`flex-1 py-1.5 rounded text-xs font-bold border transition-all ${category === 'KNOWLEDGE' ? 'bg-slate-600 text-white border-slate-600 shadow-md' : 'bg-white border-slate-200 text-slate-500 hover:border-slate-300'}`}>🧠 Knowledge Source</button>
              </div>
              
              <div className="flex border-b border-slate-200 mb-3">
                 <button onClick={() => handleTabChange('text')} className={`px-4 py-1 text-sm font-medium transition-colors ${tab === 'text' ? 'text-brand-black border-b-2 border-brand-black' : 'text-slate-400 hover:text-slate-600'}`}>Text</button>
                 <button onClick={() => handleTabChange('file')} className={`px-4 py-1 text-sm font-medium transition-colors ${tab === 'file' ? 'text-brand-black border-b-2 border-brand-black' : 'text-slate-400 hover:text-slate-600'}`}>File</button>
                 <button onClick={() => handleTabChange('url')} className={`px-4 py-1 text-sm font-medium transition-colors ${tab === 'url' ? 'text-brand-black border-b-2 border-brand-black' : 'text-slate-400 hover:text-slate-600'}`}>URL</button>
              </div>

              {tab === 'text' && (
                <div className="space-y-2">
                   <input type="text" placeholder="Title" value={titleInput} onChange={(e) => setTitleInput(e.target.value)} ref={titleInputRef} className="w-full px-3 py-2 border border-slate-300 rounded text-sm outline-none focus:border-brand-black transition-colors" />
                   <textarea placeholder="Content..." value={textInput} onChange={(e) => setTextInput(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded text-sm h-32 resize-y outline-none focus:border-brand-black transition-colors" />
                   <button onClick={handleSaveText} className="w-full py-2 bg-brand-black text-white text-sm font-bold rounded hover:bg-slate-800 transition-colors">{editingId ? 'Save Changes' : 'Add Source'}</button>
                </div>
              )}
              {tab === 'file' && (
                 <div className="border-2 border-dashed border-slate-300 rounded-lg p-6 text-center hover:bg-slate-100 transition-colors cursor-pointer group" onClick={() => fileInputRef.current?.click()}>
                    <input ref={fileInputRef} type="file" multiple className="hidden" onChange={handleFileUpload} />
                    <p className="text-sm font-bold text-slate-600 group-hover:text-brand-black">Click to upload files</p>
                    <p className="text-xs text-slate-400 mt-1">PDF, DOCX, PPTX, Images</p>
                 </div>
              )}
              {tab === 'url' && (
                 <div className="space-y-2">
                    <textarea placeholder="https://..." value={urlInput} onChange={(e) => setUrlInput(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded text-sm h-20 outline-none focus:border-brand-black transition-colors" />
                    <button onClick={handleUrlAdd} className="w-full py-2 bg-brand-black text-white text-sm font-bold rounded hover:bg-slate-800 transition-colors">Extract Content</button>
                 </div>
              )}
              {processingStatus && <div className="absolute inset-0 bg-white/90 flex items-center justify-center font-bold text-brand-sage text-sm rounded-lg backdrop-blur-sm animate-pulse">{processingStatus}</div>}
            </div>
          )}

          {/* List */}
          <div className="flex-1 overflow-y-auto pr-1">
             <ul className="space-y-2">
                {filteredSources.map((source) => (
                   <li key={source.id} className={`bg-white border-b border-slate-100 last:border-0 p-2 hover:bg-slate-50 transition-colors group ${editingId === source.id ? 'bg-brand-sage/5' : ''}`}>
                      <div className="flex justify-between items-start">
                         <div className="flex items-center gap-3 overflow-hidden">
                            <span className={`text-[10px] font-bold w-5 h-5 flex items-center justify-center rounded-full flex-shrink-0 ${source.category === 'STYLE' ? 'bg-brand-sage text-white' : 'bg-slate-200 text-slate-500'}`}>
                              {source.category === 'STYLE' ? 'S' : 'K'}
                            </span>
                            <div className="min-w-0">
                               <p 
                                 className="text-sm font-medium text-slate-700 truncate cursor-pointer hover:text-brand-black transition-colors"
                                 onClick={() => handleEditClick(source)}
                               >
                                 {source.title}
                               </p>
                               {source.metadata?.url && <a href={source.metadata.url} target="_blank" rel="noreferrer" className="text-[10px] text-slate-400 hover:text-brand-sage truncate block">{new URL(source.metadata.url).hostname}</a>}
                            </div>
                         </div>
                         {!isWidget && (
                            <div className="flex gap-1 ml-2 flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                               <button onClick={() => handleDeleteClick(source.id)} className="text-slate-300 hover:text-red-500 p-1"><svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button>
                            </div>
                         )}
                      </div>
                   </li>
                ))}
                {filteredSources.length === 0 && (
                   <div className="text-center py-8 text-xs text-slate-400 flex flex-col items-center gap-2">
                      <div className="w-8 h-8 rounded-full bg-slate-50 flex items-center justify-center">
                         <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
                      </div>
                      No sources found.
                   </div>
                )}
             </ul>
          </div>
        </div>
      </div>
      
      {/* Delete Modal */}
      {itemsToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-brand-black/40 backdrop-blur-sm">
           <div className="bg-white rounded-lg p-6 max-w-sm w-full shadow-xl">
              <h3 className="font-bold text-lg mb-2">Delete Source?</h3>
              <p className="text-sm text-slate-600 mb-6">This cannot be undone.</p>
              <div className="flex justify-end gap-3">
                 <button onClick={cancelDelete} className="px-4 py-2 bg-slate-100 rounded text-sm font-bold text-slate-600">Cancel</button>
                 <button onClick={confirmDelete} className="px-4 py-2 bg-brand-red text-white rounded text-sm font-bold">Delete</button>
              </div>
           </div>
        </div>
      )}
    </>
  );
};
