
import React from 'react';
import { Link } from 'react-router-dom';
import { PublicNavbar } from '../components/PublicNavbar.tsx';

export const LandingPage: React.FC = () => {
  return (
    <div className="min-h-screen bg-white font-sans text-brand-black selection:bg-brand-sage/30">
      <PublicNavbar />
      
      {/* 1. Hero Section */}
      <section className="relative pt-20 pb-32 px-6 overflow-hidden">
        {/* Background Decor */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[1000px] h-[600px] bg-gradient-to-b from-brand-sage/5 to-transparent rounded-full blur-3xl -z-10 pointer-events-none"></div>

        <div className="max-w-7xl mx-auto text-center relative z-10">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-brand-black/5 text-brand-black font-bold text-xs mb-8 border border-brand-black/5 animate-[fadeIn_0.5s_ease-out]">
            <span className="w-2 h-2 rounded-full bg-brand-red animate-pulse"></span>
            1,000+명의 크리에이터가 사용 중
          </div>
          
          <h1 className="text-5xl md:text-7xl font-extrabold text-brand-black tracking-tight mb-8 leading-[1.15]">
            글쓰기의 <span className="text-brand-red">본질</span>만 남기세요.<br/>
            스타일은 <span className="relative inline-block px-2">
              <span className="relative z-10">SEO-i</span>
              <span className="absolute bottom-1 left-0 w-full h-4 bg-brand-sage/30 -skew-x-12 -z-0"></span>
            </span>가 완성합니다.
          </h1>
          
          <p className="text-xl text-slate-600 max-w-2xl mx-auto mb-12 leading-relaxed font-medium">
            AI가 쓴 글, 티가 나서 고민이신가요?<br className="hidden md:block"/>
            당신의 지난 글을 학습하여, <strong>가장 '나'다운 문체</strong>로 콘텐츠를 재생산합니다.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-20">
            <Link 
              to="/login"
              className="px-8 py-4 bg-brand-black text-white text-lg font-bold rounded-full hover:bg-slate-800 transition-all shadow-xl hover:shadow-2xl hover:-translate-y-1 w-full sm:w-auto flex items-center justify-center gap-2 group"
            >
              내 스타일 무료로 분석하기
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="group-hover:translate-x-1 transition-transform"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
            </Link>
          </div>

          {/* Hero Visual: Dashboard Mockup */}
          <div className="relative max-w-4xl mx-auto animate-[slideIn_0.8s_ease-out]">
            <div className="absolute inset-0 bg-brand-sage blur-[60px] opacity-20 -z-10"></div>
            <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 p-2 md:p-4 overflow-hidden">
               <div className="bg-slate-50 rounded-xl border border-slate-100 p-6 md:p-10 flex flex-col md:flex-row gap-8 items-center">
                  
                  {/* Left: Input */}
                  <div className="flex-1 w-full space-y-4">
                     <div className="flex items-center gap-3 mb-2">
                        <div className="w-10 h-10 rounded-full bg-slate-200 flex items-center justify-center font-bold text-slate-500">Me</div>
                        <div className="text-left">
                           <div className="text-xs font-bold text-slate-400">INPUT SOURCE</div>
                           <div className="text-sm font-bold">내 브런치 글.pdf</div>
                        </div>
                     </div>
                     <div className="bg-white p-4 rounded-lg border border-slate-200 text-left text-xs text-slate-400 space-y-2 shadow-sm">
                        <div className="h-2 bg-slate-100 rounded w-3/4"></div>
                        <div className="h-2 bg-slate-100 rounded w-full"></div>
                        <div className="h-2 bg-slate-100 rounded w-5/6"></div>
                        <div className="h-2 bg-slate-100 rounded w-2/3"></div>
                     </div>
                  </div>

                  {/* Center: Processing */}
                  <div className="flex flex-col items-center gap-2 text-brand-sage">
                     <div className="w-12 h-12 rounded-full bg-brand-black flex items-center justify-center shadow-lg relative z-10">
                        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-white"><path d="M12 2a8 8 0 0 0-8 8c0 5.4 6 11.5 7.4 12.8a1 1 0 0 0 1.2 0C14 21.5 20 15.4 20 10a8 8 0 0 0-8-8z"/><circle cx="12" cy="10" r="3"/></svg>
                     </div>
                     <span className="text-[10px] font-bold tracking-widest uppercase">Analyzing</span>
                     <div className="w-full h-[1px] bg-brand-sage/30 absolute top-1/2 left-0 -z-0 hidden md:block"></div>
                  </div>

                  {/* Right: Output (Style DNA) */}
                  <div className="flex-1 w-full">
                     <div className="bg-white rounded-xl shadow-lg border border-brand-sage/20 p-5 text-left relative overflow-hidden group hover:-translate-y-1 transition-transform duration-300">
                        <div className="absolute top-0 left-0 w-1 h-full bg-brand-sage"></div>
                        <div className="flex justify-between items-start mb-4">
                           <div>
                              <div className="text-xs font-bold text-brand-sage mb-1">STYLE DNA</div>
                              <h3 className="text-lg font-bold text-brand-black">Professional & Witty</h3>
                           </div>
                           <span className="bg-brand-sage/10 text-brand-sage text-[10px] font-bold px-2 py-1 rounded">MATCH 98%</span>
                        </div>
                        <div className="space-y-3">
                           <div>
                              <div className="text-[10px] text-slate-400 font-bold mb-1">KEYWORDS</div>
                              <div className="flex gap-1 flex-wrap">
                                 <span className="px-2 py-0.5 bg-slate-100 text-slate-600 rounded text-[10px]">솔직히 말해서</span>
                                 <span className="px-2 py-0.5 bg-slate-100 text-slate-600 rounded text-[10px]">오히려 좋아</span>
                                 <span className="px-2 py-0.5 bg-slate-100 text-slate-600 rounded text-[10px]">인사이트</span>
                              </div>
                           </div>
                           <div>
                              <div className="text-[10px] text-slate-400 font-bold mb-1">STRUCTURE</div>
                              <div className="text-xs text-slate-600 leading-relaxed">
                                 두괄식 구성, 구어체와 문어체의 적절한 조화, 독자에게 질문을 던지며 마무리.
                              </div>
                           </div>
                        </div>
                     </div>
                  </div>

               </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Problem Section */}
      <section className="py-24 bg-brand-black text-white">
        <div className="max-w-7xl mx-auto px-6">
          <div className="grid md:grid-cols-2 gap-16 items-center">
             <div>
                <h2 className="text-3xl md:text-5xl font-extrabold mb-6 leading-tight">
                   ChatGPT로 쓴 글,<br/>
                   <span className="text-brand-sage">왜 티가 날까요?</span>
                </h2>
                <p className="text-slate-400 text-lg mb-8 leading-relaxed">
                   "정보는 정확하지만, 영혼이 없다."<br/>
                   기존 AI는 평균적인 문장만 만들어냅니다.<br/>
                   당신의 경험, 감정, 독특한 말버릇은 흉내 내지 못하죠.<br/>
                   결국 독자들은 3초 만에 이탈합니다.
                </p>
                <div className="grid grid-cols-2 gap-6">
                   <div className="flex flex-col gap-2">
                      <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center text-xl">🤖</div>
                      <span className="font-bold text-slate-300">기계적인 번역투</span>
                   </div>
                   <div className="flex flex-col gap-2">
                      <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center text-xl">💤</div>
                      <span className="font-bold text-slate-300">지루한 서론</span>
                   </div>
                   <div className="flex flex-col gap-2">
                      <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center text-xl">🚫</div>
                      <span className="font-bold text-slate-300">맥락 없는 요약</span>
                   </div>
                   <div className="flex flex-col gap-2">
                      <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center text-xl">📉</div>
                      <span className="font-bold text-slate-300">낮은 전환율</span>
                   </div>
                </div>
             </div>
             
             <div className="relative">
                <div className="absolute inset-0 bg-gradient-to-tr from-brand-red/20 to-brand-sage/20 rounded-2xl blur-2xl"></div>
                <div className="relative bg-white/5 border border-white/10 rounded-2xl p-8 backdrop-blur-sm">
                   <div className="text-sm font-mono text-slate-400 mb-2">// Generic AI Output</div>
                   <p className="text-slate-300 leading-relaxed mb-6">
                      "실패는 성공의 어머니입니다. 많은 사람들이 실패를 겪습니다. 따라서 우리는 포기하지 말고 계속 노력해야 합니다. 긍정적인 마인드가 중요합니다..."
                   </p>
                   <div className="flex items-center gap-2 text-red-400 text-sm font-bold">
                      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>
                      NO PERSONALITY DETECTED
                   </div>
                </div>
             </div>
          </div>
        </div>
      </section>

      {/* 3. Comparison Section (New Example) */}
      <section className="py-24 bg-brand-light/30">
         <div className="max-w-7xl mx-auto px-6 text-center mb-16">
            <h2 className="text-3xl md:text-5xl font-extrabold text-brand-black mb-6">
               차이를 느껴보세요
            </h2>
            <p className="text-xl text-slate-600">
               주제: <span className="font-bold text-brand-black bg-white px-2 py-1 rounded border border-slate-200">"이번 프로젝트 실패에 대한 회고"</span>
            </p>
         </div>

         <div className="max-w-6xl mx-auto px-6 grid md:grid-cols-2 gap-8">
            {/* Left: Generic */}
            <div className="bg-white p-8 rounded-2xl border border-slate-200 shadow-sm opacity-70 hover:opacity-100 transition-opacity">
               <div className="flex items-center gap-4 mb-6">
                  <div className="w-12 h-12 bg-slate-100 rounded-full flex items-center justify-center text-2xl">🤖</div>
                  <div className="text-left">
                     <div className="font-bold text-slate-700">일반 AI</div>
                     <div className="text-xs text-slate-400">Generic Model</div>
                  </div>
               </div>
               <div className="space-y-4">
                  <div className="bg-slate-50 p-4 rounded-tl-xl rounded-tr-xl rounded-br-xl text-sm leading-relaxed text-slate-600">
                     이번 프로젝트는 아쉽게도 목표를 달성하지 못했습니다. 원인은 일정 관리 부족과 리소스 배분 문제였습니다. 다음번에는 더 철저한 계획을 세워 같은 실수를 반복하지 않도록 주의하겠습니다. 실패를 교훈 삼아 더 발전하겠습니다.
                  </div>
               </div>
            </div>

            {/* Right: SEO-i */}
            <div className="bg-white p-8 rounded-2xl border-2 border-brand-sage shadow-xl relative overflow-hidden">
               <div className="absolute top-0 right-0 bg-brand-sage text-white text-xs font-bold px-3 py-1 rounded-bl-lg">SEO-i Applied</div>
               <div className="flex items-center gap-4 mb-6">
                  <div className="w-12 h-12 bg-brand-black text-white rounded-full flex items-center justify-center font-bold border-2 border-brand-sage">Me</div>
                  <div className="text-left">
                     <div className="font-bold text-brand-black">나의 디지털 트윈</div>
                     <div className="text-xs text-brand-sage font-bold">Style DNA: 솔직함, 성찰적</div>
                  </div>
               </div>
               <div className="space-y-4">
                  <div className="bg-brand-sage/10 p-5 rounded-tl-xl rounded-tr-xl rounded-br-xl text-sm leading-relaxed text-brand-black font-medium border border-brand-sage/20">
                     "솔직히 말해서, 이번 프로젝트는 완전히 망했습니다. 변명의 여지가 없죠."<br/><br/>
                     처음엔 팀원 탓도 해보고, 일정 탓도 해봤습니다. 그런데 곰곰이 생각해보니 문제는 제 '욕심'이었더라고요. 뼈아픈 실수였지만, 덕분에 진짜 중요한 게 뭔지 깨달았습니다. 그게 뭐냐고요?
                  </div>
               </div>
               <div className="mt-4 flex gap-2">
                  <span className="text-[10px] font-bold bg-slate-100 px-2 py-1 rounded text-slate-500">#두괄식</span>
                  <span className="text-[10px] font-bold bg-slate-100 px-2 py-1 rounded text-slate-500">#구어체</span>
                  <span className="text-[10px] font-bold bg-slate-100 px-2 py-1 rounded text-slate-500">#독자참여유도</span>
               </div>
            </div>
         </div>
      </section>

      {/* 4. How it Works */}
      <section className="py-24 bg-white border-t border-slate-100">
         <div className="max-w-7xl mx-auto px-6">
            <div className="text-center mb-16">
               <h2 className="text-3xl md:text-5xl font-extrabold text-brand-black mb-6">
                  3단계로 완성되는 <br className="md:hidden"/>나만의 AI
               </h2>
            </div>
            
            <div className="grid md:grid-cols-3 gap-12 relative">
               {/* Connector Line (Desktop) */}
               <div className="hidden md:block absolute top-12 left-1/6 right-1/6 h-0.5 bg-gradient-to-r from-slate-200 via-brand-sage/50 to-slate-200 z-0"></div>

               {/* Step 1 */}
               <div className="relative z-10 text-center group">
                  <div className="w-24 h-24 bg-white border border-slate-200 rounded-2xl flex items-center justify-center mx-auto mb-8 shadow-sm group-hover:shadow-xl group-hover:border-brand-sage group-hover:-translate-y-2 transition-all duration-300">
                     <span className="text-4xl">📂</span>
                  </div>
                  <h3 className="text-xl font-bold mb-3">1. 흡수 (Input)</h3>
                  <p className="text-slate-500 text-sm leading-relaxed px-4">
                     기존에 썼던 블로그 글, 노션 메모, PDF 자료를 그대로 업로드하세요. <br/>"이런 말투로 써줘"라고 설명할 필요가 없습니다.
                  </p>
               </div>

               {/* Step 2 */}
               <div className="relative z-10 text-center group">
                  <div className="w-24 h-24 bg-white border border-slate-200 rounded-2xl flex items-center justify-center mx-auto mb-8 shadow-sm group-hover:shadow-xl group-hover:border-brand-sage group-hover:-translate-y-2 transition-all duration-300">
                     <span className="text-4xl">🧬</span>
                  </div>
                  <h3 className="text-xl font-bold mb-3">2. 분석 (Analysis)</h3>
                  <p className="text-slate-500 text-sm leading-relaxed px-4">
                     SEO-i가 30초 만에 당신의 어휘, 문장 호흡, 감정선을 분석하여 <br/><strong>고유한 스타일 DNA</strong>를 추출합니다.
                  </p>
               </div>

               {/* Step 3 */}
               <div className="relative z-10 text-center group">
                  <div className="w-24 h-24 bg-white border border-slate-200 rounded-2xl flex items-center justify-center mx-auto mb-8 shadow-sm group-hover:shadow-xl group-hover:border-brand-sage group-hover:-translate-y-2 transition-all duration-300">
                     <span className="text-4xl">✨</span>
                  </div>
                  <h3 className="text-xl font-bold mb-3">3. 복제 (Generation)</h3>
                  <p className="text-slate-500 text-sm leading-relaxed px-4">
                     주제만 던져주세요. 블로그, 인스타, 유튜브 등 <br/>어떤 포맷이든 <strong>당신의 말투로</strong> 즉시 생성합니다.
                  </p>
               </div>
            </div>
         </div>
      </section>

      {/* 5. Use Cases */}
      <section className="py-24 bg-brand-light/50">
         <div className="max-w-7xl mx-auto px-6">
            <div className="grid md:grid-cols-2 gap-12 items-center">
               <div>
                  <h2 className="text-3xl md:text-5xl font-extrabold text-brand-black mb-6">
                     누구에게 필요한가요?
                  </h2>
                  <p className="text-slate-600 text-lg mb-8 leading-relaxed">
                     SEO-i는 단순한 툴이 아닙니다.<br/>
                     자신의 생각을 글로 표현해야 하는 모든 사람을 위한<br/>
                     <strong>디지털 파트너</strong>입니다.
                  </p>
                  <div className="space-y-4">
                     <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex gap-4 items-start">
                        <div className="w-10 h-10 bg-blue-50 text-blue-600 rounded-lg flex items-center justify-center shrink-0 font-bold">L</div>
                        <div>
                           <h4 className="font-bold text-brand-black">창업가 & 리더 (Founder)</h4>
                           <p className="text-sm text-slate-500 mt-1">바쁜 일정 속에서도 링크드인 리더십 포스팅을 꾸준히 유지하세요.</p>
                        </div>
                     </div>
                     <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex gap-4 items-start">
                        <div className="w-10 h-10 bg-purple-50 text-purple-600 rounded-lg flex items-center justify-center shrink-0 font-bold">M</div>
                        <div>
                           <h4 className="font-bold text-brand-black">마케터 (Marketer)</h4>
                           <p className="text-sm text-slate-500 mt-1">브랜드 톤앤매너를 완벽하게 유지하며 블로그 콘텐츠를 대량 생산하세요.</p>
                        </div>
                     </div>
                     <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex gap-4 items-start">
                        <div className="w-10 h-10 bg-red-50 text-red-600 rounded-lg flex items-center justify-center shrink-0 font-bold">C</div>
                        <div>
                           <h4 className="font-bold text-brand-black">크리에이터 (YouTuber)</h4>
                           <p className="text-sm text-slate-500 mt-1">나의 말버릇이 살아있는 대본 작성으로 촬영 시간을 절반으로 줄이세요.</p>
                        </div>
                     </div>
                  </div>
               </div>
               
               {/* Right Side Visual */}
               <div className="h-full min-h-[400px] bg-brand-black rounded-2xl p-8 text-white relative overflow-hidden flex flex-col justify-center">
                  <div className="absolute top-0 right-0 w-64 h-64 bg-brand-sage opacity-20 blur-[80px]"></div>
                  <div className="absolute bottom-0 left-0 w-64 h-64 bg-brand-red opacity-20 blur-[80px]"></div>
                  
                  <blockquote className="relative z-10 text-2xl md:text-3xl font-bold leading-relaxed mb-6">
                     "글쓰기에 들어가는 에너지를 90% 줄였습니다. 이제 저는 아이디어만 고민합니다. 나머지는 제 분신인 SEO-i가 알아서 하니까요."
                  </blockquote>
                  <div className="relative z-10 flex items-center gap-4">
                     <div className="w-12 h-12 rounded-full bg-slate-700"></div>
                     <div>
                        <div className="font-bold">Early User</div>
                        <div className="text-sm text-slate-400">Content Creator</div>
                     </div>
                  </div>
               </div>
            </div>
         </div>
      </section>

      {/* 6. Simple Pricing */}
      <section className="py-24 bg-white text-center px-6">
         <h2 className="text-3xl md:text-5xl font-extrabold text-brand-black mb-6">
            망설일 이유가 없습니다
         </h2>
         <p className="text-slate-600 mb-12 text-lg">
            14일 동안 Pro 기능을 제한 없이 사용해보세요.
         </p>
         
         <div className="max-w-md mx-auto bg-white border-2 border-brand-black rounded-3xl p-8 shadow-2xl relative">
            <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-brand-black text-white px-4 py-1 rounded-full text-sm font-bold">FREE TRIAL</div>
            <h3 className="text-4xl font-extrabold mb-2">14일 무료</h3>
            <p className="text-slate-500 text-sm mb-8">체험 기간 종료 후, 월 39,000원</p>
            
            <ul className="text-left space-y-4 mb-8 max-w-xs mx-auto text-sm font-medium text-slate-700">
               <li className="flex gap-2">✓ <b>스타일 DNA 분석</b> 무제한</li>
               <li className="flex gap-2">✓ <b>3개</b>의 디지털 트윈(페르소나)</li>
               <li className="flex gap-2">✓ <b>모든 콘텐츠 포맷</b> 지원</li>
               <li className="flex gap-2">✓ <b>지식 베이스(PDF, URL)</b> 연동</li>
            </ul>

            <Link 
               to="/login"
               className="block w-full py-4 bg-brand-black text-white font-bold rounded-xl hover:bg-slate-800 transition-all hover:scale-[1.02]"
            >
               카드 등록 없이 시작하기
            </Link>
            <p className="mt-4 text-xs text-slate-400">언제든지 취소할 수 있습니다.</p>
         </div>
      </section>

      {/* 7. FAQ */}
      <section className="py-24 bg-slate-50 border-t border-slate-200">
         <div className="max-w-3xl mx-auto px-6">
            <h2 className="text-2xl md:text-3xl font-extrabold text-brand-black mb-12 text-center">자주 묻는 질문</h2>
            <div className="space-y-6">
               <div className="bg-white p-6 rounded-xl border border-slate-200">
                  <h3 className="font-bold text-lg mb-2 text-brand-black">Q. 제 문체가 유출될 걱정은 없나요?</h3>
                  <p className="text-slate-600 text-sm leading-relaxed">
                     네, 걱정하지 마세요. SEO-i는 분석된 스타일 데이터를 <strong>개인화된 프로필</strong>로만 저장하며, 이는 오직 회원님의 계정에서만 접근 및 사용이 가능합니다. 다른 사용자의 모델 학습에 활용되지 않습니다.
                  </p>
               </div>
               <div className="bg-white p-6 rounded-xl border border-slate-200">
                  <h3 className="font-bold text-lg mb-2 text-brand-black">Q. 무료 체험이 끝나면 자동 결제되나요?</h3>
                  <p className="text-slate-600 text-sm leading-relaxed">
                     아니요. 무료 체험 기간에는 결제 정보를 받지 않습니다. 체험 종료 후 계속 사용을 원하실 때만 결제를 진행하시면 됩니다.
                  </p>
               </div>
               <div className="bg-white p-6 rounded-xl border border-slate-200">
                  <h3 className="font-bold text-lg mb-2 text-brand-black">Q. 기존에 쓴 글이 없어도 사용할 수 있나요?</h3>
                  <p className="text-slate-600 text-sm leading-relaxed">
                     네, 가능합니다. 하지만 SEO-i의 핵심인 '스타일 복제' 기능을 100% 활용하려면 최소 1~3개의 샘플 글을 입력해주시는 것을 권장합니다.
                  </p>
               </div>
            </div>
         </div>
      </section>

      {/* 8. Final CTA */}
      <section className="py-32 bg-brand-black text-white text-center px-6 relative overflow-hidden">
         <div className="absolute top-0 left-0 w-full h-full bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-10"></div>
         <div className="relative z-10">
            <h2 className="text-4xl md:text-6xl font-extrabold mb-8 leading-tight">
               더 이상 백지 앞에서<br/>
               고민하지 마세요.
            </h2>
            <p className="text-xl text-slate-400 mb-12 max-w-2xl mx-auto">
               당신의 AI 파트너가 글쓰기를 완료하고 기다리고 있습니다.
            </p>
            <Link 
               to="/login"
               className="inline-block px-10 py-5 bg-white text-brand-black text-xl font-bold rounded-full hover:bg-brand-sage hover:text-white transition-all shadow-2xl hover:scale-105"
            >
               지금 무료로 내 스타일 분석하기
            </Link>
         </div>
      </section>

      {/* Footer */}
      <footer className="bg-slate-50 border-t border-slate-200 pt-16 pb-12 px-6">
         <div className="max-w-7xl mx-auto">
            <div className="grid md:grid-cols-4 gap-12 mb-12">
               <div className="col-span-1 md:col-span-2">
                  <div className="flex items-center gap-2 mb-4">
                     <span className="text-2xl font-extrabold text-brand-black tracking-tight">SEO-i</span>
                  </div>
                  <p className="text-slate-500 text-sm leading-relaxed max-w-sm mb-6">
                     당신의 문체(Style DNA)를 학습하여 가장 '나'다운 글을 쓰는 AI 파트너.<br/>
                     글쓰기의 본질에만 집중하세요.
                  </p>
               </div>
               
               <div>
                  <h4 className="font-bold text-brand-black mb-4">Product</h4>
                  <ul className="space-y-2 text-sm text-slate-600">
                     <li><Link to="/features" className="hover:text-brand-sage transition-colors">기능 소개</Link></li>
                     <li><Link to="/pricing" className="hover:text-brand-sage transition-colors">요금제</Link></li>
                     <li><Link to="/blog" className="hover:text-brand-sage transition-colors">블로그</Link></li>
                     <li><Link to="/login" className="hover:text-brand-sage transition-colors">로그인 / 가입</Link></li>
                  </ul>
               </div>

               <div>
                  <h4 className="font-bold text-brand-black mb-4">Legal & Policy</h4>
                  <ul className="space-y-2 text-sm text-slate-600">
                     <li><Link to="/terms" className="hover:text-brand-sage transition-colors">이용약관</Link></li>
                     <li><Link to="/privacy" className="hover:text-brand-sage transition-colors">개인정보처리방침</Link></li>
                  </ul>
               </div>
            </div>
            
            <div className="border-t border-slate-200 pt-8 text-xs text-slate-400">
               <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
                  <div className="space-y-1">
                     <p><strong className="font-bold text-slate-500">휴머너드</strong> | 대표: 박세웅 | 사업자등록번호: 786-19-01842</p>
                     <p>주소: 서울특별시 강남구 삼성로85길 28 우전빌딩 지하 1층</p>
                     <p>통신판매업신고: 2022-서울강남-05346 | 이메일: seo@humanerd.kr</p>
                  </div>
                  <p>&copy; {new Date().getFullYear()} Humanerd. All rights reserved.</p>
               </div>
            </div>
         </div>
      </footer>
    </div>
  );
};
