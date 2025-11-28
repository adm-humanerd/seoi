import React, { useEffect } from 'react';
import { PublicNavbar } from '../components/PublicNavbar.tsx';

export const TermsPage: React.FC = () => {
  
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className="min-h-screen bg-white text-brand-black">
      <PublicNavbar />
      
      <main>
        <div className="max-w-4xl mx-auto px-6 py-12 md:py-20">
          <h1 className="text-3xl md:text-4xl font-extrabold mb-8">이용약관 (Terms of Service)</h1>
          <p className="text-slate-500 mb-12 text-sm">최종 수정일: 2024년 3월 15일</p>

          <div className="prose prose-slate max-w-none prose-headings:font-bold prose-headings:text-brand-black prose-p:text-slate-600 prose-a:text-brand-sage">
            
            <section className="mb-10">
              <h3>제1조 (목적)</h3>
              <p>
                본 약관은 SEO-i(이하 "회사")가 제공하는 인공지능 기반 콘텐츠 생성 서비스 및 관련 제반 서비스(이하 "서비스")의 이용과 관련하여 회사와 회원 간의 권리, 의무 및 책임사항, 기타 필요한 사항을 규정함을 목적으로 합니다.
              </p>
            </section>

            <section className="mb-10">
              <h3>제2조 (용어의 정의)</h3>
              <ol className="list-decimal pl-5 space-y-2 text-sm">
                <li>"서비스"란 단말기(PC, 휴대형단말기 등 각종 유무선 장치를 포함)에 상관없이 회원이 이용할 수 있는 SEO-i 및 관련 제반 서비스를 의미합니다.</li>
                <li>"회원"이란 본 약관에 따라 회사와 이용계약을 체결하고 회사가 제공하는 서비스를 이용하는 고객을 말합니다.</li>
                <li>"디지털 트윈 프로필"이란 회원의 문체, 어조 등을 AI가 분석하여 생성한 데이터 모델을 의미합니다.</li>
                <li>"콘텐츠"란 회원이 서비스를 통해 생성한 텍스트, 이미지, 영상 스크립트 등의 결과물을 의미합니다.</li>
              </ol>
            </section>

            <section className="mb-10">
              <h3>제3조 (계정 및 보안)</h3>
              <p>
                회원은 서비스 이용을 위해 이메일 주소 등을 포함한 정확한 정보를 제공하여 계정을 생성해야 합니다. 계정의 보안 유지 책임은 회원에게 있으며, 회원의 부주의로 인한 계정 도용 및 정보 유출에 대해 회사는 책임을 지지 않습니다.
              </p>
            </section>

            <section className="mb-10">
              <h3>제4조 (서비스의 이용 및 제한)</h3>
              <p>
                회원은 본 서비스를 합법적인 목적으로만 사용해야 합니다. 다음 각 호의 행위는 금지됩니다.
              </p>
              <ul className="list-disc pl-5 space-y-2 text-sm mt-2">
                <li>타인의 명의를 도용하거나 허위 사실을 기재하는 행위</li>
                <li>회사의 지식재산권 또는 제3자의 권리를 침해하는 행위</li>
                <li>악성 코드, 바이러스 등을 유포하거나 시스템에 무단 접근하는 행위</li>
                <li>법령에 위반되거나 공서양속에 반하는 콘텐츠를 생성하는 행위</li>
                <li>서비스를 이용하여 타인에게 혐오감을 주거나 폭력적인 내용을 생성하는 행위</li>
              </ul>
            </section>

            <section className="mb-10">
              <h3>제5조 (지식재산권 및 콘텐츠의 소유권)</h3>
              <p>
                <strong>1. 서비스의 소유권:</strong> 서비스의 UI/UX, 소프트웨어, 알고리즘, 상표 등에 대한 저작권 및 지식재산권은 회사에 귀속됩니다.
              </p>
              <p className="mt-4">
                <strong>2. 회원의 콘텐츠:</strong> 회원이 서비스를 이용하여 생성한 콘텐츠(결과물)의 저작권은 회원에게 귀속됩니다. 단, 회원은 해당 콘텐츠가 제3자의 권리를 침해하지 않음을 보증해야 합니다.
              </p>
              <p className="mt-4">
                <strong>3. 라이선스:</strong> 회사는 서비스의 운영, 개선, 홍보 및 새로운 AI 모델 학습을 위해 회원이 생성한 콘텐츠를 비독점적이고 무상으로 사용할 수 있는 권리를 가집니다(단, 개인정보 및 민감정보 제외).
              </p>
            </section>

            <section className="mb-10">
              <h3>제6조 (구독 및 결제)</h3>
              <p>
                본 서비스는 무료(Free) 및 유료(Pro, Team) 플랜을 제공합니다. 유료 서비스 결제는 글로벌 결제 대행사(Paddle 등)를 통해 이루어지며, 결제, 환불, 취소에 관한 사항은 해당 대행사의 약관 및 정책을 따릅니다.
              </p>
            </section>

            <section className="mb-10">
              <h3>제7조 (책임의 한계 및 면책)</h3>
              <p>
                본 서비스는 인공지능(AI) 기술을 기반으로 제공됩니다. 회사는 다음 사항에 대해 보증하지 않으며 책임을 지지 않습니다.
              </p>
              <ul className="list-disc pl-5 space-y-2 text-sm mt-2">
                <li>생성된 콘텐츠의 정확성, 완전성, 신뢰성, 적법성</li>
                <li>서비스가 회원의 특정 목적에 완벽하게 부합한다는 점</li>
                <li>천재지변, 디도스(DDoS) 공격, IDC 장애 등 불가항력으로 인한 서비스 중단</li>
              </ul>
            </section>

            <section className="mb-10">
              <h3>제8조 (준거법 및 재판관할)</h3>
              <p>
                본 약관은 대한민국 법률에 따라 규율되고 해석됩니다. 서비스 이용과 관련하여 회사와 회원 간에 발생한 분쟁에 대해서는 서울중앙지방법원을 제1심 관할법원으로 합니다. 단, 회원이 대한민국 외의 지역에 거주하는 경우 국제사법 또는 해당 국가의 법률에 따를 수 있습니다.
              </p>
            </section>

            <div className="border-t border-slate-200 pt-8 mt-12">
              <h4 className="font-bold mb-2">문의하기</h4>
              <p className="text-sm">
                이용약관과 관련하여 문의사항이 있으신 경우 아래 연락처로 문의해 주시기 바랍니다.<br/>
                이메일: support@seo-i.app
              </p>
            </div>

          </div>
        </div>
      </main>
    </div>
  );
};