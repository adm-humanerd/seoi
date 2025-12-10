
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Campaign, ContentNode, DigitalTwinProfile, SourceMaterial, ContentType, NodeStatus } from '../types.ts';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useNotification } from '../contexts/NotificationContext.tsx';
import { useSubscription } from '../contexts/SubscriptionContext.tsx';
import { 
  fetchCampaigns, createCampaign, fetchContentNodes, createContentNode, updateContentNodeStatus, deleteContentNode 
} from '../services/databaseService.ts';
import { generateCampaignStrategy, generateContentPlan, generateContent } from '../services/geminiService.ts';
import { addHistoryToDB, triggerContentWebhook } from '../services/databaseService.ts';
import { getCompletionEmailTemplate } from '../utils/emailTemplates.ts';
import { supabase } from '../services/supabaseClient.ts';

interface ContentPlannerPageProps {
  activeProfile: DigitalTwinProfile | null;
  sources: SourceMaterial[];
  onGenerate: (topic: string, type: ContentType) => Promise<boolean>;
}

const OSMU_PLATFORMS = [
  { id: ContentType.INSTAGRAM, label: 'Instagram', icon: '📸' },
  { id: ContentType.LINKEDIN, label: 'LinkedIn', icon: '💼' },
  { id: ContentType.X_THREAD, label: 'X (Twitter)', icon: '🧵' },
  { id: ContentType.THREADS, label: 'Threads', icon: '🌀' },
  { id: ContentType.YOUTUBE_SCRIPT, label: 'YouTube', icon: '🎬' },
  { id: ContentType.SHORT_FORM_SCRIPT, label: 'Shorts/Reels', icon: '📱' },
  { id: ContentType.PODCAST_SCRIPT, label: 'Podcast', icon: '🎙️' },
  { id: ContentType.EMAIL, label: 'Newsletter', icon: '✉️' },
];

