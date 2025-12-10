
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
    default: return <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="9" y1="21" x2="9" y2="9"/></svg>;
  }
};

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
          await updateHistoryInDB(user.id, {
              id: viewingNode.generatedContentId,
              content: newHtml,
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

  // --- ZEN TREE RENDERER ---
  const renderCascadeTree = () => {
      const mothers = nodes.filter(n => n.type === 'MOTHER');
      
      return (
          <div className="space-y-20 pb-20">
              {mothers.map(mother => {
                  const babies = nodes.filter(n => n.parentId === mother.id);
                  const isMotherProcessing = processingNodes.has(mother.id);
                  const isMotherCompleted = !!mother.generatedContentId;

                  return (
                      <div key={mother.id} className="relative group/tree">
                          {/* 1. Mother Node (Header Style) */}
                          <div className={`relative z-10 mx-auto max-w-4xl bg-white border-2 rounded-2xl p-6 shadow-sm transition-all duration-500 ${isMotherProcessing ? 'border-brand-sage ring-4 ring-brand-sage/10' : 'border-slate-100 hover:border-slate-300'}`}>
                              <div className="flex justify-between items-center gap-6">
                                  <div className="flex-1">
                                      <div className="flex items-center gap-2 mb-2">
                                          <span className="bg-brand-black text-white text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wider">Root</span>
                                          {isMotherCompleted && <span className="text-green-600 text-[10px] font-bold flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-green-500"></span>Ready</span>}
                                      </div>
                                      <h3 className="text-xl font-extrabold text-brand-black leading-tight cursor-pointer hover:text-brand-sage transition-colors" onClick={() => isMotherCompleted && handleNodeClick(mother)}>
                                          {mother.title}
                                      </h3>
                                      <p className="text-xs text-slate-400 mt-1 line-clamp-1">{mother.outline}</p>
                                  </div>

                                  <div className="flex items-center gap-3 shrink-0">
                                      {/* View Button */}
                                      {isMotherCompleted && (
                                          <button 
                                              onClick={() => handleNodeClick(mother)}
                                              className="p-2 text-slate-400 hover:text-brand-black hover:bg-slate-50 rounded-full transition-colors"
                                              title="View Content"
                                          >
                                              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>
                                          </button>
                                      )}

                                      {/* Cascade Trigger Button */}
                                      <button 
                                          onClick={() => handleCascadeGeneration(mother)}
                                          disabled={isMotherProcessing}
                                          className={`
                                              px-5 py-2.5 rounded-xl font-bold text-xs shadow-md flex items-center gap-2 transition-all
                                              ${isMotherProcessing 
                                                  ? 'bg-slate-100 text-slate-400 cursor-wait' 
                                                  : 'bg-brand-sage text-brand-black hover:bg-brand-black hover:text-white hover:scale-105'
                                              }
                                          `}
                                      >
                                          {isMotherProcessing ? (
                                              <><span className="animate-spin w-3 h-3 border-2 border-slate-400 border-t-transparent rounded-full"></span> Processing...</>
                                          ) : (
                                              <>{isMotherCompleted ? '⚡ Re-Cascade' : '⚡ Start Cascade'}</>
                                          )}
                                      </button>
                                      
                                      {/* Delete */}
                                      <button onClick={(e) => handleDeleteNode(mother.id, e)} className="p-2 text-slate-300 hover:text-red-500 transition-colors">
                                          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                                      </button>
                                  </div>
                              </div>
                              
                              {/* Add Baby Plan Button if empty */}
                              {!isMotherCompleted && babies.length === 0 && (
                                  <div className="absolute -bottom-3 left-1/2 -translate-x-1/2">
                                      <button 
                                          onClick={() => handleGeneratePlan(mother)}
                                          className="px-3 py-1 bg-white border border-slate-200 text-slate-500 font-bold rounded-full text-[10px] hover:border-brand-sage hover:text-brand-sage transition-all shadow-sm"
                                      >
                                          + Add Plan
                                      </button>
                                  </div>
                              )}
                          </div>

                          {/* 2. Connection Lines */}
                          {babies.length > 0 && (
                              <div className="relative mt-8">
                                  {/* Vertical Line from Mother */}
                                  <div className="absolute -top-8 left-1/2 -translate-x-1/2 h-8 w-px bg-slate-200"></div>
                                  
                                  {/* Horizontal Line for Babies */}
                                  <div className="absolute top-0 left-4 right-4 h-px bg-slate-200"></div>

                                  {/* Baby Grid */}
                                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 px-2 pt-6">
                                      {babies.map(baby => {
                                          const isBabyProcessing = processingNodes.has(baby.id);
                                          const isBabyCompleted = !!baby.generatedContentId;

                                          return (
                                              <div key={baby.id} className="relative flex flex-col items-center group/baby">
                                                  {/* Vertical Line to Baby */}
                                                  <div className="absolute -top-6 left-1/2 -translate-x-1/2 w-px h-6 bg-slate-200 group-hover/baby:bg-brand-sage/50 transition-colors"></div>

                                                  {/* Baby Chip Card */}
                                                  <div 
                                                      onClick={() => isBabyCompleted && handleNodeClick(baby)}
                                                      className={`
                                                          w-full relative p-3 rounded-xl border transition-all duration-200 cursor-pointer flex flex-col gap-2
                                                          ${isBabyCompleted 
                                                              ? 'bg-white border-slate-200 hover:border-brand-sage hover:shadow-md' 
                                                              : 'bg-slate-50 border-slate-100 border-dashed text-slate-400'
                                                          }
                                                          ${isBabyProcessing ? 'scale-95 opacity-80 border-brand-sage animate-pulse' : ''}
                                                      `}
                                                  >
                                                      <div className="flex justify-between items-center">
                                                          <div className={`p-1.5 rounded-lg ${isBabyCompleted ? 'bg-brand-sage/10 text-brand-sage' : 'bg-slate-200 text-slate-400'}`}>
                                                              {getPlatformIcon(baby.contentType)}
                                                          </div>
                                                          {isBabyCompleted ? (
                                                              <div className="w-2 h-2 rounded-full bg-green-500 shadow-[0_0_5px_#4ade80]"></div>
                                                          ) : isBabyProcessing ? (
                                                              <div className="w-2 h-2 rounded-full bg-brand-sage animate-ping"></div>
                                                          ) : (
                                                              <div className="w-2 h-2 rounded-full bg-slate-300"></div>
                                                          )}
                                                      </div>
                                                      
                                                      <div className="min-w-0">
                                                          <h4 className={`text-xs font-bold truncate ${isBabyCompleted ? 'text-slate-700' : 'text-slate-400'}`}>
                                                              {baby.title}
                                                          </h4>
                                                          <p className="text-[10px] text-slate-400 truncate opacity-70">
                                                              {baby.contentType}
                                                          </p>
                                                      </div>

                                                      {/* Hover Tooltip for Outline (Desktop) */}
                                                      <div className="absolute left-0 bottom-full mb-2 w-full bg-brand-black text-white text-[10px] p-2 rounded-lg shadow-xl opacity-0 group-hover/baby:opacity-100 pointer-events-none transition-opacity z-20 hidden md:block">
                                                          {baby.outline}
                                                          <div className="absolute bottom-[-4px] left-1/2 -translate-x-1/2 w-2 h-2 bg-brand-black rotate-45"></div>
                                                      </div>
                                                  </div>
                                                  
                                                  {/* Delete Baby Button (Hover only) */}
                                                  <button 
                                                      onClick={(e) => handleDeleteNode(baby.id, e)}
                                                      className="absolute -top-2 -right-2 bg-white rounded-full p-1 text-slate-300 hover:text-red-500 shadow-sm border border-slate-100 opacity-0 group-hover/baby:opacity-100 transition-opacity scale-75 hover:scale-100"
                                                  >
                                                      <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                                                  </button>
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
            <span className="text-2xl">🗺️</span> 콘텐츠 기획소 (Zen Planner)
          </h2>
          <p className="text-xs text-slate-500 mt-1">하나의 주제에서 파생되는 콘텐츠 트리를 한눈에 관리하세요.</p>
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
