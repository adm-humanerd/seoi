
import React, { useState, useMemo, useEffect, useCallback } from 'react';
import ReactMarkdown from 'react-markdown';
import parse from 'html-react-parser';
import { GeneratedContent, ContentType, DigitalTwinProfile } from '../types.ts';
import { useAuth } from '../contexts/AuthContext.tsx';
import { editorStyles } from '../utils/editorUtils.ts';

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
}

// --- Inline Editor Component ---
const InlineHistoryEditor = ({ content, onChange }: { content: string, onChange: (html: string) => void }) => {
  const editor = useEditor({
    extensions: [
      StarterKit,
      LinkExtension.configure({ openOnClick: false }),
      ImageExtension.configure({ inline: true }),
    ],
    content: content,
    onUpdate: ({ editor }) => {
      onChange(editor.getHTML());
    },
    editorProps: {
      attributes: {
        class: 'prose max-w-none focus:outline-none min-h-[300px]',
      },
    },
  });

  const setLink = useCallback(() => {
    if (!editor) return;
    const previousUrl = editor.getAttributes('link').href;
    const url = window.prompt('URL', previousUrl);
    if (url === null) return;
    if (url === '') {
      editor.chain().focus().extendMarkRange('link').unsetLink().run();
      return;
    }
    editor.chain().focus().extendMarkRange('link').setLink({ href: url }).run();
  }, [editor]);

  if (!editor) {
    return null;
  }

  return (
    <div className="relative bg-white border border-slate-200 rounded-xl p-4 shadow-inner"> 
      <style>{editorStyles}</style>
      
      {/* Bubble Menu - Matching Main Editor */}
      {editor && (
        <BubbleMenu editor={editor} tippyOptions={{ duration: 100 }} className="flex items-center gap-1 bg-white border border-slate-200 shadow-xl rounded-lg p-1 z-50">
          <button onClick={() => editor.chain().focus().setParagraph().run()} className={`p-1.5 rounded hover:bg-slate-100 text-slate-600 font-medium text-xs min-w-[32px] ${editor.isActive('paragraph') ? 'bg-brand-sage/10 text-brand-sage' : ''}`}>Text</button>
          <button onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()} className={`p-1.5 rounded hover:bg-slate-100 text-slate-600 font-bold text-xs min-w-[28px] ${editor.isActive('heading', { level: 2 }) ? 'bg-brand-sage/10 text-brand-sage' : ''}`}>H2</button>
          <button onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()} className={`p-1.5 rounded hover:bg-slate-100 text-slate-600 font-bold text-xs min-w-[28px] ${editor.isActive('heading', { level: 3 }) ? 'bg-brand-sage/10 text-brand-sage' : ''}`}>H3</button>
          <div className="w-px h-4 bg-slate-200 mx-1" />
          <button onClick={() => editor.chain().focus().toggleBold().run()} className={`p-1.5 rounded hover:bg-slate-100 text-slate-600 ${editor.isActive('bold') ? 'bg-brand-sage/10 text-brand-sage' : ''}`}><svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M6 4h8a4 4 0 0 1 4 4 4 4 0 0 1-4 4H6z"/><path d="M6 12h9a4 4 0 0 1 4 4 4 4 0 0 1-4 4H6z"/></svg></button>
          <button onClick={() => editor.chain().focus().toggleItalic().run()} className={`p-1.5 rounded hover:bg-slate-100 text-slate-600 ${editor.isActive('italic') ? 'bg-brand-sage/10 text-brand-sage' : ''}`}><svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="19" y1="4" x2="10" y2="4"/><line x1="14" y1="20" x2="5" y2="20"/><line x1="15" y1="4" x2="9" y2="20"/></svg></button>
          <button onClick={() => editor.chain().focus().toggleStrike().run()} className={`p-1.5 rounded hover:bg-slate-100 text-slate-600 ${editor.isActive('strike') ? 'bg-brand-sage/10 text-brand-sage' : ''}`}><svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14"/><path d="M16 6c-.9-1.3-2.3-2-3.8-2-2.3 0-4.3 1.8-4.3 4s1.8 3.8 4 3.8"/><path d="M8 18c.9 1.3 2.3 2 3.8 2 2.3 0 4.3-1.8 4.3-4s-1.8-3.8-4-3.8"/></svg></button>
          <button onClick={() => editor.chain().focus().toggleCode().run()} className={`p-1.5 rounded hover:bg-slate-100 text-slate-600 ${editor.isActive('code') ? 'bg-brand-sage/10 text-brand-sage' : ''}`}><svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg></button>
          <div className="w-px h-4 bg-slate-200 mx-1" />
          <button onClick={setLink} className={`p-1.5 rounded hover:bg-slate-100 text-slate-600 ${editor.isActive('link') ? 'bg-brand-sage/10 text-brand-sage' : ''}`}><svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg></button>
          <button onClick={() => editor.chain().focus().toggleBlockquote().run()} className={`p-1.5 rounded hover:bg-slate-100 text-slate-600 ${editor.isActive('blockquote') ? 'bg-brand-sage/10 text-brand-sage' : ''}`}><svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M3 21c3 0 7-1 7-8V5c0-1.25-.756-2.017-2-2H4c-1.25 0-2 .75-2 1.972V11c0 1.25.75 2 2 2 1 0 1 0 1 1v1c0 1-1 2-2 2s-1 .008-1 1.031V20c0 1 0 1 1 1z"/><path d="M15 21c3 0 7-1 7-8V5c0-1.25-.756-2.017-2-2h-4c-1.25 0-2 .75-2 1.972V11c0 1.25.75 2 2 2 1 0 1 0 1 1v1c0 1-1 2-2 2s-1 .008-1 1.031V20c0 1 0 1 1 1z"/></svg></button>
        </BubbleMenu>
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
  // Simple check if content looks like HTML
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
  onLearnStyle 
}) => {
  const { user } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<ContentType | 'ALL'>('ALL');
  
  // Initialize filter with activeProfileId if available, otherwise ALL
  const [filterProfileId, setFilterProfileId] = useState<string | 'ALL'>(activeProfileId || 'ALL');
  
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  
  // Learning States for Visual Feedback
  const [learningId, setLearningId] = useState<string | null>(null);
  const [learnedIds, setLearnedIds] = useState<Set<string>>(new Set());
  
  // Modal View State
  const [viewingItem, setViewingItem] = useState<GeneratedContent | null>(null);

  // Sync filter when activeProfileId changes from parent
  useEffect(() => {
    if (activeProfileId) {
      setFilterProfileId(activeProfileId);
    } else {
      setFilterProfileId('ALL');
    }
  }, [activeProfileId]);

  // Profile Map for Quick Lookup
  const profileMap = useMemo(() => {
    const map: Record<string, string> = {};
    profiles.forEach(p => {
       if (p.id) map[p.id] = p.name || 'Unknown';
    });
    return map;
  }, [profiles]);

  // Filter Logic
  const filteredHistory = useMemo(() => {
    return history.filter(item => {
      const matchesType = filterType === 'ALL' || item.contentType === filterType;
      const matchesProfile = filterProfileId === 'ALL' || item.profileId === filterProfileId;
      const matchesSearch = !searchQuery || 
                            item.originalTopic.toLowerCase().includes(searchQuery.toLowerCase()) || 
                            item.content.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesType && matchesProfile && matchesSearch;
    });
  }, [history, filterType, filterProfileId, searchQuery]);

  // Grouping Logic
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

  const handleCopy = (text: string, id: string) => {
    // If copying HTML, try to get plain text or just copy raw
    // For Tiptap content (HTML), it might be better to copy text content only?
    // For now, let's strip HTML tags for clipboard if it looks like HTML
    const isHtml = /<\/?[a-z][\s\S]*>/i.test(text);
    let clipboardText = text;
    if (isHtml) {
       const tempDiv = document.createElement('div');
       tempDiv.innerHTML = text;
       clipboardText = tempDiv.textContent || tempDiv.innerText || text;
    }
    
    navigator.clipboard.writeText(clipboardText);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleEditClick = (item: GeneratedContent) => {
    setEditingId(item.id);
    setEditContent(item.content);
    setViewingItem(null); // Close modal if open
  };

  const handleSaveEdit = (item: GeneratedContent) => {
    onUpdateContent({ ...item, content: editContent });
    setEditingId(null);
  };

  const handleDeleteClick = (id: string) => {
    if (confirm("정말로 이 콘텐츠를 삭제하시겠습니까?")) {
      onDeleteContent(id);
      if (viewingItem?.id === id) setViewingItem(null);
    }
  };

  const handleLearnStyle = async (item: GeneratedContent) => {
    if (!user) return;
    
    // 1. Check if Profile ID is missing (Legacy Data Support)
    if (!item.profileId) {
      alert("이 콘텐츠는 연결된 페르소나 정보가 없습니다 (구 버전 데이터). 스타일을 학습할 수 없습니다.");
      return;
    }

    // 2. Check if the profile still exists
    if (!profileMap[item.profileId]) {
       alert("해당 페르소나가 삭제되어 학습할 수 없습니다.");
       return;
    }
    
    // Prevent double triggering
    if (learningId === item.id || learnedIds.has(item.id)) return;

    if (confirm(`'${profileMap[item.profileId]}' 페르소나에 이 글의 스타일을 추가 학습시키시겠습니까?`)) {
      setLearningId(item.id);
      try {
        const isHtml = /<\/?[a-z][\s\S]*>/i.test(item.content);
        let contentToLearn = item.content;
        
        // Convert HTML to Text for better style learning
        if (isHtml) {
           const tempDiv = document.createElement('div');
           tempDiv.innerHTML = item.content;
           contentToLearn = tempDiv.textContent || tempDiv.innerText || item.content;
        }

        const success = await onLearnStyle(contentToLearn, item.originalTopic, item.profileId);
        if (success) {
           setLearnedIds(prev => new Set(prev).add(item.id));
        }
      } catch (e) {
        console.error("Learn Style Error", e);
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
    { id: ContentType.X_THREAD, label: 'X (트위터)' },
    { id: ContentType.THREADS, label: 'Threads' },
    { id: ContentType.YOUTUBE_SCRIPT, label: '유튜브' },
    { id: ContentType.SHORT_FORM_SCRIPT, label: '숏폼 대본' },
    { id: ContentType.PODCAST_SCRIPT, label: '팟캐스트' },
    { id: ContentType.EMAIL, label: '메일' },
    { id: ContentType.PRESS_RELEASE, label: '보도자료' },
  ];

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 h-full flex flex-col overflow-hidden">
      {/* Header Section */}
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
             {activeProfileId 
               ? `${profileMap[activeProfileId]} 페르소나로 생성된 콘텐츠만 모아봅니다.` 
               : '생성된 모든 콘텐츠를 날짜별로 모아봅니다.'}
          </p>
        </div>

        <div className="flex flex-wrap gap-2 w-full md:w-auto items-center">
          {/* Profile Filter - HIDE if activeProfileId is present */}
          {activeProfileId ? (
             <div className="px-4 py-2 border border-brand-sage/30 rounded-xl text-xs font-bold text-brand-black bg-brand-sage/5 flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-brand-sage animate-pulse"></span>
                Locked: {profileMap[activeProfileId] || 'Active Profile'}
             </div>
          ) : (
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

          {/* Type Filter */}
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

          {/* Search */}
          <div className="relative flex-1 md:flex-none md:w-60">
            <input 
              type="text" 
              placeholder="주제 또는 내용 검색..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-xl text-xs bg-slate-50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-brand-black transition-all"
            />
            <svg className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-3.5 h-3.5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
          </div>
        </div>
      </div>

      {/* Content List */}
      <div className="flex-1 overflow-y-auto px-6 pb-10 pt-2 custom-scrollbar bg-[#FAFAFA] relative">
        {history.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-slate-400 gap-4">
             <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center">
                <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"></path><polyline points="13 2 13 9 20 9"></polyline></svg>
             </div>
             <p className="text-sm font-medium">아직 생성된 콘텐츠가 없습니다.</p>
          </div>
        ) : filteredHistory.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 text-slate-500 gap-3">
            <svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" className="text-slate-300"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
            <p className="text-sm">
               {activeProfileId 
                  ? `"${profileMap[activeProfileId] || '이 페르소나'}"로 생성된 콘텐츠가 없습니다.` 
                  : '검색 결과가 없습니다.'}
            </p>
            {!activeProfileId && <button onClick={() => {setSearchQuery(''); setFilterType('ALL'); setFilterProfileId('ALL');}} className="text-xs text-brand-sage font-bold hover:underline">필터 초기화</button>}
          </div>
        ) : (
          <div className="space-y-8 animate-[fadeIn_0.3s_ease-out]">
            {groupedHistory.map((group) => (
              <section key={group.name} className="relative">
                {/* Sticky Group Header */}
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
                      {/* Card Header */}
                      <div className="px-5 py-3 border-b border-slate-50 flex justify-between items-center bg-white rounded-t-2xl">
                        <div className="flex items-center gap-2 min-w-0 overflow-hidden">
                          {/* Content Type Badge */}
                          <span className={`text-[9px] font-extrabold px-2 py-0.5 rounded uppercase tracking-wide flex-shrink-0 border ${
                             item.contentType === ContentType.BLOG ? 'bg-orange-50 text-orange-600 border-orange-100' :
                             item.contentType.includes('SCRIPT') ? 'bg-red-50 text-red-600 border-red-100' :
                             item.contentType.includes('X_') || item.contentType === 'THREADS' ? 'bg-slate-100 text-slate-700 border-slate-200' :
                             'bg-blue-50 text-blue-600 border-blue-100'
                          }`}>
                            {item.contentType.replace('_', ' ').replace('SCRIPT', '')}
                          </span>
                          
                          {/* Profile Badge (Hide if filtered by active profile to reduce noise, or keep for clarity? Let's keep for clarity but make subtle) */}
                          {item.profileId && !activeProfileId && (
                            <span className="text-[9px] font-bold text-slate-500 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded flex items-center gap-1 truncate max-w-[100px]">
                              <span className="w-1.5 h-1.5 rounded-full bg-slate-400"></span>
                              {profileMap[item.profileId] || 'Unknown'}
                            </span>
                          )}
                        </div>
                        
                        {/* Actions */}
                        <div className="flex items-center gap-1 opacity-0 group-hover/card:opacity-100 transition-opacity">
                          {editingId === item.id ? (
                            <div className="flex gap-2">
                              <button onClick={() => setEditingId(null)} className="text-[10px] px-2 py-1 bg-white border border-slate-200 text-slate-500 rounded hover:bg-slate-50 font-bold">취소</button>
                              <button onClick={() => handleSaveEdit(item)} className="text-[10px] px-2 py-1 bg-brand-sage text-white rounded hover:bg-opacity-90 font-bold">저장</button>
                            </div>
                          ) : (
                            <>
                              <button 
                                onClick={() => handleLearnStyle(item)} 
                                disabled={learningId === item.id || learnedIds.has(item.id)}
                                className={`p-1.5 rounded-lg transition-colors ${learnedIds.has(item.id) ? 'text-green-500 bg-green-50' : 'text-slate-400 hover:text-brand-sage hover:bg-brand-sage/10'}`}
                                title={learnedIds.has(item.id) ? "학습 완료" : "스타일 학습"}
                              >
                                {learningId === item.id ? (
                                   <div className="w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                                ) : learnedIds.has(item.id) ? (
                                   <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                                ) : (
                                   <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 2a8 8 0 0 0-8 8c0 5.4 6 11.5 7.4 12.8a1 1 0 0 0 1.2 0C14 21.5 20 15.4 20 10a8 8 0 0 0-8-8z"/><circle cx="12" cy="10" r="3"/></svg>
                                )}
                              </button>
                              <button onClick={() => handleEditClick(item)} className="p-1.5 text-slate-400 hover:text-brand-black hover:bg-slate-100 rounded-lg transition-colors" title="수정">
                                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                              </button>
                              <button onClick={() => handleCopy(item.content, item.id)} className={`p-1.5 rounded-lg transition-colors ${copiedId === item.id ? 'text-brand-sage bg-brand-sage/10' : 'text-slate-400 hover:text-brand-black hover:bg-slate-100'}`} title="복사">
                                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
                              </button>
                              <button onClick={() => handleDeleteClick(item.id)} className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors" title="삭제">
                                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                              </button>
                            </>
                          )}
                        </div>
                      </div>

                      {/* Card Content */}
                      <div className="p-5 flex-1 flex flex-col min-h-[180px]">
                        <div className="mb-3">
                          <h3 className="font-bold text-brand-black leading-snug line-clamp-2 text-sm group-hover/card:text-brand-sage transition-colors">{item.originalTopic.replace(/\[Platform:.*?\]\n?/, '')}</h3>
                          <p className="text-[10px] text-slate-400 mt-1 font-medium">{new Date(item.createdAt).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</p>
                        </div>
                        
                        {editingId === item.id ? (
                          <InlineHistoryEditor 
                            content={editContent} 
                            onChange={setEditContent} 
                          />
                        ) : (
                          <div 
                            className="relative cursor-pointer group/content flex-1 overflow-hidden" 
                            onClick={() => setViewingItem(item)}
                          >
                              <div className="prose prose-sm max-w-none text-slate-600 text-xs leading-relaxed line-clamp-[6] opacity-80 group-hover/card:opacity-100 transition-opacity">
                                 <ContentRenderer content={item.content} />
                              </div>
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

      {/* View Details Modal */}
      {viewingItem && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-brand-black/60 backdrop-blur-sm transition-opacity" onClick={() => setViewingItem(null)}></div>
          <div className="relative bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-2xl w-full flex flex-col max-h-[85vh] animate-[slideIn_0.2s_ease-out]">
            
            {/* Modal Header */}
            <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between shrink-0 bg-slate-50/50 rounded-t-2xl">
               <div>
                  <div className="flex items-center gap-2 mb-1.5">
                     <span className="text-[10px] font-bold text-brand-black bg-white border border-slate-200 px-2 py-0.5 rounded uppercase tracking-wide">
                        {viewingItem.contentType.replace('_', ' ')}
                     </span>
                     {viewingItem.profileId && (
                        <span className="text-[10px] font-bold text-indigo-600 bg-indigo-50 border border-indigo-100 px-2 py-0.5 rounded flex items-center gap-1">
                           <span className="w-1.5 h-1.5 rounded-full bg-indigo-400"></span>
                           {profileMap[viewingItem.profileId] || 'Unknown'}
                        </span>
                     )}
                     <span className="text-xs text-slate-400">
                        {new Date(viewingItem.createdAt).toLocaleString()}
                     </span>
                  </div>
                  <h3 className="text-lg font-extrabold text-brand-black line-clamp-1">{viewingItem.originalTopic.replace(/\[Platform:.*?\]\n?/, '')}</h3>
               </div>
               <div className="flex gap-2">
                  <button onClick={() => handleEditClick(viewingItem)} className="p-2 text-slate-400 hover:text-brand-black hover:bg-slate-100 rounded-full transition-colors" title="수정">
                     <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                  </button>
                  <button onClick={() => setViewingItem(null)} className="p-2 text-slate-400 hover:text-brand-red hover:bg-red-50 rounded-full transition-colors">
                     <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                  </button>
               </div>
            </div>
            
            {/* Modal Body */}
            <div className="p-8 overflow-y-auto flex-1 bg-white">
               <div className="prose prose-slate max-w-none prose-headings:font-bold prose-a:text-brand-sage prose-blockquote:border-brand-sage">
                  <ContentRenderer content={viewingItem.content} />
               </div>
            </div>
            
            {/* Modal Footer */}
            <div className="px-6 py-4 border-t border-slate-100 bg-slate-50 rounded-b-2xl flex justify-between items-center shrink-0">
               <div className="text-xs text-slate-400 font-bold">
                  {viewingItem.content.length} characters
               </div>
               <div className="flex gap-3">
                  <button 
                     onClick={() => handleLearnStyle(viewingItem)}
                     disabled={learningId === viewingItem.id || learnedIds.has(viewingItem.id)}
                     className={`px-5 py-2.5 font-bold rounded-xl flex items-center gap-2 transition-all text-sm shadow-sm ${
                        learnedIds.has(viewingItem.id) 
                           ? 'bg-green-50 text-green-600 border border-green-200' 
                           : 'bg-brand-sage/10 text-brand-sage hover:bg-brand-sage hover:text-white'
                     }`}
                  >
                     {learningId === viewingItem.id ? (
                        <>
                           <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                           학습 중...
                        </>
                     ) : learnedIds.has(viewingItem.id) ? (
                        <>
                           <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="20 6 9 17 4 12"/></svg>
                           학습 완료!
                        </>
                     ) : (
                        <>
                           <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 2a8 8 0 0 0-8 8c0 5.4 6 11.5 7.4 12.8a1 1 0 0 0 1.2 0C14 21.5 20 15.4 20 10a8 8 0 0 0-8-8z"/><circle cx="12" cy="10" r="3"/></svg>
                           스타일 학습
                        </>
                     )}
                  </button>
                  <button 
                     onClick={() => handleCopy(viewingItem.content, viewingItem.id)} 
                     className={`px-5 py-2.5 border text-sm font-bold rounded-xl flex items-center gap-2 transition-all ${copiedId === viewingItem.id ? 'bg-brand-sage text-white border-brand-sage' : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-slate-300'}`}
                  >
                     {copiedId === viewingItem.id ? (
                        <><svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="20 6 9 17 4 12"/></svg> 복사됨!</>
                     ) : (
                        <><svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg> 텍스트 복사</>
                     )}
                  </button>
               </div>
            </div>

          </div>
        </div>
      )}
    </div>
  );
};
