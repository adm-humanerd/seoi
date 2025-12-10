
export const EMAIL_STYLES = `
  body { font-family: 'Pretendard', 'Helvetica Neue', Arial, sans-serif; background-color: #F8F9FA; color: #333; margin: 0; padding: 0; line-height: 1.6; }
  .container { max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.05); border: 1px solid #eee; }
  .header { background-color: #1A1D21; padding: 32px 24px; text-align: center; }
  .header h1 { color: #ffffff; margin: 0; font-size: 20px; font-weight: 700; letter-spacing: -0.5px; }
  .logo { font-size: 24px; font-weight: 900; color: #97A07C; display: block; margin-bottom: 8px; }
  .content { padding: 40px 32px; }
  .greeting { font-size: 20px; font-weight: 800; color: #1a1a1a; margin-bottom: 20px; letter-spacing: -0.5px; }
  .message { color: #4B5563; margin-bottom: 32px; font-size: 16px; line-height: 1.7; }
  .card { background-color: #F8FAFC; padding: 24px; border-radius: 16px; margin-bottom: 32px; border: 1px solid #E2E8F0; }
  .card-item { margin-bottom: 12px; display: flex; justify-content: space-between; align-items: center; }
  .card-item:last-child { margin-bottom: 0; }
  .label { font-size: 12px; color: #64748B; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; }
  .value { font-size: 15px; color: #0F172A; font-weight: 600; text-align: right; }
  .btn { display: block; width: 100%; background-color: #97A07C; color: #ffffff !important; padding: 18px 0; text-decoration: none; border-radius: 12px; font-weight: 800; font-size: 16px; text-align: center; transition: background-color 0.2s; box-shadow: 0 4px 6px -1px rgba(151, 160, 124, 0.2); }
  .btn:hover { background-color: #868f6d; transform: translateY(-1px); }
  .footer { padding: 24px; text-align: center; color: #9CA3AF; font-size: 12px; border-top: 1px solid #F3F4F6; background-color: #FAFAFA; }
`;

export const getCompletionEmailTemplate = (campaignTitle: string, generatedCount: number, link: string) => {
  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <style>${EMAIL_STYLES}</style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <span class="logo">SEO-i</span>
          <h1>Content Planner Report</h1>
        </div>
        <div class="content">
          <div class="greeting">기획하신 콘텐츠 트리가 완성되었습니다.</div>
          <p class="message">
            요청하신 캠페인 <strong>"${campaignTitle}"</strong>의 작업이 완료되었습니다.<br/>
            이제 생성된 초안을 검토하고 발행 일정을 잡아보세요.
          </p>
          <div class="card">
            <div class="card-item">
              <span class="label">Campaign</span>
              <span class="value">${campaignTitle}</span>
            </div>
            <div class="card-item">
              <span class="label">Created Nodes</span>
              <span class="value">${generatedCount}개 콘텐츠</span>
            </div>
            <div class="card-item">
              <span class="label">Status</span>
              <span class="value" style="color:#10B981;">● Completed</span>
            </div>
          </div>
          <a href="${link}" class="btn">기획서 확인하러 가기</a>
        </div>
        <div class="footer">
          &copy; ${new Date().getFullYear()} SEO-i Studio. All rights reserved.<br/>
          이 메일은 SEO-i 알림 설정에 의해 발송되었습니다.
        </div>
      </div>
    </body>
    </html>
  `;
};

export const getLongFormCompletionEmailTemplate = (topic: string, personaName: string, link: string) => {
  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <style>${EMAIL_STYLES}</style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <span class="logo">SEO-i</span>
          <h1 style="opacity: 0.8; font-weight: 500;">Digital Twin Partner</h1>
        </div>
        <div class="content">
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
          <a href="${link}" class="btn">작성된 글 확인하기</a>
        </div>
        <div class="footer">
          &copy; ${new Date().getFullYear()} SEO-i Studio. All rights reserved.<br/>
          가장 나다운 글쓰기, SEO-i
        </div>
      </div>
    </body>
    </html>
  `;
};
