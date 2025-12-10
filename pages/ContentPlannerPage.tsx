
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Campaign, 
  ContentNode, 
  DigitalTwinProfile, 
  SourceMaterial, 
  ContentType,
  NodeType,
  NodeStatus 
} from '../types.ts';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useNotification } from '../contexts/NotificationContext.tsx';
import { 
  fetchCampaigns, 
  createCampaign, 
  fetchContentNodes, 
  createContentNode, 
  updateContentNodeStatus,
  deleteContentNode,
  fetchHistoryItem, // Added
  updateHistoryInDB // Added
} from '../services/databaseService.ts';
import { 
  generateCampaignStrategy, 
  generateContentPlan 
} from '../services/geminiService.ts';
import { editorStyles } from '../utils/editorUtils.ts';

// Tiptap Imports for Modal Editor
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import LinkExtension from '@tiptap/extension-link';
import ImageExtension from '@tiptap/extension-image';
import Placeholder from '@tiptap/extension-placeholder';

interface ContentPlannerPageProps {
  activeProfile: DigitalTwinProfile | null;
  sources: SourceMaterial[];
  onGenerate: (topic: string, type: ContentType, specificSourceIds?: string[]) => Promise<boolean>;
}

// --- Inline Node Editor Component ---
const NodeEditor = ({ content, onSave, onClose, isSaving }: { content: string, onSave: (html: string) => void, onClose: () => void, isSaving: boolean }) => {
  const editor = useEditor({
    extensions: [
      StarterKit,
      LinkExtension.configure({ openOnClick: false }),
      ImageExtension.configure({ inline: true }),
      Placeholder.configure({ placeholder: "내용을 입력하세요..." }),
    ],
    content: content,
    editorProps: {
      attributes: {
        class: 'prose max-w-none focus:outline-none min-h-[400px] text-sm leading-relaxed p-4',
      },
    },
  });

  if (!editor) return null;

  return (
    <div className="flex flex-col h-full">
       <style>{editorStyles}</style>
       <div className="flex-1 overflow-y-auto border border-slate-200 rounded-xl bg-white shadow-inner custom-scrollbar">
          <EditorContent editor={editor} />
       </div>
       <div className="flex justify-end gap-3 mt-4 pt-4 border-t border-slate-100">
          <button onClick={onClose} className="px-4 py-2 text-slate-500 font-bold hover:bg-slate-100 rounded-lg text-sm transition-colors">
             취소
          </button>
          <button 
             onClick={() => onSave(editor.getHTML())} 
             disabled={isSaving}
             className="px-6 py-2 bg-brand-black text-white font-bold rounded-lg hover:bg-slate-800 transition-colors text-sm shadow-md flex items-center gap-2"
          >
             {isSaving ? '저장 중...' : '저장 완료'}
          </button>
       </div>
    </div>
  );
};

