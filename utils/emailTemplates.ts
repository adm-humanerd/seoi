
// Base Styles - Centralized here
export const EMAIL_STYLES = `
  body { font-family: 'Pretendard', 'Helvetica Neue', Arial, sans-serif; background-color: #F8F9FA; color: #333; margin: 0; padding: 0; line-height: 1.6; }
  .container { max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.05); border: 1px solid #eee; }
  .header { background-color: #1A1D21; padding: 32px 24px; text-align: center; }
  .header h1 { color: #ffffff; margin: 0; font-size: 20px; font-weight: 700; letter-spacing: -0.5px; }
  .logo { font-size: 24px; font-weight: 900; color: #97A07C; display: block; margin-bottom: 8px; text-decoration: none; }
  .content { padding: 40px 32px; }
  .greeting { font-size: 22px; font-weight: 800; color: #1a1a1a; margin-bottom: 24px; letter-spacing: -0.5px; line-height: 1.3; }
  .message { color: #4B5563; margin-bottom: 32px; font-size: 16px; line-height: 1.7; }
  .card { background-color: #F8FAFC; padding: 24px; border-radius: 16px; margin-bottom: 32px; border: 1px solid #E2E8F0; }
  .card-item { margin-bottom: 12px; display: flex; justify-content: space-between; align-items: center; }
  .card-item:last-child { margin-bottom: 0; }
  .label { font-size: 12px; color: #64748B; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; }
  .value { font-size: 15px; color: #0F172A; font-weight: 600; text-align: right; }
  .btn { display: block; width: 100%; background-color: #97A07C; color: #ffffff !important; padding: 18px 0; text-decoration: none; border-radius: 12px; font-weight: 800; font-size: 16px; text-align: center; transition: background-color 0.2s; box-shadow: 0 4px 6px -1px rgba(151, 160, 124, 0.2); }
  .btn:hover { background-color: #868f6d; transform: translateY(-1px); }
  .footer { padding: 24px; text-align: center; color: #9CA3AF; font-size: 12px; border-top: 1px solid #F3F4F6; background-color: #FAFAFA; }
  
  /* Markdown Content Styles */
  .markdown-body h1 { font-size: 24px; margin-top: 0; margin-bottom: 16px; color: #111; }
  .markdown-body h2 { font-size: 20px; margin-top: 24px; margin-bottom: 12px; color: #333; }
  .markdown-body p { margin-bottom: 16px; color: #444; }
  .markdown-body ul { padding-left: 20px; margin-bottom: 16px; }
  .markdown-body li { margin-bottom: 8px; color: #555; }
  .markdown-body blockquote { border-left: 4px solid #97A07C; padding-left: 16px; margin: 24px 0; font-style: italic; color: #666; background: #f9f9f9; padding: 12px 16px; border-radius: 0 8px 8px 0; }
  .markdown-body hr { border: 0; border-top: 1px solid #eee; margin: 32px 0; }
`;

// Generic Wrapper
const wrapEmail = (title: string, bodyContent: string, actionButton?: { text: string, url: string }) => {
  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <style>${EMAIL_STYLES}</style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <a href="https://seo-i.com" class="logo">SEO-i</a>
          <h1>${title}</h1>
        </div>
        <div class="content">
          ${bodyContent}
          ${actionButton ? `<a href="${actionButton.url}" class="btn" style="margin-top: 32px;">${actionButton.text}</a>` : ''}
        </div>
        <div class="footer">
          &copy; ${new Date().getFullYear()} SEO-i Content Studio. All rights reserved.<br/>
          이 메일은 회원이 요청한 작업에 의해 발송되었습니다.<br/>
          <a href="#" style="color: #9CA3AF; text-decoration: underline;">수신 거부</a>
        </div>
      </div>
    </body>
    </html>
  `;
};

// 1. Long Form Completion
export const getLongFormCompletionEmailTemplate = (topic: string, personaName: string, link: string) => {
  const content = `
    <div class="greeting">작가님, 초안 작성을 마쳤습니다. ✍️</div>
    <p class="message">
      안녕하세요. 작가님의 페르소나 <strong>'${personaName}'</strong>입니다.<br/>
      지시하신 주제로 긴 글(Long-Form) 초안을 완성해두었습니다.<br/>
      <br/>
      제가 작성한 글이 작가님의 의도와 잘 맞았으면 좋겠네요.<br/>
      부족한 부분은 에디터에서 다듬어주세요.
    </p>
    <div class="card">
      <div class="card-item">
        <span class="label">Topic</span>
        <span class="value" style="max-width: 60%; text-overflow: ellipsis; white-space: nowrap; overflow: hidden;">${topic}</span>
      </div>
      <div class="card-item">
        <span class="label">Writer (Persona)</span>
        <span class="value">${personaName}</span>
      </div>
      <div class="card-item">
        <span class="label">Status</span>
        <span class="value" style="color:#10B981; font-weight: 800;">● Draft Ready</span>
      </div>
    </div>
  `;
  return wrapEmail('Digital Twin Partner', content, { text: '작성된 글 확인하기', url: link });
};

// 2. Newsletter (Custom Content)
export const getNewsletterTemplate = (htmlContent: string) => {
  const content = `
    <div class="markdown-body">
      ${htmlContent}
    </div>
  `;
  return wrapEmail('Weekly Newsletter', content);
};

// 3. Subscription Success (For Paddle Webhook)
export const getSubscriptionSuccessTemplate = (planName: string, nextBillDate: string) => {
  const content = `
    <div class="greeting">구독해주셔서 감사합니다! 🎉</div>
    <p class="message">
      SEO-i의 <strong>${planName}</strong> 멤버가 되신 것을 환영합니다.<br/>
      이제 당신의 디지털 트윈과 함께 무제한으로 콘텐츠를 만들어보세요.
    </p>
    <div class="card">
      <div class="card-item">
        <span class="label">Plan</span>
        <span class="value">${planName}</span>
      </div>
      <div class="card-item">
        <span class="label">Status</span>
        <span class="value" style="color:#10B981;">● Active</span>
      </div>
      <div class="card-item">
        <span class="label">Next Billing</span>
        <span class="value">${nextBillDate}</span>
      </div>
    </div>
  `;
  return wrapEmail('Subscription Confirmed', content, { text: '스튜디오로 이동하기', url: 'https://seo-i.com/app' });
};
