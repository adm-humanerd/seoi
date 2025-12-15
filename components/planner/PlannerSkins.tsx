
import React, { useState } from 'react';
import { Editor } from '@tiptap/react';
import { ContentType } from '../../types.ts';

interface EditorSkinProps {
  type: ContentType;
  children: React.ReactNode;
  profileName?: string;
  charCount: number;
  editor: Editor | null;
}

const PLATFORM_LIMITS: Record<string, number> = {
  [ContentType.INSTAGRAM]: 2200,
  [ContentType.LINKEDIN]: 3000,
};

// --- SINGLE EDITOR SKIN (Instagram, LinkedIn, Blog) ---
export const EditorSkin: React.FC<EditorSkinProps> = ({ type, children, profileName, charCount, editor }) => {
  const initials = profileName ? profileName.charAt(0).toUpperCase() : 'M';
  const limit = PLATFORM_LIMITS[type] || 0;

  const renderCharacterCount = () => {
    if (limit === 0) return null;
    const isOverLimit = charCount > limit;
    const percentage = (charCount / limit) * 100;
    const isNearLimit = percentage >= 90;

    return (
      <div className={`text-[10px] font-mono font-bold px-3 py-2 text-right transition-colors ${isOverLimit ? 'text-red-500 animate-pulse' : isNearLimit ? 'text-orange-500' : 'text-slate-400'}`}>
        {charCount} / {limit}자
      </div>
    );
  };

  // 1. INSTAGRAM
  if (type === ContentType.INSTAGRAM) {
    return (
      <div className="w-full max-w-[400px] mx-auto bg-white border border-slate-200 rounded-xl shadow-sm font-sans overflow-hidden my-8 ring-8 ring-slate-900/5">
         <div className="flex items-center justify-between p-3 border-b border-slate-100 bg-white z-10 relative">
            <div className="flex items-center gap-2">
               <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-yellow-400 via-red-500 to-purple-500 p-[2px]">
                  <div className="w-full h-full bg-white rounded-full p-[2px]">
                     <div className="w-full h-full bg-slate-200 rounded-full flex items-center justify-center text-[10px] font-bold">
                        {initials}
                     </div>
                  </div>
               </div>
               <span className="font-bold text-sm text-brand-black">{profileName || 'username'}</span>
            </div>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/></svg>
         </div>
         <div className="w-full aspect-square bg-slate-50 flex flex-col items-center justify-center text-slate-300 gap-2 border-b border-slate-50">
            <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
            <span className="text-xs font-bold text-slate-300">이미지 영역</span>
         </div>
         <div className="p-3 bg-white">
            <div className="flex justify-between mb-3">
               <div className="flex gap-4 text-brand-black">
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg>
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"></path></svg>
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><line x1="22" y1="2" x2="11" y2="13"></line><polygon points="22 2 15 22 11 13 2 9 22 2"></polygon></svg>
               </div>
               <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2-2z"></path></svg>
            </div>
            <div className="font-bold text-sm mb-2">좋아요 1,234개</div>
            <div className="text-sm leading-snug">
               <span className="font-bold mr-2">{profileName || 'username'}</span>
               <div className="instagram-caption">{children}</div>
            </div>
            <div className="text-[10px] text-slate-400 mt-2 uppercase flex justify-between items-center">
                <span>2시간 전</span>
                {renderCharacterCount()}
            </div>
         </div>
      </div>
    );
  }

  // 2. LINKEDIN
  if (type === ContentType.LINKEDIN) {
    return (
      <div className="w-full max-w-[550px] mx-auto bg-white border border-slate-300 rounded-lg shadow-sm my-8 font-sans">
         <div className="p-3 border-b border-slate-100 flex items-center justify-between bg-[#F3F2EF] rounded-t-lg">
            <h4 className="font-bold text-slate-600 text-sm">게시물 만들기</h4>
            <button className="text-slate-500 hover:bg-slate-200 p-1 rounded-full"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button>
         </div>
         <div className="p-4 bg-white">
            <div className="flex items-center gap-3 mb-4">
               <div className="w-12 h-12 rounded-full bg-brand-black text-white flex items-center justify-center font-bold text-lg">{initials}</div>
               <div>
                  <div className="font-bold text-sm text-slate-800 flex items-center gap-1">
                      {profileName || 'Name'} <span className="text-xs font-normal text-slate-500">• 나</span>
                  </div>
                  <button className="flex items-center gap-1 text-xs text-slate-600 font-bold border border-slate-600 rounded-full px-2 py-0.5 mt-0.5 hover:bg-slate-100 hover:border-slate-800 transition-colors">
                     <span>전체 공개</span>
                  </button>
               </div>
            </div>
            <div className="min-h-[200px] text-slate-800 leading-relaxed text-[15px] linkedin-content">{children}</div>
            <div className="flex items-center gap-4 mt-6 pt-2 border-t border-slate-100 text-slate-500">
               {/* Dummy Buttons */}
               <button className="p-2 hover:bg-slate-100 rounded-full">Like</button>
               <button className="p-2 hover:bg-slate-100 rounded-full">Comment</button>
               <button className="p-2 hover:bg-slate-100 rounded-full">Share</button>
               <div className="flex-1"></div>
               {renderCharacterCount()}
            </div>
         </div>
      </div>
    );
  }

  // DEFAULT (Blog, Memo, etc)
  return (
    <div className="w-full max-w-3xl mx-auto h-full bg-white px-8 md:px-12 py-10 shadow-sm border-x border-slate-100 min-h-screen">
       {children}
       {limit > 0 && <div className="mt-4 border-t border-slate-100">{renderCharacterCount()}</div>}
    </div>
  );
};

