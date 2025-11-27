import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { fetchAllFeedback } from '../services/databaseService.ts';
import { FeedbackEntry } from '../types.ts';
import { useSubscription } from '../contexts/SubscriptionContext.tsx';

export const AdminPage: React.FC = () => {
  const { subscription } = useSubscription();
  const navigate = useNavigate();
  const [feedbacks, setFeedbacks] = useState<FeedbackEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Access Control
    if (subscription.tier !== 'ADMIN') {
      alert("관리자만 접근할 수 있습니다.");
      navigate('/app');
      return;
    }

    const loadData = async () => {
      try {
        const data = await fetchAllFeedback();
        setFeedbacks(data);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, [subscription.tier, navigate]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full bg-[#F8F9FA]">
        <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-brand-sage"></div>
      </div>
    );
  }

  const getNpsColor = (score?: number) => {
    if (score === undefined) return 'border-slate-200';
    if (score >= 9) return 'border-green-500 ring-1 ring-green-500 bg-green-50/30';
    if (score >= 7) return 'border-yellow-400 bg-yellow-50/30';
    return 'border-red-400 bg-red-50/30';
  };

  // Calculate Stats
  const total = feedbacks.length;
  const promoters = feedbacks.filter(f => (f.responses.nps || 0) >= 9).length;
  const detractors = feedbacks.filter(f => (f.responses.nps || 0) <= 6).length;
  const npsScore = total > 0 ? Math.round(((promoters - detractors) / total) * 100) : 0;

  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200 h-full flex flex-col overflow-hidden">
      {/* Header */}
      <div className="bg-slate-50 px-6 py-5 border-b border-slate-200 flex justify-between items-center shrink-0">
        <div>
          <h2 className="text-xl font-bold text-brand-black flex items-center gap-2">
            <span className="text-2xl">🛡️</span> 관리자 대시보드
          </h2>
          <p className="text-xs text-slate-500 mt-1">사용자 피드백 및 NPS 모니터링</p>
        </div>
        <div className="flex gap-4">
           <div className="text-center">
              <div className="text-[10px] font-bold text-slate-400 uppercase">Total Feedback</div>
              <div className="text-xl font-extrabold text-brand-black">{total}</div>
           </div>
           <div className="text-center px-4 border-l border-slate-200">
              <div className="text-[10px] font-bold text-slate-400 uppercase">NPS Score</div>
              <div className={`text-xl font-extrabold ${npsScore > 0 ? 'text-green-600' : 'text-red-500'}`}>
                 {npsScore}
              </div>
           </div>
        </div>
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto p-6 custom-scrollbar bg-slate-50/50">
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 max-w-7xl mx-auto">
          {feedbacks.length === 0 ? (
            <div className="col-span-full text-center py-20 text-slate-400">
               제출된 피드백이 없습니다.
            </div>
          ) : (
            feedbacks.map((item) => {
              const nps = item.responses.nps;
              const email = item.user_email || item.responses._email || 'Anonymous';
              
              return (
                <div key={item.id} className={`bg-white rounded-xl p-5 shadow-sm border transition-all hover:shadow-md ${getNpsColor(nps)}`}>
                   <div className="flex justify-between items-start mb-4">
                      <div>
                         <div className="flex items-center gap-2 mb-1">
                            <span className="font-bold text-sm text-brand-black">{email}</span>
                            <span className="text-xs text-slate-400">{new Date(item.created_at).toLocaleDateString()}</span>
                         </div>
                         <div className="flex gap-2 text-xs">
                            <span className="bg-slate-100 px-2 py-0.5 rounded text-slate-600 font-medium">{item.responses.persona || 'Unknown'}</span>
                            <span className="bg-slate-100 px-2 py-0.5 rounded text-slate-600 font-medium">{item.responses.discovery || 'Unknown'}</span>
                         </div>
                      </div>
                      <div className="flex flex-col items-end">
                         <div className="text-[10px] font-bold text-slate-400 uppercase">NPS</div>
                         <div className={`text-xl font-black ${nps !== undefined && nps >= 9 ? 'text-green-600' : nps !== undefined && nps <= 6 ? 'text-red-500' : 'text-yellow-500'}`}>
                            {nps !== undefined ? nps : '-'}
                         </div>
                      </div>
                   </div>
                   
                   <div className="space-y-3 text-sm border-t border-slate-100 pt-3">
                      {item.responses.pain_point && (
                        <div className="grid grid-cols-[80px_1fr] gap-2">
                           <span className="text-xs font-bold text-slate-400">Pain Point</span>
                           <span className="text-slate-700">{item.responses.pain_point}</span>
                        </div>
                      )}
                      {item.responses.feature_request && (
                        <div className="grid grid-cols-[80px_1fr] gap-2 bg-yellow-50 p-2 rounded">
                           <span className="text-xs font-bold text-yellow-600">요청사항</span>
                           <span className="text-slate-800 font-medium">{item.responses.feature_request}</span>
                        </div>
                      )}
                      
                      {/* Expandable Details could go here */}
                      <div className="grid grid-cols-2 gap-2 mt-2 text-xs text-slate-500">
                         <div>스타일만족도: <b>{item.responses.style_match}</b></div>
                         <div>가격체감: <b>{item.responses.value_price}</b></div>
                      </div>
                   </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
