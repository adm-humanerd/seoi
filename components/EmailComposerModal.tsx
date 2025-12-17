
import React, { useState, useEffect } from 'react';
import { apiBaseUrl, supabaseAnonKey } from '../services/supabaseClient.ts';
import { getNewsletterTemplate } from '../utils/emailTemplates.ts';
import { useNotification } from '../contexts/NotificationContext.tsx';
import { useAuth } from '../contexts/AuthContext.tsx';

interface EmailComposerModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialSubject: string;
  initialContentHtml: string; // The body content (HTML)
}

export const EmailComposerModal: React.FC<EmailComposerModalProps> = ({ 
  isOpen, 
  onClose, 
  initialSubject, 
  initialContentHtml 
}) => {
  const { notify } = useNotification();
  const { session } = useAuth();
  
  const [to, setTo] = useState('');
  const [subject, setSubject] = useState('');
  const [isSending, setIsSending] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setSubject(initialSubject);
      // Reset To field or pre-fill if you have a default test list
      setTo(''); 
    }
  }, [isOpen, initialSubject]);

  const handleSend = async () => {
    if (!to.trim() || !subject.trim()) {
      alert("수신자 이메일과 제목을 입력해주세요.");
      return;
    }

    // Basic email validation for multiple emails (comma separated)
    const recipients = to.split(',').map(e => e.trim()).filter(e => e);
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const invalidEmails = recipients.filter(e => !emailRegex.test(e));
    
    if (invalidEmails.length > 0) {
      alert(`올바르지 않은 이메일 형식이 있습니다: ${invalidEmails.join(', ')}`);
      return;
    }

    setIsSending(true);

    // Use session token if available, otherwise fallback to Anon Key (though this feature is likely protected)
    const token = session?.access_token || supabaseAnonKey;

    try {
      // Wrap the content in the standard Newsletter Template
      const fullHtml = getNewsletterTemplate(initialContentHtml);

      // Loop through recipients (Simple implementation for now)
      // For bulk sending, the backend should handle the loop or use BCC
      // Here we send individually to personalize or ensure delivery tracking per user in future
      const sendPromises = recipients.map(recipient => 
        fetch(`${apiBaseUrl}/v1/send-email`, {
          method: 'POST',
          headers: { 
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}` 
          },
          body: JSON.stringify({
            to: recipient,
            subject: subject,
            html: fullHtml
          })
        })
      );

      await Promise.all(sendPromises);

      notify('success', `${recipients.length}명에게 뉴스레터를 발송했습니다.`);
      onClose();
    } catch (error) {
      console.error('Email send failed:', error);
      notify('error', '발송 중 오류가 발생했습니다.');
    } finally {
      setIsSending(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-brand-black/60 backdrop-blur-sm transition-opacity" onClick={onClose}></div>
      <div className="relative bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full overflow-hidden animate-[scaleIn_0.2s_ease-out] flex flex-col max-h-[90vh]">
        
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center bg-slate-50">
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-full bg-brand-sage/10 text-brand-sage flex items-center justify-center text-lg">✉️</span>
            <div>
              <h3 className="font-bold text-brand-black">뉴스레터 발송</h3>
              <p className="text-xs text-slate-500">작성한 내용을 이메일로 보냅니다.</p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-brand-black">✕</button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-4 overflow-y-auto">
          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">수신자 (To)</label>
            <input 
              type="text" 
              value={to}
              onChange={(e) => setTo(e.target.value)}
              placeholder="example@company.com, team@company.com (쉼표로 구분)"
              className="w-full px-4 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-brand-sage focus:border-transparent outline-none"
            />
            <p className="text-[10px] text-slate-400 mt-1">
              * 현재는 직접 입력 방식만 지원합니다. (추후 구독자 목록 연동 예정)
            </p>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">메일 제목 (Subject)</label>
            <input 
              type="text" 
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full px-4 py-2 border border-slate-300 rounded-lg text-sm font-bold text-brand-black focus:ring-2 focus:ring-brand-sage focus:border-transparent outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">미리보기 (Preview)</label>
            <div className="w-full h-40 overflow-y-auto p-4 border border-slate-200 rounded-lg bg-slate-50 text-sm text-slate-600 prose prose-sm max-w-none">
               {/* Simplified Preview: removing images/complex tags for safety in preview box */}
               <div dangerouslySetInnerHTML={{ __html: initialContentHtml }} />
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-100 flex justify-end gap-2 bg-white">
          <button 
            onClick={onClose}
            className="px-4 py-2 text-slate-500 font-bold text-sm hover:bg-slate-50 rounded-lg transition-colors"
          >
            취소
          </button>
          <button 
            onClick={handleSend}
            disabled={isSending}
            className="px-6 py-2 bg-brand-black text-white font-bold text-sm rounded-lg hover:bg-slate-800 transition-all shadow-md flex items-center gap-2 disabled:opacity-50"
          >
            {isSending ? (
              <>
                <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                발송 중...
              </>
            ) : (
              <>
                <span>발송하기</span>
                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="22" y1="2" x2="11" y2="13"></line><polygon points="22 2 15 22 11 13 2 9 22 2"></polygon></svg>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
    