
import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { DigitalTwinProfile, SourceMaterial, GeneratedContent } from '../types.ts';

interface DashboardHomeProps {
  activeProfile: DigitalTwinProfile | null;
  recentSources: SourceMaterial[];
  recentHistory: GeneratedContent[];
  onProfileChange: (id: string) => void;
  onAddProfile: () => void;
  isMobile: boolean;
  profiles: DigitalTwinProfile[];
  isProfilesLoading: boolean;
}

export const DashboardHome: React.FC<DashboardHomeProps> = ({
  activeProfile,
  recentHistory,
  profiles,
  isProfilesLoading,
  onAddProfile,
  onProfileChange
}) => {
  const navigate = useNavigate();

  const handleOsmuClick = (item: GeneratedContent) => {
      // Navigate to OSMU with data
      navigate('/app/osmu', { state: { sourceContent: item.content, targetType: 'INSTAGRAM' } });
  };

  const handleCopy = (content: string, id: string) => {
      navigator.clipboard.writeText(content.replace(/<[^>]+>/g, ''));
      alert("복사되었습니다.");
  };

  return (
    <div className="h-full overflow-y-auto bg-slate-50 p-6 md:p-10">
       <div className="max-w-5xl mx-auto space-y-10">
          
          {/* Welcome Header */}
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
             <div>
                <h1 className="text-2xl md:text-3xl font-extrabold text-brand-black mb-2">
                   안녕하세요, {activeProfile ? activeProfile.name : '작가'}님 👋
                </h1>
                <p className="text-slate-500">오늘도 당신만의 문체로 이야기를 시작해볼까요?</p>
             </div>
             
             <div className="flex gap-3">
                <Link to="/app/generate" className="px-5 py-3 bg-brand-black text-white rounded-xl font-bold shadow-lg hover:bg-slate-800 transition-all flex items-center gap-2">
                   <span className="text-lg">✍️</span> 글쓰기
                </Link>
                <Link to="/app/planner" className="px-5 py-3 bg-white text-brand-black border border-slate-200 rounded-xl font-bold shadow-sm hover:bg-slate-50 transition-all flex items-center gap-2">
                   <span className="text-lg">📅</span> 기획하기
                </Link>
             </div>
          </div>

          {/* Stats / Status Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
             <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Active Persona</h3>
                <div className="flex items-center gap-3">
                   {isProfilesLoading ? (
                      <div className="h-8 w-32 bg-slate-100 rounded animate-pulse"></div>
                   ) : activeProfile ? (
                      <>
                         <div className="w-10 h-10 rounded-lg bg-brand-sage/10 text-brand-sage flex items-center justify-center text-xl font-bold">
                            {activeProfile.name?.charAt(0)}
                         </div>
                         <div>
                            <div className="font-bold text-brand-black">{activeProfile.name}</div>
                            <div className="text-xs text-slate-500">{activeProfile.tone.slice(0, 2).join(', ')}</div>
                         </div>
                      </>
                   ) : (
                      <button onClick={onAddProfile} className="text-sm font-bold text-brand-sage underline">페르소나 생성하기</button>
                   )}
                </div>
             </div>
             
             <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Total Creations</h3>
                <div className="flex items-end gap-2">
                   <span className="text-3xl font-black text-brand-black">{recentHistory.length}</span>
                   <span className="text-sm text-slate-500 mb-1">contents</span>
                </div>
             </div>

             <div className="bg-gradient-to-br from-brand-black to-slate-800 p-6 rounded-2xl shadow-lg text-white relative overflow-hidden group cursor-pointer" onClick={() => navigate('/app/style')}>
                <div className="relative z-10">
                   <h3 className="text-xs font-bold text-brand-sage uppercase tracking-wider mb-2">Style DNA</h3>
                   <div className="font-bold text-lg mb-1">분석 리포트 보기 →</div>
                   <p className="text-xs text-slate-400">내 문체 분석 결과 확인</p>
                </div>
                <div className="absolute right-[-20px] bottom-[-20px] text-8xl opacity-10 group-hover:scale-110 transition-transform">🧬</div>
             </div>
          </div>

          {/* Recent History */}
          <div>
             <div className="flex justify-between items-end mb-4">
                <h3 className="text-xl font-bold text-brand-black">최근 작업</h3>
                <Link to="/app/history" className="text-sm font-bold text-slate-400 hover:text-brand-black">모두 보기</Link>
             </div>
             
             <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {recentHistory.slice(0, 6).map(item => (
                   <div key={item.id} className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm hover:shadow-md transition-all group">
                      <div className="flex justify-between items-start mb-3">
                         <span className="text-[10px] font-bold bg-slate-100 text-slate-500 px-2 py-1 rounded uppercase">
                            {item.contentType}
                         </span>
                         <span className="text-[10px] text-slate-400">{new Date(item.createdAt).toLocaleDateString()}</span>
                      </div>
                      <h4 className="font-bold text-brand-black mb-2 line-clamp-2 leading-snug">
                         {item.originalTopic}
                      </h4>
                      <div className="flex gap-2 mt-4 pt-3 border-t border-slate-50 opacity-100 lg:opacity-0 lg:group-hover:opacity-100 transition-opacity">
                         <button 
                            onClick={(e) => { e.stopPropagation(); handleOsmuClick(item); }} 
                            className="text-[10px] font-bold text-brand-sage hover:bg-brand-sage/10 px-2 py-1 rounded transition-colors flex items-center gap-1"
                         >
                            ✨ 변환
                         </button>
                         <button 
                            onClick={(e) => { e.stopPropagation(); handleCopy(item.content, item.id); }} 
                            className="text-[10px] font-bold text-slate-400 hover:bg-slate-100 px-2 py-1 rounded transition-colors"
                         >
                            복사
                         </button>
                      </div>
                   </div>
                ))}
                {recentHistory.length === 0 && (
                   <div className="col-span-full py-12 text-center bg-white rounded-2xl border border-dashed border-slate-200 text-slate-400">
                      아직 생성된 콘텐츠가 없습니다.
                   </div>
                )}
             </div>
          </div>

       </div>
    </div>
  );
};
