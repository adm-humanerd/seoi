
export const EMAIL_STYLES = `
  body { font-family: 'Helvetica Neue', Arial, sans-serif; background-color: #F8F9FA; color: #333; margin: 0; padding: 0; }
  .container { max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 8px; overflow: hidden; box-shadow: 0 4px 6px rgba(0,0,0,0.05); }
  .header { background-color: #97A07C; padding: 24px; text-align: center; }
  .header h1 { color: #ffffff; margin: 0; font-size: 24px; font-weight: bold; }
  .content { padding: 32px 24px; }
  .btn { display: inline-block; background-color: #313A41; color: #ffffff; padding: 14px 28px; text-decoration: none; border-radius: 6px; font-weight: bold; font-size: 16px; margin-top: 24px; }
  .footer { padding: 24px; text-align: center; color: #999; font-size: 12px; border-top: 1px solid #eeeeee; }
  .card { background-color: #f9f9f9; padding: 16px; border-radius: 6px; margin-bottom: 12px; border-left: 4px solid #97A07C; }
  .card h3 { margin: 0 0 8px 0; font-size: 16px; color: #333; }
  .card p { margin: 0; font-size: 14px; color: #666; }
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
          <h1>SEO-i Content Planner</h1>
        </div>
        <div class="content">
          <h2>🎉 콘텐츠 생성이 완료되었습니다!</h2>
          <p>요청하신 캠페인 <strong>"${campaignTitle}"</strong>의 콘텐츠 트리가 성공적으로 생성되었습니다.</p>
          <div class="card">
            <h3>생성 리포트</h3>
            <p>총 <strong>${generatedCount}개</strong>의 콘텐츠가 완성되었습니다.</p>
          </div>
          <p>아래 버튼을 눌러 결과물을 확인하고 바로 발행하세요.</p>
          <div style="text-align: center;">
            <a href="${link}" class="btn">결과 확인하기</a>
          </div>
        </div>
        <div class="footer">
          &copy; ${new Date().getFullYear()} SEO-i Studio. All rights reserved.
        </div>
      </div>
    </body>
    </html>
  `;
};
