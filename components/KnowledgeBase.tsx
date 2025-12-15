
import React, { useState } from 'react';
import { SourceMaterial, DigitalTwinProfile } from '../types.ts';
import { processUploadedFile } from '../services/geminiService.ts';

interface KnowledgeBaseProps {
  sources: SourceMaterial[];
  profiles: DigitalTwinProfile[];
  onAddSource: (source: SourceMaterial) => Promise<void>;
  onUpdateSource: (source: SourceMaterial) => Promise<void>;
  onDeleteSources: (ids: string[]) => Promise<void>;
  activeProfileId: string | null;
  isMobile?: boolean;
  showGuidance?: boolean;
}

export const KnowledgeBase: React.FC<KnowledgeBaseProps> = ({
  sources,
  profiles,
  onAddSource,
  onUpdateSource,
  onDeleteSources,
  activeProfileId,
  isMobile,
  showGuidance
}) => {
  const [inputType, setInputType] = useState<'FILE' | 'URL' | 'TEXT'>('URL');
  const [urlInput, setUrlInput] = useState('');
  const [textInput, setTextInput] = useState('');
  const [titleInput, setTitleInput] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [category, setCategory] = useState<'STYLE' | 'KNOWLEDGE'>('STYLE');

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setIsProcessing(true);
      try {
        const file = e.target.files[0];
        const result = await processUploadedFile(file);
        
        const newSource: SourceMaterial = {
          id: Date.now().toString(),
          title: result.title,
          content: result.content,
          type: 'file',
          category: category,
          dateAdded: Date.now(),
          metadata: { profileId: activeProfileId }
        };
        await onAddSource(newSource);
      } catch (error) {
        alert("파일 처리 실패");
      } finally {
        setIsProcessing(false);
        e.target.value = ''; // Reset
      }
    }
  };

  const handleAddUrl = async () => {
    if (!urlInput) return;
    setIsProcessing(true);
    // In a real app, we would scrape the URL here. For now, we simulate or store URL.
    try {
        const newSource: SourceMaterial = {
            id: Date.now().toString(),
            title: urlInput, // Ideally fetched
            content: `URL Content from ${urlInput}`, // Placeholder for scraping
            type: 'url',
            category: category,
            dateAdded: Date.now(),
            metadata: { url: urlInput, profileId: activeProfileId }
        };
        await onAddSource(newSource);
        setUrlInput('');
    } finally {
        setIsProcessing(false);
    }
  };

  const handleAddText = async () => {
    if (!textInput || !titleInput) return;
    const newSource: SourceMaterial = {
        id: Date.now().toString(),
        title: titleInput,
        content: textInput,
        type: 'text',
        category: category,
        dateAdded: Date.now(),
        metadata: { profileId: activeProfileId }
    };
    await onAddSource(newSource);
    setTextInput('');
    setTitleInput('');
  };

  const handleDeleteClick = (id: string) => {
    if (window.confirm("정말 삭제하시겠습니까?")) {
        onDeleteSources([id]);
    }
  };

  const filteredSources = sources.filter(s => !activeProfileId || s.metadata?.profileId === activeProfileId);

  return (
    <div className="h-full flex flex-col bg-white overflow-hidden">
      <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50">
        <div>
            <h2 className="text-xl font-bold text-brand-black">지식 베이스</h2>
            <p className="text-sm text-slate-500">AI가 학습할 자료를 관리합니다.</p>
        </div>
        <div className="flex bg-white rounded-lg p-1 border border-slate-200">
            <button 
                onClick={() => setCategory('STYLE')}
                className={`px-3 py-1 text-xs font-bold rounded-md transition-colors ${category === 'STYLE' ? 'bg-brand-sage text-brand-black' : 'text-slate-400'}`}
            >
                STYLE (말투)
            </button>
            <button 
                onClick={() => setCategory('KNOWLEDGE')}
                className={`px-3 py-1 text-xs font-bold rounded-md transition-colors ${category === 'KNOWLEDGE' ? 'bg-brand-sage text-brand-black' : 'text-slate-400'}`}
            >
                KNOWLEDGE (지식)
            </button>
        </div>
      </div>

      <div className="p-6 bg-slate-50 border-b border-slate-200" id="kb-input-section">
         <div className="flex gap-4 mb-4">
            <button onClick={() => setInputType('URL')} className={`flex-1 py-3 rounded-xl border font-bold text-sm transition-all ${inputType === 'URL' ? 'bg-white border-brand-sage text-brand-black shadow-sm' : 'bg-slate-100 border-transparent text-slate-400'}`}>🔗 URL</button>
            <button onClick={() => setInputType('FILE')} className={`flex-1 py-3 rounded-xl border font-bold text-sm transition-all ${inputType === 'FILE' ? 'bg-white border-brand-sage text-brand-black shadow-sm' : 'bg-slate-100 border-transparent text-slate-400'}`}>📂 File</button>
            <button onClick={() => setInputType('TEXT')} className={`flex-1 py-3 rounded-xl border font-bold text-sm transition-all ${inputType === 'TEXT' ? 'bg-white border-brand-sage text-brand-black shadow-sm' : 'bg-slate-100 border-transparent text-slate-400'}`}>📝 Text</button>
         </div>

         {inputType === 'URL' && (
            <div className="flex gap-2">
                <input 
                    type="text" 
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    placeholder="https://..." 
                    className="flex-1 px-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:border-brand-sage"
                />
                <button 
                    onClick={handleAddUrl}
                    disabled={isProcessing || !urlInput}
                    className="px-6 bg-brand-black text-white rounded-xl font-bold hover:bg-slate-800 disabled:opacity-50"
                >
                    추가
                </button>
            </div>
         )}

         {inputType === 'FILE' && (
            <div className="relative">
                <input 
                    type="file" 
                    onChange={handleFileUpload}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    accept=".pdf,.txt,.md,.doc,.docx"
                />
                <div className="w-full py-8 border-2 border-dashed border-slate-300 rounded-xl flex flex-col items-center justify-center text-slate-500 bg-white hover:bg-slate-50 transition-colors">
                    <span className="text-2xl mb-2">📂</span>
                    <span className="text-sm font-bold">{isProcessing ? '업로드 중...' : '클릭하여 파일 업로드 (PDF, TXT, MD)'}</span>
                </div>
            </div>
         )}

         {inputType === 'TEXT' && (
            <div className="space-y-2">
                <input 
                    type="text" 
                    value={titleInput}
                    onChange={(e) => setTitleInput(e.target.value)}
                    placeholder="제목"
                    className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-brand-sage"
                />
                <textarea 
                    value={textInput}
                    onChange={(e) => setTextInput(e.target.value)}
                    placeholder="내용을 입력하세요..."
                    className="w-full h-24 p-4 rounded-xl border border-slate-200 focus:outline-none focus:border-brand-sage resize-none"
                />
                <button 
                    onClick={handleAddText}
                    disabled={!textInput || !titleInput}
                    className="w-full py-3 bg-brand-black text-white rounded-xl font-bold hover:bg-slate-800 disabled:opacity-50"
                >
                    추가
                </button>
            </div>
         )}
      </div>

      <div className="flex-1 overflow-y-auto p-6">
         {filteredSources.length === 0 ? (
            <div className="text-center py-20 text-slate-400">
                등록된 자료가 없습니다.
            </div>
         ) : (
            <div className="grid gap-3">
                {filteredSources.map(source => (
                    <div key={source.id} className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm hover:shadow-md transition-all group flex justify-between items-start">
                        <div className="flex gap-3 overflow-hidden">
                            <div className={`w-10 h-10 rounded-lg flex items-center justify-center text-xl shrink-0 ${source.category === 'STYLE' ? 'bg-brand-sage/10 text-brand-sage' : 'bg-blue-50 text-blue-500'}`}>
                                {source.type === 'url' ? '🔗' : source.type === 'file' ? '📄' : '📝'}
                            </div>
                            <div className="min-w-0">
                                <h4 className="font-bold text-brand-black truncate">{source.title}</h4>
                                <div className="flex gap-2 text-xs text-slate-400 mt-1">
                                    <span className="uppercase font-bold">{source.category}</span>
                                    <span>•</span>
                                    <span>{new Date(source.dateAdded).toLocaleDateString()}</span>
                                </div>
                            </div>
                        </div>
                        
                        <div className="flex gap-1 opacity-100 lg:opacity-0 lg:group-hover:opacity-100 transition-opacity">
                            <button 
                            onClick={() => handleDeleteClick(source.id)} 
                            className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-md transition-colors"
                            >
                            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                            </button>
                        </div>
                    </div>
                ))}
            </div>
         )}
      </div>
    </div>
  );
};
