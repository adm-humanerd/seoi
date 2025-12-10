
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Campaign, 
  ContentNode, 
  DigitalTwinProfile, 
  SourceMaterial, 
  ContentType,
  NodeType,
  NodeStatus,
  GeneratedContent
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
  fetchHistoryItem, 
  updateHistoryInDB,
  addHistoryToDB,
  triggerContentWebhook,
  fetchSourceContents
} from '../services/databaseService.ts';
import { 
  generateCampaignStrategy, 
  generateContentPlan,
  generateContent 
} from '../services/geminiService.ts';
import { editorStyles, markdownToHtml } from '../utils/editorUtils.ts';

// Tiptap Imports
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import LinkExtension from '@tiptap/extension-link';
import ImageExtension from '@tiptap/extension-image';

interface ContentPlannerPageProps {
  activeProfile: DigitalTwinProfile | null;
  sources: SourceMaterial[];
  onGenerate: (topic: string, type: ContentType, specificSourceIds?: string[], experienceContext?: string, isAceMode?: boolean, onProgress?: (step: string) => void) => Promise<boolean>;
}

const EXPANSION_OPTIONS = [
  { id: ContentType.INSTAGRAM, label: '인스타그램', icon: '📸' },
  { id: ContentType.LINKEDIN, label: '링크드인', icon: '💼' },
  { id: ContentType.X_THREAD, label: 'X (트위터)', icon: '🐦' },
  { id: ContentType.THREADS, label: 'Threads', icon: '🌀' },
  { id: ContentType.SHORT_FORM_SCRIPT, label: '숏폼 대본', icon: '📱' },
  { id: ContentType.YOUTUBE_SCRIPT, label: '유튜브', icon: '🎬' },
  { id: ContentType.EMAIL, label: '뉴스레터', icon: '✉️' },
];

