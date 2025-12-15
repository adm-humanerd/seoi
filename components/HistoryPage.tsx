
import React, { useState } from 'react';
import { GeneratedContent, DigitalTwinProfile } from '../types.ts';
import { markdownToHtml } from '../utils/editorUtils.ts';

interface HistoryPageProps {
  history: GeneratedContent[];
  profiles: DigitalTwinProfile[];
  activeProfileId: string | null;
  onUpdateContent: (content: GeneratedContent) => void;
  onDeleteContent: (id: string) => void;
  onLearnStyle: (content: string, topic: string, profileId: string) => Promise<boolean>;
}

export const HistoryPage: React.FC<HistoryPageProps> = ({
  history,
  profiles,
  activeProfileId,
  onDeleteContent
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [selectedItem, setSelectedItem] = useState<GeneratedContent | null>(null);

  const filteredHistory = history.filter(h => !activeProfileId || h.profileId === activeProfileId);

  return (
    <div className="h-full flex flex-col bg-slate-50">
      <div className="p-6 border-b border-slate-200 bg-white flex justify-between items-center">
         <div>
            <h2 className="text-xl font-bold text-brand-black">히스토리</h2>
            <p className="text-sm text-slate-500">생성된 콘텐츠 보관함입니다.</p>
         </div>
      </div>

      <div className="flex-1 overflow-hidden flex">
         {/* List */}
         <div className="w-full md:w-1/3 bg-white border-r border-slate-200 overflow-y-auto p-4 space-y-2">
            {filteredHistory.length === 0 ? (
                <div className="text-center py-10 text-slate-400 text-sm">기록이 없습니다.</div>
            ) : (
                filteredHistory.map(item => (
                    <div 
                        key={item.id} 
                        onClick={() => setSelectedItem(item)}
                        className={`p-4 rounded-xl border cursor-pointer transition-all hover:shadow-md ${selectedItem?.id === item.id ? 'bg-brand-sage/5 border-brand-sage ring-1 ring-brand-sage' : 'bg-white border-slate-200 hover:border-slate-300'}`}
                    >
                        <div className="flex justify-between items-start mb-2">
                            <span className="text-[10px] font-bold bg-slate-100 text-slate-500 px-2 py-0.5 rounded uppercase">
                                {item.contentType}
                            </span>
                            <span className="text-[10px] text-slate-400">
                                {new Date(item.createdAt).toLocaleDateString()}
                            </span>
                        </div>
                        <h4 className="font-bold text-brand-black text-sm mb-1 line-clamp-1">{item.originalTopic}</h4>
                        <div className="flex justify-end gap-2 mt-2 opacity-0 hover:opacity-100 transition-opacity">
                            <button 
                                onClick={(e) => { e.stopPropagation(); onDeleteContent(item.id); }}
                                className="text-xs text-red-400 hover:text-red-600 font-bold"
                            >
                                삭제
                            </button>
                        </div>
                    </div>
                ))
            )}
         </div>

         {/* Preview */}
         <div className="hidden md:flex flex-1 bg-slate-50 p-8 overflow-y-auto justify-center">
            {selectedItem ? (
                <div className="max-w-2xl w-full bg-white rounded-2xl shadow-sm border border-slate-200 p-8 min-h-[500px]">
                    <h2 className="text-2xl font-bold text-brand-black mb-6 pb-4 border-b border-slate-100">
                        {selectedItem.originalTopic}
                    </h2>
                    <div 
                        className="prose prose-slate max-w-none"
                        dangerouslySetInnerHTML={{ __html: selectedItem.content.includes('<') ? selectedItem.content : markdownToHtml(selectedItem.content) }}
                    />
                </div>
            ) : (
                <div className="flex flex-col items-center justify-center text-slate-400">
                    <div className="text-4xl mb-4 grayscale opacity-30">📄</div>
                    <p>목록에서 콘텐츠를 선택하세요.</p>
                </div>
            )}
         </div>
      </div>
    </div>
  );
};
