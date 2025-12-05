
import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { AppLogo } from '../components/AppLogo.tsx';
import { supabaseUrl } from '../services/supabaseClient.ts';

export const DeveloperDocsPage: React.FC = () => {
  const generateEndpoint = `${supabaseUrl}/functions/v1/generate-content`;
  const profilesEndpoint = `${supabaseUrl}/functions/v1/get-profiles`;
  const sourcesEndpoint = `${supabaseUrl}/functions/v1/add-source`;
  const historyEndpoint = `${supabaseUrl}/functions/v1/get-history`;

  const [activeSection, setActiveSection] = useState<string>('intro');

  useEffect(() => {
    const handleScroll = () => {
      const sections = [
        'intro', 'auth', 'errors', 
        'generate', 'profiles', 'sources', 'history',
        'webhooks', 'events'
      ];
      
      // Calculate scroll position with an offset for the fixed header
      // 120px offset ensures the section highlights just before it hits the top
      const scrollPosition = window.scrollY + 120; 

      let currentSection = sections[0];
      
      for (const id of sections) {
        const element = document.getElementById(id);
        if (element) {
          // If the top of the element is above the scroll position, it's the potential active section
          if (element.offsetTop <= scrollPosition) {
            currentSection = id;
          }
        }
      }
      
      setActiveSection(currentSection);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    // Run once on mount to set initial state
    handleScroll();

    return () => {
      window.removeEventListener('scroll', handleScroll);
    };
  }, []);

  // Helper Component for Sidebar Links
  const NavLink = ({ id, label }: { id: string, label: string }) => (
    <li>
      <a 
        href={`#${id}`} 
        className={`block pl-3.5 border-l-2 transition-all duration-200 text-sm ${
          activeSection === id 
            ? 'border-brand-sage text-brand-black font-bold' 
            : 'border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-200'
        }`}
      >
        {label}
      </a>
    </li>
  );

  return (
    <div className="min-h-screen bg-white text-slate-800 font-sans flex flex-col scroll-smooth">
      {/* Docs Header */}
      <header className="border-b border-slate-200 sticky top-0 bg-white/90 backdrop-blur-md z-50">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link to="/" className="hover:opacity-80">
               <AppLogo className="h-6 w-auto" />
            </Link>
            <div className="h-4 w-px bg-slate-200"></div>
            <span className="font-bold text-slate-500 text-sm tracking-wide">DEVELOPER DOCS</span>
          </div>
          <div className="flex items-center gap-4">
             <Link to="/app/connect" className="text-sm font-bold text-brand-black hover:text-brand-sage">Console</Link>
             <a href="mailto:info@seo-i.com" className="text-sm font-medium text-slate-500 hover:text-slate-800">Support</a>
          </div>
        </div>
      </header>

      <div className="flex flex-1 max-w-7xl mx-auto w-full">
         {/* Sidebar Nav */}
         <aside className="w-64 py-10 hidden md:block border-r border-slate-100 pr-6 sticky top-16 h-[calc(100vh-64px)] overflow-y-auto custom-scrollbar">
            <div className="space-y-8">
               <div>
                  <h4 className="font-bold text-xs text-slate-400 uppercase tracking-widest mb-3">Getting Started</h4>
                  <ul className="space-y-2">
                     <NavLink id="intro" label="Introduction" />
                     <NavLink id="auth" label="Authentication" />
                     <NavLink id="errors" label="Errors" />
                  </ul>
               </div>
               <div>
                  <h4 className="font-bold text-xs text-slate-400 uppercase tracking-widest mb-3">Resources</h4>
                  <ul className="space-y-2">
                     <NavLink id="generate" label="Generate Content" />
                     <NavLink id="profiles" label="List Profiles" />
                     <NavLink id="sources" label="Add Source (Train)" />
                     <NavLink id="history" label="List History" />
                  </ul>
               </div>
               <div>
                  <h4 className="font-bold text-xs text-slate-400 uppercase tracking-widest mb-3">Webhooks</h4>
                  <ul className="space-y-2">
                     <NavLink id="webhooks" label="Overview" />
                     <NavLink id="events" label="Events" />
                  </ul>
               </div>
            </div>
         </aside>

         {/* Main Content */}
         <main className="flex-1 py-10 px-6 md:px-12 max-w-4xl">
            <div className="prose prose-slate max-w-none prose-headings:scroll-mt-24">
               <h1 id="intro" className="text-4xl font-extrabold text-brand-black mb-6">Introduction</h1>
               <p className="lead text-xl text-slate-600">
                  SEO-i API allows you to programmatically generate content using your trained Digital Twin personas. 
                  Build automated workflows, integrate with your CMS, or create custom bots.
               </p>
               
               <hr className="my-10 border-slate-100"/>

               <h2 id="auth" className="text-2xl font-bold text-brand-black mb-4">Authentication</h2>
               <p>
                  Authenticate your API requests by including your secret API key in the <code>Authorization</code> header.
               </p>
               <div className="not-prose bg-[#282c34] text-gray-50 p-4 rounded-lg font-mono text-sm overflow-x-auto shadow-lg my-4">
                  <div className="flex justify-between items-center text-xs text-slate-400 mb-2 border-b border-white/10 pb-2">
                     <span>BASH</span>
                     <button className="hover:text-white transition-colors" onClick={() => navigator.clipboard.writeText(`curl -X POST ${generateEndpoint} \\\n  -H "Authorization: Bearer sk-seoi-..." \\\n  -H "Content-Type: application/json"`)}>COPY</button>
                  </div>
                  <code>
                     curl -X POST {generateEndpoint} \<br/>
                     &nbsp;&nbsp;-H "Authorization: Bearer sk-seoi-..." \<br/>
                     &nbsp;&nbsp;-H "Content-Type: application/json"
                  </code>
               </div>
               <div className="bg-yellow-50 border-l-4 border-yellow-400 p-4 my-6">
                  <p className="text-sm text-yellow-800 m-0">
                     <strong>Warning:</strong> Your API keys carry many privileges, so be sure to keep them secure! Do not share your secret API keys in publicly accessible areas such as GitHub, client-side code, and so forth.
                  </p>
               </div>

               <hr className="my-10 border-slate-100"/>

               <h2 id="errors" className="text-2xl font-bold text-brand-black mb-4">Errors</h2>
               <p>SEO-i uses standard HTTP response codes to indicate the success or failure of an API request.</p>
               <table className="w-full text-sm text-left border-collapse">
                  <thead>
                     <tr className="border-b border-slate-200">
                        <th className="py-2">Code</th>
                        <th className="py-2">Description</th>
                     </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                     <tr>
                        <td className="py-3 font-mono text-green-600 font-bold">200 - OK</td>
                        <td className="py-3">Everything worked as expected.</td>
                     </tr>
                     <tr>
                        <td className="py-3 font-mono text-yellow-600 font-bold">400 - Bad Request</td>
                        <td className="py-3">The request was unacceptable, often due to missing a required parameter.</td>
                     </tr>
                     <tr>
                        <td className="py-3 font-mono text-red-500 font-bold">401 - Unauthorized</td>
                        <td className="py-3">No valid API key provided.</td>
                     </tr>
                     <tr>
                        <td className="py-3 font-mono text-red-500 font-bold">429 - Too Many Requests</td>
                        <td className="py-3">Too many requests hit the API too quickly. (Rate Limit: 1 req/sec)</td>
                     </tr>
                     <tr>
                        <td className="py-3 font-mono text-red-500 font-bold">500 - Server Errors</td>
                        <td className="py-3">Something went wrong on SEO-i's end.</td>
                     </tr>
                  </tbody>
               </table>

               <hr className="my-10 border-slate-100"/>

               <h2 id="generate" className="text-2xl font-bold text-brand-black mb-4">Generate Content</h2>
               <p>Create new content using a specific persona.</p>
               <div className="bg-slate-100 px-3 py-1 rounded inline-block font-mono text-sm font-bold text-blue-600 mb-4 break-all">POST {generateEndpoint}</div>
               
               <h4 className="font-bold text-sm text-slate-700 mt-4 mb-2">Request Body</h4>
               <table className="w-full text-sm text-left border-collapse">
                  <thead>
                     <tr className="border-b border-slate-200">
                        <th className="py-2">Field</th>
                        <th className="py-2">Type</th>
                        <th className="py-2">Description</th>
                     </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                     <tr>
                        <td className="py-3 font-mono text-slate-600">profile_id</td>
                        <td className="py-3 text-slate-500">string</td>
                        <td className="py-3">The ID of the persona to use.</td>
                     </tr>
                     <tr>
                        <td className="py-3 font-mono text-slate-600">topic</td>
                        <td className="py-3 text-slate-500">string</td>
                        <td className="py-3">The main subject or title of the content.</td>
                     </tr>
                     <tr>
                        <td className="py-3 font-mono text-slate-600">type</td>
                        <td className="py-3 text-slate-500">string</td>
                        <td className="py-3">Enum: <code>BLOG</code>, <code>INSTAGRAM</code>, <code>LINKEDIN</code>...</td>
                     </tr>
                  </tbody>
               </table>

               <div className="not-prose bg-[#282c34] text-gray-50 p-4 rounded-lg font-mono text-sm overflow-x-auto shadow-lg my-6">
                  <div className="flex justify-between items-center text-xs text-slate-400 mb-2 border-b border-white/10 pb-2">
                     <span>JSON Payload</span>
                  </div>
                  <code className="whitespace-pre">{`{
  "profile_id": "pf_123456789",
  "topic": "The future of AI writing",
  "type": "LINKEDIN"
}`}</code>
               </div>

               <hr className="my-10 border-slate-100"/>

               <h2 id="profiles" className="text-2xl font-bold text-brand-black mb-4">List Profiles</h2>
               <p>Retrieve a list of all your configured Digital Twin personas.</p>
               <div className="bg-slate-100 px-3 py-1 rounded inline-block font-mono text-sm font-bold text-green-600 mb-4 break-all">GET {profilesEndpoint}</div>

               <div className="not-prose bg-[#282c34] text-gray-50 p-4 rounded-lg font-mono text-sm overflow-x-auto shadow-lg my-6">
                  <div className="flex justify-between items-center text-xs text-slate-400 mb-2 border-b border-white/10 pb-2">
                     <span>BASH</span>
                     <button className="hover:text-white transition-colors" onClick={() => navigator.clipboard.writeText(`curl ${profilesEndpoint} -H "Authorization: Bearer sk-seoi-..."`)}>COPY</button>
                  </div>
                  <code>
                     curl {profilesEndpoint} \<br/>
                     &nbsp;&nbsp;-H "Authorization: Bearer sk-seoi-..."
                  </code>
               </div>

               <h4 className="font-bold text-sm text-slate-700 mt-4 mb-2">Response Example</h4>
               <div className="not-prose bg-[#282c34] text-gray-50 p-4 rounded-lg font-mono text-sm overflow-x-auto shadow-lg my-6">
                  <code className="whitespace-pre">{`{
  "profiles": [
    {
      "id": "pf_123",
      "name": "LinkedIn Pro",
      "tone": ["Professional", "Insightful"],
      "summary": "Writes with authority and clear structure..."
    },
    {
      "id": "pf_456",
      "name": "Instagram Casual",
      "tone": ["Witty", "Emotional"],
      "summary": "Uses emojis and short sentences..."
    }
  ]
}`}</code>
               </div>

               <hr className="my-10 border-slate-100"/>

               <h2 id="sources" className="text-2xl font-bold text-brand-black mb-4">Add Source (Train)</h2>
               <p>
                  Upload text or URLs to train your Digital Twin. Use this to automate knowledge clipping (e.g., from Notion or Slack).
               </p>
               <div className="bg-slate-100 px-3 py-1 rounded inline-block font-mono text-sm font-bold text-blue-600 mb-4 break-all">POST {sourcesEndpoint}</div>

               <h4 className="font-bold text-sm text-slate-700 mt-4 mb-2">Request Body</h4>
               <table className="w-full text-sm text-left border-collapse">
                  <thead>
                     <tr className="border-b border-slate-200">
                        <th className="py-2">Field</th>
                        <th className="py-2">Type</th>
                        <th className="py-2">Description</th>
                     </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                     <tr>
                        <td className="py-3 font-mono text-slate-600">profile_id</td>
                        <td className="py-3 text-slate-500">string</td>
                        <td className="py-3">Target persona ID.</td>
                     </tr>
                     <tr>
                        <td className="py-3 font-mono text-slate-600">category</td>
                        <td className="py-3 text-slate-500">string</td>
                        <td className="py-3"><code>STYLE</code> (to learn tone) or <code>KNOWLEDGE</code> (factual reference).</td>
                     </tr>
                     <tr>
                        <td className="py-3 font-mono text-slate-600">url</td>
                        <td className="py-3 text-slate-500">string</td>
                        <td className="py-3">URL to scrape (Optional if 'content' is provided).</td>
                     </tr>
                     <tr>
                        <td className="py-3 font-mono text-slate-600">content</td>
                        <td className="py-3 text-slate-500">string</td>
                        <td className="py-3">Raw text content (Optional if 'url' is provided).</td>
                     </tr>
                  </tbody>
               </table>

               <div className="not-prose bg-[#282c34] text-gray-50 p-4 rounded-lg font-mono text-sm overflow-x-auto shadow-lg my-6">
                  <div className="flex justify-between items-center text-xs text-slate-400 mb-2 border-b border-white/10 pb-2">
                     <span>BASH (URL Example)</span>
                     <button className="hover:text-white transition-colors" onClick={() => navigator.clipboard.writeText(`curl -X POST ${sourcesEndpoint} -H "Authorization: Bearer sk-seoi-..." -H "Content-Type: application/json" -d '{"profile_id":"...","category":"STYLE","url":"https://..."}'`)}>COPY</button>
                  </div>
                  <code>
                     curl -X POST {sourcesEndpoint} \<br/>
                     &nbsp;&nbsp;-H "Authorization: Bearer sk-seoi-..." \<br/>
                     &nbsp;&nbsp;-H "Content-Type: application/json" \<br/>
                     &nbsp;&nbsp;-d '&#123;<br/>
                     &nbsp;&nbsp;&nbsp;&nbsp;"profile_id": "pf_123",<br/>
                     &nbsp;&nbsp;&nbsp;&nbsp;"category": "STYLE",<br/>
                     &nbsp;&nbsp;&nbsp;&nbsp;"url": "https://example.com/my-best-article"<br/>
                     &nbsp;&nbsp;&#125;'
                  </code>
               </div>

               <hr className="my-10 border-slate-100"/>

               <h2 id="history" className="text-2xl font-bold text-brand-black mb-4">List History</h2>
               <p>Retrieve a list of generated content history.</p>
               <div className="bg-slate-100 px-3 py-1 rounded inline-block font-mono text-sm font-bold text-green-600 mb-4 break-all">GET {historyEndpoint}</div>

               <div className="not-prose bg-[#282c34] text-gray-50 p-4 rounded-lg font-mono text-sm overflow-x-auto shadow-lg my-6">
                  <div className="flex justify-between items-center text-xs text-slate-400 mb-2 border-b border-white/10 pb-2">
                     <span>BASH</span>
                     <button className="hover:text-white transition-colors" onClick={() => navigator.clipboard.writeText(`curl ${historyEndpoint} -H "Authorization: Bearer sk-seoi-..."`)}>COPY</button>
                  </div>
                  <code>
                     curl {historyEndpoint} \<br/>
                     &nbsp;&nbsp;-H "Authorization: Bearer sk-seoi-..."
                  </code>
               </div>

               <h4 className="font-bold text-sm text-slate-700 mt-4 mb-2">Response Example</h4>
               <div className="not-prose bg-[#282c34] text-gray-50 p-4 rounded-lg font-mono text-sm overflow-x-auto shadow-lg my-6">
                  <code className="whitespace-pre">{`{
  "history": [
    {
      "id": "hist_123",
      "topic": "The future of AI writing",
      "type": "BLOG",
      "created_at": 1715423000,
      "profile_id": "pf_123"
    },
    {
      "id": "hist_456",
      "topic": "Marketing Trends 2025",
      "type": "LINKEDIN",
      "created_at": 1715420000,
      "profile_id": "pf_456"
    }
  ]
}`}</code>
               </div>

               <hr className="my-10 border-slate-100"/>

               <h2 id="webhooks" className="text-2xl font-bold text-brand-black mb-4">Webhooks</h2>
               <p>
                  You can configure webhooks to receive real-time notifications when content is generated. 
                  Go to <Link to="/app/connect" className="text-brand-sage underline">Connect Console</Link> to configure your URL.
               </p>
               
               <h4 id="events" className="font-bold text-sm text-slate-700 mt-6 mb-2">Supported Events</h4>
               <ul className="list-disc pl-5 space-y-2 text-sm text-slate-600">
                  <li><code>post.created</code> - Triggered when a new content piece is saved to history.</li>
                  <li><code>post.updated</code> - Triggered when content is edited or updated.</li>
               </ul>

               <div className="not-prose bg-[#282c34] text-gray-50 p-4 rounded-lg font-mono text-sm overflow-x-auto shadow-lg my-6">
                  <div className="flex justify-between items-center text-xs text-slate-400 mb-2 border-b border-white/10 pb-2">
                     <span>Event Payload Example</span>
                  </div>
                  <code className="whitespace-pre">{`{
  "event": "post.created",
  "data": {
    "id": "hist_987654321",
    "topic": "The future of AI writing",
    "content": "Here is the generated text...",
    "created_at": 1715423000
  }
}`}</code>
               </div>

            </div>
         </main>
      </div>
    </div>
  );
};