export const ContentPlannerPage: React.FC<ContentPlannerPageProps> = ({ activeProfile, sources, onGenerate }) => {
  const { user } = useAuth();
  const { notify } = useNotification();
  const { subscription } = useSubscription();
  const navigate = useNavigate();

  // State
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [activeCampaign, setActiveCampaign] = useState<Campaign | null>(null);
  const [nodes, setNodes] = useState<ContentNode[]>([]);
  const [loadingInitial, setLoadingInitial] = useState(true);
  
  // UI State
  const [isCreatingCampaign, setIsCreatingCampaign] = useState(false);
  const [newCampaignGoal, setNewCampaignGoal] = useState('');
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [generatingNodeId, setGeneratingNodeId] = useState<string | null>(null);
  const [isBulkGenerating, setIsBulkGenerating] = useState(false);

  // UX Features State
  const [activePlatformFilter, setActivePlatformFilter] = useState<ContentType | 'ALL'>('ALL');
  const [draggedNode, setDraggedNode] = useState<ContentNode | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<string | null>(null);

  // Strategy Modal State
  const [selectedMotherNode, setSelectedMotherNode] = useState<ContentNode | null>(null);
  const [selectedPlatforms, setSelectedPlatforms] = useState<ContentType[]>([
    ContentType.INSTAGRAM, 
    ContentType.LINKEDIN, 
    ContentType.X_THREAD
  ]);

  // Access Control: Only ADMIN allowed
  if (subscription.tier !== 'ADMIN') {
    return (
      <div className="flex flex-col items-center justify-center h-full bg-slate-50 text-center px-6">
        <div className="w-20 h-20 bg-white rounded-full flex items-center justify-center shadow-sm mb-6 border border-slate-200">
          <span className="text-3xl">🚧</span>
        </div>
        <h2 className="text-2xl font-bold text-brand-black mb-3">준비 중인 기능입니다</h2>
        <p className="text-slate-500 mb-8 max-w-md leading-relaxed">
          콘텐츠 기획소(Planner) 기능은 현재 비공개 베타 테스트 중입니다.<br/>
          더 완벽한 모습으로 곧 찾아뵙겠습니다.
        </p>
        <button 
          onClick={() => navigate('/app')}
          className="px-6 py-3 bg-brand-black text-white font-bold rounded-xl hover:bg-slate-800 transition-colors shadow-lg"
        >
          대시보드로 돌아가기
        </button>
      </div>
    );
  }

  // Load Campaigns (Filtered by Profile)
  useEffect(() => {
    let isMounted = true;
    
    const loadCampaigns = async () => {
        if (!user) return;
        
        // If activeProfile is not yet loaded, wait (but show loading)
        if (!activeProfile?.id) {
            setLoadingInitial(false); // Stop loading if simply no profile selected
            return;
        }

        setLoadingInitial(true);
        try {
            const data = await fetchCampaigns(user.id, activeProfile.id);
            if (isMounted) {
                setCampaigns(data);
                if (data.length > 0) {
                   await handleSelectCampaign(data[0]);
                } else {
                   // Reset if no campaigns
                   setActiveCampaign(null);
                   setNodes([]);
                }
            }
        } catch (error) {
            console.error("Failed to load campaigns", error);
        } finally {
            if (isMounted) setLoadingInitial(false);
        }
    };

    loadCampaigns();

    return () => { isMounted = false; };
  }, [user, activeProfile?.id]);

  const handleSelectCampaign = async (campaign: Campaign) => {
    setActiveCampaign(campaign);
    const nodesData = await fetchContentNodes(campaign.id);
    setNodes(nodesData);
  };

  // --- Drag & Drop Handlers ---
  const handleDragStart = (e: React.DragEvent, node: ContentNode) => {
    setDraggedNode(node);
    e.dataTransfer.effectAllowed = 'move';
    // Transparent drag image or default
    e.currentTarget.classList.add('opacity-50');
  };

  const handleDragEnd = (e: React.DragEvent) => {
    setDraggedNode(null);
    setDragOverColumn(null);
    e.currentTarget.classList.remove('opacity-50');
  };

  const handleDragOver = (e: React.DragEvent, columnId: string) => {
    e.preventDefault();
    if (dragOverColumn !== columnId) {
        setDragOverColumn(columnId);
    }
  };

  const handleDrop = async (e: React.DragEvent, targetStatus: string, targetType: 'MOTHER' | 'BABY') => {
    e.preventDefault();
    setDragOverColumn(null);

    if (!draggedNode) return;

    // Logic: Only allow moving Baby nodes between Planning (Draft) <-> Queue (Approved)
    // Mother nodes are usually static in Strategy column
    if (draggedNode.type === 'MOTHER') return; 

    // Prevent dropping into same status
    if (draggedNode.status === targetStatus) return;

    // Allowed Transitions for Baby Nodes:
    // DRAFT -> APPROVED (Queue)
    // APPROVED -> DRAFT (Back to Planning)
    // * -> COMPLETED (Manual Finish)
    
    let newStatus = targetStatus;
    
    // Optimistic Update
    setNodes(prev => prev.map(n => n.id === draggedNode.id ? { ...n, status: newStatus as NodeStatus } : n));
    
    try {
        await updateContentNodeStatus(draggedNode.id, newStatus);
        notify('success', '상태가 변경되었습니다.');
    } catch (error) {
        console.error("Move failed", error);
        // Revert
        setNodes(prev => prev.map(n => n.id === draggedNode.id ? { ...n, status: draggedNode.status } : n));
        notify('error', '이동 실패');
    }
  };

  // --- Bulk Action Handlers ---
  const handleBulkGenerate = async () => {
    const queueNodes = nodes.filter(n => n.type === 'BABY' && (n.status === 'APPROVED' || n.status === 'ERROR'));
    
    if (queueNodes.length === 0) {
        notify('info', '대기 중인 항목이 없습니다.');
        return;
    }

    if (!confirm(`${queueNodes.length}개의 콘텐츠를 일괄 생성하시겠습니까? 시간이 다소 소요될 수 있습니다.`)) return;

    setIsBulkGenerating(true);
    
    // Sequential Generation to avoid rate limits
    for (const node of queueNodes) {
        // Skip if user cancelled or navigated away (check mounted logic if needed, simplifed here)
        await handleGenerateNode(node, true); // true = silent mode (no individual success toast)
    }

    setIsBulkGenerating(false);
    notify('success', '일괄 생성이 완료되었습니다.');
  };

  const handleCreateCampaign = async () => {
    if (!user || !newCampaignGoal.trim() || !activeProfile?.id) return;
    
    setIsAiLoading(true);
    try {
      // 1. Create Campaign
      const title = `${newCampaignGoal.substring(0, 20)}...`;
      const newCampaign = await createCampaign(user.id, title, newCampaignGoal, activeProfile.id);
      setCampaigns([newCampaign, ...campaigns]);
      setActiveCampaign(newCampaign);
      setIsCreatingCampaign(false);
      setNewCampaignGoal('');

      // 2. AI Strategy Generation (Mother Nodes)
      const strategies = await generateCampaignStrategy(newCampaign.goal || '', activeProfile, sources);
      
      // Insert Strategy Nodes
      const newNodes = await Promise.all(strategies.map(async (strat) => {
        return await createContentNode({
            campaignId: newCampaign.id,
            type: 'MOTHER',
            title: strat.title,
            outline: strat.outline,
            contentType: ContentType.BLOG, // Default Mother Type
            status: 'DRAFT'
        });
      }));
      setNodes(newNodes);
      
      notify('success', '새로운 기획안이 생성되었습니다.');

    } catch (e) {
      console.error(e);
      notify('error', '기획 생성 실패');
    } finally {
      setIsAiLoading(false);
    }
  };

  const handleOpenStrategyModal = (node: ContentNode) => {
    setSelectedMotherNode(node);
  };

  const togglePlatformSelection = (type: ContentType) => {
    setSelectedPlatforms(prev => 
      prev.includes(type) ? prev.filter(t => t !== type) : [...prev, type]
    );
  };

  const handleGeneratePlanFromModal = async () => {
    if (!activeProfile || !selectedMotherNode) return;
    if (selectedPlatforms.length === 0) {
      notify('warning', '하나 이상의 플랫폼을 선택해주세요.');
      return;
    }

    setIsAiLoading(true);
    const node = selectedMotherNode;
    setSelectedMotherNode(null);

    try {
       await updateContentNodeStatus(node.id, 'APPROVED');
       const plan = await generateContentPlan(node.title, activeProfile, selectedPlatforms);
       
       const babyNodes = await Promise.all(plan.map(async (item) => {
          return await createContentNode({
             campaignId: node.campaignId,
             parentId: node.id,
             type: 'BABY',
             title: item.title,
             outline: item.outline,
             contentType: item.contentType as ContentType,
             status: 'DRAFT',
             platform: item.platform
          });
       }));
       
       setNodes(prev => prev.map(n => n.id === node.id ? { ...n, status: 'APPROVED' as NodeStatus } : n).concat(babyNodes));
       notify('success', '선택한 플랫폼으로 기획안이 확장되었습니다.');

    } catch (e) {
       console.error(e);
       notify('error', '기획안 확장 실패');
    } finally {
       setIsAiLoading(false);
    }
  };

  const checkCompletionAndNotify = async (currentNodes: ContentNode[]) => {
    if (!user?.email || !activeCampaign) return;

    const babyNodes = currentNodes.filter(n => n.type === 'BABY');
    if (babyNodes.length === 0) return;

    const allCompleted = babyNodes.every(n => n.status === 'COMPLETED');

    if (allCompleted) {
       const htmlBody = getCompletionEmailTemplate(
          activeCampaign.title, 
          babyNodes.length, 
          `${window.location.origin}/app/history`
       );

       try {
          await supabase.functions.invoke('send-email', {
             body: {
                to: user.email,
                subject: `[SEO-i] 콘텐츠 생성 완료: ${activeCampaign.title}`,
                html: htmlBody
             }
          });
          if (!isBulkGenerating) notify('success', '모든 작업 완료! 이메일로 알림을 보냈습니다.');
       } catch (e) {
          console.error("Email trigger failed", e);
       }
    }
  };

  const handleGenerateNode = async (node: ContentNode, silentMode = false) => {
    if (!user || !activeProfile) return;
    
    setGeneratingNodeId(node.id);
    try {
       await updateContentNodeStatus(node.id, 'GENERATING');
       setNodes(prev => prev.map(n => n.id === node.id ? { ...n, status: 'GENERATING' as NodeStatus } : n));

       let generatedText = "";
       
       await generateContent(
          activeProfile,
          sources, 
          `[Title: ${node.title}]\n[Outline: ${node.outline}]`,
          node.contentType,
          (chunk) => { generatedText += chunk; },
          undefined, 
          undefined, 
          false, 
          false 
       );

       const historyId = crypto.randomUUID();
       const historyItem = {
          id: historyId,
          originalTopic: node.title,
          contentType: node.contentType,
          content: generatedText,
          createdAt: Date.now(),
          profileId: activeProfile.id
       };
       await addHistoryToDB(user.id, historyItem);
       await triggerContentWebhook(user.id, historyItem);

       await updateContentNodeStatus(node.id, 'COMPLETED', historyId);
       
       setNodes(prev => {
           const updated = prev.map(n => n.id === node.id ? { ...n, status: 'COMPLETED' as NodeStatus, generatedContentId: historyId } : n);
           checkCompletionAndNotify(updated);
           return updated;
       });
       
       if (!silentMode) notify('success', '콘텐츠 생성이 완료되었습니다.');

    } catch (e) {
       console.error(e);
       await updateContentNodeStatus(node.id, 'ERROR');
       setNodes(prev => prev.map(n => n.id === node.id ? { ...n, status: 'ERROR' as NodeStatus } : n));
       notify('error', `생성 실패: ${node.title.substring(0, 10)}...`);
    } finally {
       setGeneratingNodeId(null);
    }
  };

  const handleDeleteNode = async (id: string) => {
     if(confirm('삭제하시겠습니까?')) {
        await deleteContentNode(id);
        setNodes(prev => prev.filter(n => n.id !== id));
     }
  };

  // Filtered Nodes
  const filteredNodes = useMemo(() => {
      if (activePlatformFilter === 'ALL') return nodes;
      return nodes.filter(n => n.type === 'MOTHER' || n.contentType === activePlatformFilter);
  }, [nodes, activePlatformFilter]);

  const motherNodes = filteredNodes.filter(n => n.type === 'MOTHER' && n.status === 'DRAFT');
  const planningNodes = filteredNodes.filter(n => (n.type === 'MOTHER' && n.status === 'APPROVED') || (n.type === 'BABY' && n.status === 'DRAFT'));
  const queueNodes = filteredNodes.filter(n => n.type === 'BABY' && (n.status === 'APPROVED' || n.status === 'GENERATING' || n.status === 'ERROR'));
  const doneNodes = filteredNodes.filter(n => n.status === 'COMPLETED');

  // Loading Screen
  if (loadingInitial) {
      return (
        <div className="h-full flex items-center justify-center bg-slate-50">
            <div className="flex flex-col items-center gap-4">
                <div className="w-10 h-10 border-4 border-brand-sage border-t-transparent rounded-full animate-spin"></div>
                <p className="text-slate-500 font-bold animate-pulse">기획소 불러오는 중...</p>
            </div>
        </div>
      );
  }

  // Empty Profile State
  if (!activeProfile) {
     return (
        <div className="flex flex-col items-center justify-center h-full p-8 text-center bg-slate-50 animate-[fadeIn_0.5s_ease-out]">
           <div className="w-16 h-16 bg-white rounded-full flex items-center justify-center mb-4 text-slate-300 shadow-sm">
              <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
           </div>
           <h3 className="text-xl font-bold text-brand-black mb-2">기획자(Planner)를 설정해주세요</h3>
           <p className="text-slate-500 mb-6">콘텐츠 기획을 시작하려면 먼저 왼쪽 사이드바에서 페르소나를 선택해야 합니다.</p>
        </div>
     );
  }

  return (
    <div className="h-full flex flex-col bg-slate-50 relative">
      {/* Header */}
      <div className="bg-white border-b border-slate-200 px-6 py-4 flex justify-between items-center shadow-sm z-10 shrink-0">
         <div>
            <h2 className="text-xl font-bold text-brand-black flex items-center gap-2">
               <span className="text-2xl">💡</span> 아이디어 기획소 (Idea Lab)
            </h2>
            <p className="text-xs text-slate-500 mt-1">하나의 주제를 다양한 콘텐츠로 확장해보세요.</p>
         </div>
         
         <div className="flex gap-3">
            <select 
               className="px-3 py-2 border border-slate-200 rounded-lg text-sm bg-slate-50 font-bold text-slate-700 focus:outline-none cursor-pointer hover:border-slate-300 transition-colors"
               value={activeCampaign?.id || ''}
               onChange={(e) => {
                  const camp = campaigns.find(c => c.id === e.target.value);
                  if(camp) handleSelectCampaign(camp);
               }}
            >
               {campaigns.length === 0 && <option value="">저장된 기획 없음</option>}
               {campaigns.map(c => (
                  <option key={c.id} value={c.id}>{c.title}</option>
               ))}
            </select>
            <button 
               onClick={() => setIsCreatingCampaign(true)}
               className="px-4 py-2 bg-brand-black text-white text-sm font-bold rounded-lg hover:bg-slate-800 transition-colors shadow-md flex items-center gap-2"
            >
               <span>+ 새 주제 기획하기</span>
            </button>
         </div>
      </div>

      {/* Filter Bar (New Feature) */}
      <div className="px-6 py-3 bg-white border-b border-slate-100 flex items-center gap-2 overflow-x-auto no-scrollbar shrink-0">
         <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mr-2">Filter:</span>
         <button 
            onClick={() => setActivePlatformFilter('ALL')}
            className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all border ${activePlatformFilter === 'ALL' ? 'bg-brand-black text-white border-brand-black' : 'bg-white text-slate-500 border-slate-200 hover:border-slate-300'}`}
         >
            ALL
         </button>
         {OSMU_PLATFORMS.map(p => (
            <button
               key={p.id}
               onClick={() => setActivePlatformFilter(p.id)}
               className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all border flex items-center gap-1 ${activePlatformFilter === p.id ? 'bg-brand-sage text-white border-brand-sage' : 'bg-white text-slate-500 border-slate-200 hover:border-slate-300'}`}
            >
               <span>{p.icon}</span> {p.label}
            </button>
         ))}
      </div>

      {/* Campaign Creation Modal */}
      {isCreatingCampaign && (
         <div className="p-6 bg-brand-sage/10 border-b border-brand-sage/20 animate-[slideIn_0.2s_ease-out]">
            <div className="max-w-3xl mx-auto flex gap-3 flex-col md:flex-row">
               <input 
                  type="text" 
                  value={newCampaignGoal}
                  onChange={(e) => setNewCampaignGoal(e.target.value)}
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
                     {isAiLoading ? <span className="animate-spin w-4 h-4 border-2 border-brand-black border-t-transparent rounded-full"></span> : "AI 제안 받기"}
                  </button>
                  <button onClick={() => setIsCreatingCampaign(false)} className="px-4 text-slate-500 font-bold hover:text-slate-700">취소</button>
               </div>
            </div>
         </div>
      )}

      {/* Kanban Board */}
      <div className="flex-1 overflow-x-auto overflow-y-hidden p-6">
         <div className="flex gap-6 h-full min-w-[1000px]">
            
            {/* Column 1: Strategy (Mother) - Static */}
            <div className="flex-1 flex flex-col min-w-[300px] bg-slate-100/50 rounded-2xl border border-slate-200/60 backdrop-blur-sm">
               <div className="p-4 border-b border-slate-200 flex justify-between items-center bg-slate-50/50 rounded-t-2xl">
                  <h3 className="font-bold text-slate-700 flex items-center gap-2">
                     <span className="w-2 h-2 rounded-full bg-orange-400"></span> 핵심 전략 (Mother)
                  </h3>
                  <span className="text-xs font-bold bg-white px-2 py-0.5 rounded text-slate-400 border border-slate-100">{motherNodes.length}</span>
               </div>
               <div className="flex-1 overflow-y-auto p-3 space-y-3 custom-scrollbar">
                  {motherNodes.length === 0 && !isAiLoading && <div className="text-center text-slate-400 text-xs py-10 border-2 border-dashed border-slate-200 rounded-xl m-2">새 주제를 입력하면<br/>AI가 전략을 제안합니다.</div>}
                  {motherNodes.map(node => (
                     <div 
                        key={node.id} 
                        className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm hover:shadow-md transition-all group relative cursor-pointer hover:border-orange-300"
                        onClick={() => handleOpenStrategyModal(node)}
                     >
                        <div className="flex justify-between items-start mb-2">
                           <span className="text-[10px] font-bold text-orange-600 bg-orange-50 px-2 py-0.5 rounded border border-orange-100">MOTHER</span>
                           <button 
                              onClick={(e) => { e.stopPropagation(); handleDeleteNode(node.id); }} 
                              className="text-slate-300 hover:text-red-500 opacity-0 group-hover:opacity-100"
                           >
                              ✕
                           </button>
                        </div>
                        <h4 className="font-bold text-slate-800 text-sm mb-2 leading-snug">{node.title}</h4>
                        <p className="text-xs text-slate-500 line-clamp-3 mb-3">{node.outline}</p>
                        <button 
                           onClick={(e) => { e.stopPropagation(); handleOpenStrategyModal(node); }}
                           disabled={isAiLoading}
                           className="w-full py-2 bg-brand-black text-white text-xs font-bold rounded-lg hover:bg-slate-800 transition-colors flex justify-center items-center gap-1"
                        >
                           {isAiLoading ? "확장 중..." : "이 기획 상세 및 확장 →"}
                        </button>
                     </div>
                  ))}
               </div>
            </div>

            {/* Column 2: Planning (Draft) - Drop Zone */}
            <div 
                className={`flex-1 flex flex-col min-w-[300px] rounded-2xl border transition-colors duration-300 ${dragOverColumn === 'PLANNING' ? 'bg-blue-50 border-blue-300' : 'bg-slate-100/50 border-slate-200/60'}`}
                onDragOver={(e) => handleDragOver(e, 'PLANNING')}
                onDrop={(e) => handleDrop(e, 'DRAFT', 'BABY')}
            >
               <div className="p-4 border-b border-slate-200 flex justify-between items-center bg-slate-50/50 rounded-t-2xl">
                  <h3 className="font-bold text-slate-700 flex items-center gap-2">
                     <span className="w-2 h-2 rounded-full bg-blue-400"></span> 파생 아이디어 (Baby)
                  </h3>
                  <span className="text-xs font-bold bg-white px-2 py-0.5 rounded text-slate-400 border border-slate-100">{planningNodes.length}</span>
               </div>
               
               <div className="flex-1 overflow-y-auto p-3 space-y-3 custom-scrollbar relative">
                  {planningNodes.length === 0 && (
                      <div className="absolute inset-0 m-4 border-2 border-dashed border-slate-300 rounded-xl flex flex-col items-center justify-center text-slate-400 pointer-events-none">
                          <span className="text-2xl mb-2">↩️</span>
                          <span className="text-xs font-medium">반려된 카드를 이곳으로<br/>드래그하세요</span>
                      </div>
                  )}
                  {planningNodes.map(node => (
                     <div 
                        key={node.id} 
                        draggable={node.type === 'BABY'}
                        onDragStart={(e) => handleDragStart(e, node)}
                        onDragEnd={handleDragEnd}
                        className={`bg-white p-4 rounded-xl border border-slate-200 shadow-sm hover:shadow-md transition-all relative ${node.type === 'MOTHER' ? 'border-l-4 border-l-orange-400 opacity-80' : 'cursor-move active:cursor-grabbing hover:border-blue-400'}`}
                     >
                        <div className="flex justify-between items-start mb-2">
                           <span className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase ${node.type === 'MOTHER' ? 'bg-orange-50 text-orange-600' : 'bg-blue-50 text-blue-600'}`}>
                              {node.type === 'MOTHER' ? 'Approved Mother' : node.contentType}
                           </span>
                           {node.type === 'BABY' && <span className="text-[10px] text-slate-400 font-medium">{node.platform}</span>}
                        </div>
                        <h4 className="font-bold text-slate-800 text-sm mb-1 leading-snug">{node.title}</h4>
                        {node.type === 'MOTHER' ? (
                           <p className="text-xs text-slate-400 mb-2">Expanded to {nodes.filter(n => n.parentId === node.id).length} items</p>
                        ) : (
                           <>
                              <p className="text-xs text-slate-500 line-clamp-2 mb-3">{node.outline}</p>
                              <div className="flex gap-2">
                                 <button onClick={() => handleDeleteNode(node.id)} className="flex-1 py-1.5 border border-slate-200 text-slate-500 text-xs font-bold rounded hover:bg-slate-50 transition-colors">삭제</button>
                                 <button 
                                    onClick={() => {
                                       setNodes(prev => prev.map(n => n.id === node.id ? { ...n, status: 'APPROVED' as NodeStatus } : n));
                                       updateContentNodeStatus(node.id, 'APPROVED');
                                    }}
                                    className="flex-[2] py-1.5 bg-blue-600 text-white text-xs font-bold rounded hover:bg-blue-700 transition-colors"
                                 >
                                    제작 승인 →
                                 </button>
                              </div>
                           </>
                        )}
                     </div>
                  ))}
               </div>
            </div>

            {/* Column 3: Production Queue (Approved) - Drop Zone */}
            <div 
                className={`flex-1 flex flex-col min-w-[300px] rounded-2xl border transition-colors duration-300 ${dragOverColumn === 'QUEUE' ? 'bg-purple-50 border-purple-300' : 'bg-slate-100/50 border-slate-200/60'}`}
                onDragOver={(e) => handleDragOver(e, 'QUEUE')}
                onDrop={(e) => handleDrop(e, 'APPROVED', 'BABY')}
            >
               <div className="p-4 border-b border-slate-200 flex justify-between items-center bg-slate-50/50 rounded-t-2xl">
                  <h3 className="font-bold text-slate-700 flex items-center gap-2">
                     <span className="w-2 h-2 rounded-full bg-purple-400"></span> 제작 대기 (Queue)
                  </h3>
                  {queueNodes.length > 0 && !isBulkGenerating && !isAiLoading && (
                      <button 
                        onClick={handleBulkGenerate}
                        className="text-[10px] font-bold bg-purple-600 text-white px-3 py-1 rounded-full hover:bg-purple-700 transition-colors shadow-sm animate-[pulse_2s_infinite]"
                      >
                        ⚡️ 모두 생성
                      </button>
                  )}
               </div>
               
               <div className="flex-1 overflow-y-auto p-3 space-y-3 custom-scrollbar relative">
                  {queueNodes.length === 0 && (
                      <div className="absolute inset-0 m-4 border-2 border-dashed border-purple-200 rounded-xl flex flex-col items-center justify-center text-purple-300 pointer-events-none">
                          <span className="text-2xl mb-2">📥</span>
                          <span className="text-xs font-bold">제작할 카드를 이곳으로<br/>드래그하세요</span>
                      </div>
                  )}
                  {queueNodes.map(node => (
                     <div 
                        key={node.id} 
                        draggable
                        onDragStart={(e) => handleDragStart(e, node)}
                        onDragEnd={handleDragEnd}
                        className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm hover:shadow-md transition-all cursor-move active:cursor-grabbing hover:border-purple-400"
                     >
                        <div className="flex justify-between items-start mb-2">
                           <span className="text-[10px] font-bold bg-purple-50 text-purple-600 px-2 py-0.5 rounded">{node.platform || node.contentType}</span>
                           <span className={`text-[10px] font-bold ${node.status === 'GENERATING' ? 'text-purple-600 animate-pulse' : 'text-slate-400'}`}>
                              {node.status}
                           </span>
                        </div>
                        <h4 className="font-bold text-slate-800 text-sm mb-3 leading-snug">{node.title}</h4>
                        
                        {/* Progress Bar for Generating Status */}
                        {node.status === 'GENERATING' ? (
                            <div className="w-full bg-purple-100 rounded-full h-1.5 mb-2 overflow-hidden">
                                <div className="bg-purple-600 h-full rounded-full animate-[loading_2s_ease-in-out_infinite] w-2/3"></div>
                            </div>
                        ) : (
                            <button 
                               onClick={() => handleGenerateNode(node)}
                               disabled={generatingNodeId === node.id || isBulkGenerating}
                               className="w-full py-2 bg-purple-600 text-white text-xs font-bold rounded-lg hover:bg-purple-700 disabled:opacity-50 transition-colors flex justify-center items-center gap-2"
                            >
                               {generatingNodeId === node.id ? (
                                  <><span className="animate-spin w-3 h-3 border-2 border-white/30 border-t-white rounded-full"></span> 작성 중...</>
                               ) : (
                                  <><span>✨ AI 생성 시작</span></>
                               )}
                            </button>
                        )}
                     </div>
                  ))}
               </div>
            </div>

            {/* Column 4: Completed */}
            <div 
                className="flex-1 flex flex-col min-w-[300px] bg-slate-100/50 rounded-2xl border border-slate-200/60 backdrop-blur-sm"
                onDragOver={(e) => handleDragOver(e, 'DONE')}
                onDrop={(e) => handleDrop(e, 'COMPLETED', 'BABY')}
            >
               <div className="p-4 border-b border-slate-200 flex justify-between items-center bg-slate-50/50 rounded-t-2xl">
                  <h3 className="font-bold text-slate-700 flex items-center gap-2">
                     <span className="w-2 h-2 rounded-full bg-green-400"></span> 완료 (Done)
                  </h3>
                  <span className="text-xs font-bold bg-white px-2 py-0.5 rounded text-slate-400 border border-slate-100">{doneNodes.length}</span>
               </div>
               <div className="flex-1 overflow-y-auto p-3 space-y-3 custom-scrollbar">
                  {doneNodes.map(node => (
                     <div key={node.id} className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col opacity-80 hover:opacity-100 transition-opacity hover:border-green-300">
                        <div className="flex justify-between items-center mb-2">
                           <span className="text-[10px] font-bold bg-green-50 text-green-600 px-2 py-0.5 rounded border border-green-100">DONE</span>
                           <span className="text-[10px] text-slate-400">{new Date().toLocaleDateString()}</span>
                        </div>
                        <h4 className="font-bold text-slate-800 text-sm mb-3 line-through decoration-slate-300">{node.title}</h4>
                        <button 
                           onClick={() => navigate('/app/history')}
                           className="text-xs font-bold text-slate-500 hover:text-brand-black flex items-center gap-1 self-end"
                        >
                           결과물 보기 →
                        </button>
                     </div>
                  ))}
               </div>
            </div>

         </div>
      </div>

      {/* STRATEGY DETAIL MODAL */}
      {selectedMotherNode && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
           <div className="absolute inset-0 bg-brand-black/60 backdrop-blur-sm transition-opacity" onClick={() => setSelectedMotherNode(null)}></div>
           <div className="relative bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-2xl w-full flex flex-col max-h-[85vh] animate-[scaleIn_0.2s_ease-out]">
              
              <div className="p-6 border-b border-slate-100 flex justify-between items-start">
                 <div>
                    <span className="text-[10px] font-bold text-orange-600 bg-orange-50 px-2 py-0.5 rounded border border-orange-100 mb-2 inline-block">MOTHER STRATEGY</span>
                    <h3 className="text-xl font-bold text-brand-black leading-tight">{selectedMotherNode.title}</h3>
                 </div>
                 <button onClick={() => setSelectedMotherNode(null)} className="text-slate-400 hover:text-brand-black p-1">
                    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                 </button>
              </div>

              <div className="flex-1 overflow-y-auto p-6 bg-slate-50/30">
                 <div className="mb-8">
                    <h4 className="text-xs font-bold text-slate-500 uppercase mb-2">Strategy Outline</h4>
                    <div className="bg-white p-4 rounded-xl border border-slate-200 text-sm text-slate-700 leading-relaxed whitespace-pre-wrap shadow-sm">
                       {selectedMotherNode.outline}
                    </div>
                 </div>

                 <div>
                    <h4 className="text-xs font-bold text-slate-500 uppercase mb-3 flex justify-between items-center">
                       <span>Select Platforms to Expand (Baby Nodes)</span>
                       <span className="text-brand-sage">{selectedPlatforms.length} Selected</span>
                    </h4>
                    
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                       {OSMU_PLATFORMS.map(platform => (
                          <button
                             key={platform.id}
                             onClick={() => togglePlatformSelection(platform.id)}
                             className={`flex flex-col items-center justify-center p-3 rounded-xl border transition-all ${selectedPlatforms.includes(platform.id) ? 'bg-brand-sage/10 border-brand-sage text-brand-black shadow-md' : 'bg-white border-slate-200 text-slate-500 hover:border-slate-300'}`}
                          >
                             <div className="text-xl mb-1">{platform.icon}</div>
                             <span className="text-[10px] font-bold">{platform.label}</span>
                             {selectedPlatforms.includes(platform.id) && (
                                <div className="absolute top-2 right-2 w-2 h-2 bg-brand-sage rounded-full"></div>
                             )}
                          </button>
                       ))}
                    </div>
                 </div>
              </div>

              <div className="p-6 border-t border-slate-100 flex gap-3 justify-end bg-white rounded-b-2xl">
                 <button 
                    onClick={() => setSelectedMotherNode(null)}
                    className="px-5 py-2.5 text-slate-500 font-bold hover:bg-slate-50 rounded-xl transition-colors text-sm"
                 >
                    닫기
                 </button>
                 <button 
                    onClick={handleGeneratePlanFromModal}
                    className="px-6 py-2.5 bg-brand-black text-white font-bold rounded-xl hover:bg-slate-800 transition-colors shadow-lg text-sm flex items-center gap-2"
                 >
                    <span>기획 확장하기</span>
                    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
                 </button>
              </div>
           </div>
        </div>
      )}
    </div>
  );
};
