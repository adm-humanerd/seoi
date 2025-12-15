
// Barrel file for Database Service Modules
// This maintains backward compatibility with existing imports

export { supabase } from '../supabaseClient.ts';

// Core
export { performDbOperation, sanitizePayload } from './core.ts';

// Content (Sources, Profiles, History, Feedback, Retention)
export {
  fetchSources,
  syncMissingSizes,
  fetchSourceItem,
  fetchSourceContents,
  addSourceToDB,
  updateSourceInDB,
  deleteSourcesFromDB,
  learnStyleFromContent,
  fetchProfiles,
  createProfileInDB,
  saveProfileToDB,
  deleteProfileFromDB,
  fetchHistory,
  fetchHistoryItem,
  fetchHistoryContents,
  addHistoryToDB,
  updateHistoryInDB,
  deleteHistoryFromDB,
  wipeUserData,
  submitFeedback,
  fetchAllFeedback
} from './db/content.ts';

// Planner (Campaigns, Content Nodes)
export {
  MISSING_PLANNER_TABLE_SQL,
  fetchCampaigns,
  createCampaign,
  deleteCampaign,
  fetchContentNodes,
  createContentNode,
  updateContentNodeStatus,
  updateContentNode,
  deleteContentNode,
  reorderContentNodes
} from './db/planner.ts';

// Connect (Webhooks, API Keys)
export {
  fetchWebhook,
  saveWebhook,
  fetchWebhookLogs,
  triggerContentWebhook,
  fetchApiKeys,
  createApiKeyInDB,
  deleteApiKeyFromDB
} from './db/connect.ts';

// Blog (Posts, Storage)
export {
  MISSING_BLOG_TABLE_SQL,
  fetchPosts,
  fetchPostMetaList,
  fetchPostByIdOrSlug,
  checkSlugCollision,
  upsertPost,
  removePost,
  uploadImageToStorage
} from './db/blog.ts';
