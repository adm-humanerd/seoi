
import React from 'react';

interface BadgeProps {
  children: React.ReactNode;
  variant?: 'neutral' | 'brand' | 'success' | 'warning' | 'danger' | 'info';
  size?: 'sm' | 'md';
  className?: string;
}

export const Badge: React.FC<BadgeProps> = ({ 
  children, 
  variant = 'neutral', 
  size = 'md',
  className = '' 
}) => {
  
  const variants = {
    neutral: "bg-slate-100 text-slate-500 border-slate-200",
    brand: "bg-brand-sage/10 text-brand-sage border-brand-sage/20",
    success: "bg-green-50 text-green-700 border-green-200",
    warning: "bg-yellow-50 text-yellow-700 border-yellow-200",
    danger: "bg-red-50 text-red-600 border-red-200",
    info: "bg-blue-50 text-blue-600 border-blue-200"
  };

  const sizes = {
    sm: "text-[9px] px-1.5 py-0.5",
    md: "text-xs px-2.5 py-1"
  };

  return (
    <span className={`
      inline-flex items-center justify-center font-bold rounded-full border uppercase tracking-wide
      ${variants[variant]} 
      ${sizes[size]} 
      ${className}
    `}>
      {children}
    </span>
  );
};
