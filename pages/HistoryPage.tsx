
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

// --- Inline Editor Component ---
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
      handleDrop: (view, event, slice, moved) => {
        if (moved) return false;
        if (event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files.length > 0) {
          const file = event.dataTransfer.files[0];
          if (file.type.startsWith('image/')) {
            event.preventDefault();
            handleImageUpload(file).then(url => {
              if (url) {
                const alt = window.prompt("이미지의 대체 텍스트(Alt Text)를 입력하세요:", "") || "";
                const { schema } = view.state;
                const node = schema.nodes.image.create({ src: url, alt });
                const transaction = view.state.tr.replaceSelectionWith(node);
                view.dispatch(transaction);
              }
            });
            return true;
          }
        }
        return false;
      },
    },
  });

  const setLink = useCallback(() => {
    if (!editor) return;
    const previousUrl = editor.getAttributes('link').href;
    const url = window.prompt('URL', previousUrl);
    if (url === null) return;
    if (url === '') {
      (editor.chain().focus().extendMarkRange('link') as any).unsetLink().run();
      return;
    }
    (editor.chain().focus().extendMarkRange('link') as any).setLink({ href: url }).run();
  }, [editor]);

  if (!editor) {
    return null;
  }

  return (
    <div className="relative bg-white border border-slate-200 rounded-xl shadow-inner overflow-visible"> 
      <style>{editorStyles}</style>
      
      {/* Hidden Input for Image Upload */}
      <input 
        type="file" 
        id="hidden-slash-image-input-history" 
        className="hidden" 
        accept="image/*"
        onChange={onSlashImageUpload}
      />

      {isUploading && (
        <div className="absolute top-2 right-2 bg-white/90 px-3 py-1 rounded-full text-xs font-bold text-brand-sage shadow-sm z-50 animate-pulse">
          이미지 업로드 중...
        </div>
      )}
      
      {/* Bubble Menu (Selection) */}
      {editor && (
        <BubbleMenu editor={editor} tippyOptions={{ duration: 100 }} className="flex items-center gap-1 bg-white border border-slate-200 shadow-xl rounded-lg p-1 z-50">
          <button onClick={() => (editor.chain().focus() as any).toggleHeading({ level: 2 }).run()} className={`p-1.5 rounded hover:bg-slate-100 text-slate-600 font-bold text-xs min-w-[28px] ${editor.isActive('heading', { level: 2 }) ? 'bg-brand-sage/10 text-brand-sage' : ''}`}>H2</button>
          <button onClick={() => (editor.chain().focus() as any).toggleHeading({ level: 3 }).run()} className={`p-1.5 rounded hover:bg-slate-100 text-slate-600 font-bold text-xs min-w-[28px] ${editor.isActive('heading', { level: 3 }) ? 'bg-brand-sage/10 text-brand-sage' : ''}`}>H3</button>
          <button onClick={() => (editor.chain().focus() as any).toggleHeading({ level: 4 }).run()} className={`p-1.5 rounded hover:bg-slate-100 text-slate-600 font-bold text-xs min-w-[28px] ${editor.isActive('heading', { level: 4 }) ? 'bg-brand-sage/10 text-brand-sage' : ''}`}>H4</button>
          <div className="w-px h-4 bg-slate-200 mx-1" />
          <button onClick={() => (editor.chain().focus() as any).toggleBold().run()} className={`p-1.5 rounded hover:bg-slate-100 text-slate-600 ${editor.isActive('bold') ? 'bg-brand-sage/10 text-brand-sage' : ''}`}><svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M6 4h8a4 4 0 0 1 4 4 4 4 0 0 1-4 4H6z"/><path d="M6 12h9a4 4 0 0 1 4 4 4 4 0 0 1-4 4H6z"/></svg></button>
          <button onClick={() => (editor.chain().focus() as any).toggleItalic().run()} className={`p-1.5 rounded hover:bg-slate-100 text-slate-600 ${editor.isActive('italic') ? 'bg-brand-sage/10 text-brand-sage' : ''}`}><svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="19" y1="4" x2="10" y2="4"/><line x1="14" y1="20" x2="5" y2="20"/><line x1="15" y1="4" x2="9" y2="20"/></svg></button>
          <button onClick={setLink} className={`p-1.5 rounded hover:bg-slate-100 text-slate-600 ${editor.isActive('link') ? 'bg-brand-sage/10 text-brand-sage' : ''}`}><svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg></button>
        </BubbleMenu>
      )}

      {/* Floating Menu (Empty Line) */}
      {editor && (
        <FloatingMenu editor={editor} tippyOptions={{ duration: 100 }} className="flex gap-1 bg-white border border-slate-200 shadow-lg rounded-lg p-1 z-50">
          <button onClick={() => (editor.chain().focus() as any).toggleHeading({ level: 2 }).run()} className={`p-1.5 rounded hover:bg-slate-100 text-slate-600 font-bold text-xs`}>H2</button>
          <button onClick={() => (editor.chain().focus() as any).toggleHeading({ level: 3 }).run()} className={`p-1.5 rounded hover:bg-slate-100 text-slate-600 font-bold text-xs`}>H3</button>
          <button onClick={() => (editor.chain().focus() as any).toggleHeading({ level: 4 }).run()} className={`p-1.5 rounded hover:bg-slate-100 text-slate-600 font-bold text-xs`}>H4</button>
          <button onClick={() => (editor.chain().focus() as any).toggleBulletList().run()} className={`p-1.5 rounded hover:bg-slate-100 text-slate-600`}><svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg></button>
          <button onClick={() => document.getElementById('hidden-slash-image-input-history')?.click()} className="p-1.5 rounded hover:bg-slate-100 text-slate-600">
             <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
          </button>
        </FloatingMenu>
      )}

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
    
    // Improved Logic: Convert HTML to Structured Text using utility
    if (isHtml) {
       clipboardText = getCleanTextFromHtml(contentToCopy);
    }
    
    navigator.clipboard.writeText(clipboardText);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleEditClick = async (item: GeneratedContent) => {
    setIsLoadingContent(true);
    try {
       let fullContent = item.content;
       if (!fullContent) {
          const fullItem = await fetchHistoryItem(item.id);
          if (fullItem) fullContent = fullItem.content;
       }
       setEditingId(item.id);
       setEditContent(fullContent);
       setViewingItem(null);
    } catch(e) {
       console.error(e);
       alert("내용을 불러오지 못했습니다.");
    } finally {
       setIsLoadingContent(false);
    }
  };

  const handleViewClick = async (item: GeneratedContent) => {
    setIsLoadingContent(true);
    try {
       let fullItem = item;
       if (!item.content) {
          const fetched = await fetchHistoryItem(item.id);
          if (fetched) fullItem = fetched;
       }
       setViewingItem(fullItem);
    } catch(e) {
       console.error(e);
       alert("내용을 불러오지 못했습니다.");
    } finally {
       setIsLoadingContent(false);
    }
  };

  const handleSaveEdit = async (item: GeneratedContent) => {
    const updatedContent = { ...item, content: editContent };
    onUpdateContent(updatedContent);
    setEditingId(null);
    
    // Trigger Webhook for manual update
    if (user) {
        await triggerContentWebhook(user.id, updatedContent, 'post.updated');
    }
  };

  const handleDeleteClick = async (id: string) => {
    const shouldDelete = await confirm({
      title: '기록 삭제',
      message: '이 콘텐츠를 정말 삭제하시겠습니까? 복구할 수 없습니다.',
      confirmLabel: '삭제',
      variant: 'danger'
    });

    if (shouldDelete) {
      onDeleteContent(id);
      if (viewingItem?.id === id) setViewingItem(null);
    }
  };

  const handleOsmuClick = async (item: GeneratedContent) => {
    let content = item.content;
    if (!content) {
       const fullItem = await fetchHistoryItem(item.id);
       if (fullItem) content = fullItem.content;
    }

    const isHtml = /<\/?[a-z][\s\S]*>/i.test(content);
    let plainText = content;
    if (isHtml) {
       plainText = getCleanTextFromHtml(content);
    }
    
    navigate('/app/osmu', { 
        state: { 
            sourceContent: plainText, 
            targetType: item.contentType 
        } 
    });
  };

  const handleLearnStyle = async (item: GeneratedContent) => {
    if (!user) return;
    if (!item.profileId || !profileMap[item.profileId]) {
       alert("연결된 페르소나 정보를 찾을 수 없어 학습할 수 없습니다.");
       return;
    }
    if (learningId === item.id || learnedIds.has(item.id)) return;

    const shouldLearn = await confirm({
      title: '스타일 학습',
      message: `'${profileMap[item.profileId]}' 페르소나에 이 글의 스타일을 추가 학습시키시겠습니까?`,
      confirmLabel: '학습하기',
      variant: 'success'
    });

    if (shouldLearn) {
      setLearningId(item.id);
      try {
        let contentToLearn = item.content;
        if (!contentToLearn) {
           const fullItem = await fetchHistoryItem(item.id);
           if (fullItem) contentToLearn = fullItem.content;
        }

        const isHtml = /<\/?[a-z][\s\S]*>/i.test(contentToLearn);
        if (isHtml) {
           contentToLearn = getCleanTextFromHtml(contentToLearn);
        }
        const success = await onLearnStyle(contentToLearn, item.originalTopic, item.profileId);
        if (success) {
           setLearnedIds(prev => new Set(prev).add(item.id));
        }
      } catch (e) {
        console.error(e);
        alert("학습 중 오류가 발생했습니다.");
      } finally {
        setLearningId(null);
      }
    }
  };

  const typeOptions = [
    { id: ContentType.BLOG, label: '블로그' },
    { id: ContentType.INSTAGRAM, label: '인스타그램' },
    { id: ContentType.LINKEDIN, label: '링크드인' },
    { id: ContentType.X_TWITTER, label: 'X (트위터)' },
    { id: ContentType.THREADS, label: 'Threads' },
    { id: ContentType.YOUTUBE_SCRIPT, label: '유튜브' },
    { id: ContentType.SHORT_FORM_SCRIPT, label: '숏폼 대본' },
    { id: ContentType.PODCAST_SCRIPT, label: '팟캐스트' },
    { id: ContentType.EMAIL, label: '메일' },
    { id: ContentType.PRESS_RELEASE, label: '보도자료' },
  ];

  return (
    <div className={`bg-white rounded-2xl shadow-sm border border-slate-200 h-full flex flex-col overflow-hidden transition-all ${activeProfileId ? 'border-l-4 border-l-brand-sage' : ''}`}>
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center px-6 py-5 border-b border-slate-100 gap-4 bg-white z-20">
        <div>
          <h2 className="text-xl font-bold text-brand-black flex items-center gap-2">
            <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-brand-sage"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
            {activeProfileId ? (
               <span>{profileMap[activeProfileId] || 'Unknown'} 히스토리</span>
            ) : (
               <span>전체 히스토리</span>
            )}
          </h2>
          <p className="text-xs text-slate-500 mt-1">
             {activeProfileId ? `${profileMap[activeProfileId]}의 기록` : '모든 생성 기록'}
          </p>
        </div>

        <div className="flex flex-wrap gap-2 w-full md:w-auto items-center">
          {!activeProfileId && (
            <select
              value={filterProfileId}
              onChange={(e) => setFilterProfileId(e.target.value)}
              className="px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-600 bg-slate-50 focus:outline-none focus:ring-1 focus:ring-brand-black transition-all cursor-pointer min-w-[100px]"
            >
              <option value="ALL">모든 페르소나</option>
              {profiles.map(p => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          )}

          <select 
            value={filterType} 
            onChange={(e) => setFilterType(e.target.value as ContentType | 'ALL')}
            className="px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-600 bg-slate-50 focus:outline-none focus:ring-1 focus:ring-brand-black transition-all cursor-pointer"
          >
            <option value="ALL">모든 형식</option>
            {typeOptions.map(opt => (
              <option key={opt.id} value={opt.id}>{opt.label}</option>
            ))}
          </select>

          <div className="relative flex-1 md:flex-none md:w-60">
            <input 
              type="text" 
              placeholder="검색..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-xl text-xs bg-slate-50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-brand-black transition-all"
            />
            <svg className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-3.5 h-3.5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
          </div>
        </div>
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto px-6 pb-10 pt-2 custom-scrollbar bg-[#FAFAFA] relative">
        {isLoadingContent && (
           <div className="absolute inset-0 z-50 bg-white/50 backdrop-blur-sm flex items-center justify-center">
              <div className="bg-white p-4 rounded-xl shadow-xl flex items-center gap-3">
                 <div className="w-5 h-5 border-2 border-brand-sage border-t-transparent rounded-full animate-spin"></div>
                 <span className="text-sm font-bold text-slate-600">내용 불러오는 중...</span>
              </div>
           </div>
        )}
        {history.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-slate-400 gap-4">
             <p className="text-sm font-medium">아직 생성된 콘텐츠가 없습니다.</p>
          </div>
        ) : filteredHistory.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 text-slate-500 gap-3">
            <p className="text-sm">검색 결과가 없습니다.</p>
          </div>
        ) : (
          <div className="space-y-8 animate-[fadeIn_0.3s_ease-out]">
            {groupedHistory.map((group) => (
              <section key={group.name} className="relative">
                <div className="sticky top-0 bg-[#FAFAFA]/95 backdrop-blur-sm py-4 z-10 flex items-center gap-3 border-b border-slate-100 mb-4">
                   <div className="w-2 h-2 rounded-full bg-brand-sage"></div>
                   <h3 className="text-sm font-bold text-slate-700">{group.name}</h3>
                   <span className="text-[10px] font-bold bg-slate-200 text-slate-500 px-2 py-0.5 rounded-full">{group.items.length}</span>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-5">
                  {group.items.map((item) => (
                    <div 
                      key={item.id} 
                      className={`bg-white rounded-2xl border flex flex-col shadow-[0_2px_8px_rgba(0,0,0,0.04)] hover:shadow-[0_8px_16px_rgba(0,0,0,0.08)] hover:-translate-y-0.5 transition-all duration-300 group/card ${editingId === item.id ? 'border-brand-sage ring-1 ring-brand-sage col-span-1 lg:col-span-2 z-10' : 'border-slate-100'}`}
                    >
                      <div className="px-5 py-3 border-b border-slate-50 flex justify-between items-center bg-white rounded-t-2xl">
                        <div className="flex items-center gap-2 min-w-0 overflow-hidden">
                          <span className={`text-[9px] font-extrabold px-2 py-0.5 rounded uppercase tracking-wide flex-shrink-0 border ${item.contentType === ContentType.BLOG ? 'bg-orange-50 text-orange-600 border-orange-100' : 'bg-blue-50 text-blue-600 border-blue-100'}`}>
                            {item.contentType.replace('_', ' ').replace('SCRIPT', '')}
                          </span>
                          {item.profileId && !activeProfileId && (
                            <span className="text-[9px] font-bold text-slate-500 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded flex items-center gap-1 truncate max-w-[100px]">
                              <span className="w-1.5 h-1.5 rounded-full bg-slate-400"></span>
                              {profileMap[item.profileId] || 'Unknown'}
                            </span>
                          )}
                        </div>
                        
                        <div className={`flex items-center gap-1 transition-opacity ${isMobile ? 'opacity-100' : 'opacity-0 group-hover/card:opacity-100'}`}>
                          {editingId === item.id ? (
                            <div className="flex gap-2">
                              <button onClick={() => setEditingId(null)} className="text-[10px] px-2 py-1 bg-white border border-slate-200 text-slate-500 rounded font-bold">취소</button>
                              <button onClick={() => handleSaveEdit(item)} className="text-[10px] px-2 py-1 bg-brand-sage text-white rounded font-bold">저장</button>
                            </div>
                          ) : (
                            <>
                              <button onClick={() => handleOsmuClick(item)} className="px-2 py-1 bg-brand-sage/10 text-brand-sage text-[10px] font-bold rounded hover:bg-brand-sage hover:text-white transition-all flex items-center gap-1 border border-brand-sage/20" title="이 글을 다른 포맷으로 변환 (OSMU)">
                                <span>✨ 변환</span>
                              </button>
                              <div className="w-px h-3 bg-slate-200 mx-1"></div>
                              <button onClick={() => handleLearnStyle(item)} disabled={learnedIds.has(item.id)} className={`p-1.5 rounded-lg transition-colors ${learnedIds.has(item.id) ? 'text-green-500 bg-green-50' : 'text-slate-400 hover:text-brand-sage hover:bg-brand-sage/10'}`} title="스타일 학습">
                                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 2a8 8 0 0 0-8 8c0 5.4 6 11.5 7.4 12.8a1 1 0 0 0 1.2 0C14 21.5 20 15.4 20 10a8 8 0 0 0-8-8z"/><circle cx="12" cy="10" r="3"/></svg>
                              </button>
                              <button onClick={() => handleEditClick(item)} className="p-1.5 text-slate-400 hover:text-brand-black hover:bg-slate-100 rounded-lg transition-colors" title="수정">
                                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                              </button>
                              <button onClick={() => handleCopy(item.content, item.id)} className={`p-1.5 rounded-lg transition-colors ${copiedId === item.id ? 'text-brand-sage bg-brand-sage/10' : 'text-slate-400 hover:text-brand-black hover:bg-slate-100'}`} title="복사 (서식 유지)">
                                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
                              </button>
                              <button onClick={() => handleDeleteClick(item.id)} className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors" title="삭제">
                                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                              </button>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="p-5 flex-1 flex flex-col min-h-[180px]">
                        <div className="mb-3">
                          <h3 className="font-bold text-brand-black leading-snug line-clamp-2 text-sm group-hover/card:text-brand-sage transition-colors">{item.originalTopic.replace(/\[Platform:.*?\]\n?/, '')}</h3>
                          <p className="text-[10px] text-slate-400 mt-1 font-medium">{new Date(item.createdAt).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</p>
                        </div>
                        
                        {editingId === item.id ? (
                          <InlineHistoryEditor content={editContent} onChange={setEditContent} />
                        ) : (
                          <div className="relative cursor-pointer group/content flex-1 overflow-hidden" onClick={() => handleViewClick(item)}>
                              {!item.content ? (
                                 <div className="flex items-center justify-center h-full text-xs text-slate-400 font-medium">
                                    클릭하여 전체 내용 보기...
                                 </div>
                              ) : (
                                 <div className="prose prose-sm max-w-none text-slate-600 text-xs leading-relaxed line-clamp-[6] opacity-80 group-hover/card:opacity-100 transition-opacity">
                                    <ContentRenderer content={item.content} />
                                 </div>
                              )}
                              <div className="absolute bottom-0 left-0 w-full h-12 bg-gradient-to-t from-white via-white/80 to-transparent pointer-events-none"></div>
                              <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover/card:opacity-100 transition-all bg-white/10 backdrop-blur-[1px]">
                                 <span className="text-xs font-bold bg-white text-brand-black border border-slate-200 px-4 py-2 rounded-full shadow-lg transform translate-y-2 group-hover/card:translate-y-0 transition-transform">전체 보기</span>
                              </div>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>

      {/* View Modal */}
      {viewingItem && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-brand-black/60 backdrop-blur-sm transition-opacity" onClick={() => setViewingItem(null)}></div>
          <div className="relative bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-2xl w-full flex flex-col max-h-[85vh] animate-[slideIn_0.2s_ease-out]">
            <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between shrink-0 bg-slate-50/50 rounded-t-2xl">
               <div>
                  <div className="flex items-center gap-2 mb-1.5">
                     <span className="text-[10px] font-bold text-brand-black bg-white border border-slate-200 px-2 py-0.5 rounded uppercase tracking-wide">{viewingItem.contentType.replace('_', ' ')}</span>
                     {viewingItem.profileId && (
                        <span className="text-[10px] font-bold text-indigo-600 bg-indigo-50 border border-indigo-100 px-2 py-0.5 rounded flex items-center gap-1">
                           <span className="w-1.5 h-1.5 rounded-full bg-indigo-400"></span>
                           {profileMap[viewingItem.profileId] || 'Unknown'}
                        </span>
                     )}
                  </div>
                  <h3 className="text-lg font-extrabold text-brand-black line-clamp-1">{viewingItem.originalTopic.replace(/\[Platform:.*?\]\n?/, '')}</h3>
               </div>
               <div className="flex gap-2">
                  <button onClick={() => handleOsmuClick(viewingItem)} className="px-3 py-1.5 text-brand-sage hover:bg-brand-sage/10 rounded-lg transition-colors font-bold text-xs flex items-center gap-1 border border-brand-sage/20 bg-white">
                     <span>✨ 변환 (OSMU)</span>
                  </button>
                  <button onClick={() => setViewingItem(null)} className="p-2 text-slate-400 hover:text-brand-red hover:bg-red-50 rounded-full transition-colors"><svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button>
               </div>
            </div>
            <div className="p-8 overflow-y-auto flex-1 bg-white">
               <div className="prose prose-slate max-w-none prose-headings:font-bold prose-a:text-brand-sage prose-blockquote:border-brand-sage">
                  <ContentRenderer content={viewingItem.content} />
               </div>
            </div>
            <div className="px-6 py-4 border-t border-slate-100 bg-slate-50 rounded-b-2xl flex justify-end gap-3 shrink-0">
               <button onClick={() => handleCopy(viewingItem.content, viewingItem.id)} className={`px-5 py-2.5 border text-sm font-bold rounded-xl flex items-center gap-2 transition-all ${copiedId === viewingItem.id ? 'bg-brand-sage text-white border-brand-sage' : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-slate-300'}`}>
                  {copiedId === viewingItem.id ? '복사됨!' : '텍스트 복사'}
               </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
