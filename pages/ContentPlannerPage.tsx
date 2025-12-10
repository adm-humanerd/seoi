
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
  
  // Cascade Generation State
  const [processingNodes, setProcessingNodes] = useState<Set<string>>(new Set());
  const [cascadeStatus, setCascadeStatus] = useState<string | null>(null);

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
    
    // Mark as processing
    setProcessingNodes(prev => new Set(prev).add(motherNode.id));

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
        setProcessingNodes(prev => {
            const next = new Set(prev);
            next.delete(motherNode.id);
            return next;
        });
    }
  };

  // --- THE CASCADE WORKFLOW ---
  const handleCascadeGeneration = async (motherNode: ContentNode) => {
    if (!user || !activeProfile) return;

    const babies = nodes.filter(n => n.parentId === motherNode.id);
    
    // UI Feedback
    setCascadeStatus("Initializing Cascade...");
    const allInvolvedIds = [motherNode.id, ...babies.map(b => b.id)];
    setProcessingNodes(new Set(allInvolvedIds));

    try {
        // 1. MOTHER GENERATION (Anchor)
        let motherContentText = "";
        let motherContentId = motherNode.generatedContentId;

        // If Mother already exists, fetch it. If not, generate it.
        if (motherContentId) {
            setCascadeStatus("Fetching Mother Context...");
            const existing = await fetchHistoryItem(motherContentId);
            if (existing) {
                // Strip HTML for context
                const tempDiv = document.createElement("div");
                tempDiv.innerHTML = existing.content;
                motherContentText = tempDiv.textContent || existing.content;
            }
        } 
        
        if (!motherContentText) {
            setCascadeStatus("Writing Mother Content...");
            
            // Generate Mother
            await generateContent(
                activeProfile,
                sources, // Use global sources for Mother
                motherNode.title,
                motherNode.contentType,
                (chunk) => { motherContentText += chunk; },
                undefined, // specificSourceIds
                undefined, // experience
                false, // raw
                true // ACE Mode for Mother (Quality first)
            );

            // Save Mother
            const newId = self.crypto.randomUUID ? self.crypto.randomUUID() : Date.now().toString();
            motherContentId = newId;
            
            const historyItem: GeneratedContent = {
                id: newId,
                originalTopic: motherNode.title,
                contentType: motherNode.contentType,
                content: markdownToHtml(motherContentText),
                createdAt: Date.now(),
                profileId: activeProfile.id
            };

            await addHistoryToDB(user.id, historyItem);
            await triggerContentWebhook(user.id, historyItem);
            
            // Update Mother Node
            await updateContentNodeStatus(motherNode.id, 'COMPLETED', newId);
            setNodes(prev => prev.map(n => n.id === motherNode.id ? { ...n, status: 'COMPLETED', generatedContentId: newId } : n));
        }

        // 2. BABY GENERATION (Parallel Sprawl)
        if (babies.length > 0) {
            setCascadeStatus(`Sprouting ${babies.length} variations...`);
            
            // Create Context from Mother Content
            // We trick the generator by passing the Mother content as a "SourceMaterial"
            const contextSource: SourceMaterial = {
                id: 'cascade-context',
                title: `[Original Context] ${motherNode.title}`,
                content: motherContentText, // Plain text from Mother
                type: 'text',
                category: 'KNOWLEDGE',
                dateAdded: Date.now()
            };

            const babyPromises = babies.map(async (baby) => {
                let babyContentText = "";
                
                // Prompt engineering: Explicitly ask to repurpose the source
                const osmuPrompt = `
                    TASK: Repurpose the provided [Reference Content] into a ${baby.contentType} post.
                    PLATFORM: ${baby.platform || baby.contentType}
                    GOAL: ${baby.outline || baby.title}
                    
                    CRITICAL: Maintain the persona's voice but adapt the structure for the target platform.
                `;

                await generateContent(
                    activeProfile,
                    [contextSource], // Pass Mother as ONLY source to ensure alignment
                    osmuPrompt,
                    baby.contentType,
                    (chunk) => { babyContentText += chunk; },
                    undefined,
                    undefined,
                    true // Raw instruction mode
                );

                // Save Baby
                const babyContentId = self.crypto.randomUUID ? self.crypto.randomUUID() : Date.now().toString();
                const babyHistoryItem: GeneratedContent = {
                    id: babyContentId,
                    originalTopic: `[OSMU] ${baby.title}`,
                    contentType: baby.contentType,
                    content: markdownToHtml(babyContentText),
                    createdAt: Date.now(),
                    profileId: activeProfile.id
                };

                await addHistoryToDB(user.id, babyHistoryItem);
                // No webhook for babies to avoid spam? Or trigger? Let's trigger.
                // await triggerContentWebhook(user.id, babyHistoryItem);

                // Update Node
                await updateContentNodeStatus(baby.id, 'COMPLETED', babyContentId);
                
                return { id: baby.id, contentId: babyContentId };
            });

            const results = await Promise.all(babyPromises);
            
            // Update Local State
            setNodes(prev => prev.map(n => {
                const res = results.find(r => r.id === n.id);
                if (res) return { ...n, status: 'COMPLETED', generatedContentId: res.contentId };
                return n;
            }));
        }

        notify('success', 'Cascade Generation Complete!');

    } catch (e) {
        console.error("Cascade Failed", e);
        notify('error', '생성 중 오류가 발생했습니다.');
    } finally {
        setProcessingNodes(new Set());
        setCascadeStatus(null);
    }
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
      if (!node.generatedContentId) {
          // If draft mother, maybe trigger plan generation?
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
          setViewingNode(null); 
          
      } catch (e) {
          console.error(e);
          notify('error', '저장 실패');
      } finally {
          setIsSavingContent(false);
      }
  };

  // --- VISUAL RENDERER (Hub & Spoke) ---
  const renderCascadeTree = () => {
      const mothers = nodes.filter(n => n.type === 'MOTHER');
      
      return (
          <div className="space-y-16 pb-20">
              {mothers.map(mother => {
                  const babies = nodes.filter(n => n.parentId === mother.id);
                  const isMotherProcessing = processingNodes.has(mother.id);
                  const isMotherCompleted = !!mother.generatedContentId;

                  return (
                      <div key={mother.id} className="relative">
                          {/* 1. Hub (Mother) */}
                          <div className={`relative z-10 mx-auto max-w-3xl bg-white border-2 rounded-3xl p-8 shadow-xl transition-all duration-500 ${isMotherProcessing ? 'border-brand-sage shadow-brand-sage/20 scale-105' : 'border-slate-100'}`}>
                              <div className="flex justify-between items-start">
                                  <div className="flex-1">
                                      <div className="flex items-center gap-3 mb-4">
                                          <span className="bg-brand-black text-white text-[10px] font-bold px-3 py-1 rounded-full uppercase tracking-wider">Mother Node</span>
                                          <span className="text-xs font-bold text-slate-400">Blog / Article</span>
                                          {isMotherCompleted && <span className="bg-green-100 text-green-700 text-[10px] font-bold px-2 py-0.5 rounded-full">Completed</span>}
                                      </div>
                                      <h3 className="text-2xl font-extrabold text-brand-black mb-3 leading-tight">{mother.title}</h3>
                                      <p className="text-sm text-slate-500 mb-6 leading-relaxed max-w-xl">{mother.outline}</p>
                                      
                                      <div className="flex gap-3">
                                          {isMotherCompleted ? (
                                              <button 
                                                  onClick={() => handleNodeClick(mother)}
                                                  className="px-5 py-2.5 bg-white border border-slate-200 text-slate-700 font-bold rounded-xl text-sm hover:bg-slate-50 hover:border-slate-300 transition-all flex items-center gap-2"
                                              >
                                                  <span>📄 내용 보기</span>
                                              </button>
                                          ) : (
                                              <button 
                                                  disabled // Manual generation disabled in favor of cascade
                                                  className="px-5 py-2.5 bg-slate-50 text-slate-400 font-bold rounded-xl text-sm cursor-not-allowed"
                                              >
                                                  대기 중...
                                              </button>
                                          )}

                                          {/* Main Cascade Trigger */}
                                          <button 
                                              onClick={() => handleCascadeGeneration(mother)}
                                              disabled={isMotherProcessing}
                                              className={`
                                                  px-6 py-2.5 rounded-xl font-bold text-sm shadow-lg flex items-center gap-2 transition-all
                                                  ${isMotherProcessing 
                                                      ? 'bg-slate-100 text-slate-400 cursor-wait' 
                                                      : 'bg-brand-sage text-brand-black hover:bg-brand-black hover:text-white hover:scale-105'
                                                  }
                                              `}
                                          >
                                              {isMotherProcessing ? (
                                                  <><span className="animate-spin w-4 h-4 border-2 border-slate-400 border-t-transparent rounded-full"></span> {cascadeStatus || 'Processing...'}</>
                                              ) : (
                                                  <>{isMotherCompleted ? '⚡ OSMU 다시 실행' : '⚡ 글쓰기 & OSMU 시작'}</>
                                              )}
                                          </button>
                                          
                                          {!isMotherCompleted && babies.length === 0 && (
                                              <button 
                                                  onClick={() => handleGeneratePlan(mother)}
                                                  className="px-5 py-2.5 bg-blue-50 text-blue-600 font-bold rounded-xl text-sm hover:bg-blue-100 transition-all"
                                              >
                                                  + 파생 계획만 추가
                                              </button>
                                          )}
                                      </div>
                                  </div>
                                  <button onClick={(e) => handleDeleteNode(mother.id, e)} className="p-2 text-slate-300 hover:text-red-500 transition-colors">
                                      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                                  </button>
                              </div>
                          </div>

                          {/* 2. Connector Line */}
                          {babies.length > 0 && (
                              <div className="absolute left-1/2 -translate-x-1/2 top-[80%] h-20 w-0.5 bg-slate-200 -z-0"></div>
                          )}

                          {/* 3. Spokes (Babies) */}
                          {babies.length > 0 && (
                              <div className="mt-12">
                                  {/* Horizontal Connector Bar */}
                                  <div className="relative w-full max-w-4xl mx-auto mb-8">
                                      <div className="absolute top-0 left-4 right-4 h-0.5 bg-slate-200"></div>
                                  </div>

                                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-5xl mx-auto px-4">
                                      {babies.map(baby => {
                                          const isBabyProcessing = processingNodes.has(baby.id);
                                          const isBabyCompleted = !!baby.generatedContentId;

                                          return (
                                              <div 
                                                  key={baby.id} 
                                                  className={`
                                                      relative flex flex-col p-6 rounded-2xl border transition-all duration-300 group
                                                      ${isBabyCompleted 
                                                          ? 'bg-white border-slate-200 hover:border-brand-sage shadow-sm' 
                                                          : 'bg-slate-50 border-slate-100 border-dashed'
                                                      }
                                                      ${isBabyProcessing ? 'scale-95 opacity-80' : 'scale-100'}
                                                  `}
                                              >
                                                  {/* Vertical Connector to Horizontal Bar */}
                                                  <div className="absolute -top-8 left-1/2 -translate-x-1/2 w-0.5 h-8 bg-slate-200"></div>

                                                  <div className="flex justify-between items-start mb-3">
                                                      <span className={`text-[10px] font-bold uppercase tracking-wide px-2 py-1 rounded ${isBabyCompleted ? 'bg-brand-sage/10 text-brand-sage' : 'bg-white text-slate-400 border border-slate-200'}`}>
                                                          {baby.contentType}
                                                      </span>
                                                      <button onClick={(e) => handleDeleteNode(baby.id, e)} className="text-slate-300 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"><svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button>
                                                  </div>
                                                  
                                                  <h4 className="font-bold text-sm text-slate-800 mb-2 leading-snug line-clamp-2">{baby.title}</h4>
                                                  <p className="text-xs text-slate-500 mb-4 line-clamp-3 flex-1">{baby.outline}</p>
                                                  
                                                  {isBabyProcessing ? (
                                                      <div className="mt-auto flex items-center justify-center gap-2 text-xs font-bold text-brand-sage animate-pulse py-2">
                                                          <span className="w-2 h-2 rounded-full bg-brand-sage animate-bounce"></span>
                                                          Generating...
                                                      </div>
                                                  ) : isBabyCompleted ? (
                                                      <button 
                                                          onClick={() => handleNodeClick(baby)}
                                                          className="mt-auto w-full py-2 bg-white border border-slate-200 text-brand-black font-bold rounded-lg text-xs hover:bg-slate-50 transition-colors shadow-sm"
                                                      >
                                                          결과 확인
                                                      </button>
                                                  ) : (
                                                      <div className="mt-auto text-center text-[10px] text-slate-400 font-medium py-2 bg-slate-100 rounded-lg">
                                                          대기 중 (Mother 완료 시 자동 생성)
                                                      </div>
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
    <div className="h-full flex flex-col bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden relative">
      {/* Header */}
      <div className="px-6 py-5 border-b border-slate-100 flex justify-between items-center bg-slate-50">
        <div>
          <h2 className="text-xl font-bold text-brand-black flex items-center gap-2">
            <span className="text-2xl">🗺️</span> 콘텐츠 기획소 (Cascade Planner)
          </h2>
          <p className="text-xs text-slate-500 mt-1">Mother 콘텐츠를 확정하면, Baby 콘텐츠들이 자동으로 피어납니다.</p>
        </div>
        <button 
            onClick={() => setIsCreatingCampaign(true)}
            className="px-4 py-2 bg-brand-black text-white font-bold rounded-xl hover:bg-slate-800 transition-colors shadow-lg flex items-center gap-2 text-sm"
        >
            <span>+ 새 주제 기획하기</span>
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
              <div className="flex-1 overflow-y-auto p-8 bg-slate-50/30 custom-scrollbar relative">
                  {activeCampaignId ? (
                      nodes.length > 0 ? (
                          renderCascadeTree()
                      ) : (
                          <div className="flex flex-col items-center justify-center h-full text-slate-400">
                              <p>생성된 기획이 없습니다.</p>
                          </div>
                      )
                  ) : (
                      <div className="flex flex-col items-center justify-center h-full text-slate-400 opacity-50">
                          <div className="w-24 h-24 bg-slate-100 rounded-full flex items-center justify-center mb-6 text-4xl">🌱</div>
                          <p>좌측에서 캠페인을 선택하거나 새로 만드세요.</p>
                      </div>
                  )}
              </div>
          </div>
      </div>

      {/* Floating Status Bar (Always Visible During Generation) */}
      {processingNodes.size > 0 && (
         <div className="fixed bottom-10 left-1/2 -translate-x-1/2 z-50 bg-brand-black/90 backdrop-blur-md text-white px-6 py-3 rounded-full shadow-2xl flex items-center gap-4 animate-[slideUp_0.3s_ease-out] border border-white/10 pointer-events-none">
            <div className="flex gap-1.5">
               <span className="w-2 h-2 bg-brand-sage rounded-full animate-[bounce_1s_infinite]"></span>
               <span className="w-2 h-2 bg-brand-sage rounded-full animate-[bounce_1s_infinite_0.2s]"></span>
               <span className="w-2 h-2 bg-brand-sage rounded-full animate-[bounce_1s_infinite_0.4s]"></span>
            </div>
            <span className="font-bold text-sm tracking-wide">{cascadeStatus || 'Processing...'}</span>
         </div>
      )}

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
                           {viewingNode.type === 'MOTHER' ? 'Mother Node' : 'Baby Node'}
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
