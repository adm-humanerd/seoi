import React, { useState, useRef } from 'react';
import { SourceMaterial } from '../types.ts';
import { processUploadedFile, extractContentFromUrl } from '../services/geminiService.ts';

interface KnowledgeBaseProps {
  sources: SourceMaterial[];
  onAddSource: (source: SourceMaterial) => Promise<void>;
  onDeleteSource: (id: string) => void;
  viewMode?: 'widget' | 'full';
}

export const KnowledgeBase: React.FC<KnowledgeBaseProps> = ({ sources, onAddSource, onDeleteSource, viewMode = 'full' }) => {
  const [urlInput, setUrlInput] = useState('');
  const [processingStatus, setProcessingStatus] = useState<string | null>(null);
  const [processingDetail, setProcessingDetail] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleUrlAdd = async () => {
    if (!urlInput.trim()) return;
    setProcessingStatus("URL 분석 중...");
    setProcessingDetail("콘텐츠를 추출하고 있습니다.");

    try {
      const { title, content, links } = await extractContentFromUrl(urlInput);
      const newSource: SourceMaterial = {
        id: crypto.randomUUID(),
        title,
        content,
        type: 'url',
        category: 'STYLE', // Default to Style for simplicity, or user can change
        dateAdded: Date.now(),
        metadata: { url: urlInput, links }
      };
      await onAddSource(newSource);
      setUrlInput('');
    } catch (e: any) {
      alert(`URL 추가 실패: ${e.message}`);
    } finally {
      setProcessingStatus(null);
      setProcessingDetail(null);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setProcessingStatus("파일 분석 중...");
    setProcessingDetail("텍스트를 추출하고 있습니다 (시간이 걸릴 수 있습니다).");

    try {
      const { title, content } = await processUploadedFile(file);
      const newSource: SourceMaterial = {
        id: crypto.randomUUID(),
        title,
        content,
        type: 'file',
        category: 'STYLE',
        dateAdded: Date.now()
      };
      await onAddSource(newSource);
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch (e: any) {
      alert(`파일 업로드 실패: ${e.message}`);
    } finally {
      setProcessingStatus(null);
      setProcessingDetail(null);
    }
  };

  const isWidget = viewMode === 'widget';

  return (
    <div className={`bg-white rounded-2xl shadow-sm border border-slate-200 h-full flex flex-col overflow-hidden ${isWidget ? 'p-0 border-0 shadow-none' : 'p-6'}`}>
      
      {!isWidget && (
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-xl font-bold text-brand-black flex items-center gap-2">
            <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-brand-sage"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>
            지식 베이스
          </h2>
          <span className="text-xs bg-slate-100 text-slate-500 px-2 py-1 rounded-lg font-bold">
            {sources.length} Sources
          </span>
        </div>
      )}

      {/* Input Area */}
      <div id="tutorial-kb-input-area" className="flex-shrink-0 space-y-4 mb-4">
         {/* 1. File Upload */}
         <div 
           onClick={() => !processingStatus && fileInputRef.current?.click()}
           className={`border-2 border-dashed border-slate-200 rounded-xl p-4 flex flex-col items-center justify-center text-center cursor-pointer transition-all hover:border-brand-sage hover:bg-brand-sage/5 ${processingStatus ? 'opacity-50 pointer-events-none' : ''}`}
         >
            <input type="file" ref={fileInputRef} className="hidden" accept=".pdf,.docx,.txt,.md,.pptx,image/*" onChange={handleFileUpload} />
            <div className="w-8 h-8 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mb-2">
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
            </div>
            <p className="text-xs font-bold text-slate-600">파일 업로드 (PDF, Word, 이미지)</p>
         </div>

         {/* 2. URL Input */}
         <div className={`relative bg-white rounded-xl transition-all shadow-sm group focus-within:ring-2 focus-within:ring-brand-black ${processingStatus ? 'ring-2 ring-brand-sage' : ''}`}>
            {processingStatus && (
               <div className="absolute inset-0 bg-white/95 z-20 rounded-xl flex flex-col items-center justify-center text-center p-4">
                  <span className="animate-spin w-5 h-5 border-2 border-brand-sage border-t-transparent rounded-full mb-2"></span>
                  <span className="text-xs font-bold text-brand-sage">{processingStatus}</span>
                  {processingDetail && (
                     <span className="text-[10px] text-slate-400 mt-1 max-w-full truncate px-4">{processingDetail}</span>
                  )}
               </div>
            )}
            
            <div className="flex items-center px-4 py-3 bg-white border border-slate-200 rounded-xl focus-within:border-brand-black/50 transition-colors">
               <div className="flex-1">
                  <textarea 
                     placeholder="URL을 입력하세요 (블로그, 뉴스, 유튜브, SNS...)" 
                     value={urlInput} 
                     onChange={(e) => setUrlInput(e.target.value)} 
                     className="w-full bg-transparent border-none focus:ring-0 resize-none min-h-[24px] max-h-[100px] placeholder:text-slate-400 text-slate-700 text-sm p-0 leading-relaxed"
                     rows={urlInput.includes('\n') ? 3 : 1}
                     onKeyDown={(e) => { 
                        if(e.key === 'Enter' && !e.shiftKey) {
                           e.preventDefault();
                           handleUrlAdd(); 
                        }
                     }}
                   />
               </div>
               <button 
                  onClick={handleUrlAdd} 
                  disabled={!urlInput.trim() || !!processingStatus}
                  className="ml-2 w-8 h-8 flex items-center justify-center bg-slate-100 hover:bg-brand-black hover:text-white text-slate-500 rounded-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed disabled:bg-slate-50 flex-shrink-0"
                  title="추가"
               >
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 10 4 15 9 20"/><path d="M20 4v7a4 4 0 0 1-4 4H4"/></svg>
               </button>
            </div>
         </div>
      </div>

      {/* Source List */}
      <div className="flex-1 overflow-y-auto custom-scrollbar">
         {sources.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center p-4 text-slate-400 border-2 border-dashed border-slate-100 rounded-xl">
               <p className="text-xs">등록된 소스가 없습니다.</p>
            </div>
         ) : (
            <div className="space-y-2">
               {sources.map((source) => (
                  <div key={source.id} className="group bg-white border border-slate-100 hover:border-brand-black/20 rounded-lg p-3 transition-all hover:shadow-sm flex items-start justify-between">
                     <div className="flex items-start gap-3 overflow-hidden">
                        <div className="mt-0.5 min-w-[16px]">
                           {source.type === 'file' ? '📄' : '🔗'}
                        </div>
                        <div className="flex flex-col min-w-0">
                           <span className="text-xs font-bold text-slate-700 truncate block max-w-[200px]">{source.title}</span>
                           <span className="text-[10px] text-slate-400">{source.category} • {new Date(source.dateAdded).toLocaleDateString()}</span>
                        </div>
                     </div>
                     <button 
                       onClick={() => onDeleteSource(source.id)}
                       className="text-slate-300 hover:text-red-500 p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                     >
                       <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                     </button>
                  </div>
               ))}
            </div>
         )}
      </div>
    </div>
  );
};