import React from 'react';

interface AppLogoProps {
  className?: string;
  variant?: 'full' | 'icon';
  inverse?: boolean;
}

export const AppLogo: React.FC<AppLogoProps> = ({ className = "h-8", variant = 'full', inverse = false }) => {
  // 로고를 AI로 생성/수정하지 않고 원본 파일을 그대로 사용합니다.
  // /public 폴더에 logo.svg (전체 로고)와 logo-icon.svg (심볼 아이콘) 파일이 있어야 합니다.
  
  if (variant === 'icon') {
    return (
      <img 
        src="/logo-icon.svg" 
        alt="SEO-i Symbol" 
        className={className}
        onError={(e) => {
          // 파일이 없을 경우를 대비한 최소한의 폴백 (텍스트)
          e.currentTarget.style.display = 'none';
          const span = document.createElement('span');
          span.innerText = 'S';
          span.className = 'text-xl font-bold text-brand-sage';
          e.currentTarget.parentNode?.appendChild(span);
        }}
      />
    );
  }

  return (
    <img 
      src="/logo.svg" 
      alt="SEO-i Logo" 
      className={className}
      onError={(e) => {
        // 파일이 없을 경우를 대비한 최소한의 폴백 (텍스트)
        e.currentTarget.style.display = 'none';
        const span = document.createElement('span');
        span.innerText = 'SEO-i';
        span.className = 'text-xl font-bold text-brand-black tracking-tight';
        e.currentTarget.parentNode?.appendChild(span);
      }}
    />
  );
};