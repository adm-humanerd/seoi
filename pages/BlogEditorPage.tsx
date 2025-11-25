import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import { useSubscription } from '../contexts/SubscriptionContext.tsx';
import { getPost, savePost, deletePost, uploadBlogAsset } from '../services/blogService.ts';
import { PublicNavbar } from '../components/PublicNavbar.tsx';

export const BlogEditorPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { subscription } = useSubscription();
  
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [isPreview, setIsPreview] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  const contentRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    // Only ADMIN can access
    if (subscription.tier !== 'ADMIN') {
      alert("접근 권한이 없습니다.");
      navigate('/blog');
      return;
    }

    if (id) {
      setLoading(true);
      getPost(id).then(post => {
        if (post) {
          setTitle(post.title);
          setContent(post.content);
        }
        setLoading(false);
      });
    }
  }, [id, subscription.tier, navigate]);

  // Auto-resize textarea
  useEffect(() => {
    if (contentRef.current) {
      contentRef.current.style.height = 'auto';
      contentRef.current.style.height = contentRef.current.scrollHeight + 'px';
    }
  }, [content, isPreview]);

  const handleSave = async () => {
    if (!title.trim() || !content.trim()) {
      alert("제목과 내용을 입력해주세요.");
      return;
    }

    setSaving(true);
    try {
      const post = {
        id: id,
        title,
        content
      };
      await savePost(post);
      navigate('/blog');
    } catch (error: any) {
      console.error(error);
      alert("저장 실패: " + error.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!id) return;
    if (confirm("정말로 이 글을 삭제하시겠습니까?")) {
      await deletePost(id);
      navigate('/blog');
    }
  };

  // --- Editor Helpers ---

  const insertAtCursor = (textToInsert: string) => {
    const textarea = contentRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    
    const newContent = content.substring(0, start) + textToInsert + content.substring(end);
    setContent(newContent);
    
    // Restore focus and cursor position
    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(start + textToInsert.length, start + textToInsert.length);
    }, 0);
  };

  const handleImageUpload = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      alert("이미지 파일만 업로드할 수 있습니다.");
      return;
    }

    setIsUploading(true);
    try {
      const publicUrl = await uploadBlogAsset(file);
      const markdownImage = `\n![${file.name}](${publicUrl})\n`;
      insertAtCursor(markdownImage);
    } catch (error: any) {
      console.error("Upload failed:", error);
      alert("이미지 업로드 실패: " + error.message);
    } finally {
      setIsUploading(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      await handleImageUpload(files[0]);
    }
  };

  // --- Drag & Drop Handlers ---

  const onDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const onDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const onDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);

    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      await handleImageUpload(files[0]);
    }
  };

  // --- Paste Handler ---

  const onPaste = async (e: React.ClipboardEvent) => {
    const items = e.clipboardData.items;
    for (let i = 0; i < items.length; i++) {
      if (items[i].type.indexOf('image') !== -1) {
        e.preventDefault();
        const file = items[i].getAsFile();
        if (file) await handleImageUpload(file);
        return;
      }
    }
  };

  // --- Toolbar Handlers ---
  
  const applyFormat = (type: string) => {
    const textarea = contentRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selectedText = content.substring(start, end);
    let newText = '';
    let offset = 0;

    switch (type) {
      case 'bold':
        newText = `**${selectedText || 'bold'}**`;
        offset = 2;
        break;
      case 'italic':
        newText = `*${selectedText || 'italic'}*`;
        offset = 1;
        break;
      case 'h1':
        newText = `\n# ${selectedText || 'Heading 1'}\n`;
        offset = 3;
        break;
      case 'h2':
        newText = `\n## ${selectedText || 'Heading 2'}\n`;
        offset = 4;
        break;
      case 'quote':
        newText = `\n> ${selectedText || 'Quote'}\n`;
        offset = 3;
        break;
      case 'link':
        newText = `[${selectedText || 'Link Text'}](url)`;
        offset = 1;
        break;
    }

    const newContent = content.substring(0, start) + newText + content.substring(end);
    setContent(newContent);
    
    setTimeout(() => {
      textarea.focus();
      // If text was selected, select the inner text, otherwise put cursor at end
      if (selectedText) {
         textarea.setSelectionRange(start + offset, start + offset + selectedText.length);
      } else {
         textarea.setSelectionRange(start + newText.length, start + newText.length);
      }
    }, 0);
  };

  if (loading) return <div className="min-h-screen bg-white flex items-center justify-center">Loading...</div>;

  return (
    <div className="min-h-screen bg-white text-brand-black">
      <PublicNavbar />
      
      <div className="max-w-3xl mx-auto px-6 py-12">
        {/* Header Actions */}
        <div className="flex justify-between items-center mb-8 sticky top-0 bg-white/95 backdrop-blur-sm z-20 py-4 border-b border-transparent transition-all">
          <button onClick={() => navigate('/blog')} className="text-slate-400 hover:text-brand-black text-sm font-medium transition-colors">
            ← 목록으로
          </button>
          
          <div className="flex items-center gap-3">
            <span className="text-xs text-slate-400 mr-2">
              {saving ? '저장 중...' : '자동 저장 안됨'}
            </span>
            <button 
              onClick={() => setIsPreview(!isPreview)}
              className={`px-3 py-1.5 rounded text-xs font-bold border transition-colors ${isPreview ? 'bg-brand-sage text-white border-brand-sage' : 'bg-white text-slate-600 border-slate-200 hover:border-slate-400'}`}
            >
              {isPreview ? '편집하기' : '미리보기'}
            </button>
            {id && (
              <button 
                onClick={handleDelete}
                className="px-3 py-1.5 text-red-500 hover:bg-red-50 rounded text-xs font-bold transition-colors"
              >
                삭제
              </button>
            )}
            <button 
              onClick={handleSave}
              disabled={saving}
              className="px-5 py-1.5 bg-brand-black text-white rounded-full text-xs font-bold hover:bg-slate-800 disabled:opacity-50 transition-all shadow-md"
            >
              게시하기
            </button>
          </div>
        </div>

        {/* Title Input */}
        <div className="mb-6">
          <input
            type="text"
            placeholder="제목 없음"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            disabled={isPreview}
            className="w-full text-4xl md:text-5xl font-extrabold text-brand-black placeholder:text-slate-200 outline-none bg-transparent leading-tight"
          />
        </div>

        {/* Toolbar (Only in Edit Mode) */}
        {!isPreview && (
          <div className="flex flex-wrap items-center gap-1 mb-6 p-2 bg-slate-50 border border-slate-100 rounded-lg sticky top-20 z-10 shadow-sm transition-all">
            <ToolbarButton onClick={() => applyFormat('h1')} label="H1" />
            <ToolbarButton onClick={() => applyFormat('h2')} label="H2" />
            <div className="w-px h-4 bg-slate-300 mx-1"></div>
            <ToolbarButton onClick={() => applyFormat('bold')} label="B" bold />
            <ToolbarButton onClick={() => applyFormat('italic')} label="i" italic />
            <div className="w-px h-4 bg-slate-300 mx-1"></div>
            <ToolbarButton onClick={() => applyFormat('quote')} label="❝" />
            <ToolbarButton onClick={() => applyFormat('link')} label="🔗" />
            <div className="w-px h-4 bg-slate-300 mx-1"></div>
            <button 
              onClick={() => fileInputRef.current?.click()}
              className="p-1.5 hover:bg-white hover:shadow-sm rounded text-slate-500 hover:text-brand-black transition-all text-xs font-medium flex items-center gap-1"
              title="이미지 업로드"
            >
              🖼️ 이미지
            </button>
            <input 
              type="file" 
              ref={fileInputRef} 
              className="hidden" 
              accept="image/*"
              onChange={handleFileUpload}
            />
          </div>
        )}

        {/* Main Editor Area */}
        <div className="relative min-h-[50vh]">
          {isPreview ? (
            <div className="prose prose-lg prose-slate max-w-none prose-img:rounded-xl hover:prose-a:text-brand-sage animate-[slideIn_0.2s_ease-out]">
              <ReactMarkdown>{content}</ReactMarkdown>
            </div>
          ) : (
            <div 
              className={`relative rounded-xl transition-all ${isDragging ? 'ring-2 ring-brand-sage bg-brand-sage/5' : ''}`}
              onDragOver={onDragOver}
              onDragLeave={onDragLeave}
              onDrop={onDrop}
            >
              {isUploading && (
                <div className="absolute top-2 right-2 bg-brand-black text-white text-xs px-2 py-1 rounded-full shadow-lg z-10 flex items-center gap-2 animate-pulse">
                  <svg className="animate-spin h-3 w-3" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none"/><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"/></svg>
                  업로드 중...
                </div>
              )}
              
              <textarea
                ref={contentRef}
                placeholder="내용을 입력하세요... ('/'를 입력하여 명령어 사용 가능)"
                value={content}
                onChange={(e) => setContent(e.target.value)}
                onPaste={onPaste}
                className="w-full h-full text-lg text-slate-700 leading-relaxed resize-none outline-none bg-transparent placeholder:text-slate-300 font-sans"
                spellCheck={false}
              />
              
              {isDragging && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <div className="bg-brand-sage/20 text-brand-sage font-bold px-6 py-3 rounded-xl backdrop-blur-sm">
                    이미지를 여기에 놓으세요
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// Toolbar Button Component
const ToolbarButton: React.FC<{ onClick: () => void; label: string; bold?: boolean; italic?: boolean }> = ({ onClick, label, bold, italic }) => (
  <button 
    onClick={onClick}
    className={`
      w-7 h-7 flex items-center justify-center rounded hover:bg-white hover:shadow-sm text-slate-600 hover:text-brand-black transition-all
      ${bold ? 'font-bold' : ''} ${italic ? 'italic' : ''} text-sm
    `}
  >
    {label}
  </button>
);
