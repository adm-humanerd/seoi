
import React, { useMemo, useState } from 'react';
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
  [ContentType.X_TWITTER]: 280,
  [ContentType.THREADS]: 500,
};

export const EditorSkin: React.FC<EditorSkinProps> = ({ type, children, profileName, charCount, editor }) => {
  const initials = profileName ? profileName.charAt(0).toUpperCase() : 'M';
  const limit = PLATFORM_LIMITS[type] || 0;
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);

  const threadSegments = useMemo(() => {
    if (!editor || (type !== ContentType.THREADS && type !== ContentType.X_TWITTER)) return [];
    
    const segments: { text: string; length: number }[] = [];
    let currentText = "";
    let currentLen = 0;

    editor.state.doc.forEach((node) => {
      if (node.type.name === 'horizontalRule') {
        segments.push({ text: currentText.trim(), length: currentLen });
        currentText = "";
        currentLen = 0;
      } else {
        const txt = node.textContent;
        currentText += txt + "\n\n";
        currentLen += txt.length; 
      }
    });
    segments.push({ text: currentText.trim(), length: currentLen });
    
    return segments;
  }, [editor, charCount, type]);

  const handleCopySegment = (text: string, index: number) => {
    navigator.clipboard.writeText(text);
    setCopiedIndex(index);
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  const renderCharacterCount = () => {
    if (limit === 0) return null;
    
    let isOverLimit = false;
    let maxLen = charCount;

    if (type === ContentType.THREADS || type === ContentType.X_TWITTER) {
        maxLen = Math.max(...threadSegments.map(s => s.length), 0);
        isOverLimit = maxLen > limit;
    } else {
        isOverLimit = charCount > limit;
    }

    const percentage = (maxLen / limit) * 100;
    const isNearLimit = percentage >= 90;

    return (
      <div className={`text-[10px] font-mono font-bold px-3 py-2 text-right transition-colors ${isOverLimit ? 'text-red-500 animate-pulse' : isNearLimit ? 'text-orange-500' : 'text-slate-400'}`}>
        {(type === ContentType.THREADS || type === ContentType.X_TWITTER) ? 'Max ' : ''}{maxLen} / {limit}자
      </div>
    );
  };

  const handleAddThread = () => {
    if (editor) {
      (editor.chain().focus() as any).setHorizontalRule().createParagraphNear().run();
    }
  };

  const ThreadCopyBar = () => (
    <div className="flex flex-wrap gap-2 px-4 pb-4 pt-2 border-t border-slate-100 bg-slate-50/50">
        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider self-center mr-2">
            개별 복사
        </span>
        {threadSegments.map((seg, idx) => (
            <button
                key={idx}
                onClick={() => handleCopySegment(seg.text, idx)}
                className={`text-[10px] px-2.5 py-1.5 rounded-lg border font-bold transition-all flex items-center gap-1.5 ${copiedIndex === idx ? 'bg-green-100 text-green-700 border-green-200' : 'bg-white text-slate-500 border-slate-200 hover:border-slate-300 hover:text-slate-700'}`}
                title={seg.text.substring(0, 50) + "..."}
            >
                {copiedIndex === idx ? (
                    <>
                        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4"><polyline points="20 6 9 17 4 12"/></svg>
                        복사됨
                    </>
                ) : (
                    <>
                        <span>#{idx + 1}</span>
                        <span className={`text-[9px] ${seg.length > limit ? 'text-red-500' : 'opacity-50'}`}>({seg.length}자)</span>
                    </>
                )}
            </button>
        ))}
    </div>
  );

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

  // 3. THREADS
  if (type === ContentType.THREADS) {
    return (
      <div 
        className="w-full max-w-[500px] mx-auto bg-slate-50 border border-slate-200 rounded-xl shadow-sm my-8 relative threads-skin overflow-hidden"
        // @ts-ignore
        style={{ '--profile-initial': `"${initials}"` }}
      >
        {/* Updated CSS for Thread Boxes */}
        <style>{`
          .threads-skin .ProseMirror { min-height: 100px; padding: 20px; outline: none; }
          
          /* Main Thread Container Line (Invisible scaffolding, visual is on elements) */
          .threads-skin .ProseMirror > * { position: relative; z-index: 10; }

          /* First Item - Avatar */
          .threads-skin .ProseMirror::before { content: "${initials}"; position: absolute; top: 24px; left: 20px; width: 36px; height: 36px; border-radius: 50%; background: #000; color: #fff; display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 14px; z-index: 20; }
          
          /* Connecting Line for First Item */
          .threads-skin .ProseMirror::after { content: ""; position: absolute; top: 64px; left: 37px; width: 2px; height: 30px; background: #E5E7EB; z-index: 0; }

          /* Paragraphs look like cards if they are not inside hr blocks? Tiptap structure is flat. 
             We style paragraphs to look clean on the gray bg 
          */
          .threads-skin .ProseMirror > p, .threads-skin .ProseMirror > ul, .threads-skin .ProseMirror > ol, .threads-skin .ProseMirror > blockquote {
             background: white;
             padding: 12px 16px;
             border-radius: 12px;
             border: 1px solid #E5E7EB;
             margin-bottom: 0;
             margin-left: 48px; /* Space for avatar line */
             box-shadow: 0 1px 2px rgba(0,0,0,0.02);
          }
          
          .threads-skin .ProseMirror > *:not(:last-child) {
             margin-bottom: 12px;
          }

          .threads-skin .ProseMirror p.is-editor-empty:first-child::before { color: #9CA3AF; content: "스레드 시작하기..."; float: left; height: 0; pointer-events: none; }

          /* HR acts as the "Next Thread" separator */
          .threads-skin .ProseMirror hr { 
             border: none; 
             margin: 20px 0; 
             height: 40px; 
             position: relative; 
             background: transparent; 
             display: block; 
          }
          
          /* Next Avatar on HR */
          .threads-skin .ProseMirror hr::before { 
             content: var(--profile-initial); 
             position: absolute; 
             top: 50%; transform: translateY(-50%);
             left: 0; 
             width: 36px; height: 36px; 
             border-radius: 50%; 
             background: #000; color: #fff; 
             display: flex; align-items: center; justify-content: center; 
             font-weight: 700; font-size: 14px; 
             z-index: 10; 
             box-shadow: 0 0 0 4px #f8fafc; /* Match bg to hide line behind */
          }
          
          /* Connector Line spanning through HR gap */
          .threads-skin .ProseMirror hr::after { 
             content: ""; 
             position: absolute; 
             top: -20px; /* Connect to prev */
             bottom: -20px; /* Connect to next */
             left: 17px; 
             width: 2px; 
             background: #E5E7EB; 
             z-index: 0; 
          }
        `}</style>
        <div className="relative z-10">{children}</div>
        
        {/* Action Bar */}
        <div className="flex gap-3 pl-[64px] pb-4 pt-2 cursor-pointer group opacity-60 hover:opacity-100 transition-opacity bg-slate-50 border-t border-slate-100" onClick={handleAddThread}>
           <div className="text-slate-400 text-sm flex items-center gap-2">
              <span className="w-5 h-5 rounded-full border border-slate-300 flex items-center justify-center text-[10px]">+</span>
              스레드 추가 (구분선)
           </div>
        </div>
        <ThreadCopyBar />
        <div className="flex justify-between items-center border-t border-slate-200 bg-white pt-2 px-4 pb-2">
           <span className="text-xs text-slate-400">누구에게나 답글 허용</span>
           {renderCharacterCount()}
        </div>
      </div>
    );
  }

  // 4. X (TWITTER)
  if (type === ContentType.X_TWITTER) {
    return (
      <div 
        className="w-full max-w-[500px] mx-auto bg-slate-50 border border-slate-200 rounded-xl shadow-sm my-8 relative x-skin overflow-hidden"
        // @ts-ignore
        style={{ '--profile-initial': `"${initials}"` }}
      >
        <style>{`
          .x-skin .ProseMirror { min-height: 80px; padding: 20px; outline: none; }
          .x-skin .ProseMirror::before { content: "${initials}"; position: absolute; top: 24px; left: 20px; width: 40px; height: 40px; border-radius: 50%; background: #E2E8F0; color: #475569; display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 16px; z-index: 10; }
          .x-skin .ProseMirror::after { content: ""; position: absolute; top: 68px; left: 39px; width: 2px; height: 20px; background: #CBD5E1; z-index: 0; }
          
          /* Card Style for Tweet Content */
          .x-skin .ProseMirror > p, .x-skin .ProseMirror > ul, .x-skin .ProseMirror > blockquote {
             background: white;
             padding: 12px;
             border-radius: 12px;
             border: 1px solid #E2E8F0;
             margin-left: 56px;
             font-size: 15px;
             line-height: 1.5;
             margin-bottom: 0;
          }
          .x-skin .ProseMirror > *:not(:last-child) { margin-bottom: 12px; }

          .x-skin .ProseMirror p.is-editor-empty:first-child::before { color: #536471; content: "무슨 일이 일어나고 있나요?"; float: left; height: 0; pointer-events: none; }
          
          /* HR as Thread Splitter */
          .x-skin .ProseMirror hr { 
             border: none; 
             margin: 20px 0; 
             height: 50px; 
             position: relative; 
             background: transparent; 
             display: block; 
          }
          .x-skin .ProseMirror hr::before { 
             content: var(--profile-initial); 
             position: absolute; 
             top: 50%; transform: translateY(-50%);
             left: 0; 
             width: 40px; height: 40px; 
             border-radius: 50%; 
             background: #E2E8F0; color: #475569; 
             display: flex; align-items: center; justify-content: center; 
             font-weight: 700; font-size: 16px; 
             z-index: 10; 
             box-shadow: 0 0 0 4px #f8fafc;
          }
          .x-skin .ProseMirror hr::after { 
             content: ""; 
             position: absolute; 
             top: -20px; bottom: -20px; 
             left: 19px; 
             width: 2px; 
             background: #CBD5E1; 
             z-index: 0; 
          }
        `}</style>
        <div className="relative z-10">{children}</div>
        <div className="flex items-center gap-3 pl-[76px] pb-4 pt-2 cursor-pointer group bg-slate-50 border-t border-slate-100" onClick={handleAddThread}>
           <div className="w-8 h-8 rounded-full bg-blue-400 text-white flex items-center justify-center shadow-sm group-hover:bg-blue-500 transition-colors text-xl font-light">+</div>
           <span className="text-blue-400 text-sm font-bold group-hover:text-blue-500">다른 게시물 추가하기</span>
        </div>
        <ThreadCopyBar />
        <div className="border-t border-slate-200 bg-white flex justify-end pt-2 px-4 pb-2">{renderCharacterCount()}</div>
      </div>
    );
  }

  // DEFAULT
  return (
    <div className="w-full max-w-3xl mx-auto h-full bg-white px-8 md:px-12 py-10 shadow-sm border-x border-slate-100 min-h-screen">
       {children}
       {limit > 0 && <div className="mt-4 border-t border-slate-100">{renderCharacterCount()}</div>}
    </div>
  );
};
