
import React from 'react';
import { Editor } from '@tiptap/react';
import { ContentType } from '../../types.ts';

// --- EDITOR SKIN (Wrapper) ---
interface EditorSkinProps {
  type: ContentType;
  profileName?: string;
  charCount: number;
  editor: Editor | null;
  children: React.ReactNode;
}

export const EditorSkin: React.FC<EditorSkinProps> = ({ type, profileName, charCount, editor, children }) => {
  const isInstagram = type === ContentType.INSTAGRAM;
  const isTwitter = type === ContentType.X_TWITTER;
  const isThreads = type === ContentType.THREADS;

  if (isInstagram) {
    return (
      <div className="max-w-sm mx-auto my-8 bg-white border border-slate-200 rounded-[2rem] shadow-2xl overflow-hidden relative">
         <div className="bg-slate-50 p-4 border-b border-slate-100 flex items-center gap-3">
            <div className="w-8 h-8 bg-gradient-to-tr from-yellow-400 via-red-500 to-purple-500 rounded-full p-[2px]">
               <div className="w-full h-full bg-white rounded-full p-0.5">
                  <div className="w-full h-full bg-slate-200 rounded-full overflow-hidden">
                     {/* Avatar placeholder */}
                  </div>
               </div>
            </div>
            <span className="text-sm font-bold text-slate-800">{profileName || 'username'}</span>
         </div>
         <div className="min-h-[400px] bg-white p-4 text-sm leading-relaxed">
            {children}
         </div>
         <div className="p-4 border-t border-slate-50 flex justify-between text-xs text-slate-400">
            <span>{charCount} / 2200</span>
            <span>#HashTag</span>
         </div>
      </div>
    );
  }

  // Default / Blog Skin
  return (
    <div className="max-w-3xl mx-auto my-8 min-h-[600px] bg-white p-8 md:p-12 shadow-sm border border-slate-100 rounded-xl relative">
       {children}
       <div className="absolute bottom-4 right-8 text-xs text-slate-300 font-mono">
          {charCount} chars
       </div>
    </div>
  );
};

// --- THREAD DECK (For X / Threads) ---
interface ThreadDeckProps {
  type: ContentType;
  profileName?: string;
  items: string[];
  onItemsChange: (items: string[]) => void;
}

export const ThreadDeck: React.FC<ThreadDeckProps> = ({ type, profileName, items, onItemsChange }) => {
  const handleItemChange = (index: number, val: string) => {
     const newItems = [...items];
     newItems[index] = val;
     onItemsChange(newItems);
  };

  const handleAddItem = (index: number) => {
     const newItems = [...items];
     newItems.splice(index + 1, 0, "");
     onItemsChange(newItems);
  };

  const handleRemoveItem = (index: number) => {
     if (items.length <= 1) return;
     const newItems = items.filter((_, i) => i !== index);
     onItemsChange(newItems);
  };

  return (
    <div className="max-w-md mx-auto my-8 space-y-4">
       {items.map((text, index) => (
          <div key={index} className="relative group">
             {/* Connector Line */}
             {index < items.length - 1 && (
                <div className="absolute left-[28px] top-12 bottom-[-16px] w-0.5 bg-slate-200 z-0"></div>
             )}
             
             <div className="flex gap-4 relative z-10">
                <div className="flex flex-col items-center">
                   <div className="w-10 h-10 rounded-full bg-slate-200 border-2 border-white shadow-sm flex items-center justify-center font-bold text-xs text-slate-500">
                      {profileName?.charAt(0) || 'U'}
                   </div>
                </div>
                <div className="flex-1 bg-white p-4 rounded-xl border border-slate-200 shadow-sm group-hover:border-slate-300 transition-colors">
                   <div className="flex justify-between mb-2">
                      <span className="font-bold text-sm text-brand-black">{profileName}</span>
                      <button onClick={() => handleRemoveItem(index)} className="text-slate-300 hover:text-red-400">×</button>
                   </div>
                   <textarea
                      value={text}
                      onChange={(e) => handleItemChange(index, e.target.value)}
                      className="w-full text-sm resize-none outline-none bg-transparent"
                      rows={3}
                      placeholder="무슨 일이 일어나고 있나요?"
                   />
                </div>
             </div>

             {/* Add Button */}
             <div className="flex justify-center mt-2 opacity-0 group-hover:opacity-100 transition-opacity">
                <button 
                   onClick={() => handleAddItem(index)}
                   className="text-xs text-brand-sage font-bold hover:bg-brand-sage/10 px-3 py-1 rounded-full transition-colors flex items-center gap-1"
                >
                   <span>+</span> 답글 추가
                </button>
             </div>
          </div>
       ))}
    </div>
  );
};
