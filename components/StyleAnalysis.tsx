import React from 'react';
import { Link } from 'react-router-dom';
import { DigitalTwinProfile } from '../types.ts';

interface StyleAnalysisProps {
  profile: DigitalTwinProfile | null;
  isAnalyzing: boolean;
  onAnalyze: () => void;
  hasSources: boolean;
  isOutdated?: boolean;
  viewMode?: 'widget' | 'full'; // Added viewMode
}

export const StyleAnalysis: React.FC<StyleAnalysisProps> = ({ profile, isAnalyzing, onAnalyze, hasSources, isOutdated, viewMode = 'full' }) => {
  const isWidget = viewMode === 'widget';

  return (
    <div id="tutorial-style-panel" className={`bg-brand-black rounded-xl shadow-lg text-white h-full flex flex-col relative overflow-hidden ${isWidget ? 'p-5' : 'p-6'}`}>
      {/* Background Decor - Only in full mode or subtle in widget */}
      {!isWidget && (
        <>
          <div className="absolute top-0 right-0 -mr-16 -mt-16 w-64 h-64 bg-brand-sage rounded-full opacity-10 blur-3xl"></div>
          <div className="absolute bottom-0 left-0 -ml-16 -mb-16 w-64 h-64 bg-brand-red rounded-full opacity-5 blur-3xl"></div>
        </>
      )}

      <div className="relative z-10 flex items-center justify-between mb-4">
        <h2 className="text-xl font-bold flex items-center gap-2 text-white">
          <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-brand-sage"><path d="M12 2a8 8 0 0 0-8 8c0 5.4 6 11.5 7.4 12.8a1 1 0 0 0 1.2 0C14 21.5 20 15.4 20 10a8 8 0 0 0-8-8z"/><circle cx="12" cy="10" r="3"/></svg>
          Style DNA
        </h2>
        <div className="flex items-center gap-2">
          {isWidget && (
            <Link to="/app/style" className="text-xs text-slate-400 hover:text-white transition-colors mr-2" title="Details">
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/></svg>
            </Link>
          )}
          <div className="relative">
            {isOutdated && !isAnalyzing && (
              <span className="absolute -top-2 -right-2 flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-brand-red opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3 w-3 bg-brand-red"></span>
              </span>
            )}
            <button
              id="tutorial-style-btn"
              onClick={onAnalyze}
              disabled={isAnalyzing || !hasSources}
              className={`px-3 py-1.5 text-xs font-semibold rounded-full flex items-center gap-2 transition-all ${
                hasSources 
                  ? isOutdated 
                    ? 'bg-brand-red text-white shadow-lg animate-pulse ring-2 ring-brand-red/50'
                    : 'bg-brand-sage hover:bg-[#858d6d] text-brand-black shadow-lg' 
                  : 'bg-slate-700 text-slate-400 cursor-not-allowed'
              }`}
            >
              {isAnalyzing ? (
                <>
                  <svg className="animate-spin h-3 w-3 text-current" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  {isWidget ? '분석 중' : '분석 중...'}
                </>
              ) : (
                <>
                  <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>
                  {isOutdated && profile ? '업데이트' : (isWidget ? '분석' : '분석 실행')}
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {!profile ? (
        <div className="flex-1 flex flex-col items-center justify-center text-center p-4">
          <div className={`rounded-full flex items-center justify-center mb-4 border border-white/10 ${isWidget ? 'w-10 h-10 bg-white/5' : 'w-16 h-16 bg-white/5'}`}>
            <svg xmlns="http://www.w3.org/2000/svg" width={isWidget ? 20 : 32} height={isWidget ? 20 : 32} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-brand-sage"><path d="M2 12h20"/><path d="M2 17h20"/><path d="M2 7h20"/><path d="M2 22h20"/><path d="M2 2h20"/></svg>
          </div>
          <p className="text-brand-sage font-medium mb-1 text-sm">분석 대기 중</p>
          {!isWidget && (
            <p className="text-slate-400 text-xs max-w-xs">
              STYLE 소스를 추가하고 분석을 실행하여 디지털 트윈 프로필을 생성하세요.
            </p>
          )}
        </div>
      ) : (
        <div className={`relative z-10 flex-1 overflow-y-auto pr-2 ${isWidget ? 'space-y-4' : 'space-y-6'}`}>
          
          {isOutdated && !isWidget && (
            <div className="bg-brand-red/20 border border-brand-red/30 rounded p-2 flex items-start gap-2 text-xs text-red-200 mb-2">
              <svg className="w-4 h-4 flex-shrink-0 mt-0.5" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
              <span>새로운 스타일 데이터가 추가되었습니다. 최신 결과를 위해 다시 분석해주세요.</span>
            </div>
          )}

          {/* Tone */}
          <div>
            <h3 className="text-xs uppercase tracking-wider text-brand-sage font-bold mb-2 opacity-80">어조 (Tone)</h3>
            <div className="flex flex-wrap gap-2">
              {profile.tone.map((t, idx) => (
                <span key={idx} className="px-3 py-1 bg-white/10 rounded-full text-sm border border-white/10 backdrop-blur-sm text-brand-light">
                  #{t}
                </span>
              ))}
            </div>
          </div>

          {/* Keywords */}
          <div>
            <h3 className="text-xs uppercase tracking-wider text-brand-sage font-bold mb-2 opacity-80">키워드 (Keywords)</h3>
            <div className="flex flex-wrap gap-2">
              {profile.keywords.map((k, idx) => (
                <span key={idx} className="px-2 py-0.5 bg-brand-sage/20 text-brand-sage rounded text-xs border border-brand-sage/30">
                  {k}
                </span>
              ))}
            </div>
          </div>

           {/* Sentence Structure - Hide in Widget */}
           {!isWidget && (
             <div>
              <h3 className="text-xs uppercase tracking-wider text-brand-sage font-bold mb-2 opacity-80">문장 구조</h3>
              <p className="text-sm text-slate-300 leading-relaxed bg-black/30 p-3 rounded-lg border border-white/5">
                {profile.sentenceStructure}
              </p>
            </div>
           )}

           {/* Analysis Summary - Hide in Widget */}
           {!isWidget && (
             <div>
              <h3 className="text-xs uppercase tracking-wider text-brand-sage font-bold mb-2 opacity-80">분석 요약</h3>
              <p className="text-sm text-slate-300 italic border-l-2 border-brand-red pl-3">
                "{profile.analysisRaw}"
              </p>
              {profile.analyzedAt && (
                <p className="text-[10px] text-slate-500 mt-2 text-right">
                  Last Analyzed: {new Date(profile.analyzedAt).toLocaleString()}
                </p>
              )}
            </div>
           )}

        </div>
      )}
    </div>
  );
};