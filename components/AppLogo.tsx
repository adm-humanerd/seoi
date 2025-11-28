import React from 'react';

interface AppLogoProps {
  className?: string;
  variant?: 'full' | 'icon';
  inverse?: boolean;
}

export const AppLogo: React.FC<AppLogoProps> = ({ className = "h-8", variant = 'full', inverse = false }) => {
  // 로고 이미지를 사용자가 제공한 URL로 변경합니다.
  
  if (variant === 'icon') {
    return (
      <img 
        src="https://i.postimg.cc/9QdbJckX/baegyeongjegeo-seoi-logo.png" 
        alt="SEO-i Symbol" 
        className={className}
        width="32"
        height="32"
        onError={(e) => {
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
      src="https://i.postimg.cc/y8ZtBqrf/seoi_logo_no_bg.png" 
      alt="SEO-i Logo" 
      className={className}
      width="128"
      height="32"
      onError={(e) => {
        e.currentTarget.style.display = 'none';
        const span = document.createElement('span');
        span.innerText = 'SEO-i';
        span.className = 'text-xl font-bold text-brand-black tracking-tight';
        e.currentTarget.parentNode?.appendChild(span);
      }}
    />
  );
};