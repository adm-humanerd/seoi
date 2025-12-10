
import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSubscription } from '../contexts/SubscriptionContext.tsx';
import { Button } from '../components/kit/Button.tsx';
import { Input } from '../components/kit/Input.tsx';
import { Card } from '../components/kit/Card.tsx';
import { Badge } from '../components/kit/Badge.tsx';

export const DesignKitPage: React.FC = () => {
  const { subscription } = useSubscription();
  const navigate = useNavigate();

  useEffect(() => {
    // Only Admin or Pro users can view the kit (or remove restrict if open for all)
    if (!['ADMIN', 'BUSINESS', 'PRO'].includes(subscription.tier)) {
      navigate('/app');
    }
  }, [subscription.tier, navigate]);

  return (
    <div className="h-full overflow-y-auto bg-slate-50 p-8">
      <div className="max-w-5xl mx-auto space-y-12">
        
        {/* Header */}
        <div>
          <h1 className="text-3xl font-extrabold text-brand-black mb-2">🎨 SEO-i Design Kit</h1>
          <p className="text-slate-500">
            앱 전체에서 사용되는 표준 UI 컴포넌트 모음입니다. 유지 보수 효율을 위해 이 컴포넌트들을 재사용하세요.
          </p>
        </div>

        {/* 1. Buttons */}
        <section>
          <h2 className="text-xl font-bold text-brand-black mb-6 border-b border-slate-200 pb-2">Buttons</h2>
          <div className="space-y-6">
            
            <div className="flex flex-wrap items-center gap-4">
              <Button variant="primary">Primary Action</Button>
              <Button variant="secondary">Secondary</Button>
              <Button variant="outline">Outline</Button>
              <Button variant="ghost">Ghost Button</Button>
              <Button variant="danger">Danger Zone</Button>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <Button size="lg">Large Button</Button>
              <Button size="md">Medium Button</Button>
              <Button size="sm">Small</Button>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <Button isLoading>Loading...</Button>
              <Button disabled>Disabled</Button>
              <Button icon={<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M5 12h14"/><path d="M12 5l7 7-7 7"/></svg>}>
                With Icon
              </Button>
            </div>

          </div>
        </section>

        {/* 2. Inputs */}
        <section>
          <h2 className="text-xl font-bold text-brand-black mb-6 border-b border-slate-200 pb-2">Inputs</h2>
          <div className="grid md:grid-cols-2 gap-6 max-w-2xl">
            <Input label="이메일" placeholder="name@example.com" />
            <Input label="비밀번호" type="password" placeholder="••••••••" />
            <Input label="에러 상태" placeholder="잘못된 입력" error helperText="올바른 형식이 아닙니다." />
            <Input label="비활성화" placeholder="수정 불가" disabled />
          </div>
        </section>

        {/* 3. Badges */}
        <section>
          <h2 className="text-xl font-bold text-brand-black mb-6 border-b border-slate-200 pb-2">Badges</h2>
          <div className="flex flex-wrap gap-4">
            <Badge variant="neutral">NEUTRAL</Badge>
            <Badge variant="brand">BRAND</Badge>
            <Badge variant="success">SUCCESS</Badge>
            <Badge variant="warning">WARNING</Badge>
            <Badge variant="danger">DANGER</Badge>
            <Badge variant="info">INFO</Badge>
          </div>
        </section>

        {/* 4. Cards */}
        <section>
          <h2 className="text-xl font-bold text-brand-black mb-6 border-b border-slate-200 pb-2">Cards</h2>
          <div className="grid md:grid-cols-2 gap-6">
            <Card>
              <h3 className="font-bold text-lg mb-2">기본 카드</h3>
              <p className="text-slate-500 text-sm">가장 기본적인 컨테이너입니다. 그림자와 라운드가 적용되어 있습니다.</p>
            </Card>
            
            <Card hoverEffect>
              <h3 className="font-bold text-lg mb-2">인터랙티브 카드</h3>
              <p className="text-slate-500 text-sm">마우스를 올리면 떠오르는 효과가 적용됩니다. 클릭 가능한 요소에 사용하세요.</p>
            </Card>
          </div>
        </section>

      </div>
    </div>
  );
};
