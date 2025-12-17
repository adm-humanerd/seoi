
import React, { useState, useMemo, useEffect, useCallback } from 'react';
import ReactMarkdown from 'react-markdown';
import parse from 'html-react-parser';
import { useNavigate } from 'react-router-dom';
import { GeneratedContent, ContentType, DigitalTwinProfile } from '../types/index.ts';
import { useAuth } from '../contexts/AuthContext.tsx';
import { editorStyles, getCleanTextFromHtml } from '../utils/editorUtils.ts';
import { fetchHistoryItem, triggerContentWebhook } from '../services/databaseService.ts';
import { useConfirm } from '../contexts/ConfirmContext.tsx';
import { createSlashCommandExtension } from '../components/editor/SlashCommand.tsx';
import { uploadBlogImage } from '../services/blogService.ts';
import { useNotification } from '../contexts/NotificationContext.tsx';
import { EmailComposerModal } from '../components/EmailComposerModal.tsx'; // Import Modal

// Tiptap Imports
import { useEditor, EditorContent } from '@tiptap/react';
// @ts-ignore
import { BubbleMenu, FloatingMenu } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import LinkExtension from '@tiptap/extension-link';
import ImageExtension from '@tiptap/extension-image';

interface HistoryPageProps {
  history: GeneratedContent[];
  profiles?: DigitalTwinProfile[];
  activeProfileId?: string | null;
  onUpdateContent: (content: GeneratedContent) => void;
  onDeleteContent: (id: string) => void;
  onLearnStyle: (content: string, topic: string, profileId: string) => Promise<boolean>;
  isMobile?: boolean;
}

const InlineHistoryEditor = ({ content, onChange }: { content: string, onChange: (html: string) => void }) => {
  const { notify } = useNotification();
  const [isUploading, setIsUploading] = useState(false);

  const handleImageUpload = useCallback(async (file: File) => {
    setIsUploading(true);
    try {
      const url = await uploadBlogImage(file);
      return url;
    } catch (error) {
      notify('error', "이미지 업로드에 실패했습니다.");
      return null;
    } finally {
      setIsUploading(false);
    }
  }, [notify]);

  const onSlashImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && editor) {
      const url = await handleImageUpload(file);
      if (url) {
        const alt = window.prompt("이미지의 대체 텍스트(Alt Text)를 입력하세요:", "") || "";
        (editor.chain().focus() as any).setImage({ src: url, alt }).run();
      }
    }
    e.target.value = '';
  };

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: {
          levels: [1, 2, 3, 4],
        },
      }),
      LinkExtension.configure({ openOnClick: false }),
      ImageExtension.configure({ inline: true }),
      createSlashCommandExtension('hidden-slash-image-input-history'),
    ],
    content: content,
    onUpdate: ({ editor }) => {
      onChange(editor.getHTML());
    },
    editorProps: {
      attributes: {
        class: 'prose max-w-none focus:outline-none min-h-[300px] text-sm leading-relaxed p-4',
      },
    },
  });

  if (!editor) return null;

  return (
    <div className="relative bg-white border border-slate-200 rounded-xl shadow-inner overflow-visible"> 
      <style>{editorStyles}</style>
      <input type="file" id="hidden-slash-image-input-history" className="hidden" accept="image/*" onChange={onSlashImageUpload} />
      <EditorContent editor={editor} className="outline-none" />
    </div>
  );
};

// Helper to determine the group label for a timestamp
const getRelativeTimeGroup = (timestamp: number) => {
  const date = new Date(timestamp);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const itemDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diffTime = today.getTime() - itemDate.getTime();
  const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return "오늘";
  if (diffDays === 1) return "어제";
  if (diffDays < 7) return "이번 주";
  if (diffDays < 30) return "이번 달";
  return `${date.getFullYear()}년 ${date.getMonth() + 1}월`;
};

// Helper: Smart Content Renderer (Markdown vs HTML)
const ContentRenderer: React.FC<{ content: string }> = ({ content }) => {
  const isHtml = /<\/?[a-z][\s\S]*>/i.test(content);
  if (isHtml) {
    return <>{parse(content)}</>;
  }
  return <ReactMarkdown>{content}</ReactMarkdown>;
};

