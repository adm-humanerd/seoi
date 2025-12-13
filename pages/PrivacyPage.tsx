import React, { useEffect } from 'react';
import { PublicNavbar } from '../components/PublicNavbar.tsx';

export const PrivacyPage: React.FC = () => {

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className="min-h-screen bg-white text-brand-black">
      <PublicNavbar />
      
      <main>
        <div className="max-w-4xl mx-auto px-6 py-12 md:py-20">
          <h1 className="text-3xl md:text-4xl font-extrabold mb-8">개인정보 처리방침 (Privacy Policy)</h1>
          <p className="text-slate-500 mb-12 text-sm">최종 수정일: 2024년 3월 15일</p>

          <div className="prose prose-slate max-w-none prose-headings:font-bold prose-headings:text-brand-black prose-p:text-slate-600 prose-a:text-brand-sage">
            
            <section className="mb-10">
              <p>
                SEO-i(이하 "회사")는 정보통신망 이용촉진 및 정보보호 등에 관한 법률, 개인정보 보호법 등 관련 법령을 준수하며, 회원의 개인정보를 보호하고 이와 관련한 고충을 신속하고 원활하게 처리할 수 있도록 다음과 같이 개인정보 처리방침을 수립·공개합니다.
              </p>
            </section>

            <section className="mb-10">
              <h3>1. 수집하는 개인정보의 항목 및 수집 방법</h3>
              <p>회사는 서비스 제공을 위해 최소한의 개인정보를 수집합니다.</p>
              <ul className="list-disc pl-5 space-y-2 text-sm mt-2">
                <li><strong>가입 시(필수):</strong> 이메일 주소, 비밀번호(암호화 저장)</li>
                <li><strong>서비스 이용 시(자동 수집):</strong> IP 주소, 쿠키(Cookie), 접속 로그, 기기 정보, 브라우저 정보</li>
                <li><strong>유료 결제 시:</strong> 결제 기록 (구체적인 카드 정보는 결제 대행사 Paddle이 처리하며 회사는 이를 저장하지 않습니다.)</li>
                <li><strong>콘텐츠 생성 시:</strong> 사용자가 입력한 스타일 소스(텍스트, 파일), 생성된 콘텐츠 데이터</li>
              </ul>
            </section>

            <section className="mb-10">
              <h3>2. 개인정보의 수집 및 이용 목적</h3>
              <p>수집한 개인정보는 다음의 목적을 위해서만 이용됩니다.</p>
              <ul className="list-disc pl-5 space-y-2 text-sm mt-2">
                <li><strong>회원 관리:</strong> 본인 확인, 개인 식별, 불량 회원의 부정 이용 방지, 가입 의사 확인</li>
                <li><strong>서비스 제공:</strong> AI 콘텐츠 생성, 디지털 트윈 프로필 분석 및 저장</li>
                <li><strong>서비스 개선:</strong> 신규 서비스 개발, 기능 개선, AI 모델 고도화(비식별 데이터 활용)</li>
                <li><strong>마케팅 및 광고:</strong> 뉴스레터 발송, 이벤트 정보 제공(동의한 회원에 한함)</li>
              </ul>
            </section>

            <section className="mb-10">
              <h3>3. 개인정보의 보유 및 이용 기간</h3>
              <p>
                회사는 원칙적으로 개인정보 수집 및 이용 목적이 달성된 후에는 해당 정보를 지체 없이 파기합니다. 단, 관계 법령의 규정에 의하여 보존할 필요가 있는 경우 일정 기간 동안 정보를 보관합니다.
              </p>
              <ul className="list-disc pl-5 space-y-2 text-sm mt-2">
                <li>계약 또는 청약철회 등에 관한 기록: 5년</li>
                <li>대금결제 및 재화 등의 공급에 관한 기록: 5년</li>
                <li>소비자의 불만 또는 분쟁처리에 관한 기록: 3년</li>
                <li>로그인 기록: 3개월 (통신비밀보호법)</li>
              </ul>
            </section>

            <section className="mb-10">
              <h3>4. 개인정보의 제3자 제공 및 위탁</h3>
              <p>
                회사는 이용자의 동의 없이 개인정보를 외부에 제공하지 않습니다. 다만, 서비스 제공을 위해 다음과 같이 업무를 위탁하고 있습니다.
              </p>
              <ul className="list-disc pl-5 space-y-2 text-sm mt-2">
                <li><strong>Google Cloud Platform (GCP) & Firebase:</strong> 클라우드 서버 운영 및 데이터베이스 저장</li>
                <li><strong>Google Gemini API:</strong> AI 생성 기능을 위한 데이터 처리 (입력된 프롬프트는 AI 처리를 위해 전송되나, Google의 정책에 따라 모델 학습에 재사용되지 않도록 설정됩니다.)</li>
                <li><strong>Paddle:</strong> 글로벌 결제 처리 및 구독 관리</li>
              </ul>
            </section>

            <section className="mb-10">
              <h3>5. 이용자의 권리와 행사 방법</h3>
              <p>
                이용자는 언제든지 자신의 개인정보를 조회하거나 수정할 수 있으며, 회원 탈퇴(계정 삭제)를 요청할 수 있습니다.
              </p>
              <ul className="list-disc pl-5 space-y-2 text-sm mt-2">
                <li><strong>조회/수정:</strong> 서비스 내 '프로필 설정' 메뉴 이용</li>
                <li><strong>삭제 요청:</strong> 프로필 설정 내 '데이터 초기화' 또는 고객센터 문의</li>
                <li><strong>권리 행사:</strong> 서면, 이메일 등을 통하여 요청하실 수 있으며 회사는 이에 대해 지체 없이 조치하겠습니다.</li>
              </ul>
            </section>

            <section className="mb-10">
              <h3>6. 쿠키(Cookie)의 운용</h3>
              <p>
                회사는 이용자에게 개별적인 맞춤 서비스를 제공하기 위해 이용정보를 저장하고 수시로 불러오는 '쿠키(cookie)'를 사용합니다. 이용자는 브라우저 옵션 설정을 통해 쿠키 허용 여부를 선택할 수 있습니다.
              </p>
            </section>

            <section className="mb-10">
              <h3>7. 글로벌 규정 준수 (GDPR/CCPA)</h3>
              <p>
                회사는 EU의 일반 개인정보 보호법(GDPR) 및 캘리포니아 소비자 개인정보 보호법(CCPA) 등 글로벌 프라이버시 규정을 준수하기 위해 노력합니다. 해외 거주 이용자는 해당 지역 법령에 따른 권리를 보장받습니다.
              </p>
            </section>

            <div className="border-t border-slate-200 pt-8 mt-12">
              <h4 className="font-bold mb-2">개인정보 보호책임자</h4>
              <p className="text-sm text-slate-600">
                책임자: Privacy Team<br/>
                연락처: contact@seo-i.com<br/>
                <br/>
                기타 개인정보 침해에 대한 신고나 상담이 필요한 경우 아래 기관에 문의하시기 바랍니다.<br/>
                1. 개인정보분쟁조정위원회 (www.kopico.go.kr)<br/>
                2. 대검찰청 사이버수사과 (www.spo.go.kr)<br/>
                3. 경찰청 사이버수사국 (ecrm.cyber.go.kr)
              </p>
            </div>

          </div>
        </div>
      </main>
    </div>
  );
};