const TYPE_LABELS: Record<string, string> = {
  [ContentType.BLOG]: '블로그',
  [ContentType.INSTAGRAM]: '인스타그램',
  [ContentType.LINKEDIN]: '링크드인',
  [ContentType.X_THREAD]: 'X (트위터)',
  [ContentType.THREADS]: 'Threads',
  [ContentType.YOUTUBE_SCRIPT]: '유튜브',
  [ContentType.SHORT_FORM_SCRIPT]: '숏폼',
  [ContentType.PODCAST_SCRIPT]: '팟캐스트',
  [ContentType.EMAIL]: '뉴스레터',
  [ContentType.PRESS_RELEASE]: '보도자료',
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
  const [selectedCampaignId, setSelectedCampaignId] = useState<string | null>(null);
  const [nodes, setNodes] = useState<ContentNode[]>([]);
  
  // Creation States
  const [isCreatingCampaign, setIsCreatingCampaign] = useState(false);
  const [newCampaignGoal, setNewCampaignGoal] = useState('');
  const [strategyOptions, setStrategyOptions] = useState<{ title: string; outline: string }[]>([]);
  const [isGeneratingStrategy, setIsGeneratingStrategy] = useState(false);

  // Expansion Plan Modal State
  const [isPlanModalOpen, setIsPlanModalOpen] = useState(false);
  const [targetMotherNode, setTargetMotherNode] = useState<ContentNode | null>(null);
  const [selectedTargets, setSelectedTargets] = useState<ContentType[]>([]);

  // Node Generation States
  const [generatingNodeId, setGeneratingNodeId] = useState<string | null>(null);
  
  // View Content State
  const [viewingContent, setViewingContent] = useState<GeneratedContent | null>(null);

  // Initial Load
  useEffect(() => {
    if (user) {
      loadCampaigns();
    }
  }, [user, activeProfile?.id]);

  useEffect(() => {
    if (selectedCampaignId) {
      loadNodes(selectedCampaignId);
    } else {
      setNodes([]);
    }
  }, [selectedCampaignId]);

  const loadCampaigns = async () => {
    if (!user) return;
    try {
      const data = await fetchCampaigns(user.id, activeProfile?.id);
      setCampaigns(data);
    } catch (e) {
      console.error(e);
      notify('error', '기획 목록을 불러오지 못했습니다.');
    }
  };

  const loadNodes = async (campaignId: string) => {
    try {
      const data = await fetchContentNodes(campaignId);
      setNodes(data);
    } catch (e) {
      console.error(e);
    }
  };

  const handleCreateStrategy = async () => {
    if (!activeProfile || !newCampaignGoal.trim()) {
      notify('warning', '목표를 입력하고 페르소나를 선택해주세요.');
      return;
    }
    
    setIsGeneratingStrategy(true);
    try {
      // Use filtered sources for context (Knowledge only)
      const contextSources = sources.filter(s => s.category === 'KNOWLEDGE' && s.metadata?.profileId === activeProfile.id).slice(0, 5);
      const strategies = await generateCampaignStrategy(newCampaignGoal, activeProfile, contextSources);
      setStrategyOptions(strategies);
    } catch (e) {
      notify('error', '기획안 생성 실패');
    } finally {
      setIsGeneratingStrategy(false);
    }
  };

  const handleSelectStrategy = async (strategy: { title: string; outline: string }) => {
    if (!user) return;
    try {
      // 1. Create Campaign
      const campaign = await createCampaign(user.id, strategy.title, newCampaignGoal, activeProfile?.id);
      setCampaigns([campaign, ...campaigns]);
      
      // 2. Create Mother Node
      const motherNode = await createContentNode({
        campaignId: campaign.id,
        type: 'MOTHER',
        title: strategy.title,
        outline: strategy.outline,
        contentType: ContentType.BLOG, // Default for Mother
        status: 'DRAFT',
        platform: 'Blog'
      });
      
      setSelectedCampaignId(campaign.id);
      setIsCreatingCampaign(false);
      setNewCampaignGoal('');
      setStrategyOptions([]);
      
      notify('success', '새 기획이 생성되었습니다.');
    } catch (e) {
      console.error(e);
      notify('error', '기획 생성 실패');
    }
  };

  const openPlanModal = (node: ContentNode) => {
    setTargetMotherNode(node);
    setSelectedTargets([ContentType.INSTAGRAM, ContentType.LINKEDIN]); // Default
    setIsPlanModalOpen(true);
  };

  const toggleTarget = (type: ContentType) => {
    setSelectedTargets(prev => 
      prev.includes(type) ? prev.filter(t => t !== type) : [...prev, type]
    );
  };

  const handleGeneratePlan = async (motherNode: ContentNode, targets: ContentType[]) => {
    if (!activeProfile) return;
    setGeneratingNodeId(motherNode.id); // Show loading on mother node action
    
    try {
      const planItems = await generateContentPlan(motherNode.title, activeProfile, targets);
      
      // Create Baby Nodes
      for (const item of planItems) {
        await createContentNode({
          campaignId: motherNode.campaignId,
          parentId: motherNode.id,
          type: 'BABY',
          title: item.title,
          outline: item.outline,
          contentType: item.contentType,
          status: 'DRAFT',
          platform: item.platform
        });
      }
      
      await loadNodes(motherNode.campaignId);
      notify('success', '채널별 확장 계획이 세워졌습니다.');
    } catch (e) {
      notify('error', '계획 생성 실패');
    } finally {
      setGeneratingNodeId(null);
    }
  };

  const handleGenerateNodeContent = async (node: ContentNode) => {
    if (!user || !activeProfile) return;
    
    setGeneratingNodeId(node.id);
    updateContentNodeStatus(node.id, 'GENERATING');
    
    try {
      let contentAccumulator = "";
      
      const relevantSources = sources.filter(s => s.category === 'KNOWLEDGE' && s.metadata?.profileId === activeProfile.id).slice(0, 5);
      const fullSources = await fetchSourceContents(relevantSources.map(s => s.id));

      await generateContent(
        activeProfile,
        fullSources,
        `Topic: ${node.title}\nOutline/Context: ${node.outline}`,
        node.contentType,
        (chunk) => { contentAccumulator += chunk; },
        undefined, undefined, false, false // Standard generation
      );

      // Save to History
      const newHistoryId = self.crypto.randomUUID ? self.crypto.randomUUID() : Date.now().toString();
      const historyItem: GeneratedContent = {
        id: newHistoryId,
        originalTopic: node.title,
        contentType: node.contentType,
        content: contentAccumulator,
        createdAt: Date.now(),
        profileId: activeProfile.id
      };
      
      await addHistoryToDB(user.id, historyItem);
      await triggerContentWebhook(user.id, historyItem);
      
      // Update Node
      await updateContentNodeStatus(node.id, 'COMPLETED', newHistoryId);
      await loadNodes(node.campaignId);
      
      notify('success', '글 작성이 완료되었습니다.');

    } catch (e) {
      console.error(e);
      notify('error', '글 작성 실패');
      updateContentNodeStatus(node.id, 'ERROR');
    } finally {
      setGeneratingNodeId(null);
    }
  };

  const handleViewContent = async (historyId: string) => {
    try {
      const item = await fetchHistoryItem(historyId);
      if (item) {
        setViewingContent(item);
      } else {
        notify('error', '콘텐츠를 찾을 수 없습니다.');
      }
    } catch (e) {
      notify('error', '로드 실패');
    }
  };

  const handleDeleteNode = async (id: string) => {
    if (confirm("삭제하시겠습니까?")) {
      await deleteContentNode(id);
      if (selectedCampaignId) loadNodes(selectedCampaignId);
    }
  };

  return (
    <div className="h-full flex flex-col bg-white">
      {/* Header */}
      <div className="px-4 md:px-6 py-4 border-b border-slate-200 flex justify-between items-center bg-slate-50 shrink-0">
        <div>
          <h2 className="text-xl font-bold text-brand-black flex items-center gap-2">
            <span className="text-2xl">🗓️</span> 콘텐츠 기획
          </h2>
          <p className="text-xs text-slate-500 mt-1">주제 하나로 여러 채널의 글을 완성해요.</p>
        </div>
        {!activeProfile ? (
           <div className="text-sm text-red-500 font-bold">페르소나를 선택해주세요.</div>
        ) : (
           <button 
             onClick={() => setIsCreatingCampaign(true)}
             disabled={generatingNodeId !== null}
             className="px-4 py-2 bg-brand-black text-white text-sm font-bold rounded-lg hover:bg-slate-800 transition-colors shadow-md whitespace-nowrap disabled:opacity-50"
           >
             + 새 기획
           </button>
        )}
      </div>

      <div className="flex-1 flex overflow-hidden">
        {/* Sidebar: Campaigns List */}
        <div className={`w-full md:w-72 border-r border-slate-200 flex flex-col bg-slate-50 overflow-y-auto ${selectedCampaignId ? 'hidden md:flex' : 'flex'}`}>
           {campaigns.length === 0 ? (
              <div className="p-6 text-center text-slate-400 text-sm">
                 진행 중인 기획이 없어요.
              </div>
           ) : (
              <div className="p-4 space-y-2">
                 {campaigns.map(c => (
                    <button
                       key={c.id}
                       onClick={() => setSelectedCampaignId(c.id)}
                       className={`w-full text-left p-3 rounded-xl border transition-all ${selectedCampaignId === c.id ? 'bg-white border-brand-sage shadow-sm ring-1 ring-brand-sage' : 'bg-white border-slate-200 hover:border-slate-300'}`}
                    >
                       <div className="font-bold text-sm text-slate-800 truncate mb-1">{c.title}</div>
                       <div className="flex justify-between items-center">
                          <span className="text-[10px] text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">{new Date(c.createdAt).toLocaleDateString()}</span>
                          <span className="text-[10px] text-brand-sage font-bold">{c.status}</span>
                       </div>
                    </button>
                 ))}
              </div>
           )}
        </div>

        {/* Main: Node Tree / Kanban */}
        <div className={`flex-1 overflow-y-auto p-4 md:p-8 bg-white relative ${selectedCampaignId ? 'flex' : 'hidden md:flex flex-col'}`}>
           {selectedCampaignId ? (
              <div className="w-full max-w-4xl mx-auto space-y-8">
                 <button 
                    onClick={() => setSelectedCampaignId(null)}
                    className="md:hidden flex items-center gap-1 text-slate-500 hover:text-brand-black font-bold text-sm mb-4"
                 >
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>
                    목록으로
                 </button>

                 {/* Mother Node */}
                 {nodes.filter(n => n.type === 'MOTHER').map(mother => (
                    <div key={mother.id} className="space-y-6">
                       <div className="bg-slate-50 border-2 border-slate-200 rounded-2xl p-6 shadow-sm relative overflow-hidden">
                          {/* Generation Overlay */}
                          {generatingNodeId === mother.id && (
                             <div className="absolute inset-0 bg-white/80 backdrop-blur-[1px] z-20 flex flex-col items-center justify-center animate-fadeIn">
                                <div className="w-10 h-10 border-4 border-brand-sage border-t-transparent rounded-full animate-spin mb-3"></div>
                                <span className="text-sm font-bold text-brand-black animate-pulse">확장 계획을 세우는 중...</span>
                             </div>
                          )}

                          <div className="absolute top-0 right-0 bg-slate-200 text-slate-600 text-xs font-bold px-3 py-1 rounded-bl-xl rounded-tr-lg">
                             메인 콘텐츠 (블로그/긴 글)
                          </div>
                          <h3 className="text-xl font-extrabold text-brand-black mb-2 pr-20">{mother.title}</h3>
                          <p className="text-sm text-slate-600 mb-4">{mother.outline}</p>
                          
                          <div className="flex gap-2 flex-wrap">
                             {mother.status === 'COMPLETED' ? (
                                <button onClick={() => mother.generatedContentId && handleViewContent(mother.generatedContentId)} className="text-xs font-bold px-3 py-1.5 bg-green-100 text-green-700 rounded-lg hover:bg-green-200 transition-colors">
                                   내용 보기
                                </button>
                             ) : (
                                <button 
                                   onClick={() => handleGenerateNodeContent(mother)} 
                                   disabled={generatingNodeId !== null}
                                   className="text-xs font-bold px-3 py-1.5 bg-brand-black text-white rounded-lg hover:bg-slate-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                   {generatingNodeId === mother.id ? '생성 중...' : '글 쓰기'}
                                </button>
                             )}
                             
                             <button 
                               onClick={() => openPlanModal(mother)} 
                               disabled={generatingNodeId !== null} 
                               className="text-xs font-bold px-3 py-1.5 bg-white border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                             >
                                다른 채널로 확장하기 (SNS)
                             </button>
                             <button 
                               onClick={() => handleDeleteNode(mother.id)} 
                               disabled={generatingNodeId !== null} 
                               className="text-xs text-red-400 hover:text-red-600 px-2 disabled:opacity-50"
                             >
                                삭제
                             </button>
                          </div>
                       </div>

                       {/* Baby Nodes Grid */}
                       <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 md:pl-8 md:border-l-2 md:border-slate-100 md:ml-4">
                          {nodes.filter(n => n.parentId === mother.id).map(baby => (
                             <div key={baby.id} className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow relative overflow-hidden">
                                {/* Generation Overlay for Baby Node */}
                                {generatingNodeId === baby.id && (
                                   <div className="absolute inset-0 bg-white/80 backdrop-blur-[1px] z-20 flex flex-col items-center justify-center animate-fadeIn">
                                      <div className="w-8 h-8 border-4 border-brand-sage border-t-transparent rounded-full animate-spin mb-2"></div>
                                      <span className="text-xs font-bold text-brand-black animate-pulse">AI가 작성 중입니다...</span>
                                   </div>
                                )}

                                <div className="flex justify-between items-start mb-2">
                                   <span className="text-[10px] font-bold uppercase text-brand-sage bg-brand-sage/10 px-2 py-0.5 rounded">
                                      {TYPE_LABELS[baby.contentType] || baby.platform || 'SNS'}
                                   </span>
                                   {baby.status === 'COMPLETED' && <span className="text-[10px] text-green-600 font-bold">완료</span>}
                                </div>
                                <h4 className="font-bold text-sm text-slate-800 mb-2 line-clamp-2">{baby.title}</h4>
                                <p className="text-xs text-slate-500 mb-4 line-clamp-2">{baby.outline}</p>
                                
                                <div className="flex gap-2 mt-auto">
                                   {baby.status === 'COMPLETED' ? (
                                      <button onClick={() => baby.generatedContentId && handleViewContent(baby.generatedContentId)} className="flex-1 text-xs font-bold py-1.5 bg-slate-100 text-slate-600 rounded hover:bg-slate-200">
                                         보기
                                      </button>
                                   ) : (
                                      <button 
                                         onClick={() => handleGenerateNodeContent(baby)}
                                         disabled={generatingNodeId !== null}
                                         className="flex-1 text-xs font-bold py-1.5 bg-white border border-brand-black text-brand-black rounded hover:bg-brand-black hover:text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                      >
                                         글 쓰기
                                      </button>
                                   )}
                                   <button 
                                      onClick={() => handleDeleteNode(baby.id)} 
                                      disabled={generatingNodeId !== null}
                                      className="text-slate-300 hover:text-red-500 p-1 disabled:opacity-50"
                                   >
                                      ✕
                                   </button>
                                </div>
                             </div>
                          ))}
                       </div>
                    </div>
                 ))}
                 
                 {nodes.length === 0 && (
                    <div className="text-center py-20 text-slate-400">
                       아직 기획된 글이 없어요.
                    </div>
                 )}
              </div>
           ) : (
              <div className="flex flex-col items-center justify-center h-full text-slate-400 gap-4 w-full">
                 <div className="text-4xl opacity-20">🗓️</div>
                 <p className="text-sm">왼쪽에서 기획을 선택하거나 새로 만들어주세요.</p>
              </div>
           )}
        </div>
      </div>

      {/* Create Campaign Modal */}
      {isCreatingCampaign && (
         <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-brand-black/60 backdrop-blur-sm">
            <div className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-lg animate-[scaleIn_0.2s_ease-out]">
               <h3 className="text-xl font-bold text-brand-black mb-4">새로운 기획 시작</h3>
               
               {!strategyOptions.length ? (
                  <div className="space-y-4">
                     <div>
                        <label className="block text-xs font-bold text-slate-500 uppercase mb-2">어떤 주제로 기획할까요?</label>
                        <textarea 
                           value={newCampaignGoal}
                           onChange={(e) => setNewCampaignGoal(e.target.value)}
                           placeholder="예: 신제품 홍보, 브랜딩 강화, 채용 공고..."
                           className="w-full p-3 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-sage focus:outline-none h-24 resize-none"
                        />
                     </div>
                     <div className="flex gap-3 justify-end">
                        <button onClick={() => setIsCreatingCampaign(false)} className="px-4 py-2 text-slate-500 font-bold hover:bg-slate-100 rounded-lg">취소</button>
                        <button 
                           onClick={handleCreateStrategy}
                           disabled={isGeneratingStrategy || !newCampaignGoal.trim()}
                           className="px-6 py-2 bg-brand-black text-white font-bold rounded-lg hover:bg-slate-800 disabled:opacity-50"
                        >
                           {isGeneratingStrategy ? '기획안을 만들고 있어요...' : '기획안 추천받기'}
                        </button>
                     </div>
                  </div>
               ) : (
                  <div className="space-y-4">
                     <p className="text-sm text-slate-600 mb-2">AI가 제안한 기획안 중 마음에 드는 것을 선택해주세요:</p>
                     <div className="space-y-2 max-h-[300px] overflow-y-auto custom-scrollbar">
                        {strategyOptions.map((opt, idx) => (
                           <button 
                              key={idx}
                              onClick={() => handleSelectStrategy(opt)}
                              className="w-full text-left p-4 rounded-xl border border-slate-200 hover:border-brand-sage hover:bg-brand-sage/5 transition-all group"
                           >
                              <div className="font-bold text-brand-black mb-1 group-hover:text-brand-sage">{opt.title}</div>
                              <div className="text-xs text-slate-500">{opt.outline}</div>
                           </button>
                        ))}
                     </div>
                     <button onClick={() => setStrategyOptions([])} className="w-full py-2 text-xs text-slate-400 hover:text-slate-600">다시 입력하기</button>
                  </div>
               )}
            </div>
         </div>
      )}

      {/* Plan Selection Modal */}
      {isPlanModalOpen && targetMotherNode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-brand-black/60 backdrop-blur-sm">
            <div className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-md animate-[scaleIn_0.2s_ease-out]">
                <h3 className="text-xl font-bold text-brand-black mb-1">확장할 채널 선택</h3>
                <p className="text-sm text-slate-500 mb-4">어떤 플랫폼으로 콘텐츠를 확장할까요?</p>
                
                <div className="grid grid-cols-2 gap-3 mb-6">
                    {EXPANSION_OPTIONS.map(opt => (
                        <button
                            key={opt.id}
                            onClick={() => toggleTarget(opt.id)}
                            className={`flex items-center gap-3 p-3 rounded-xl border transition-all text-left ${selectedTargets.includes(opt.id) ? 'border-brand-sage bg-brand-sage/5 ring-1 ring-brand-sage' : 'border-slate-200 hover:bg-slate-50'}`}
                        >
                            <span className="text-xl">{opt.icon}</span>
                            <span className={`text-sm font-bold ${selectedTargets.includes(opt.id) ? 'text-brand-black' : 'text-slate-600'}`}>{opt.label}</span>
                        </button>
                    ))}
                </div>

                <div className="flex gap-3">
                    <button onClick={() => setIsPlanModalOpen(false)} className="flex-1 py-3 text-slate-500 font-bold hover:bg-slate-50 rounded-xl">취소</button>
                    <button 
                        onClick={() => {
                            handleGeneratePlan(targetMotherNode, selectedTargets);
                            setIsPlanModalOpen(false);
                        }}
                        disabled={selectedTargets.length === 0}
                        className="flex-[2] py-3 bg-brand-black text-white font-bold rounded-xl hover:bg-slate-800 disabled:opacity-50"
                    >
                        확장 계획 생성 ({selectedTargets.length}개)
                    </button>
                </div>
            </div>
        </div>
      )}

      {/* Content Viewer Modal */}
      {viewingContent && (
         <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-brand-black/60 backdrop-blur-sm" onClick={() => setViewingContent(null)}>
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden animate-[scaleIn_0.2s_ease-out]" onClick={e => e.stopPropagation()}>
               <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center bg-slate-50">
                  <h3 className="font-bold text-brand-black truncate pr-4">{viewingContent.originalTopic}</h3>
                  <button onClick={() => setViewingContent(null)} className="text-slate-400 hover:text-brand-black">✕</button>
               </div>
               <div className="p-6 overflow-y-auto custom-scrollbar prose prose-sm max-w-none">
                  <div dangerouslySetInnerHTML={{ __html: markdownToHtml(viewingContent.content) }} />
               </div>
               <div className="px-6 py-4 border-t border-slate-100 bg-slate-50 flex justify-end">
                  <button 
                     onClick={() => { navigator.clipboard.writeText(viewingContent.content); notify('success', '복사됨'); }}
                     className="px-4 py-2 bg-white border border-slate-200 rounded-lg text-xs font-bold text-slate-600 hover:bg-slate-50"
                  >
                     복사하기
                  </button>
               </div>
            </div>
         </div>
      )}
    </div>
  );
};
