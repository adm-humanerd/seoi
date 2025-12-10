
import React from 'react';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  helperText?: string;
  error?: boolean;
}

export const Input: React.FC<InputProps> = ({ 
  label, 
  helperText, 
  error, 
  className = '', 
  ...props 
}) => {
  return (
    <div className="w-full">
      {label && (
        <label className="block text-xs font-bold text-slate-500 uppercase mb-2">
          {label}
        </label>
      )}
      <input
        className={`w-full px-4 py-3 bg-white border rounded-xl text-sm transition-all outline-none focus:ring-2 focus:ring-brand-sage focus:border-transparent ${
          error 
            ? 'border-red-300 focus:ring-red-200 text-red-900 placeholder:text-red-300' 
            : 'border-slate-200 text-brand-black placeholder:text-slate-300'
        } ${className}`}
        {...props}
      />
      {helperText && (
        <p className={`mt-1.5 text-xs ${error ? 'text-red-500' : 'text-slate-400'}`}>
          {helperText}
        </p>
      )}
    </div>
  );
};
