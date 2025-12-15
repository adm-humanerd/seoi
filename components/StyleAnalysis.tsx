
import React from 'react';
import { DigitalTwinProfile } from '../types.ts';

interface StyleAnalysisProps {
  profiles: DigitalTwinProfile[];
  activeProfileId: string | null;
  onSelectProfile: (id: string) => void;
  onAddProfile: () => void;
  onUpdateProfileName: (id: string, name: string) => void;
  onDeleteProfile: (id: string) => void;
  isAnalyzing: boolean;
  onAnalyze: () => void;
  hasSources: boolean;
}

export const StyleAnalysis: React.FC<StyleAnalysisProps> = ({
  profiles,
  activeProfileId,
  onSelectProfile,
  onAddProfile,
  onUpdateProfileName,
  onDeleteProfile,
  isAnalyzing,
  onAnalyze,
  hasSources
}) => {
  const activeProfile = profiles.find(p => p.id === activeProfileId);

  if (!activeProfile) {
      return (
          <div className="flex flex-col items-center justify-center h-full p-8 text-center">
              <h2 className="text-2xl font-bold text-slate-700 mb-4">페르소나를 선택하거나 생성해주세요</h2>
              <button onClick={onAddProfile} className="px-6 py-3 bg-brand-black text-white rounded-xl font-bold shadow-lg hover:bg-slate-800">
                  + 새 페르소나 만들기
              </button>
          </div>
      );
  }

  return (
    <div className="h-full flex flex-col md:flex-row bg-slate-50 overflow-hidden">
        {/* Left: Profile List */}
        <div className="w-full md:w-64 bg-white border-r border-slate-200 flex flex-col shrink-0">
            <div className="p-4 border-b border-slate-200 flex justify-between items-center">
                <h3 className="font-bold text-slate-500 text-sm uppercase">Profiles</h3>
                <button onClick={onAddProfile} className="text-brand-sage hover:text-brand-black">
                    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/></svg>
                </button>
            </div>
            <div className="flex-1 overflow-y-auto p-2 space-y-1">
                {profiles.map(profile => (
                    <button
                        key={profile.id}
                        onClick={() => onSelectProfile(profile.id!)}
                        className={`w-full text-left px-3 py-2 rounded-lg text-sm font-bold flex items-center justify-between group ${activeProfileId === profile.id ? 'bg-brand-sage/10 text-brand-black' : 'text-slate-500 hover:bg-slate-100'}`}
                    >
                        <span>{profile.name}</span>
                        {activeProfileId === profile.id && (
                            <span className="w-2 h-2 bg-brand-sage rounded-full"></span>
                        )}
                    </button>
                ))}
            </div>
        </div>

        {/* Right: Analysis Dashboard */}
        <div className="flex-1 overflow-y-auto p-6 md:p-10">
            <div className="max-w-4xl mx-auto space-y-8">
                {/* Header */}
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                    <div>
                        <div className="flex items-center gap-2 mb-1">
                            <h1 className="text-3xl font-extrabold text-brand-black">{activeProfile.name}</h1>
                            <button 
                                onClick={() => {
                                    const newName = prompt("새 이름 입력", activeProfile.name);
                                    if (newName) onUpdateProfileName(activeProfile.id!, newName);
                                }}
                                className="text-slate-300 hover:text-brand-sage"
                            >
                                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                            </button>
                        </div>
                        <p className="text-slate-500 text-sm">
                            {activeProfile.analyzedAt ? `Last analyzed: ${new Date(activeProfile.analyzedAt).toLocaleDateString()}` : '아직 분석되지 않았습니다.'}
                        </p>
                    </div>
                    <button 
                        id="style-analyze-btn"
                        onClick={onAnalyze}
                        disabled={isAnalyzing || !hasSources}
                        className={`px-6 py-3 rounded-full font-bold text-white shadow-lg transition-all flex items-center gap-2 ${isAnalyzing || !hasSources ? 'bg-slate-300 cursor-not-allowed' : 'bg-brand-black hover:bg-slate-800 hover:-translate-y-1'}`}
                    >
                        {isAnalyzing ? (
                            <>
                                <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                                분석 중...
                            </>
                        ) : (
                            <>
                                <span className="text-lg">🧬</span> DNA 추출하기
                            </>
                        )}
                    </button>
                </div>

                {!hasSources && (
                    <div className="bg-orange-50 border border-orange-200 text-orange-800 px-4 py-3 rounded-xl text-sm font-bold flex items-center gap-3">
                        <span>⚠️</span>
                        분석할 데이터가 없습니다. 지식 베이스에서 'STYLE' 카테고리로 자료를 추가해주세요.
                    </div>
                )}

                {/* Analysis Results */}
                {activeProfile.analysisRaw ? (
                    <div className="grid md:grid-cols-2 gap-6 animate-[fadeIn_0.5s_ease-out]" id="style-dna-panel">
                        {/* Summary Card */}
                        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm md:col-span-2">
                            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4">스타일 요약</h3>
                            <p className="text-slate-700 leading-relaxed font-medium">
                                {activeProfile.analysisRaw}
                            </p>
                        </div>

                        {/* Tone & Manner */}
                        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4">Tone & Manner</h3>
                            <div className="flex flex-wrap gap-2">
                                {activeProfile.tone?.map((t, i) => (
                                    <span key={i} className="px-3 py-1.5 bg-brand-sage/10 text-brand-sage rounded-lg text-sm font-bold">
                                        {t}
                                    </span>
                                ))}
                            </div>
                        </div>

                        {/* Keywords */}
                        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4">Signature Keywords</h3>
                            <div className="flex flex-wrap gap-2">
                                {activeProfile.keywords?.map((k, i) => (
                                    <span key={i} className="px-3 py-1.5 bg-slate-100 text-slate-600 rounded-full text-sm font-medium border border-slate-200">
                                        #{k}
                                    </span>
                                ))}
                            </div>
                        </div>

                        {/* Deep Analysis (Advanced) */}
                        {activeProfile.deepAnalysis && (
                            <div className="bg-slate-900 text-white p-6 rounded-2xl border border-slate-800 shadow-lg md:col-span-2">
                                <h3 className="text-xs font-bold text-brand-sage uppercase tracking-wider mb-6">Deep Structure Analysis</h3>
                                <div className="grid md:grid-cols-3 gap-6">
                                    <div>
                                        <div className="text-slate-400 text-xs mb-1">Sentence Breathing</div>
                                        <div className="font-bold text-sm">{activeProfile.deepAnalysis.level5_variance?.sentenceBreathing || '-'}</div>
                                    </div>
                                    <div>
                                        <div className="text-slate-400 text-xs mb-1">Logic Pattern</div>
                                        <div className="font-bold text-sm">{activeProfile.deepAnalysis.level3_structure?.logic || '-'}</div>
                                    </div>
                                    <div>
                                        <div className="text-slate-400 text-xs mb-1">Rhythm</div>
                                        <div className="font-bold text-sm">{activeProfile.deepAnalysis.level2_style?.rhythm || '-'}</div>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                ) : (
                    <div className="text-center py-20 bg-white rounded-3xl border border-dashed border-slate-200">
                        <div className="text-4xl mb-4 grayscale opacity-30">🧬</div>
                        <p className="text-slate-400 font-medium">아직 분석된 DNA가 없습니다.<br/>우측 상단의 'DNA 추출하기' 버튼을 눌러주세요.</p>
                    </div>
                )}

                {/* Delete Action */}
                <div className="pt-8 pb-4 flex justify-center opacity-50 hover:opacity-100 transition-opacity">
                    <button 
                    onClick={() => onDeleteProfile(activeProfile.id || '')}
                    className="text-xs text-red-400 hover:text-red-500 transition-colors flex items-center gap-2 border-b border-transparent hover:border-red-400 pb-0.5"
                    >
                    프로필 삭제하기
                    </button>
                </div>
            </div>
        </div>
    </div>
  );
};