// --- NEW COMPONENT: THREAD DECK (X / Threads) ---
interface ThreadDeckProps {
  type: ContentType;
  profileName?: string;
  items: string[];
  onItemsChange: (items: string[]) => void;
  isMobile?: boolean;
}

export const ThreadDeck: React.FC<ThreadDeckProps> = ({ type, profileName, items, onItemsChange, isMobile = false }) => {
  const initials = profileName ? profileName.charAt(0).toUpperCase() : 'M';
  const limit = type === ContentType.X_TWITTER ? 280 : 500;
  
  // Track focused card to highlight border or show tools
  const [focusedIndex, setFocusedIndex] = useState<number | null>(null);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);

  const handleUpdateItem = (index: number, value: string) => {
    const newItems = [...items];
    newItems[index] = value;
    onItemsChange(newItems);
  };

  const handleAddItem = (index: number) => {
    const newItems = [...items];
    newItems.splice(index + 1, 0, ""); // Insert empty string after current
    onItemsChange(newItems);
  };

  const handleRemoveItem = (index: number) => {
    if (items.length <= 1) {
       // Just clear it if it's the last one
       onItemsChange([""]);
       return;
    }
    const newItems = items.filter((_, i) => i !== index);
    onItemsChange(newItems);
  };

  const handleCopyItem = (text: string, index: number) => {
    navigator.clipboard.writeText(text);
    setCopiedIndex(index);
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  return (
    <div className="w-full max-w-[500px] mx-auto py-8">
       {items.map((content, index) => {
          const isLast = index === items.length - 1;
          const charCount = content.length;
          const isOverLimit = charCount > limit;
          
          return (
             <div key={index} className="relative flex gap-3 mb-2 group/card">
                {/* Left Column: Avatar & Thread Line */}
                <div className="flex flex-col items-center">
                   <div className="w-10 h-10 rounded-full bg-slate-200 border border-slate-300 flex items-center justify-center font-bold text-sm text-slate-600 shrink-0 z-10">
                      {initials}
                   </div>
                   {!isLast && (
                      <div className="w-0.5 flex-1 bg-slate-200 my-2"></div>
                   )}
                </div>

                {/* Right Column: Input Card */}
                <div className="flex-1 pb-4">
                   <div className="flex items-baseline justify-between mb-1">
                      <span className="font-bold text-sm text-brand-black">{profileName || 'User'}</span>
                      <div className={`flex gap-2 transition-opacity ${isMobile ? 'opacity-100' : 'opacity-0 group-hover/card:opacity-100'}`}>
                         <button 
                            onClick={() => handleCopyItem(content, index)}
                            className={`text-[10px] font-bold px-2 py-0.5 rounded transition-colors ${copiedIndex === index ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-500 hover:text-brand-black'}`}
                         >
                            {copiedIndex === index ? '복사됨' : '복사'}
                         </button>
                         <button 
                            onClick={() => handleRemoveItem(index)}
                            className="text-[10px] font-bold text-slate-300 hover:text-red-500 px-1"
                            title="삭제"
                         >
                            ✕
                         </button>
                      </div>
                   </div>
                   
                   <div className={`relative bg-white border rounded-xl shadow-sm transition-all ${focusedIndex === index ? 'border-brand-black ring-1 ring-brand-black' : 'border-slate-200'}`}>
                      <textarea
                         value={content}
                         onChange={(e) => {
                            handleUpdateItem(index, e.target.value);
                            // Auto-resize
                            e.target.style.height = 'auto';
                            e.target.style.height = e.target.scrollHeight + 'px';
                         }}
                         onFocus={() => setFocusedIndex(index)}
                         onBlur={() => setFocusedIndex(null)}
                         placeholder={index === 0 ? "스레드 시작하기..." : "내용을 입력하세요..."}
                         className="w-full bg-transparent p-3 text-sm leading-relaxed outline-none resize-none min-h-[80px] overflow-hidden"
                         rows={3}
                      />
                      <div className={`px-3 py-2 text-[10px] font-mono text-right border-t border-slate-50 flex justify-between items-center ${isOverLimit ? 'text-red-500 font-bold' : 'text-slate-400'}`}>
                         <span>{index + 1} / {items.length}</span>
                         <span>{charCount} / {limit}</span>
                      </div>
                   </div>

                   {/* Add Button (Visual Cue) */}
                   <div className={`flex justify-center mt-2 transition-opacity ${isMobile ? 'opacity-100' : 'opacity-0 group-hover/card:opacity-100'}`}>
                      <button 
                         onClick={() => handleAddItem(index)}
                         className="text-xs text-brand-sage font-bold hover:bg-brand-sage/10 px-3 py-1 rounded-full transition-colors flex items-center gap-1"
                      >
                         <span>+</span> 답글 추가
                      </button>
                   </div>
                </div>
             </div>
          );
       })}
       
       {/* Global Add Button at bottom if list is empty or for convenience */}
       {items.length === 0 && (
          <button 
             onClick={() => onItemsChange([""])}
             className="w-full py-4 border-2 border-dashed border-slate-200 rounded-xl text-slate-400 font-bold hover:text-brand-sage hover:border-brand-sage transition-all"
          >
             + 새 스레드 시작하기
          </button>
       )}
    </div>
  );
};
