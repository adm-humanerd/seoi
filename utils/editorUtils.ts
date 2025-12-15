
export const editorStyles = `
  .ProseMirror {
    outline: none;
    min-height: 50vh;
  }
  .ProseMirror h1 { font-size: 2.25em; font-weight: 800; line-height: 1.2; margin-top: 1.5em; margin-bottom: 0.5em; color: #1a202c; }
  .ProseMirror h2 { font-size: 1.75em; font-weight: 700; line-height: 1.3; margin-top: 1.2em; margin-bottom: 0.5em; color: #2d3748; }
  .ProseMirror h3 { font-size: 1.5em; font-weight: 600; line-height: 1.4; margin-top: 1em; margin-bottom: 0.5em; color: #4a5568; }
  .ProseMirror p { margin-bottom: 1.25em; line-height: 1.75; color: #4a5568; }
  .ProseMirror ul { list-style-type: disc; padding-left: 1.5em; margin: 1em 0; }
  .ProseMirror ol { list-style-type: decimal; padding-left: 1.5em; margin: 1em 0; }
  .ProseMirror li { margin-bottom: 0.5em; }
  .ProseMirror blockquote { border-left: 4px solid #97A07C; padding-left: 1rem; margin: 1.5rem 0; font-style: italic; color: #718096; background: #f7fafc; padding-top: 0.5rem; padding-bottom: 0.5rem; border-radius: 0 0.5rem 0.5rem 0; }
  .ProseMirror img { border-radius: 0.5rem; max-width: 100%; height: auto; margin: 1.5rem 0; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1); }
  .ProseMirror a { color: #97A07C; text-decoration: underline; text-underline-offset: 2px; cursor: pointer; transition: color 0.2s; }
  .ProseMirror a:hover { color: #2d3748; }
  .ProseMirror hr { border: 0; border-top: 2px solid #e2e8f0; margin: 2rem 0; }
  .ProseMirror pre { background: #2d3748; color: #fff; padding: 1rem; border-radius: 0.5rem; overflow-x: auto; margin: 1.5rem 0; }
  .ProseMirror code { background: #edf2f7; color: #c53030; padding: 0.2rem 0.4rem; border-radius: 0.25rem; font-size: 0.9em; font-family: monospace; }
  
  /* Recap Box Styling - High Contrast */
  .recap-box {
    background-color: #F8FAFC !important; /* Slate-50 */
    border: 1px solid #E2E8F0 !important; /* Slate-200 */
    border-radius: 0.75rem !important;
    padding: 1.5rem !important;
    margin: 2rem 0 !important;
    box-shadow: 0 2px 4px rgba(0,0,0,0.02);
  }
  .recap-box h3 {
    margin-top: 0 !important;
    color: #334155 !important; /* Slate-700 */
    font-size: 1.125rem !important;
    font-weight: 700 !important;
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }
  .recap-box ul {
    margin-bottom: 0 !important;
    color: #475569 !important; /* Slate-600 */
    padding-left: 1.25rem !important;
  }
  .recap-box li {
    margin-bottom: 0.35rem !important;
  }
  
  /* Placeholder Styling */
  .ProseMirror p.is-editor-empty:first-child::before {
    color: #cbd5e0;
    content: attr(data-placeholder);
    float: left;
    height: 0;
    pointer-events: none;
  }
`;

// Helper to process inline markdown styles (bold, italic, code, link)
const parseInlineStyles = (text: string): string => {
  return text
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>') // Bold
    .replace(/\*(.*?)\*/g, '<em>$1</em>')             // Italic
    .replace(/`([^`]+)`/g, '<code>$1</code>')         // Inline Code
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>'); // Links
};

export const markdownToHtml = (markdown: string): string => {
  if (!markdown) return '';
  
  const blocks = markdown.split(/\n\n+/);
  
  return blocks.map(block => {
    let text = block.trim();
    if (!text) return '';

    // Headers
    if (/^### /.test(text)) return `<h3>${parseInlineStyles(text.replace(/^### /, ''))}</h3>`;
    if (/^## /.test(text)) return `<h2>${parseInlineStyles(text.replace(/^## /, ''))}</h2>`;
    if (/^# /.test(text)) return `<h1>${parseInlineStyles(text.replace(/^# /, ''))}</h1>`;
    
    // Blockquote
    if (/^> /.test(text)) return `<blockquote>${parseInlineStyles(text.replace(/^> /, ''))}</blockquote>`;
    
    // Code Block (Pre)
    if (text.startsWith('```')) {
        const code = text.replace(/^```.*?\n?/, '').replace(/\n?```$/, '');
        return `<pre><code>${code}</code></pre>`;
    }

    // Unordered List
    if (/^[-*] /.test(text)) {
      const items = text.split('\n')
        .filter(l => l.trim().match(/^[-*] /))
        .map(line => `<li>${parseInlineStyles(line.replace(/^[-*] /, ''))}</li>`)
        .join('');
      return `<ul>${items}</ul>`;
    }
    
    // Ordered List
    if (/^\d+\. /.test(text)) {
      const items = text.split('\n')
        .filter(l => l.trim().match(/^\d+\. /))
        .map(line => `<li>${parseInlineStyles(line.replace(/^\d+\. /, ''))}</li>`)
        .join('');
      return `<ol>${items}</ol>`;
    }

    // Default Paragraph with inline styles
    return `<p>${parseInlineStyles(text).replace(/\n/g, '<br>')}</p>`;
  }).join('');
};

/**
 * HTML을 줄바꿈과 문단 구조가 보존된 텍스트로 변환합니다.
 * 클립보드 복사 시 레이아웃 깨짐을 방지합니다.
 */
export const getCleanTextFromHtml = (html: string): string => {
  if (!html) return '';
  
  // Use a temporary DOM element to handle decoding entities
  const temp = document.createElement('div');
  
  // Pre-process HTML to preserve structure in text
  let processedHtml = html
    // Block elements -> Double Newline (Paragraph separation)
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<\/h[1-6]>/gi, '\n\n')
    .replace(/<\/div>/gi, '\n')
    .replace(/<\/tr>/gi, '\n')
    .replace(/<hr\s*\/?>/gi, '\n---\n')
    
    // Line breaks
    .replace(/<br\s*\/?>/gi, '\n')
    
    // List Items
    .replace(/<\/li>/gi, '\n');

  // Inject visual markers for lists before parsing text
  processedHtml = processedHtml.replace(/<li>/gi, '• ');

  temp.innerHTML = processedHtml;
  
  // Extract text
  const text = temp.textContent || temp.innerText || '';
  
  // Clean up excessive newlines (max 2 consecutive newlines)
  return text.replace(/\n{3,}/g, '\n\n').trim();
};
