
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
  triggerContentWebhook
} from '../services/databaseService.ts';
import { 
  generateCampaignStrategy, 
  generateContentPlan,
  generateContent 
} from '../services/geminiService.ts';
import { editorStyles, markdownToHtml } from '../utils/editorUtils.ts';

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

// --- Icons Helper ---
const getPlatformIcon = (type: string) => {
  switch (type) {
    case 'INSTAGRAM': return <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2" y="2" width="20" height="20" rx="5" ry="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/></svg>;
    case 'LINKEDIN': return <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z"/><rect x="2" y="9" width="4" height="12"/><circle cx="4" cy="4" r="2"/></svg>;
    case 'X_THREAD': return <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 4l11.733 16h4.267l-11.733 -16z"/><path d="M4 20l6.768 -6.768m2.46 -2.46l6.772 -6.772"/></svg>;
    case 'BLOG': return <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>;
    case 'YOUTUBE_SCRIPT': return <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.4 19c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.33 29 29 0 0 0-.46-5.33z"/><polygon points="9.75 15.02 15.5 11.75 9.75 8.48 9.75 15.02"/></svg>;
    default: return <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>;
  }
};

export const ContentPlannerPage: React.FC<ContentPlannerPageProps> = ({ 
  activeProfile, 
  sources,
  onGenerate 
}) => {
  const { user } = useAuth();
  const { notify } = useNotification();
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedCampaignId, setSelectedCampaignId] = useState<string | null>(null);
  
  // Create Campaign Modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newCampaignTitle, setNewCampaignTitle] = useState('');
  const [newCampaignGoal, setNewCampaignGoal] = useState('');
  const [isCreating, setIsCreating] = useState(false);

  // Nodes for selected campaign
  const [nodes, setNodes] = useState<ContentNode[]>([]);
  const [isNodesLoading, setIsNodesLoading] = useState(false);

  useEffect(() => {
    if (user) {
      setIsLoading(true);
      fetchCampaigns(user.id, activeProfile?.id).then(data => {
        setCampaigns(data);
        setIsLoading(false);
      });
    }
  }, [user, activeProfile]);

  useEffect(() => {
    if (selectedCampaignId) {
      setIsNodesLoading(true);
      fetchContentNodes(selectedCampaignId).then(data => {
        setNodes(data);
        setIsNodesLoading(false);
      });
    } else {
      setNodes([]);
    }
  }, [selectedCampaignId]);

  const handleCreateCampaign = async () => {
    if (!user || !newCampaignTitle.trim()) return;
    setIsCreating(true);
    try {
      const newCampaign = await createCampaign(user.id, newCampaignTitle, newCampaignGoal, activeProfile?.id);
      setCampaigns(prev => [newCampaign, ...prev]);
      setShowCreateModal(false);
      setNewCampaignTitle('');
      setNewCampaignGoal('');
      notify('success', '새 캠페인이 생성되었습니다.');
      
      // Auto-select and suggest strategy
      setSelectedCampaignId(newCampaign.id);
      
      if (activeProfile && newCampaignGoal) {
         // Auto-generate suggestions? (Optional)
         // handleGenerateStrategy(newCampaign.id, newCampaignGoal);
      }

    } catch (e) {
      console.error(e);
      notify('error', '캠페인 생성 실패');
    } finally {
      setIsCreating(false);
    }
  };

  const handleGenerateStrategy = async (campaignId: string, goal: string) => {
    if (!activeProfile) return;
    
    // Use gemini to suggest mother nodes
    notify('info', 'AI가 전략을 구상 중입니다...');
    const suggestions = await generateCampaignStrategy(goal, activeProfile, sources);
    
    // Add suggested nodes
    for (const sugg of suggestions) {
       const node: Omit<ContentNode, 'id'> = {
          campaignId,
          type: 'MOTHER',
          title: sugg.title,
          outline: sugg.outline,
          contentType: ContentType.BLOG,
          status: 'DRAFT'
       };
       await createContentNode(node);
    }
    
    // Refresh nodes
    const updatedNodes = await fetchContentNodes(campaignId);
    setNodes(updatedNodes);
    notify('success', '전략 제안이 완료되었습니다.');
  };

  const handleGenerateBabyNodes = async (motherNode: ContentNode) => {
     if (!activeProfile) return;
     notify('info', 'OSMU 계획을 수립 중입니다...');
     
     const targetPlatforms = [ContentType.INSTAGRAM, ContentType.LINKEDIN, ContentType.X_THREAD];
     const plan = await generateContentPlan(motherNode.title, activeProfile, targetPlatforms);
     
     for (const p of plan) {
        const node: Omit<ContentNode, 'id'> = {
           campaignId: motherNode.campaignId,
           parentId: motherNode.id,
           type: 'BABY',
           title: p.title,
           outline: p.outline,
           contentType: p.contentType,
           status: 'DRAFT',
           platform: p.platform
        };
        await createContentNode(node);
     }
     
     // Refresh
     const updatedNodes = await fetchContentNodes(motherNode.campaignId);
     setNodes(updatedNodes);
     notify('success', '콘텐츠 계획이 수립되었습니다.');
  };

  const handleExecuteNode = async (node: ContentNode) => {
     notify('info', '콘텐츠 생성을 시작합니다...');
     await updateContentNodeStatus(node.id, 'GENERATING');
     
     // Update UI optimistic
     setNodes(prev => prev.map(n => n.id === node.id ? { ...n, status: 'GENERATING' } : n));

     const success = await onGenerate(
        node.title + (node.outline ? `\n\nOutline/Context: ${node.outline}` : ""),
        node.contentType
     );

     if (success) {
        // Assume the last item in history is the one we just made. 
        // Ideally onGenerate returns the ID or object.
        // For now, we just mark completed.
        await updateContentNodeStatus(node.id, 'COMPLETED');
        setNodes(prev => prev.map(n => n.id === node.id ? { ...n, status: 'COMPLETED' } : n));
        notify('success', '생성 완료!');
     } else {
        await updateContentNodeStatus(node.id, 'ERROR');
        setNodes(prev => prev.map(n => n.id === node.id ? { ...n, status: 'ERROR' } : n));
     }
  };

  return (
    <div className="h-full flex flex-col bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
       {/* Header */}
       <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center bg-slate-50">
          <div>
             <h2 className="text-xl font-bold text-brand-black flex items-center gap-2">
                <span className="text-2xl">🗺️</span> 콘텐츠 기획소 (Planner)
             </h2>
             <p className="text-xs text-slate-500 mt-1">캠페인 단위로 콘텐츠를 기획하고 실행하세요.</p>
          </div>
          <button 
             onClick={() => setShowCreateModal(true)}
             className="px-4 py-2 bg-brand-black text-white text-sm font-bold rounded-xl hover:bg-slate-800 transition-all shadow-md flex items-center gap-2"
          >
             <span>+ 새 캠페인</span>
          </button>
       </div>

       <div className="flex-1 flex min-h-0">
          {/* Sidebar: Campaign List */}
          <div className="w-64 border-r border-slate-200 flex flex-col bg-white">
             <div className="p-4 border-b border-slate-100">
                <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Campaigns</h3>
             </div>
             <div className="flex-1 overflow-y-auto p-2 space-y-1">
                {isLoading ? (
                   <div className="text-center py-4 text-slate-400 text-xs">로딩 중...</div>
                ) : campaigns.length === 0 ? (
                   <div className="text-center py-8 text-slate-400 text-xs">캠페인이 없습니다.</div>
                ) : (
                   campaigns.map(campaign => (
                      <button
                         key={campaign.id}
                         onClick={() => setSelectedCampaignId(campaign.id)}
                         className={`w-full text-left p-3 rounded-xl transition-all ${selectedCampaignId === campaign.id ? 'bg-brand-sage/10 text-brand-black font-bold ring-1 ring-brand-sage' : 'text-slate-600 hover:bg-slate-50'}`}
                      >
                         <div className="truncate text-sm">{campaign.title}</div>
                         <div className="text-[10px] text-slate-400 mt-1 truncate">{new Date(campaign.createdAt).toLocaleDateString()}</div>
                      </button>
                   ))
                )}
             </div>
          </div>

          {/* Main Area: Content Tree */}
          <div className="flex-1 bg-slate-50 overflow-y-auto p-8">
             {selectedCampaignId ? (
                <div>
                   {/* Campaign Header */}
                   <div className="mb-8 flex justify-between items-start">
                      <div>
                         <h2 className="text-2xl font-bold text-brand-black mb-2">
                            {campaigns.find(c => c.id === selectedCampaignId)?.title}
                         </h2>
                         <p className="text-sm text-slate-500">
                            {campaigns.find(c => c.id === selectedCampaignId)?.goal || '목표가 설정되지 않았습니다.'}
                         </p>
                      </div>
                      <div className="flex gap-2">
                         <button 
                            onClick={() => {
                               const camp = campaigns.find(c => c.id === selectedCampaignId);
                               if (camp?.goal) handleGenerateStrategy(camp.id, camp.goal);
                               else notify('warning', '목표가 설정되지 않아 전략을 제안할 수 없습니다.');
                            }}
                            className="text-xs font-bold bg-white border border-slate-200 px-3 py-1.5 rounded-lg text-slate-600 hover:text-brand-sage hover:border-brand-sage transition-colors"
                         >
                            ⚡️ AI 전략 제안
                         </button>
                      </div>
                   </div>

                   {/* Nodes Tree */}
                   <div className="space-y-8">
                      {isNodesLoading ? (
                         <div className="text-center py-20 text-slate-400">데이터 로딩 중...</div>
                      ) : nodes.filter(n => n.type === 'MOTHER').length === 0 ? (
                         <div className="text-center py-20 bg-white rounded-2xl border border-dashed border-slate-200">
                            <p className="text-slate-400 mb-4">아직 기획된 콘텐츠가 없습니다.</p>
                            <button 
                               onClick={() => {
                                  const camp = campaigns.find(c => c.id === selectedCampaignId);
                                  if (camp?.goal) handleGenerateStrategy(camp.id, camp.goal);
                               }}
                               className="px-4 py-2 bg-brand-sage text-white text-sm font-bold rounded-lg hover:bg-brand-black transition-colors"
                            >
                               AI로 시작하기
                            </button>
                         </div>
                      ) : (
                         nodes.filter(n => n.type === 'MOTHER').map(mother => (
                            <div key={mother.id} className="relative pl-8 border-l-2 border-slate-200">
                               {/* Mother Node */}
                               <div className="absolute -left-[9px] top-0 w-4 h-4 bg-brand-black rounded-full border-4 border-slate-50"></div>
                               <div className="bg-white p-5 rounded-xl shadow-sm border border-slate-200 mb-4 group hover:border-brand-black transition-colors">
                                  <div className="flex justify-between items-start">
                                     <div>
                                        <div className="flex items-center gap-2 mb-2">
                                           <span className="text-[10px] font-bold bg-brand-black text-white px-2 py-0.5 rounded">MAIN</span>
                                           <h4 className="font-bold text-lg text-brand-black">{mother.title}</h4>
                                        </div>
                                        <p className="text-sm text-slate-600">{mother.outline}</p>
                                     </div>
                                     <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                        <button 
                                           onClick={() => handleExecuteNode(mother)}
                                           className="px-3 py-1.5 bg-brand-sage text-white text-xs font-bold rounded hover:bg-brand-black"
                                        >
                                           생성
                                        </button>
                                        <button 
                                           onClick={() => handleGenerateBabyNodes(mother)}
                                           className="px-3 py-1.5 border border-slate-200 text-slate-600 text-xs font-bold rounded hover:bg-slate-50"
                                        >
                                           OSMU 기획
                                        </button>
                                     </div>
                                  </div>
                               </div>

                               {/* Baby Nodes */}
                               <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mt-4 pl-4">
                                  {nodes.filter(n => n.parentId === mother.id).map(baby => (
                                     <div key={baby.id} className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm hover:shadow-md transition-shadow relative">
                                        <div className="absolute top-4 right-4 text-slate-300">
                                           {getPlatformIcon(baby.contentType)}
                                        </div>
                                        <div className="mb-2">
                                           <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">{baby.contentType.replace('_', ' ')}</span>
                                        </div>
                                        <h5 className="font-bold text-sm text-slate-800 mb-2 line-clamp-2">{baby.title}</h5>
                                        <p className="text-xs text-slate-500 line-clamp-2 mb-4">{baby.outline}</p>
                                        
                                        <div className="flex justify-between items-center mt-auto">
                                           <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                                              baby.status === 'COMPLETED' ? 'bg-green-100 text-green-700' : 
                                              baby.status === 'GENERATING' ? 'bg-yellow-100 text-yellow-700 animate-pulse' : 
                                              baby.status === 'ERROR' ? 'bg-red-100 text-red-700' :
                                              'bg-slate-100 text-slate-500'
                                           }`}>
                                              {baby.status}
                                           </span>
                                           {baby.status !== 'COMPLETED' && baby.status !== 'GENERATING' && (
                                              <button 
                                                 onClick={() => handleExecuteNode(baby)}
                                                 className="text-xs font-bold text-brand-sage hover:text-brand-black"
                                              >
                                                 생성하기 →
                                              </button>
                                           )}
                                        </div>
                                     </div>
                                  ))}
                               </div>
                            </div>
                         ))
                      )}
                   </div>
                </div>
             ) : (
                <div className="h-full flex flex-col items-center justify-center text-slate-400">
                   <div className="text-4xl mb-4">🗺️</div>
                   <p className="text-sm">왼쪽에서 캠페인을 선택하거나<br/>새 캠페인을 만들어주세요.</p>
                </div>
             )}
          </div>
       </div>

       {/* Create Modal */}
       {showCreateModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-brand-black/50 backdrop-blur-sm">
             <div className="bg-white rounded-2xl p-6 w-full max-w-md shadow-2xl animate-[scaleIn_0.2s_ease-out]">
                <h3 className="text-lg font-bold text-brand-black mb-4">새 캠페인 만들기</h3>
                <div className="space-y-4">
                   <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase mb-1">캠페인 이름</label>
                      <input 
                         type="text" 
                         value={newCampaignTitle}
                         onChange={(e) => setNewCampaignTitle(e.target.value)}
                         className="w-full px-4 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-brand-sage outline-none"
                         placeholder="예: 2024 신년 마케팅"
                      />
                   </div>
                   <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase mb-1">목표 (Goal)</label>
                      <textarea 
                         value={newCampaignGoal}
                         onChange={(e) => setNewCampaignGoal(e.target.value)}
                         className="w-full px-4 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-brand-sage outline-none h-24 resize-none"
                         placeholder="이 캠페인으로 달성하고 싶은 목표나 타겟 독자를 적어주세요. AI가 이를 바탕으로 전략을 제안합니다."
                      />
                   </div>
                </div>
                <div className="flex gap-3 mt-6">
                   <button 
                      onClick={() => setShowCreateModal(false)}
                      className="flex-1 py-3 text-slate-500 font-bold hover:bg-slate-50 rounded-xl transition-colors"
                   >
                      취소
                   </button>
                   <button 
                      onClick={handleCreateCampaign}
                      disabled={isCreating || !newCampaignTitle.trim()}
                      className="flex-1 py-3 bg-brand-black text-white font-bold rounded-xl hover:bg-slate-800 disabled:opacity-50 transition-colors"
                   >
                      {isCreating ? '생성 중...' : '생성하기'}
                   </button>
                </div>
             </div>
          </div>
       )}
    </div>
  );
};
