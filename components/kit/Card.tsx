
import React from 'react';

interface CardProps {
  children: React.ReactNode;
  className?: string;
  hoverEffect?: boolean;
  onClick?: () => void;
}

export const Card: React.FC<CardProps> = ({ 
  children, 
  className = '', 
  hoverEffect = false,
  onClick
}) => {
  return (
    <div 
      onClick={onClick}
      className={`
        bg-white rounded-2xl border border-slate-200 p-6 shadow-sm
        ${hoverEffect ? 'hover:shadow-xl hover:-translate-y-1 hover:border-slate-300 cursor-pointer transition-all duration-300' : ''}
        ${className}
      `}
    >
      {children}
    </div>
  );
};
