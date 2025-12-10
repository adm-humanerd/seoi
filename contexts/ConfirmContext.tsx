
import React, { createContext, useContext, useState, useRef, useCallback } from 'react';

type ConfirmVariant = 'danger' | 'info' | 'success';

interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: ConfirmVariant;
}

interface ConfirmContextType {
  confirm: (options: ConfirmOptions) => Promise<boolean>;
}

const ConfirmContext = createContext<ConfirmContextType | undefined>(undefined);

export const ConfirmProvider = ({ children }: { children: React.ReactNode }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [options, setOptions] = useState<ConfirmOptions>({
    title: '',
    message: '',
    confirmLabel: '확인',
    cancelLabel: '취소',
    variant: 'info'
  });

  // Promise resolve 함수를 저장할 ref
  const resolveRef = useRef<(value: boolean) => void>(null);

  const confirm = useCallback((opts: ConfirmOptions) => {
    setOptions({
      confirmLabel: '확인',
      cancelLabel: '취소',
      variant: 'info',
      ...opts
    });
    setIsOpen(true);

    return new Promise<boolean>((resolve) => {
      // @ts-ignore
      resolveRef.current = resolve;
    });
  }, []);

  const handleConfirm = () => {
    setIsOpen(false);
    if (resolveRef.current) resolveRef.current(true);
  };

  const handleCancel = () => {
    setIsOpen(false);
    if (resolveRef.current) resolveRef.current(false);
  };

  // Variant Styles
  const getButtonColor = (variant: ConfirmVariant = 'info') => {
    switch (variant) {
      case 'danger': return 'bg-red-600 hover:bg-red-700 text-white shadow-red-200';
      case 'success': return 'bg-green-600 hover:bg-green-700 text-white shadow-green-200';
      default: return 'bg-brand-black hover:bg-slate-800 text-white shadow-slate-200';
    }
  };

  const getIcon = (variant: ConfirmVariant = 'info') => {
    switch (variant) {
      case 'danger': 
        return (
          <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center text-red-500 mb-4 mx-auto animate-[bounce_0.5s]">
             <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
          </div>
        );
      case 'success':
        return (
          <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center text-green-500 mb-4 mx-auto animate-[bounce_0.5s]">
             <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="20 6 9 17 4 12"/></svg>
          </div>
        );
      default:
        return (
          <div className="w-12 h-12 bg-slate-100 rounded-full flex items-center justify-center text-slate-500 mb-4 mx-auto">
             <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>
          </div>
        );
    }
  };

  return (
    <ConfirmContext.Provider value={{ confirm }}>
      {children}
      
      {isOpen && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
           {/* Backdrop */}
           <div 
             className="absolute inset-0 bg-brand-black/40 backdrop-blur-sm transition-opacity animate-[fadeIn_0.2s_ease-out]"
             onClick={handleCancel}
           ></div>
           
           {/* Modal */}
           <div className="relative bg-white rounded-2xl shadow-2xl border border-slate-100 p-6 max-w-sm w-full text-center transform transition-all animate-[scaleIn_0.2s_ease-out]">
              {getIcon(options.variant)}
              
              <h3 className="text-xl font-extrabold text-brand-black mb-2">{options.title}</h3>
              <p className="text-sm text-slate-500 mb-8 whitespace-pre-wrap leading-relaxed">
                {options.message}
              </p>
              
              <div className="flex gap-3">
                 <button 
                    onClick={handleCancel}
                    className="flex-1 py-3 bg-slate-100 hover:bg-slate-200 rounded-xl text-sm font-bold text-slate-600 transition-colors"
                 >
                    {options.cancelLabel}
                 </button>
                 <button 
                    onClick={handleConfirm}
                    className={`flex-1 py-3 rounded-xl text-sm font-bold transition-all shadow-lg ${getButtonColor(options.variant)}`}
                 >
                    {options.confirmLabel}
                 </button>
              </div>
           </div>
        </div>
      )}
    </ConfirmContext.Provider>
  );
};

export const useConfirm = () => {
  const context = useContext(ConfirmContext);
  if (context === undefined) {
    throw new Error('useConfirm must be used within a ConfirmProvider');
  }
  return context;
};
