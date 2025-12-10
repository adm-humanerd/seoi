
import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Campaign, 
  ContentNode, 
  DigitalTwinProfile, 
  SourceMaterial, 
  ContentType,
  GeneratedContent
} from '../types.ts';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useNotification } from '../contexts/NotificationContext.tsx';
import { useConfirm } from '../contexts/ConfirmContext.tsx';
import { 
  fetchCampaigns, 
  createCampaign, 
  fetchContentNodes, 
  createContentNode, 
  updateContentNodeStatus,
  updateContentNode,
  deleteContentNode,
  fetchHistoryItem, 
  updateHistoryInDB,
  addHistoryToDB,
  triggerContentWebhook,
  fetchSourceContents,
  reorderContentNodes,
  fetchHistoryContents
} from '../services/databaseService.ts';
import { 
  generateCampaignStrategy, 
  generateContentPlan,
  generateContent 
} from '../services/geminiService.ts';
import { editorStyles, markdownToHtml } from '../utils/editorUtils.ts';

// Tiptap
import { useEditor, EditorContent, Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import LinkExtension from '@tiptap/extension-link';
import ImageExtension from '@tiptap/extension-image';
import Placeholder from '@tiptap/extension-placeholder';

interface ContentPlannerPageProps {
  activeProfile: DigitalTwinProfile | null;
  sources: SourceMaterial[];
  onGenerate: (topic: string, type: ContentType, specificSourceIds?: string[], experienceContext?: string, isAceMode?: boolean, onProgress?: (step: string) => void) => Promise<boolean>;
}

// --- CONSTANTS & ICONS ---

const TYPE_ICONS: Record<string, string> = {
  [ContentType.BLOG]: '📝',
  [ContentType.INSTAGRAM]: '📸',
  [ContentType.LINKEDIN]: '💼',
  [ContentType.X_TWITTER]: '🐦',
  [ContentType.THREADS]: '🌀',
  [ContentType.YOUTUBE_SCRIPT]: '🎬',
  [ContentType.SHORT_FORM_SCRIPT]: '📱',
  [ContentType.EMAIL]: '✉️',
};

const EXPANSION_OPTIONS = [
  { id: ContentType.INSTAGRAM, label: '인스타그램', icon: '📸' },
  { id: ContentType.LINKEDIN, label: '링크드인', icon: '💼' },
  { id: ContentType.X_TWITTER, label: 'X (트위터)', icon: '🐦' },
  { id: ContentType.THREADS, label: 'Threads', icon: '🌀' },
  { id: ContentType.SHORT_FORM_SCRIPT, label: '숏폼 대본', icon: '📱' },
];

const PLATFORM_LIMITS: Record<string, number> = {
  [ContentType.INSTAGRAM]: 2200,
  [ContentType.LINKEDIN]: 3000,
  [ContentType.X_TWITTER]: 280,
  [ContentType.THREADS]: 500,
};

// --- SKINS (CONTEXTUAL EDITORS) ---

interface EditorSkinProps {
  type: ContentType;
  children: React.ReactNode;
  profileName?: string;
  charCount: number;
  editor: Editor | null;
}

const EditorSkin: React.FC<EditorSkinProps> = ({ type, children, profileName, charCount, editor }) => {
  const initials = profileName ? profileName.charAt(0).toUpperCase() : 'M';
  const limit = PLATFORM_LIMITS[type] || 0;

  const renderCharacterCount = () => {
    if (limit === 0) return null;
    const percentage = (charCount / limit) * 100;
    const isNearLimit = percentage >= 90;
    const isOverLimit = percentage > 100;

    return (
      <div className={`text-[10px] font-mono font-bold px-3 py-2 text-right transition-colors ${isOverLimit ? 'text-red-500 animate-pulse' : isNearLimit ? 'text-orange-500' : 'text-slate-400'}`}>
        {/* Thread types show max length of a single post, others show total */}
        {(type === ContentType.THREADS || type === ContentType.X_TWITTER) ? 'Max ' : ''}{charCount} / {limit}자
      </div>
    );
  };

  const handleAddThread = () => {
    if (editor) {
      editor.chain().focus().setHorizontalRule().createParagraphNear().run();
    }
  };

  // 1. INSTAGRAM SKIN
  if (type === ContentType.INSTAGRAM) {
    return (
      <div className="w-full max-w-[400px] mx-auto bg-white border border-slate-200 rounded-xl shadow-sm font-sans overflow-hidden my-8 ring-8 ring-slate-900/5">
         {/* Header */}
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
         
         {/* Visual Placeholder for Image (Simulated) */}
         <div className="w-full aspect-square bg-slate-50 flex flex-col items-center justify-center text-slate-300 gap-2 border-b border-slate-50">
            <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
            <span className="text-xs font-bold text-slate-300">이미지 영역</span>
         </div>

         {/* Actions */}
         <div className="p-3 bg-white">
            <div className="flex justify-between mb-3">
               <div className="flex gap-4 text-brand-black">
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg>
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"></path></svg>
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><line x1="22" y1="2" x2="11" y2="13"></line><polygon points="22 2 15 22 11 13 2 9 22 2"></polygon></svg>
               </div>
               <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path></svg>
            </div>
            <div className="font-bold text-sm mb-2">좋아요 1,234개</div>
            <div className="text-sm leading-snug">
               <span className="font-bold mr-2">{profileName || 'username'}</span>
               <div className="instagram-caption">
                  {children}
               </div>
            </div>
            <div className="text-[10px] text-slate-400 mt-2 uppercase flex justify-between items-center">
                <span>2시간 전</span>
                {renderCharacterCount()}
            </div>
         </div>
      </div>
    );
  }

  // 2. LINKEDIN SKIN
  if (type === ContentType.LINKEDIN) {
    return (
      <div className="w-full max-w-[550px] mx-auto bg-white border border-slate-300 rounded-lg shadow-sm my-8 font-sans">
         <div className="p-3 border-b border-slate-100 flex items-center justify-between bg-[#F3F2EF] rounded-t-lg">
            <h4 className="font-bold text-slate-600 text-sm">게시물 만들기</h4>
            <button className="text-slate-500 hover:bg-slate-200 p-1 rounded-full"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button>
         </div>
         <div className="p-4 bg-white">
            <div className="flex items-center gap-3 mb-4">
               <div className="w-12 h-12 rounded-full bg-brand-black text-white flex items-center justify-center font-bold text-lg">
                  {initials}
               </div>
               <div>
                  <div className="font-bold text-sm text-slate-800 flex items-center gap-1">
                      {profileName || 'Name'} 
                      <span className="text-xs font-normal text-slate-500">• 나</span>
                  </div>
                  <button className="flex items-center gap-1 text-xs text-slate-600 font-bold border border-slate-600 rounded-full px-2 py-0.5 mt-0.5 hover:bg-slate-100 hover:border-slate-800 transition-colors">
                     <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1 4-10 15.3 15.3 0 0 1 4-10z"/></svg>
                     <span>전체 공개</span>
                     <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><polyline points="6 9 12 15 18 9"/></svg>
                  </button>
               </div>
            </div>
            <div className="min-h-[200px] text-slate-800 leading-relaxed text-[15px] linkedin-content">
               {children}
            </div>
            <div className="flex items-center gap-4 mt-6 pt-2 border-t border-slate-100 text-slate-500">
               <button className="p-2 hover:bg-slate-100 rounded-full"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg></button>
               <button className="p-2 hover:bg-slate-100 rounded-full"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg></button>
               <button className="p-2 hover:bg-slate-100 rounded-full"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"/></svg></button>
               <div className="flex-1"></div>
               {renderCharacterCount()}
            </div>
         </div>
      </div>
    );
  }

  // 3. THREADS SKIN (VISUAL THREAD CHAIN)
  if (type === ContentType.THREADS) {
    return (
      <div 
        className="w-full max-w-[500px] mx-auto bg-white border border-slate-200 rounded-xl shadow-sm p-4 font-sans text-[15px] my-8 relative threads-skin"
        // @ts-ignore
        style={{ '--profile-initial': `"${initials}"` }}
      >
        <style>{`
          .threads-skin .ProseMirror {
             min-height: 100px;
             padding: 0;
             padding-left: 48px; /* Avatar Gutter */
             position: relative;
          }
          /* First Avatar */
          .threads-skin .ProseMirror::before {
             content: "${initials}";
             position: absolute;
             top: 0;
             left: 0;
             width: 36px;
             height: 36px;
             border-radius: 50%;
             background: #000;
             color: #fff;
             display: flex;
             align-items: center;
             justify-content: center;
             font-weight: 700;
             font-size: 14px;
             z-index: 10;
          }
          /* Vertical Connector Line */
          .threads-skin .ProseMirror::after {
             content: "";
             position: absolute;
             top: 40px;
             left: 17px;
             width: 2px;
             bottom: 20px; /* Stop before end */
             background: #E5E7EB;
             z-index: 0;
          }
          /* Placeholder */
          .threads-skin .ProseMirror p.is-editor-empty:first-child::before {
            color: #9CA3AF;
            content: "스레드 시작하기...";
            float: left;
            height: 0;
            pointer-events: none;
          }
          /* Thread Break (HR) - Replaced with Avatar Visuals */
          .threads-skin .ProseMirror hr {
             border: none;
             margin: 20px 0 20px -48px; /* Full width + gutter pull */
             width: calc(100% + 48px);
             height: 60px; /* Spacing for next avatar */
             position: relative;
             background: transparent;
             display: block;
          }
          /* Next Avatar on HR */
          .threads-skin .ProseMirror hr::before {
             content: var(--profile-initial);
             position: absolute;
             top: 12px;
             left: 0;
             width: 36px;
             height: 36px;
             border-radius: 50%;
             background: #000;
             color: #fff;
             display: flex;
             align-items: center;
             justify-content: center;
             font-weight: 700;
             font-size: 14px;
             z-index: 10;
             box-shadow: 0 0 0 4px white; /* Mask the line */
          }
          /* Connector adjustment for segments */
          .threads-skin .ProseMirror hr::after {
             content: "";
             position: absolute;
             top: -20px;
             left: 17px;
             width: 2px;
             height: 32px;
             background: #E5E7EB;
             z-index: 0;
          }
        `}</style>
        
        <div className="relative z-10">
           {children}
        </div>

        {/* "Add to thread" Action */}
        <div className="flex gap-3 mt-2 pl-[48px] cursor-pointer group opacity-60 hover:opacity-100 transition-opacity" onClick={handleAddThread}>
           <div className="text-slate-400 text-sm flex items-center gap-2">
              <span className="w-4 h-4 rounded-full border border-slate-300 flex items-center justify-center text-[10px]">+</span>
              스레드에 추가
           </div>
        </div>

        <div className="flex justify-between items-center mt-4 border-t border-slate-100 pt-2 pl-[48px]">
           <span className="text-xs text-slate-400">누구에게나 답글 허용</span>
           {renderCharacterCount()}
        </div>
      </div>
    );
  }

  // 4. X (TWITTER) SKIN (VISUAL THREAD CHAIN)
  if (type === ContentType.X_TWITTER) {
    return (
      <div 
        className="w-full max-w-[500px] mx-auto bg-white border border-slate-200 rounded-xl shadow-sm p-4 font-sans text-[15px] my-8 relative x-skin"
        // @ts-ignore
        style={{ '--profile-initial': `"${initials}"` }}
      >
        <style>{`
          .x-skin .ProseMirror {
             min-height: 80px;
             padding: 0;
             padding-left: 56px;
             position: relative;
             font-size: 1.1rem;
          }
          /* First Avatar */
          .x-skin .ProseMirror::before {
             content: "${initials}";
             position: absolute;
             top: 0;
             left: 0;
             width: 42px;
             height: 42px;
             border-radius: 50%;
             background: #E2E8F0; /* Slate 200 */
             color: #475569;
             display: flex;
             align-items: center;
             justify-content: center;
             font-weight: 700;
             font-size: 16px;
             z-index: 10;
          }
          /* Vertical Connector Line */
          .x-skin .ProseMirror::after {
             content: "";
             position: absolute;
             top: 46px;
             left: 20px;
             width: 2px;
             bottom: 20px;
             background: #CBD5E1;
             z-index: 0;
          }
          .x-skin .ProseMirror p.is-editor-empty:first-child::before {
            color: #536471;
            content: "무슨 일이 일어나고 있나요?";
            float: left;
            height: 0;
            pointer-events: none;
          }
          /* Thread Break (HR) - Replaced with Avatar Visuals */
          .x-skin .ProseMirror hr {
             border: none;
             margin: 20px 0 20px -56px;
             width: calc(100% + 56px);
             height: 70px;
             position: relative;
             background: transparent;
             display: block;
          }
          /* Next Avatar on HR */
          .x-skin .ProseMirror hr::before {
             content: var(--profile-initial);
             position: absolute;
             top: 14px;
             left: 0;
             width: 42px;
             height: 42px;
             border-radius: 50%;
             background: #E2E8F0;
             color: #475569;
             display: flex;
             align-items: center;
             justify-content: center;
             font-weight: 700;
             font-size: 16px;
             z-index: 10;
             box-shadow: 0 0 0 4px white;
          }
          .x-skin .ProseMirror hr::after {
             content: "";
             position: absolute;
             top: -20px;
             left: 20px;
             width: 2px;
             height: 34px;
             background: #CBD5E1;
             z-index: 0;
          }
        `}</style>

        <div className="relative z-10">
           {children}
        </div>

        {/* Add Tweet Button Area */}
        <div className="flex items-center gap-3 pl-[56px] mt-2 cursor-pointer group" onClick={handleAddThread}>
           <div className="w-8 h-8 rounded-full bg-blue-400 text-white flex items-center justify-center shadow-sm group-hover:bg-blue-500 transition-colors text-xl font-light">
              +
           </div>
           <span className="text-blue-400 text-sm font-bold group-hover:text-blue-500">다른 게시물 추가하기</span>
        </div>

        <div className="border-t border-slate-100 flex justify-end mt-4 pt-2">
           {renderCharacterCount()}
        </div>
      </div>
    );
  }

  // 5. DEFAULT / BLOG SKIN
  return (
    <div className="w-full max-w-3xl mx-auto h-full bg-white px-8 md:px-12 py-10 shadow-sm border-x border-slate-100 min-h-screen">
       {children}
       {limit > 0 && <div className="mt-4 border-t border-slate-100">{renderCharacterCount()}</div>}
    </div>
  );
};

// --- MAIN COMPONENT ---

export const ContentPlannerPage: React.FC<ContentPlannerPageProps> = ({ activeProfile, sources, onGenerate }) => {
  const { user } = useAuth();
  const { notify } = useNotification();
  const { confirm } = useConfirm();
  
  // Data State
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [activeCampaignId, setActiveCampaignId] = useState<string | null>(null);
  const [nodes, setNodes] = useState<ContentNode[]>([]);
  const [activeNodeId, setActiveNodeId] = useState<string | null>(null);
  
  // UI State
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isRightPanelOpen, setIsRightPanelOpen] = useState(true);
  const [isMobile, setIsMobile] = useState(window.innerWidth < 1024);
  const [isExporting, setIsExporting] = useState(false);
  
  // Drag & Drop State
  const [draggedNodeId, setDraggedNodeId] = useState<string | null>(null);
  const [dragOverNodeId, setDragOverNodeId] = useState<string | null>(null);
  
  // Editor State
  const [editorContent, setEditorContent] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [lastSaved, setLastSaved] = useState<Date | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [charCount, setCharCount] = useState(0);

  // Quick Start Input
  const [quickTopic, setQuickTopic] = useState('');

  // Mobile Responsive Handler
  useEffect(() => {
    const handleResize = () => {
      const mobile = window.innerWidth < 1024;
      setIsMobile(mobile);
      if (mobile) {
        setIsSidebarOpen(false);
        setIsRightPanelOpen(false);
      } else {
        setIsSidebarOpen(true);
        setIsRightPanelOpen(true);
      }
    };
    
    // Initial check
    if (window.innerWidth < 1024) {
       setIsSidebarOpen(false);
       setIsRightPanelOpen(false);
    }

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Initial Load
  useEffect(() => {
    if (user) {
      fetchCampaigns(user.id, activeProfile?.id).then(setCampaigns);
    }
  }, [user, activeProfile?.id]);

  // Load Nodes when Campaign Selected
  useEffect(() => {
    if (activeCampaignId) {
      fetchContentNodes(activeCampaignId).then((data) => {
        setNodes(data);
        // Auto-select first node if none selected (only on Desktop to avoid jumping on mobile)
        if (!activeNodeId && data.length > 0 && !isMobile) {
           setActiveNodeId(data[0].id);
        }
      });
    } else {
      setNodes([]);
      setActiveNodeId(null);
    }
  }, [activeCampaignId, isMobile]);

  // Helper to Calculate Length based on content type
  const calculateLength = (editor: Editor) => {
    // For Threads/Twitter, calculate the max length of a single block separated by HR
    if (activeNode?.contentType === ContentType.THREADS || activeNode?.contentType === ContentType.X_TWITTER) {
       let maxBlockLength = 0;
       let currentBlockLength = 0;
       
       editor.state.doc.forEach((node) => {
          if (node.type.name === 'horizontalRule') {
             maxBlockLength = Math.max(maxBlockLength, currentBlockLength);
             currentBlockLength = 0;
          } else {
             currentBlockLength += node.textContent.length;
          }
       });
       return Math.max(maxBlockLength, currentBlockLength);
    }
    // For others, total length
    return editor.getText().length;
  };

  // Load Content when Node Selected
  useEffect(() => {
    const loadNodeContent = async () => {
      if (!activeNodeId) return;
      const node = nodes.find(n => n.id === activeNodeId);
      if (!node) return;

      // 1. Try to load from History
      if (node.generatedContentId) {
         try {
            const item = await fetchHistoryItem(node.generatedContentId);
            if (item && editor) {
               const html = markdownToHtml(item.content);
               if (editor.getHTML() !== html) {
                  editor.commands.setContent(html);
                  setCharCount(calculateLength(editor));
               }
               return;
            }
         } catch (e) {
            console.error("Failed to load content", e);
         }
      } 
      
      // 2. If no content, set outline as placeholder or empty
      if (editor) {
         // Clear previous content if switching nodes and new one is empty
         editor.commands.setContent('');
         setCharCount(0);
      }
    };
    
    loadNodeContent();
  }, [activeNodeId]); 

  // Tiptap Setup
  const editor = useEditor({
    extensions: [
      StarterKit,
      LinkExtension.configure({ openOnClick: false }),
      ImageExtension.configure({ inline: true }),
      Placeholder.configure({ placeholder: "지식 베이스를 바탕으로 AI가 글을 작성합니다..." }),
    ],
    content: '',
    onUpdate: ({ editor }) => {
      setEditorContent(editor.getHTML());
      setCharCount(calculateLength(editor));
    },
    editorProps: {
      attributes: {
        class: 'prose max-w-none focus:outline-none min-h-[300px]',
      }
    }
  });

  // Lock editor during generation
  useEffect(() => {
    if (editor) {
      editor.setEditable(!isGenerating);
    }
  }, [isGenerating, editor]);

  const activeNode = useMemo(() => nodes.find(n => n.id === activeNodeId), [nodes, activeNodeId]);
  const activeCampaign = useMemo(() => campaigns.find(c => c.id === activeCampaignId), [campaigns, activeCampaignId]);

  // --- ACTIONS ---

  const handleCampaignClick = (id: string) => {
     setActiveCampaignId(id);
     if (isMobile) {
        setIsSidebarOpen(true);
     }
  };

  const handleNodeClick = (id: string) => {
     setActiveNodeId(id);
     if (isMobile) {
        setIsSidebarOpen(false); // Close sidebar to show editor
     }
  };

  const handleQuickStart = async () => {
    if (!user || !activeProfile || !quickTopic.trim()) return;
    
    try {
       // 1. Create Campaign
       const campaign = await createCampaign(user.id, quickTopic, "Quick Draft", activeProfile.id);
       setCampaigns([campaign, ...campaigns]);
       
       // 2. Create Mother Node (Empty Draft)
       const node = await createContentNode({
          campaignId: campaign.id,
          type: 'MOTHER',
          title: quickTopic,
          outline: '',
          contentType: ContentType.BLOG,
          status: 'DRAFT',
          platform: 'Blog'
       });
       
       setActiveCampaignId(campaign.id);
       setActiveNodeId(node.id);
       setQuickTopic('');
       
       if (isMobile) setIsSidebarOpen(false);
       notify('success', '새 프로젝트가 시작되었습니다.');
    } catch (e) {
       console.error(e);
       notify('error', '생성 실패');
    }
  };

  const handleGenerateMotherContent = async () => {
    if (!user || !activeNode || !activeProfile) return;
    
    setIsGenerating(true);
    // Clear existing content to prepare for stream
    if (editor) editor.commands.setContent('');

    try {
       // 1. Fetch relevant sources (Knowledge Base)
       const relevantSources = sources.filter(s => 
          s.category === 'KNOWLEDGE' && 
          s.metadata?.profileId === activeProfile.id
       );
       const sourceIds = relevantSources.map(s => s.id);
       let fullSources: SourceMaterial[] = [];
       if (sourceIds.length > 0) {
          fullSources = await fetchSourceContents(sourceIds);
       }

       // 2. Generate Content
       const prompt = `
          [GOAL]
          Write a comprehensive "Mother Content" piece about: "${activeNode.title}".
          This will be the source of truth for future repurposing.
          
          [INSTRUCTIONS]
          - Use the attached Knowledge Base references where applicable.
          - Write in a structured, long-form format (Blog/Article style).
          - Adhere strictly to the persona's tone.
       `;

       let generatedText = "";
       await generateContent(
          activeProfile,
          fullSources,
          prompt,
          activeNode.contentType,
          (chunk) => { 
             generatedText += chunk; 
             // STREAMING UPDATE
             if (editor && !editor.isDestroyed) {
                const html = markdownToHtml(generatedText);
                editor.commands.setContent(html);
             }
          },
          undefined, undefined, true
       );

       // 3. Save
       const historyId = self.crypto.randomUUID ? self.crypto.randomUUID() : Date.now().toString();
       const newItem: GeneratedContent = {
          id: historyId,
          originalTopic: activeNode.title,
          contentType: activeNode.contentType,
          content: generatedText,
          createdAt: Date.now(),
          profileId: activeProfile.id
       };
       await addHistoryToDB(user.id, newItem);
       
       // 4. Update Node
       await updateContentNodeStatus(activeNode.id, 'COMPLETED', historyId);
       setNodes(prev => prev.map(n => n.id === activeNode.id ? { ...n, status: 'COMPLETED', generatedContentId: historyId } : n));
       
       notify('success', '마더 콘텐츠가 생성되었습니다.');

    } catch (e) {
       console.error(e);
       notify('error', '생성 중 오류가 발생했습니다.');
    } finally {
       setIsGenerating(false);
    }
  };

  const handleSave = async () => {
    if (!user || !activeNode || !editor) return;
    
    setIsSaving(true);
    try {
       const content = editor.getHTML();
       let historyId = activeNode.generatedContentId;

       if (historyId) {
          // Update existing
          await updateHistoryInDB(user.id, { id: historyId, content } as GeneratedContent);
       } else {
          // Create new history
          historyId = self.crypto.randomUUID ? self.crypto.randomUUID() : Date.now().toString();
          const newItem: GeneratedContent = {
             id: historyId,
             originalTopic: activeNode.title,
             contentType: activeNode.contentType,
             content: content,
             createdAt: Date.now(),
             profileId: activeProfile?.id
          };
          await addHistoryToDB(user.id, newItem);
          await triggerContentWebhook(user.id, newItem, 'post.created');
          
          // Link to Node
          await updateContentNodeStatus(activeNode.id, 'DRAFT', historyId);
          
          // Update local state
          setNodes(prev => prev.map(n => n.id === activeNode.id ? { ...n, generatedContentId: historyId } : n));
       }
       
       setLastSaved(new Date());
       notify('success', '저장되었습니다.');
    } catch (e) {
       console.error(e);
       notify('error', '저장 중 오류가 발생했습니다.');
    } finally {
       setIsSaving(false);
    }
  };

  const handleExpand = async (targetType: ContentType) => {
     if (!user || !activeNode || !activeProfile) return;
     
     setIsGenerating(true);
     try {
        // 1. Create Baby Node
        const babyNode = await createContentNode({
           campaignId: activeNode.campaignId,
           parentId: activeNode.id,
           type: 'BABY',
           title: `${activeNode.title} (${targetType})`,
           outline: `Adapted from mother node: ${activeNode.title}`,
           contentType: targetType,
           status: 'GENERATING',
           platform: targetType
        });
        
        // Update local nodes immediately to show in tree
        setNodes(prev => [...prev, babyNode]);
        
        // 2. Generate Content
        // Get source content from editor or mother node context
        const sourceContext = editor?.getText() || activeNode.title;
        let generatedText = "";
        
        let prompt = `
           TRANSFORM the following content into a ${targetType} post.
           Source: ${sourceContext}
           Constraint: Use ${activeProfile.name}'s tone.
        `;

        // Special instruction for Threads/X to encourage chaining
        if (targetType === ContentType.THREADS || targetType === ContentType.X_TWITTER) {
           prompt += `\nConstraint: Split the content into multiple threaded posts separated by '---' (Horizontal Rule).`;
        }
        
        await generateContent(
           activeProfile,
           [], // No external sources needed, we have context
           prompt,
           targetType,
           (chunk) => { generatedText += chunk; },
           undefined, undefined, true // isRawInstruction
        );
        
        // 3. Save Generated Content
        const historyId = self.crypto.randomUUID ? self.crypto.randomUUID() : Date.now().toString();
        const newItem: GeneratedContent = {
           id: historyId,
           originalTopic: babyNode.title,
           contentType: targetType,
           content: generatedText, // Markdown/Text
           createdAt: Date.now(),
           profileId: activeProfile.id
        };
        await addHistoryToDB(user.id, newItem);
        
        // 4. Update Baby Node Status
        await updateContentNodeStatus(babyNode.id, 'COMPLETED', historyId);
        
        // Update local state again
        setNodes(prev => prev.map(n => n.id === babyNode.id ? { ...n, status: 'COMPLETED', generatedContentId: historyId } : n));
        
        notify('success', `${targetType} 초안이 생성되었습니다.`);
        
        // On Mobile, close right panel after expansion to see tree/editor
        if (isMobile) setIsRightPanelOpen(false);
        
     } catch (e) {
        console.error(e);
        notify('error', '확장 실패');
     } finally {
        setIsGenerating(false);
     }
  };

  const deleteNode = async (e: React.MouseEvent, id: string) => {
     e.stopPropagation();
     
     const shouldDelete = await confirm({
        title: '콘텐츠 삭제',
        message: '정말로 이 콘텐츠를 삭제하시겠습니까?\n삭제된 내용은 복구할 수 없습니다.',
        confirmLabel: '삭제',
        variant: 'danger'
     });

     if (!shouldDelete) return;

     await deleteContentNode(id);
     setNodes(prev => prev.filter(n => n.id !== id));
     if (activeNodeId === id) setActiveNodeId(null);
     notify('success', '삭제되었습니다.');
  };

  // --- DRAG & DROP HANDLERS (HTML5) ---

  const handleDragStart = (e: React.DragEvent, id: string) => {
    setDraggedNodeId(id);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', id); // Required for Firefox
  };

  const handleDragOver = (e: React.DragEvent, id: string) => {
    e.preventDefault(); // Necessary to allow dropping
    if (draggedNodeId === id) return;
    setDragOverNodeId(id);
  };

  const handleDrop = async (e: React.DragEvent, targetId: string) => {
    e.preventDefault();
    setDragOverNodeId(null);
    
    if (!draggedNodeId || draggedNodeId === targetId) return;

    // Reorder logic
    const draggedIndex = nodes.findIndex(n => n.id === draggedNodeId);
    const targetIndex = nodes.findIndex(n => n.id === targetId);
    
    if (draggedIndex === -1 || targetIndex === -1) return;

    const newNodes = [...nodes];
    const [movedNode] = newNodes.splice(draggedIndex, 1);
    newNodes.splice(targetIndex, 0, movedNode);

    // Optimistic Update
    setNodes(newNodes);
    setDraggedNodeId(null);

    // Prepare updates for DB
    const updates = newNodes.map((node, index) => ({
       id: node.id,
       orderIndex: index
    }));

    try {
       await reorderContentNodes(updates);
    } catch (err) {
       console.error("Reorder failed", err);
       notify('error', '순서 저장에 실패했습니다.');
    }
  };

  const handleDragEnd = () => {
    setDraggedNodeId(null);
    setDragOverNodeId(null);
  };

  // --- EXPORT LOGIC ---
  const handleExport = async () => {
    if (!activeCampaignId) return;
    setIsExporting(true);
    try {
      const contentIds = nodes.map(n => n.generatedContentId).filter(Boolean) as string[];
      
      // Fetch batch content
      const contents = await fetchHistoryContents(contentIds);
      const contentMap = new Map(contents.map(c => [c.id, c.content]));
      
      let md = `# Campaign: ${activeCampaign?.title || 'Untitled'}\n\n`;
      
      // Sort nodes by orderIndex (ensured by fetching and dnd)
      for (const node of nodes) {
         md += `## [${node.contentType}] ${node.title}\n`;
         if (node.scheduledDate) {
            md += `> Scheduled: ${new Date(node.scheduledDate).toLocaleDateString()}\n`;
         }
         md += `\n`;
         
         const content = node.generatedContentId ? contentMap.get(node.generatedContentId) : null;
         if (content) {
            md += content + `\n\n---\n\n`;
         } else {
            md += `*Content not generated yet.*\n\n> Outline: ${node.outline || 'N/A'}\n\n---\n\n`;
         }
      }
      
      const blob = new Blob([md], { type: 'text/markdown' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${activeCampaign?.title || 'campaign'}-export.md`;
      a.click();
      URL.revokeObjectURL(url);
      
      notify('success', '캠페인이 성공적으로 내보내졌습니다.');
    } catch (e) {
      console.error(e);
      notify('error', '내보내기 실패');
    } finally {
      setIsExporting(false);
    }
  };

  // --- SCHEDULE LOGIC ---
  const handleDateChange = async (dateStr: string) => {
     if (!activeNode) return;
     
     const date = dateStr ? new Date(dateStr).getTime() : undefined;
     
     // Optimistic update
     setNodes(prev => prev.map(n => n.id === activeNode.id ? { ...n, scheduledDate: date } : n));
     
     // API Call
     try {
       await updateContentNode(activeNode.id, { scheduledDate: date });
     } catch (e) {
       console.error("Schedule update failed", e);
       notify('error', '날짜 저장 실패');
     }
  };

  return (
    <div className="flex h-full bg-slate-50 overflow-hidden font-sans text-brand-black relative">
      <style>{editorStyles}</style>
      
      {/* 1. LEFT SIDEBAR: NAVIGATOR */}
      {/* Mobile Overlay Backdrop */}
      {isMobile && isSidebarOpen && (
        <div 
          className="fixed inset-0 bg-black/20 z-40 backdrop-blur-sm animate-[fadeIn_0.2s]"
          onClick={() => setIsSidebarOpen(false)}
        ></div>
      )}

      <aside className={`
         flex-shrink-0 bg-slate-50 border-r border-slate-200 flex flex-col transition-all duration-300
         ${isMobile 
            ? `fixed inset-y-0 left-0 z-50 h-full shadow-2xl bg-white ${isSidebarOpen ? 'translate-x-0 w-72' : '-translate-x-full w-72'}` 
            : `${isSidebarOpen ? 'w-64' : 'w-0 opacity-0 overflow-hidden'}`
         }
      `}>
         <div className="p-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="font-bold text-sm text-slate-500 uppercase tracking-wider">나의 기획</h2>
            <button onClick={() => setActiveCampaignId(null)} className="text-xs font-bold text-brand-sage hover:underline">+ 새 기획</button>
         </div>
         
         <div className="flex-1 overflow-y-auto p-2 space-y-1">
            {campaigns.map(campaign => (
               <button
                  key={campaign.id}
                  onClick={() => handleCampaignClick(campaign.id)}
                  className={`w-full text-left px-3 py-2 rounded-lg text-sm font-medium transition-colors truncate ${activeCampaignId === campaign.id ? 'bg-white shadow-sm text-brand-black ring-1 ring-slate-200' : 'text-slate-500 hover:bg-slate-100'}`}
               >
                  {campaign.title}
               </button>
            ))}
         </div>

         {activeCampaignId && (
            <div className="h-2/3 border-t border-slate-200 flex flex-col bg-white">
               <div className="p-3 bg-slate-50 border-b border-slate-100 text-xs font-bold text-slate-500 uppercase tracking-wider flex justify-between items-center">
                  <span>콘텐츠 구성도</span>
                  <div className="flex gap-2">
                     <button 
                        onClick={handleExport}
                        disabled={isExporting}
                        className="text-brand-sage hover:text-brand-black" 
                        title="전체 내보내기"
                     >
                        {isExporting ? (
                           <span className="w-3 h-3 border-2 border-brand-sage border-t-transparent rounded-full animate-spin inline-block"></span>
                        ) : (
                           <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                        )}
                     </button>
                  </div>
               </div>
               <div className="flex-1 overflow-y-auto p-2 space-y-1">
                  {nodes.map(node => (
                     <div 
                        key={node.id}
                        draggable
                        onDragStart={(e) => handleDragStart(e, node.id)}
                        onDragOver={(e) => handleDragOver(e, node.id)}
                        onDrop={(e) => handleDrop(e, node.id)}
                        onDragEnd={handleDragEnd}
                        onClick={() => handleNodeClick(node.id)}
                        className={`group flex items-center gap-2 px-3 py-2 rounded-lg cursor-pointer transition-all border border-transparent relative
                           ${activeNodeId === node.id ? 'bg-brand-sage/10 text-brand-black font-bold' : 'text-slate-500 hover:bg-slate-50'}
                           ${dragOverNodeId === node.id ? 'border-brand-sage/50 bg-brand-sage/5' : ''}
                           ${draggedNodeId === node.id ? 'opacity-50' : ''}
                        `}
                        style={{ marginLeft: node.type === 'BABY' ? '12px' : '0px' }}
                     >
                        <div className="text-slate-300 cursor-grab hover:text-slate-500 mr-1" title="Drag to reorder">
                           <svg width="8" height="12" viewBox="0 0 4 10" fill="currentColor"><circle cx="2" cy="2" r="1"/><circle cx="2" cy="5" r="1"/><circle cx="2" cy="8" r="1"/></svg>
                        </div>
                        <span className="text-lg select-none">{TYPE_ICONS[node.contentType] || '📄'}</span>
                        <div className="flex-1 min-w-0">
                           <div className="text-xs truncate select-none flex items-center gap-1">
                              {node.contentType}
                              {node.scheduledDate && (
                                 <span className="text-[9px] text-blue-500 bg-blue-50 px-1 rounded flex items-center gap-0.5">
                                    <svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
                                    {new Date(node.scheduledDate).getDate()}
                                 </span>
                              )}
                           </div>
                        </div>
                        
                        {node.status === 'GENERATING' && <span className="w-2 h-2 rounded-full bg-orange-400 animate-pulse"></span>}
                        {node.status === 'COMPLETED' && <span className="w-2 h-2 rounded-full bg-green-400"></span>}
                        
                        <button onClick={(e) => deleteNode(e, node.id)} className="opacity-0 group-hover:opacity-100 text-slate-300 hover:text-red-500 transition-opacity px-1">×</button>
                     </div>
                  ))}
                  {nodes.length === 0 && (
                     <div className="p-4 text-center text-xs text-slate-400">
                        아직 구성된 콘텐츠가 없습니다.
                     </div>
                  )}
               </div>
            </div>
         )}
      </aside>

      {/* 2. CENTER STAGE: WORKSPACE */}
      <main className="flex-1 flex flex-col min-w-0 bg-white shadow-xl z-10 relative">
         {/* Sidebar Toggle Button */}
         <button 
            onClick={() => setIsSidebarOpen(!isSidebarOpen)}
            className="absolute left-4 top-4 z-50 p-1.5 bg-white border border-slate-200 rounded-lg text-slate-400 hover:text-brand-black shadow-sm active:scale-95 transition-transform"
         >
            {isSidebarOpen ? (
               <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><line x="9" y1="3" x2="9" y2="21"/></svg>
            ) : (
               <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
            )}
         </button>

         {activeNode ? (
            <>
               {/* Toolbar */}
               <div className="h-16 border-b border-slate-100 flex items-center justify-between pl-16 pr-4 md:px-16 bg-white/80 backdrop-blur-md sticky top-0 z-40">
                  <div className="flex flex-col min-w-0">
                     <div className="flex items-center gap-2 text-xs text-slate-400 hidden md:flex">
                        <span>{activeCampaign?.title}</span>
                        <span>/</span>
                        <span className="font-bold text-brand-sage uppercase">{activeNode.contentType}</span>
                     </div>
                     <h2 className="font-bold text-brand-black text-base md:text-lg truncate max-w-[200px] md:max-w-md" title={activeNode.title}>
                        {activeNode.title}
                     </h2>
                  </div>
                  
                  <div className="flex items-center gap-2 md:gap-3">
                     {/* AUTO-DRAFT BUTTON FOR MOTHER NODES */}
                     {activeNode.type === 'MOTHER' && (
                        <button 
                           onClick={handleGenerateMotherContent}
                           disabled={isGenerating}
                           className="flex items-center gap-1.5 px-3 py-1.5 md:px-4 md:py-2 bg-brand-sage/10 text-brand-sage text-xs font-bold rounded-full hover:bg-brand-sage hover:text-white transition-all shadow-sm active:scale-95 disabled:opacity-50"
                           title="지식 베이스를 바탕으로 초안 생성"
                        >
                           {isGenerating ? (
                              <span className="w-3 h-3 border-2 border-current border-t-transparent rounded-full animate-spin"></span>
                           ) : (
                              <span>🌱 AI 초안 생성</span>
                           )}
                        </button>
                     )}

                     {lastSaved && (
                        <span className="text-[10px] text-slate-400 hidden md:block">
                           {lastSaved.toLocaleTimeString()} 저장됨
                        </span>
                     )}
                     <button 
                        onClick={handleSave}
                        disabled={isSaving}
                        className="px-3 py-1.5 md:px-4 md:py-2 bg-brand-black text-white text-xs font-bold rounded-full hover:bg-slate-800 transition-all shadow-md active:scale-95 disabled:opacity-50 whitespace-nowrap"
                     >
                        {isSaving ? '저장 중...' : '저장'}
                     </button>
                     <button 
                        onClick={() => setIsRightPanelOpen(!isRightPanelOpen)}
                        className={`p-2 rounded-full border transition-all ${isRightPanelOpen ? 'bg-brand-sage text-white border-brand-sage' : 'bg-white text-slate-400 border-slate-200'}`}
                     >
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><line x="15" y="3" x2="15" y2="21"/></svg>
                     </button>
                  </div>
               </div>

               {/* Editor Container */}
               <div className="flex-1 overflow-y-auto bg-slate-50/30 relative">
                  {/* Empty State Action for Mother Nodes */}
                  {/* Corrected Condition: Ensure editor is defined and checked safely */}
                  {activeNode.type === 'MOTHER' && !activeNode.generatedContentId && (!editor || editor.isEmpty) && !isGenerating && (
                     <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none z-10">
                        <div className="bg-white/90 backdrop-blur-sm p-6 rounded-2xl shadow-xl text-center pointer-events-auto border border-brand-sage/20 animate-[slideUp_0.3s_ease-out]">
                           <div className="w-12 h-12 bg-brand-sage/10 text-brand-sage rounded-full flex items-center justify-center text-xl mb-3 mx-auto">🌱</div>
                           <h3 className="font-bold text-slate-800 mb-1">씨앗(지식 베이스)에서 싹 틔우기</h3>
                           <p className="text-xs text-slate-500 mb-4">
                              등록된 지식 자료를 바탕으로<br/>AI가 <strong>마더 콘텐츠(초안)</strong>를 생성합니다.
                           </p>
                           <button 
                              onClick={handleGenerateMotherContent}
                              disabled={isGenerating}
                              className="w-full py-2.5 bg-brand-sage text-brand-black font-bold rounded-lg hover:bg-white border border-transparent hover:border-brand-sage transition-all shadow-md text-xs flex items-center justify-center gap-2"
                           >
                              {isGenerating ? '성장 중...' : '지식 베이스로 초안 생성'}
                           </button>
                        </div>
                     </div>
                  )}

                  <EditorSkin type={activeNode.contentType} profileName={activeProfile?.name} charCount={charCount} editor={editor}>
                     <EditorContent editor={editor} />
                  </EditorSkin>
               </div>
            </>
         ) : (
            // EMPTY STATE (ZEN START)
            <div className="flex-1 flex flex-col items-center justify-center bg-slate-50 p-8">
               <div className="max-w-xl w-full text-center">
                  <div className="w-16 h-16 bg-white rounded-2xl flex items-center justify-center text-3xl shadow-sm mx-auto mb-6">
                     ✨
                  </div>
                  <h1 className="text-2xl font-extrabold text-brand-black mb-2">무엇을 기획해볼까요?</h1>
                  <p className="text-slate-500 mb-8">주제를 입력하면 마더 콘텐츠 작성을 시작합니다.</p>
                  
                  <div className="relative group">
                     <input 
                        type="text" 
                        value={quickTopic}
                        onChange={(e) => setQuickTopic(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleQuickStart()}
                        placeholder="예: AI 시대의 브랜딩 전략, 12월 이벤트 기획..."
                        className="w-full px-6 py-4 rounded-full border border-slate-200 shadow-sm focus:ring-4 focus:ring-brand-sage/20 focus:border-brand-sage outline-none text-lg transition-all"
                     />
                     <button 
                        onClick={handleQuickStart}
                        disabled={!quickTopic.trim()}
                        className="absolute right-2 top-2 bottom-2 px-6 bg-brand-black text-white rounded-full font-bold hover:bg-slate-800 transition-all disabled:opacity-50"
                     >
                        기획 시작
                     </button>
                  </div>
               </div>
            </div>
         )}
      </main>

      {/* 3. RIGHT SIDEBAR: CONTEXT & TOOLS */}
      {/* Mobile Overlay Backdrop */}
      {isMobile && isRightPanelOpen && (
        <div 
          className="fixed inset-0 bg-black/20 z-40 backdrop-blur-sm animate-[fadeIn_0.2s]"
          onClick={() => setIsRightPanelOpen(false)}
        ></div>
      )}

      <aside className={`
         flex-shrink-0 bg-white border-l border-slate-200 transition-all duration-300 flex flex-col
         ${isMobile
            ? `fixed inset-y-0 right-0 z-50 h-full shadow-2xl ${isRightPanelOpen ? 'translate-x-0 w-80' : 'translate-x-full w-80'}`
            : `${isRightPanelOpen && activeNode ? 'w-80' : 'w-0 opacity-0 overflow-hidden'}`
         }
      `}>
         <div className="p-5 border-b border-slate-100 flex justify-between items-center">
            <div>
               <h3 className="font-bold text-sm text-brand-black">설정 및 도구</h3>
               <p className="text-xs text-slate-500 mt-1">채널을 확장하고 일정을 관리하세요.</p>
            </div>
            {isMobile && (
               <button onClick={() => setIsRightPanelOpen(false)} className="text-slate-400">✕</button>
            )}
         </div>
         
         <div className="flex-1 overflow-y-auto p-5 space-y-8">
            
            {/* 1. Schedule */}
            {activeNode && (
               <div>
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-3">발행 일정</div>
                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                     <div className="flex items-center gap-2 mb-2 text-sm text-slate-700 font-medium">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
                        <span>발행 예정일</span>
                     </div>
                     <input 
                        type="date"
                        value={activeNode.scheduledDate ? new Date(activeNode.scheduledDate).toISOString().split('T')[0] : ''}
                        onChange={(e) => handleDateChange(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white focus:outline-none focus:border-brand-sage"
                     />
                  </div>
               </div>
            )}

            {/* 2. Expansion */}
            <div>
               <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-3">채널 확장 (OSMU)</div>
               <div className="grid grid-cols-1 gap-2">
                  {EXPANSION_OPTIONS.map(opt => (
                     <button 
                        key={opt.id}
                        onClick={() => handleExpand(opt.id)}
                        disabled={isGenerating}
                        className="flex items-center gap-3 p-3 rounded-xl border border-slate-100 hover:border-brand-sage hover:bg-brand-sage/5 transition-all text-left group disabled:opacity-50"
                     >
                        <span className="text-xl bg-white p-1 rounded-lg shadow-sm group-hover:scale-110 transition-transform">{opt.icon}</span>
                        <div className="flex-1">
                           <div className="font-bold text-sm text-brand-black">{opt.label}</div>
                           <div className="text-[10px] text-slate-400">자동 변환</div>
                        </div>
                        <svg className="w-4 h-4 text-slate-300 group-hover:text-brand-sage -translate-x-2 opacity-0 group-hover:translate-x-0 group-hover:opacity-100 transition-all" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="9 18 15 12 9 6"/></svg>
                     </button>
                  ))}
               </div>
            </div>

            {isGenerating && (
               <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 flex items-center gap-3 animate-pulse">
                  <div className="w-5 h-5 border-2 border-brand-sage border-t-transparent rounded-full animate-spin"></div>
                  <span className="text-xs font-bold text-brand-sage">확장 콘텐츠 생성 중...</span>
               </div>
            )}
         </div>
      </aside>
    </div>
  );
};
