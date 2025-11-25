import React from 'react';

interface AppLogoProps {
  className?: string;
  variant?: 'full' | 'icon';
  inverse?: boolean;
}

export const AppLogo: React.FC<AppLogoProps> = ({ className = "h-8", variant = 'full', inverse = false }) => {
  const primaryColor = inverse ? '#FFFFFF' : '#313A41'; // Brand Black
  const sageColor = '#97A07C'; // Brand Sage
  const redColor = '#D13024'; // Brand Red

  if (variant === 'icon') {
    return (
      <svg className={className} viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg" aria-label="SEO-i Symbol">
        <rect width="100" height="100" rx="24" fill={primaryColor}/>
        <path d="M70 72C66.6667 74.6667 60 76 50 76C36 76 30 68 30 58H44C44 64 47 66 50 66C54 66 56 64 56 60C56 56 54 54 44 52C32 49 30 44 30 36C30 28 36 24 50 24C60 24 66 26 68 28L62 36C59 34 56 33 50 33C46 33 44 34 44 38C44 41 46 42 56 45C68 48 70 54 70 60C70 66 66 70 50 76" fill="white" stroke="white" strokeWidth="2"/>
        <circle cx="80" cy="20" r="12" fill={redColor}/>
      </svg>
    );
  }

  return (
    <svg className={className} viewBox="0 0 320 80" fill="none" xmlns="http://www.w3.org/2000/svg" aria-label="SEO-i Logo">
      {/* S */}
      <path d="M45 68C39.1667 72.6667 27.5 75 10 75C-14.5 75 -25 61 -25 43.5H-0.5C-0.5 54 4.75 57.5 10 57.5C17 57.5 20.5 54 20.5 47C20.5 40 17 36.5 -0.5 33C-21.5 27.75 -25 19 -25 5C-25 -9 -14.5 -16 10 -16C27.5 -16 38 -12.5 41.5 -9L31 5C25.75 1.5 20.5 -0.25 10 -0.25C3 -0.25 -0.5 1.5 -0.5 8.5C-0.5 13.75 3 15.5 20.5 20.75C41.5 26 45 36.5 45 47C45 57.5 38 64.5 10 75" fill={primaryColor} transform="translate(30, 0) scale(0.8)"/>
      
      {/* E */}
      <path d="M80 60H130V50H90V35H125V25H90V10H130V0H80V60Z" fill={primaryColor}/>
      <rect x="80" y="0" width="50" height="10" fill={sageColor}/>
      
      {/* O */}
      <path d="M145 30C145 12 156 0 175 0C194 0 205 12 205 30C205 48 194 60 175 60C156 60 145 48 145 30ZM195 30C195 18 189 10 175 10C161 10 155 18 155 30C155 42 161 50 175 50C189 50 195 42 195 30Z" fill={primaryColor}/>
      
      {/* - */}
      <rect x="215" y="25" width="20" height="10" fill={primaryColor}/>

      {/* i */}
      <rect x="245" y="20" width="12" height="40" fill={primaryColor}/>
      <rect x="245" y="0" width="12" height="12" fill={redColor}/>
    </svg>
  );
};