export const ContentPlannerPage: React.FC<ContentPlannerPageProps> = ({ 
  activeProfile, 
  sources,
  onGenerate 
}) => {
  const { user } = useAuth();
  const { notify } = useNotification();
  const navigate = useNavigate();

  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [activeCampaignId, setActiveCampaignId] = useState<string | null>(null);
  const [nodes, setNodes] = useState<ContentNode[]>([]);
  
  const [isCreatingCampaign, setIsCreatingCampaign] = useState(false);
  const [newCampaignGoal, setNewCampaignGoal] = useState('');
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [generatingNodeId, setGeneratingNodeId] = useState<string | null>(null);

  // Modal State
  const [viewingNode, setViewingNode] = useState<ContentNode | null>(null);
  const [nodeContent, setNodeContent] = useState('');
  const [isLoadingContent, setIsLoadingContent] = useState(false);
  const [isSavingContent, setIsSavingContent] = useState(false);

  // Fetch Campaigns
  useEffect(() => {
    if (user) {
      fetchCampaigns(user.id, activeProfile?.id).then(setCampaigns);
    }
  }, [user, activeProfile]);

  // Fetch Nodes for Active Campaign
  useEffect(() => {
    if (activeCampaignId) {
      fetchContentNodes(activeCampaignId).then(setNodes);
    } else {
      setNodes([]);
    }
  }, [activeCampaignId]);

  const handleCreateCampaign = async () => {
    if (!user || !newCampaignGoal.trim() || !activeProfile) {
        notify('warning', '프로필 선택 및 주제 입력이 필요합니다.');
        return;
    }

    setIsAiLoading(true);
    try {
        // 1. Create Campaign Shell
        const newCampaign = await createCampaign(user.id, newCampaignGoal, newCampaignGoal, activeProfile.id);
        setCampaigns(prev => [newCampaign, ...prev]);
        setActiveCampaignId(newCampaign.id);

        // 2. AI Strategy Generation (Mother Nodes)
        const ideas = await generateCampaignStrategy(newCampaignGoal, activeProfile, sources);
        
        // 3. Save Mother Nodes
        const createdNodes: ContentNode[] = [];
        for (const idea of ideas) {
            const node = await createContentNode({
                campaignId: newCampaign.id,
                parentId: null, // Mother nodes have no parent
                type: 'MOTHER',
                title: idea.title,
                outline: idea.outline,
                contentType: ContentType.BLOG,
                status: 'DRAFT'
            });
            createdNodes.push(node);
        }
        setNodes(createdNodes);
        
        setIsCreatingCampaign(false);
        setNewCampaignGoal('');
        notify('success', '캠페인 기획이 완료되었습니다.');

    } catch (e) {
        console.error(e);
        notify('error', '기획 생성 중 오류가 발생했습니다.');
    } finally {
        setIsAiLoading(false);
    }
  };

  const handleGeneratePlan = async (motherNode: ContentNode) => {
    if (!activeProfile) return;
    setGeneratingNodeId(motherNode.id); // Loading state for specific node

    try {
        // Target platforms for OSMU
        const targets = [ContentType.INSTAGRAM, ContentType.LINKEDIN, ContentType.X_THREAD];
        
        const babyPlans = await generateContentPlan(motherNode.title, activeProfile, targets);
        
        const newNodes: ContentNode[] = [];
        for (const plan of babyPlans) {
            const node = await createContentNode({
                campaignId: motherNode.campaignId,
                parentId: motherNode.id,
                type: 'BABY',
                title: plan.title,
                outline: plan.outline,
                contentType: plan.contentType,
                status: 'DRAFT',
                platform: plan.platform
            });
            newNodes.push(node);
        }
        
        setNodes(prev => [...prev, ...newNodes]);
        notify('success', 'OSMU 콘텐츠 계획이 생성되었습니다.');

    } catch (e) {
        console.error(e);
        notify('error', '계획 생성 실패');
    } finally {
        setGeneratingNodeId(null);
    }
  };

  const handleGenerateContent = async (node: ContentNode) => {
      // Navigate to editor with prepopulated topic and type
      navigate('/app/generate', { state: { initialTopic: node.title, initialType: node.contentType } });
  };

  const handleDeleteNode = async (id: string, e: React.MouseEvent) => {
      e.stopPropagation();
      if(confirm('삭제하시겠습니까? 하위 콘텐츠도 함께 삭제될 수 있습니다.')) {
          await deleteContentNode(id);
          setNodes(prev => prev.filter(n => n.id !== id && n.parentId !== id));
      }
  };

  // --- Modal Logic ---
  const handleNodeClick = async (node: ContentNode) => {
      // If it's a draft, navigate to generator (or just do nothing/edit outline)
      // For now, if it's completed (has ID), open modal. If draft, trigger generation.
      if (!node.generatedContentId) {
          handleGenerateContent(node);
          return;
      }

      setIsLoadingContent(true);
      setViewingNode(node);
      
      try {
          const historyItem = await fetchHistoryItem(node.generatedContentId);
          if (historyItem) {
              setNodeContent(historyItem.content);
          } else {
              setNodeContent('');
              notify('error', '원본 콘텐츠를 찾을 수 없습니다.');
          }
      } catch (e) {
          console.error(e);
          notify('error', '콘텐츠 로딩 실패');
      } finally {
          setIsLoadingContent(false);
      }
  };

  const handleSaveNodeContent = async (newHtml: string) => {
      if (!user || !viewingNode?.generatedContentId) return;
      
      setIsSavingContent(true);
      try {
          // Update History Table
          await updateHistoryInDB(user.id, {
              id: viewingNode.generatedContentId,
              content: newHtml,
              // Required by type but not updated here
              originalTopic: viewingNode.title, 
              contentType: viewingNode.contentType,
              createdAt: Date.now()
          });
          
          setNodeContent(newHtml);
          notify('success', '내용이 수정되었습니다.');
          setViewingNode(null); // Close modal on save? Or keep open? Let's close for now or user can close.
          
      } catch (e) {
          console.error(e);
          notify('error', '저장 실패');
      } finally {
          setIsSavingContent(false);
      }
  };

  // Helper to render tree
  const renderTree = () => {
      const mothers = nodes.filter(n => n.type === 'MOTHER');
      
      return (
          <div className="space-y-8">
              {mothers.map(mother => {
                  const babies = nodes.filter(n => n.parentId === mother.id);
                  const isPlanningBabies = generatingNodeId === mother.id;

                  return (
                      <div key={mother.id} className="border border-slate-200 rounded-2xl p-6 bg-white shadow-sm">
                          {/* Mother Node */}
                          <div className="flex justify-between items-start mb-6">
                              <div>
                                  <div className="flex items-center gap-2 mb-2">
                                      <span className="bg-brand-black text-white text-[10px] font-bold px-2 py-0.5 rounded">MAIN</span>
                                      <span className="text-xs text-slate-500 font-mono">Blog / Long-form</span>
                                  </div>
                                  <h3 className="text-xl font-bold text-brand-black mb-2">{mother.title}</h3>
                                  <p className="text-sm text-slate-600 mb-4">{mother.outline}</p>
                                  <div className="flex gap-2">
                                      <button 
                                          onClick={() => handleGenerateContent(mother)}
                                          className="px-4 py-2 bg-slate-100 hover:bg-slate-200 rounded-lg text-xs font-bold text-slate-700 transition-colors"
                                      >
                                          글 작성하기
                                      </button>
                                      <button 
                                          onClick={() => handleGeneratePlan(mother)}
                                          disabled={isPlanningBabies || babies.length > 0}
                                          className={`px-4 py-2 rounded-lg text-xs font-bold transition-colors flex items-center gap-2 ${babies.length > 0 ? 'bg-green-50 text-green-600 border border-green-200' : 'bg-brand-sage/10 text-brand-sage hover:bg-brand-sage hover:text-white'}`}
                                      >
                                          {isPlanningBabies ? '기획 중...' : babies.length > 0 ? 'OSMU 기획 완료' : 'OSMU 가지치기 (AI)'}
                                      </button>
                                      <button onClick={(e) => handleDeleteNode(mother.id, e)} className="p-2 text-slate-300 hover:text-red-500">
                                          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                                      </button>
                                  </div>
                              </div>
                          </div>

                          {/* Connector */}
                          {babies.length > 0 && (
                              <div className="relative ml-8 pl-8 border-l-2 border-slate-100 pb-2">
                                  <div className="absolute top-0 left-0 w-4 h-4 -translate-x-[9px] bg-white border-2 border-slate-100 rounded-full"></div>
                                  
                                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pt-4">
                                      {babies.map(baby => {
                                          const isCompleted = !!baby.generatedContentId;
                                          return (
                                              <div 
                                                  key={baby.id} 
                                                  onClick={() => handleNodeClick(baby)}
                                                  className={`
                                                      rounded-xl p-4 border transition-all relative group flex flex-col h-full
                                                      ${isCompleted 
                                                          ? 'bg-white border-brand-sage/50 cursor-pointer hover:shadow-md hover:border-brand-sage' 
                                                          : 'bg-slate-50 border-slate-100 hover:border-slate-300'
                                                      }
                                                  `}
                                              >
                                                  <div className="flex justify-between items-start mb-2">
                                                      <span className={`text-[10px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded border ${isCompleted ? 'bg-brand-sage/10 text-brand-sage border-brand-sage/20' : 'bg-white text-slate-500 border-slate-200'}`}>
                                                          {baby.contentType}
                                                      </span>
                                                      <button onClick={(e) => handleDeleteNode(baby.id, e)} className="text-slate-300 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity p-1">×</button>
                                                  </div>
                                                  
                                                  <h4 className="font-bold text-sm text-slate-800 mb-2 leading-snug line-clamp-2">{baby.title}</h4>
                                                  <p className="text-xs text-slate-500 mb-4 line-clamp-2 flex-1">{baby.outline}</p>
                                                  
                                                  {isCompleted ? (
                                                      <div className="mt-auto text-xs font-bold text-brand-sage flex items-center gap-1">
                                                          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                                                          내용 보기 및 수정
                                                      </div>
                                                  ) : (
                                                      <button 
                                                          onClick={(e) => { e.stopPropagation(); handleGenerateContent(baby); }}
                                                          className="w-full py-2 bg-white border border-slate-200 hover:border-brand-black hover:bg-brand-black hover:text-white rounded-lg text-xs font-bold text-slate-600 transition-all mt-auto"
                                                      >
                                                          생성하기
                                                      </button>
                                                  )}
                                              </div>
                                          );
                                      })}
                                  </div>
                              </div>
                          )}
                      </div>
                  );
              })}
          </div>
      );
  };

  return (
    <div className="h-full flex flex-col bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
      {/* Header */}
      <div className="px-6 py-5 border-b border-slate-100 flex justify-between items-center bg-slate-50">
        <div>
          <h2 className="text-xl font-bold text-brand-black flex items-center gap-2">
            <span className="text-2xl">🗺️</span> 콘텐츠 기획소 (Planner)
          </h2>
          <p className="text-xs text-slate-500 mt-1">하나의 주제로 블로그, SNS, 숏폼까지 한 번에 설계하세요.</p>
        </div>
        <button 
            onClick={() => setIsCreatingCampaign(true)}
            className="px-4 py-2 bg-brand-black text-white font-bold rounded-xl hover:bg-slate-800 transition-colors shadow-lg flex items-center gap-2 text-sm"
        >
            <span>+ 기획안 생성</span>
        </button>
      </div>

      <div className="flex-1 flex flex-col min-h-0">
          {/* Campaign Creation Modal (Inline) */}
          {isCreatingCampaign && (
             <div className="p-6 bg-brand-sage/10 border-b border-brand-sage/20 animate-[slideIn_0.2s_ease-out]">
                <div className="max-w-3xl mx-auto flex gap-3 flex-col md:flex-row">
                   <input 
                      type="text" 
                      value={newCampaignGoal}
                      onChange={(e) => setNewCampaignGoal(e.target.value)}
                      onKeyDown={(e) => {
                         if (e.key === 'Enter') {
                            handleCreateCampaign();
                         }
                      }}
                      placeholder="이번에 다루고 싶은 주제는 무엇인가요? (예: 'AI 글쓰기 팁' 시리즈, 신규 서비스 홍보)"
                      className="flex-1 px-4 py-3 rounded-xl border border-brand-sage/30 focus:outline-none focus:ring-2 focus:ring-brand-sage"
                      autoFocus
                   />
                   <div className="flex gap-2">
                      <button 
                         onClick={handleCreateCampaign} 
                         disabled={isAiLoading}
                         className="px-6 py-3 bg-brand-sage text-brand-black font-bold rounded-xl hover:bg-white transition-colors shadow-sm whitespace-nowrap flex items-center gap-2"
                      >
                         {isAiLoading ? <span className="animate-spin w-4 h-4 border-2 border-brand-black border-t-transparent rounded-full"></span> : "기획안 생성"}
                      </button>
                      <button onClick={() => setIsCreatingCampaign(false)} className="px-4 text-slate-500 font-bold hover:text-slate-700">취소</button>
                   </div>
                </div>
             </div>
          )}

          <div className="flex-1 flex overflow-hidden">
              {/* Campaign List Sidebar */}
              <div className="w-64 bg-slate-50 border-r border-slate-100 overflow-y-auto p-4 hidden md:block custom-scrollbar">
                  <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">Campaigns</h3>
                  <div className="space-y-2">
                      {campaigns.map(camp => (
                          <button
                              key={camp.id}
                              onClick={() => setActiveCampaignId(camp.id)}
                              className={`w-full text-left p-3 rounded-xl transition-all ${activeCampaignId === camp.id ? 'bg-white shadow-sm ring-1 ring-brand-sage text-brand-black' : 'text-slate-500 hover:bg-slate-100'}`}
                          >
                              <div className="font-bold text-sm truncate mb-1">{camp.title}</div>
                              <div className="text-[10px] text-slate-400">{new Date(camp.createdAt).toLocaleDateString()}</div>
                          </button>
                      ))}
                      {campaigns.length === 0 && (
                          <div className="text-xs text-slate-400 text-center py-4">
                              등록된 캠페인이 없습니다.
                          </div>
                      )}
                  </div>
              </div>

              {/* Main Content Area (Tree) */}
              <div className="flex-1 overflow-y-auto p-8 bg-white custom-scrollbar relative">
                  {activeCampaignId ? (
                      nodes.length > 0 ? (
                          renderTree()
                      ) : (
                          <div className="flex flex-col items-center justify-center h-full text-slate-400">
                              <p>생성된 기획이 없습니다.</p>
                          </div>
                      )
                  ) : (
                      <div className="flex flex-col items-center justify-center h-full text-slate-400">
                          <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mb-4 text-2xl">🗺️</div>
                          <p>캠페인을 선택하거나 새로 만드세요.</p>
                      </div>
                  )}
              </div>
          </div>
      </div>

      {/* VIEW & EDIT MODAL */}
      {viewingNode && (
         <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-brand-black/60 backdrop-blur-sm transition-opacity" onClick={() => setViewingNode(null)}></div>
            <div className="relative bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-4xl w-full flex flex-col max-h-[85vh] animate-[scaleIn_0.2s_ease-out]">
               <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between shrink-0 bg-slate-50 rounded-t-2xl">
                  <div>
                     <div className="flex items-center gap-2 mb-1.5">
                        <span className="text-[10px] font-bold text-brand-sage bg-brand-sage/10 px-2 py-0.5 rounded uppercase tracking-wide border border-brand-sage/20">
                           {viewingNode.contentType}
                        </span>
                        <span className="text-[10px] font-bold text-slate-400">
                           {viewingNode.type === 'MOTHER' ? 'Main Strategy' : 'Derived Content'}
                        </span>
                     </div>
                     <h3 className="text-lg font-extrabold text-brand-black line-clamp-1">{viewingNode.title}</h3>
                  </div>
                  <button onClick={() => setViewingNode(null)} className="p-2 text-slate-400 hover:text-brand-black rounded-full hover:bg-slate-200 transition-colors">
                     <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                  </button>
               </div>
               
               <div className="flex-1 overflow-hidden p-0 bg-white">
                  {isLoadingContent ? (
                     <div className="flex flex-col items-center justify-center h-full gap-3 text-slate-400">
                        <span className="animate-spin w-8 h-8 border-2 border-brand-sage border-t-transparent rounded-full"></span>
                        <span className="text-sm font-bold">콘텐츠 불러오는 중...</span>
                     </div>
                  ) : (
                     <NodeEditor 
                        content={nodeContent} 
                        onSave={handleSaveNodeContent} 
                        onClose={() => setViewingNode(null)} 
                        isSaving={isSavingContent}
                     />
                  )}
               </div>
            </div>
         </div>
      )}
    </div>
  );
};