export const HistoryPage: React.FC<HistoryPageProps> = ({ 
  history, 
  profiles = [], 
  activeProfileId,
  onUpdateContent, 
  onDeleteContent, 
  onLearnStyle,
  isMobile = false
}) => {
  const { user } = useAuth();
  const { confirm } = useConfirm();
  const { notify } = useNotification();
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<ContentType | 'ALL'>('ALL');
  const [filterProfileId, setFilterProfileId] = useState<string | 'ALL'>(activeProfileId || 'ALL');
  
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  
  const [learningId, setLearningId] = useState<string | null>(null);
  const [learnedIds, setLearnedIds] = useState<Set<string>>(new Set());
  const [viewingItem, setViewingItem] = useState<GeneratedContent | null>(null);
  const [isLoadingContent, setIsLoadingContent] = useState(false);

  // Email Modal State (Newsletter)
  const [showEmailComposer, setShowEmailComposer] = useState(false);
  const [emailInitialSubject, setEmailInitialSubject] = useState('');
  const [emailInitialContent, setEmailInitialContent] = useState('');

  useEffect(() => {
    if (activeProfileId) {
      setFilterProfileId(activeProfileId);
    } else {
      setFilterProfileId('ALL');
    }
  }, [activeProfileId]);

  const profileMap = useMemo(() => {
    const map: Record<string, string> = {};
    profiles.forEach(p => {
       if (p.id) map[p.id] = p.name || 'Unknown';
    });
    return map;
  }, [profiles]);

  const filteredHistory = useMemo(() => {
    return history.filter(item => {
      const matchesType = filterType === 'ALL' || item.contentType === filterType;
      const matchesProfile = filterProfileId === 'ALL' || item.profileId === filterProfileId;
      const matchesSearch = !searchQuery || 
                            item.originalTopic.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesType && matchesProfile && matchesSearch;
    });
  }, [history, filterType, filterProfileId, searchQuery]);

  const groupedHistory = useMemo(() => {
    const groups: { name: string; items: GeneratedContent[] }[] = [];
    let currentGroup: { name: string; items: GeneratedContent[] } | null = null;

    filteredHistory.forEach(item => {
      const groupName = getRelativeTimeGroup(item.createdAt);
      if (!currentGroup || currentGroup.name !== groupName) {
        currentGroup = { name: groupName, items: [] };
        groups.push(currentGroup);
      }
      currentGroup.items.push(item);
    });

    return groups;
  }, [filteredHistory]);

  const handleCopy = async (text: string, id: string) => {
    let contentToCopy = text;
    if (!contentToCopy) {
       const fullItem = await fetchHistoryItem(id);
       if (fullItem) contentToCopy = fullItem.content;
    }

    const isHtml = /<\/?[a-z][\s\S]*>/i.test(contentToCopy);
    let clipboardText = contentToCopy;
    if (isHtml) {
       clipboardText = getCleanTextFromHtml(contentToCopy);
    }

    navigator.clipboard.writeText(clipboardText).then(() => {
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
      notify('success', '클립보드에 복사되었습니다.');
    });
  };

  const handleLearn = async (item: GeneratedContent) => {
    // 1. Ensure content is loaded
    let contentToLearn = item.content;
    if (!contentToLearn) {
        setIsLoadingContent(true);
        const fullItem = await fetchHistoryItem(item.id);
        setIsLoadingContent(false);
        if (fullItem) contentToLearn = fullItem.content;
    }
    
    // 2. Extract plain text if HTML
    const isHtml = /<\/?[a-z][\s\S]*>/i.test(contentToLearn);
    let plainText = contentToLearn;
    if (isHtml) {
       plainText = getCleanTextFromHtml(contentToLearn);
    }

    // 3. Confirm
    const shouldLearn = await confirm({
      title: '스타일 학습',
      message: '이 글의 문체를 현재 페르소나에 추가 학습시킬까요?',
      confirmLabel: '학습하기',
      variant: 'success'
    });

    if (shouldLearn) {
       setLearningId(item.id);
       const success = await onLearnStyle(plainText, item.originalTopic, item.profileId || activeProfileId || '');
       setLearningId(null);
       if (success) {
          setLearnedIds(prev => new Set(prev).add(item.id));
       }
    }
  };

  const handleDeleteClick = async (id: string) => {
    const shouldDelete = await confirm({
      title: '삭제 확인',
      message: '정말 이 기록을 삭제하시겠습니까? 복구할 수 없습니다.',
      confirmLabel: '삭제',
      variant: 'danger'
    });

    if (shouldDelete) {
      onDeleteContent(id);
    }
  };

  const handleView = async (item: GeneratedContent) => {
     setViewingItem(item);
     if (!item.content) {
        setIsLoadingContent(true);
        const fullItem = await fetchHistoryItem(item.id);
        if (fullItem) {
           setViewingItem(fullItem);
        }
        setIsLoadingContent(false);
     }
  };

  const handleOpenEmailComposer = async (item: GeneratedContent) => {
    let contentHtml = item.content;
    
    // If content is empty or incomplete, fetch full
    if (!contentHtml) {
        setIsLoadingContent(true);
        const fullItem = await fetchHistoryItem(item.id);
        setIsLoadingContent(false);
        if (fullItem) contentHtml = fullItem.content;
    }

    // If it's markdown, convert to HTML for email
    const isHtml = /<\/?[a-z][\s\S]*>/i.test(contentHtml);
    if (!isHtml) {
       // Simple markdown parser if needed, or rely on existing utils if available
       // For now, assuming most long-form is HTML. 
       // If plain text, wrap in <p>
       contentHtml = contentHtml.split('\n').map(line => `<p>${line}</p>`).join('');
    }

    setEmailInitialSubject(`[뉴스레터] ${item.originalTopic}`);
    setEmailInitialContent(contentHtml);
    setShowEmailComposer(true);
  };

  return (
    <div className={`h-full flex flex-col bg-white ${isMobile ? 'pb-20' : ''}`}>
      {/* Email Composer Modal */}
      <EmailComposerModal 
        isOpen={showEmailComposer}
        onClose={() => setShowEmailComposer(false)}
        initialSubject={emailInitialSubject}
        initialContentHtml={emailInitialContent}
      />

      <div className="bg-white border-b border-slate-100 p-6 shrink-0 flex flex-col gap-4">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <h2 className="text-2xl font-extrabold text-brand-black flex items-center gap-2">
              <span className="text-3xl">🗂️</span> 히스토리
            </h2>
            <p className="text-slate-500 text-sm mt-1">
              지금까지 생성한 {history.length}개의 콘텐츠가 저장되어 있습니다.
            </p>
          </div>
          
          <div className="flex gap-2 w-full md:w-auto">
             <input 
               type="text" 
               placeholder="주제 검색..." 
               value={searchQuery}
               onChange={(e) => setSearchQuery(e.target.value)}
               className="px-4 py-2 border border-slate-200 rounded-xl text-sm outline-none focus:border-brand-black w-full md:w-64"
             />
          </div>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
           <button 
              onClick={() => setFilterType('ALL')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors border ${filterType === 'ALL' ? 'bg-brand-black text-white border-brand-black' : 'bg-white text-slate-500 border-slate-200 hover:border-slate-300'}`}
           >
              전체
           </button>
           {[ContentType.BLOG, ContentType.INSTAGRAM, ContentType.LINKEDIN, ContentType.EMAIL].map(type => (
              <button 
                 key={type}
                 onClick={() => setFilterType(type)}
                 className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors border ${filterType === type ? 'bg-brand-black text-white border-brand-black' : 'bg-white text-slate-500 border-slate-200 hover:border-slate-300'}`}
              >
                 {type}
              </button>
           ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-8 custom-scrollbar">
        {groupedHistory.length > 0 ? (
          groupedHistory.map((group) => (
            <div key={group.name} className="animate-[fadeIn_0.5s_ease-out]">
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4 px-2 sticky top-0 bg-white/90 backdrop-blur-sm py-2 z-10">
                {group.name}
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {group.items.map((item) => (
                  <div 
                    key={item.id} 
                    className="bg-white rounded-2xl border border-slate-100 p-5 shadow-sm hover:shadow-md transition-all group flex flex-col relative overflow-hidden"
                  >
                    <div className="flex justify-between items-start mb-3">
                       <span className={`text-[10px] font-bold px-2 py-1 rounded uppercase tracking-wide ${
                          item.contentType === ContentType.BLOG ? 'bg-orange-50 text-orange-600' :
                          item.contentType === ContentType.INSTAGRAM ? 'bg-pink-50 text-pink-600' :
                          item.contentType === ContentType.LINKEDIN ? 'bg-blue-50 text-blue-600' :
                          'bg-slate-100 text-slate-600'
                       }`}>
                          {item.contentType}
                       </span>
                       <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button onClick={() => handleDeleteClick(item.id)} className="p-1.5 text-slate-300 hover:text-red-500 rounded hover:bg-red-50" title="삭제">
                             <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                          </button>
                       </div>
                    </div>

                    <h4 
                       className="font-bold text-slate-800 text-lg mb-2 line-clamp-2 cursor-pointer hover:text-brand-sage transition-colors"
                       onClick={() => handleView(item)}
                    >
                       {item.originalTopic}
                    </h4>
                    
                    <div className="flex items-center gap-2 mb-4">
                       <span className="text-xs text-slate-400">
                          by {profileMap[item.profileId || ''] || 'Unknown'}
                       </span>
                    </div>

                    <div className="mt-auto pt-4 border-t border-slate-50 flex items-center justify-between">
                       <div className="flex gap-2">
                          <button 
                             onClick={() => handleCopy(item.content, item.id)}
                             className={`text-xs font-bold px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1 ${copiedId === item.id ? 'bg-green-100 text-green-700' : 'bg-slate-50 text-slate-600 hover:bg-slate-100'}`}
                          >
                             {copiedId === item.id ? '복사됨' : '복사'}
                          </button>
                          <button 
                             onClick={() => handleLearn(item)}
                             disabled={learnedIds.has(item.id) || !!learningId}
                             className={`text-xs font-bold px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1 ${learnedIds.has(item.id) ? 'text-brand-sage bg-brand-sage/10 cursor-default' : 'text-slate-500 hover:text-brand-sage hover:bg-slate-50'}`}
                          >
                             {learningId === item.id ? '학습 중...' : learnedIds.has(item.id) ? '학습 완료' : '스타일 학습'}
                          </button>
                       </div>
                       
                       {/* Send to Newsletter Button */}
                       <button 
                          onClick={() => handleOpenEmailComposer(item)}
                          className="text-xs font-bold text-slate-400 hover:text-brand-black flex items-center gap-1"
                          title="뉴스레터 발송"
                       >
                          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="22" y1="2" x2="11" y2="13"></line><polygon points="22 2 15 22 11 13 2 9 22 2"></polygon></svg>
                       </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))
        ) : (
          <div className="flex flex-col items-center justify-center h-64 text-center">
             <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center text-3xl mb-4">📭</div>
             <p className="text-slate-500 font-bold mb-1">표시할 히스토리가 없습니다.</p>
             <p className="text-xs text-slate-400">새로운 콘텐츠를 생성해보세요.</p>
          </div>
        )}
      </div>

      {/* Viewer Modal */}
      {viewingItem && (
         <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-brand-black/60 backdrop-blur-sm transition-opacity" onClick={() => setViewingItem(null)}></div>
            <div className="relative bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-3xl w-full flex flex-col max-h-[90vh] animate-[slideIn_0.2s_ease-out]">
               {/* Header */}
               <div className="px-6 py-5 border-b border-slate-100 flex items-start justify-between shrink-0 bg-slate-50 rounded-t-2xl">
                  <div>
                     <span className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wide mb-2 inline-block ${
                        viewingItem.contentType === ContentType.BLOG ? 'bg-orange-100 text-orange-700' : 'bg-slate-200 text-slate-700'
                     }`}>
                        {viewingItem.contentType}
                     </span>
                     <h2 className="text-xl font-extrabold text-brand-black leading-snug">{viewingItem.originalTopic}</h2>
                     <p className="text-xs text-slate-500 mt-1">
                        {new Date(viewingItem.createdAt).toLocaleString()} • {profileMap[viewingItem.profileId || ''] || 'Unknown'}
                     </p>
                  </div>
                  <button onClick={() => setViewingItem(null)} className="p-2 text-slate-400 hover:text-brand-black rounded-full hover:bg-slate-200 transition-colors">
                     <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                  </button>
               </div>

               {/* Content Body */}
               <div className="flex-1 overflow-y-auto p-8 bg-white custom-scrollbar">
                  {isLoadingContent ? (
                     <div className="flex justify-center py-20">
                        <div className="w-8 h-8 border-4 border-brand-sage border-t-transparent rounded-full animate-spin"></div>
                     </div>
                  ) : (
                     <div className="prose prose-slate max-w-none prose-headings:font-bold prose-a:text-brand-sage prose-blockquote:border-brand-sage prose-img:rounded-xl">
                        <ContentRenderer content={viewingItem.content} />
                     </div>
                  )}
               </div>

               {/* Footer Actions */}
               <div className="px-6 py-4 border-t border-slate-100 bg-slate-50 rounded-b-2xl flex justify-between items-center shrink-0">
                  <button 
                     onClick={() => handleDeleteClick(viewingItem.id).then(() => setViewingItem(null))}
                     className="text-red-500 text-xs font-bold hover:underline"
                  >
                     삭제하기
                  </button>
                  <div className="flex gap-3">
                     <button 
                        onClick={() => handleOpenEmailComposer(viewingItem)}
                        className="px-4 py-2 bg-white border border-slate-200 text-slate-600 font-bold rounded-lg hover:bg-slate-50 text-sm shadow-sm flex items-center gap-2"
                     >
                        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="22" y1="2" x2="11" y2="13"></line><polygon points="22 2 15 22 11 13 2 9 22 2"></polygon></svg>
                        뉴스레터 발송
                     </button>
                     <button 
                        onClick={() => handleCopy(viewingItem.content, viewingItem.id)}
                        className="px-5 py-2 bg-brand-black text-white font-bold rounded-lg hover:bg-slate-800 text-sm shadow-md transition-transform active:scale-95"
                     >
                        내용 복사
                     </button>
                  </div>
               </div>
            </div>
         </div>
      )}
    </div>
  );
};
