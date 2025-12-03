
import { GoogleGenAI, Type, Schema } from "@google/genai";
import { ContentType, DigitalTwinProfile, SourceMaterial, AiProvider, OutlineItem, SourceCategory } from "../types.ts";
import { decryptData } from "../utils/secureStorage.ts";
import { supabase } from "./supabaseClient.ts";
// @ts-ignore
import mammoth from "mammoth";
// @ts-ignore
import JSZip from "jszip";

/**
 * UTILITY: Get configuration for the active provider
 */
const getProviderConfig = () => {
  const provider = (localStorage.getItem('selected_ai_provider') as AiProvider) || 'GEMINI';
  const encryptedKey = localStorage.getItem(`custom_api_key_${provider}`);
  const customKey = encryptedKey ? decryptData(encryptedKey) : '';
  
  // @ts-ignore
  const systemGeminiKey = process.env.API_KEY || '';

  return {
    provider,
    apiKey: customKey || (provider === 'GEMINI' ? systemGeminiKey : ''),
  };
};

/**
 * GEMINI INSTANCE (Specifically for File Processing)
 * File processing and URL grounding are kept on Gemini because of its superior multimodal/grounding capabilities free of charge/easy access.
 */
export const getGenAI = () => {
  const { apiKey, provider } = getProviderConfig();
  // Always fallback to system key for Gemini operations if using Gemini, or if we need a fallback for file ops
  // @ts-ignore
  const systemKey = process.env.API_KEY || '';
  const effectiveKey = (provider === 'GEMINI' ? apiKey : systemKey) || systemKey;
  
  if (!effectiveKey) {
    console.warn("Gemini API Key missing. File processing might fail.");
  }
  return new GoogleGenAI({ apiKey: effectiveKey || "" });
};

// Helper: Read file as Text
const readFileAsText = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsText(file);
  });
};

// Helper: Read file as Base64
const fileToBase64 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      const base64 = result.split(',')[1];
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
};

// Helper: Extract text from PDF using PDF.js (Local, Fast)
const extractTextFromPdfLocal = async (file: File): Promise<string> => {
  try {
    // Dynamic import to reduce bundle size
    // @ts-ignore
    const pdfjsLib = await import("pdfjs-dist");
    
    // Initialize PDF.js worker if not already set
    if (typeof window !== 'undefined' && !pdfjsLib.GlobalWorkerOptions.workerSrc) {
      pdfjsLib.GlobalWorkerOptions.workerSrc = "https://aistudiocdn.com/pdfjs-dist@4.0.379/build/pdf.worker.min.mjs";
    }

    const arrayBuffer = await file.arrayBuffer();
    const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
    const pdf = await loadingTask.promise;
    
    let fullText = "";
    
    // Iterate through all pages
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const textContent = await page.getTextContent();
      const pageText = textContent.items
        .map((item: any) => item.str)
        .join(" ");
      
      fullText += `[Page ${i}]\n${pageText}\n\n`;
    }
    
    return fullText.trim();
  } catch (e) {
    console.error("Local PDF parsing failed:", e);
    throw new Error("LOCAL_PARSE_FAILED");
  }
};

/**
 * SECURITY: Validate File Signature (Magic Numbers)
 * Prevents extension spoofing (e.g., .exe renamed to .pdf)
 */
const validateFileSignature = async (file: File): Promise<boolean> => {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onloadend = (e) => {
      if (!e.target || !e.target.result) {
        resolve(false);
        return;
      }
      const arr = (new Uint8Array(e.target.result as ArrayBuffer)).subarray(0, 4);
      let header = "";
      for (let i = 0; i < arr.length; i++) {
        header += arr[i].toString(16).toUpperCase();
      }

      const type = file.type;
      
      // PDF: 25 50 44 46 (%PDF)
      if (type === 'application/pdf') {
        resolve(header.startsWith("25504446"));
      }
      // ZIP based (DOCX, PPTX): 50 4B 03 04 (PK..)
      else if (
        type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' || 
        type === 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
      ) {
        resolve(header.startsWith("504B0304"));
      }
      // Images
      else if (type.startsWith('image/')) {
        // JPEG: FF D8 FF
        if (type.includes('jpeg') || type.includes('jpg')) return resolve(header.startsWith("FFD8FF"));
        // PNG: 89 50 4E 47
        if (type.includes('png')) return resolve(header.startsWith("89504E47"));
        // GIF: 47 49 46 38
        if (type.includes('gif')) return resolve(header.startsWith("47494638"));
        // WEBP: RIFF (52 49 46 46) ... WEBP
        if (type.includes('webp')) return resolve(header.startsWith("52494646"));
        
        // For other images, we rely on browser MIME detection for now to avoid blocking valid but rare formats
        resolve(true); 
      }
      // Video/Audio
      else if (type.startsWith('audio/') || type.startsWith('video/')) {
         // Basic check for media files - accepting them for now as Gemini can handle them
         resolve(true);
      }
      // Text files have no specific magic number, usually accepted if not binary
      else {
        resolve(true);
      }
    };
    reader.readAsArrayBuffer(file.slice(0, 4));
  });
};

/**
 * Handles file uploads. (Always uses Gemini for Multimodal)
 */
export const processUploadedFile = async (file: File): Promise<{ title: string; content: string }> => {
  // 1. Security Check: Validate Magic Number
  const isValidSignature = await validateFileSignature(file);
  if (!isValidSignature) {
    console.error(`Security Alert: File ${file.name} has a mismatched signature.`);
    throw new Error("SECURITY_RISK_SIGNATURE_MISMATCH");
  }

  const fileType = file.type;
  const ai = getGenAI(); // Always use Gemini for file processing

  try {
    // 2. Handle PDF (Hybrid Approach)
    if (fileType === 'application/pdf') {
      try {
        // A. Try Local Parsing First (Super Fast)
        console.log("Attempting local PDF parsing...");
        const localText = await extractTextFromPdfLocal(file);
        
        // If we got meaningful text (more than 50 chars), return it
        if (localText && localText.replace(/\s/g, '').length > 50) {
          console.log("Local PDF parsing successful.");
          return { title: file.name, content: localText };
        }
        console.warn("Local PDF text was empty (scanned PDF?). Falling back to AI.");
      } catch (localError) {
        console.warn("Local PDF parsing failed. Falling back to AI.", localError);
      }

      // B. Fallback to AI (Slow, but handles OCR/Images)
      const base64 = await fileToBase64(file);
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: {
          parts: [
            { inlineData: { mimeType: 'application/pdf', data: base64 } },
            { text: "Extract all text content from this PDF document explicitly." }
          ]
        }
      });
      return { title: file.name, content: response.text || "" };
    } 
    
    // 3. Handle Images
    else if (fileType.startsWith('image/')) {
      const base64 = await fileToBase64(file);
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: {
          parts: [
            { inlineData: { mimeType: fileType, data: base64 } },
            { text: "Transcribe any text found in this image. If no text, describe the visual content in detail." }
          ]
        }
      });
      return { title: file.name, content: response.text || "" };
    }

    // 4. Handle Audio/Video (Multimodal)
    else if (fileType.startsWith('audio/') || fileType.startsWith('video/')) {
      const base64 = await fileToBase64(file);
      // Determine model based on complexity - Pro is better for long audio context
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash', // Flash is good for audio
        contents: {
          parts: [
            { inlineData: { mimeType: fileType, data: base64 } },
            { text: "Listen to this audio/video carefully. Provide a full verbatim transcript of what is being said. If there are multiple speakers, distinguish them. Also note the tone and emotion." }
          ]
        }
      });
      return { title: file.name, content: response.text || "" };
    }

    // 5. Handle DOCX
    else if (fileType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
      const arrayBuffer = await file.arrayBuffer();
      const result = await mammoth.extractRawText({ arrayBuffer });
      return { title: file.name, content: result.value || "" };
    }

    // 6. Handle PPTX
    else if (fileType === 'application/vnd.openxmlformats-officedocument.presentationml.presentation') {
      const arrayBuffer = await file.arrayBuffer();
      const zip = new JSZip();
      await zip.loadAsync(arrayBuffer);
      let slidesText: string[] = [];
      const slideFiles = Object.keys(zip.files).filter(path => path.startsWith("ppt/slides/slide") && path.endsWith(".xml"));
      
      slideFiles.sort((a, b) => {
        const numA = parseInt(a.match(/slide(\d+)\.xml/)?.[1] || "0");
        const numB = parseInt(b.match(/slide(\d+)\.xml/)?.[1] || "0");
        return numA - numB;
      });

      const parser = new DOMParser();
      for (const slidePath of slideFiles) {
        const zipFile = zip.file(slidePath);
        if (!zipFile) continue;

        const slideXml = await zipFile.async("string");
        const xmlDoc = parser.parseFromString(slideXml, "text/xml");
        const textNodes = xmlDoc.getElementsByTagName("a:t");
        let slideContent = "";
        for (let i = 0; i < textNodes.length; i++) slideContent += textNodes[i].textContent + " ";
        if (slideContent.trim()) {
           const slideNum = slidePath.match(/slide(\d+)\.xml/)?.[1] || "?";
           slidesText.push(`[Slide ${slideNum}]\n${slideContent.trim()}`);
        }
      }
      return { title: file.name, content: slidesText.join("\n\n") || "" };
    }

    // 7. Handle JSON
    else if (fileType === 'application/json' || file.name.toLowerCase().endsWith('.json')) {
      const text = await readFileAsText(file);
      try {
        const json = JSON.parse(text);
        // Format with indentation for better AI readability
        return { title: file.name, content: JSON.stringify(json, null, 2) };
      } catch (e) {
        // If not valid JSON, return as plain text
        return { title: file.name, content: text };
      }
    }

    // 8. Fallback Text
    else {
      const text = await readFileAsText(file);
      return { title: file.name, content: text };
    }
  } catch (e: any) {
    if (e.message === "SECURITY_RISK_SIGNATURE_MISMATCH") throw e;
    console.error("File processing error:", e);
    throw new Error("FAILED_TO_PROCESS_FILE");
  }
};

/**
 * Clean URL parameters to improve grounding relevance
 * UPDATED: Handle YouTube Shorts and standard redirects
 */
const cleanUrl = (url: string): string => {
  try {
    let u = new URL(url);
    
    // 1. Convert YouTube Shorts to Watch URL
    if (u.hostname.includes('youtube.com') && u.pathname.startsWith('/shorts/')) {
        const videoId = u.pathname.split('/shorts/')[1].split('?')[0]; 
        if (videoId) {
            u = new URL(`https://www.youtube.com/watch?v=${videoId}`);
        }
    }
    // 2. Convert short youtu.be links
    else if (u.hostname === 'youtu.be') {
        const videoId = u.pathname.substring(1).split('?')[0];
        if (videoId) {
            u = new URL(`https://www.youtube.com/watch?v=${videoId}`);
        }
    }
    // 3. Handle m.youtube.com
    else if (u.hostname === 'm.youtube.com') {
        u.hostname = 'www.youtube.com';
    }

    // 4. Keep specific useful params, remove tracking
    const paramsToKeep = ['v', 'id', 'p', 'q', 'article_id', 'blogId', 'logNo', 'list', 'index'];
    const newParams = new URLSearchParams();
    
    u.searchParams.forEach((value, key) => {
      // Keep whitelisted params or non-tracking params
      if (paramsToKeep.includes(key) || (!key.startsWith('utm_') && !key.startsWith('fbclid') && !key.startsWith('_ga'))) {
        newParams.append(key, value);
      }
    });
    
    u.search = newParams.toString();
    return u.toString();
  } catch (e) {
    return url;
  }
};

/**
 * Platform Detection Logic
 */
type PlatformType = 'YOUTUBE' | 'NAVER_BLOG' | 'TISTORY' | 'BRUNCH' | 'X_TWITTER' | 'THREADS' | 'INSTAGRAM' | 'GENERIC';

const detectPlatform = (url: string): PlatformType => {
  if (url.includes('youtube.com') || url.includes('youtu.be')) return 'YOUTUBE';
  if (url.includes('blog.naver.com')) return 'NAVER_BLOG';
  if (url.includes('tistory.com')) return 'TISTORY';
  if (url.includes('brunch.co.kr')) return 'BRUNCH';
  if (url.includes('twitter.com') || url.includes('x.com')) return 'X_TWITTER';
  if (url.includes('threads.net')) return 'THREADS';
  if (url.includes('instagram.com')) return 'INSTAGRAM';
  return 'GENERIC';
};

/**
 * Extracts content from a URL.
 */
export const extractContentFromUrl = async (
  rawUrl: string, 
  category: SourceCategory = 'KNOWLEDGE',
  onProgress?: (status: string) => void
): Promise<{ title: string; content: string; links: string[] }> => {
  const url = cleanUrl(rawUrl);
  const platform = detectPlatform(url);
  const isStyle = category === 'STYLE';
  
  // --- YOUTUBE SPECIAL LOGIC (LONG VIDEO PIPELINE) ---
  if (platform === 'YOUTUBE') {
      const u = new URL(url);
      const videoId = u.searchParams.get('v');
      
      if (videoId) {
         try {
             // 1. INGEST REQUEST (POST 'youtube-ingest')
             if (onProgress) onProgress("영상 분석 요청 중...");
             console.log(`[YouTube] Requesting Ingest for ${videoId}`);
             
             const { data: ingestData, error: ingestError } = await supabase.functions.invoke('youtube-ingest', {
               body: { videoUrl: url }
             });

             if (ingestError) throw ingestError;
             const { job_id: jobId } = ingestData || {};
             
             if (!jobId) throw new Error("No job ID returned from ingest");
             
             console.log(`[YouTube] Job Started: ${jobId}`);

             // 2. STATUS POLLING LOOP (GET 'transcript-status')
             // NOTE: Backend code for transcript-status enforces GET method and query param.
             let attempts = 0;
             const maxAttempts = 720; // 1 Hour max (5s interval * 720)
             
             while (attempts < maxAttempts) {
                attempts++;
                await new Promise(resolve => setTimeout(resolve, 5000)); // Poll every 5s

                const { data: statusData, error: statusError } = await supabase.functions.invoke(`transcript-status?job_id=${jobId}`, {
                   method: 'GET'
                });

                if (statusError) {
                   console.warn("Status poll error (retrying):", statusError);
                   // Retry on transient errors
                   continue; 
                }

                const { job, chunks } = statusData || {}; 
                const status = job?.status;

                // Update Progress
                if (onProgress && job) {
                   const total = job.total_chunks || 1;
                   const processed = job.processed_chunks || 0;
                   const percent = total > 0 ? Math.floor((processed / total) * 100) : 0;
                   
                   let statusMsg = "영상 처리 중...";
                   if (status === 'queued') statusMsg = "대기 중...";
                   else if (status === 'ingesting') statusMsg = "오디오 추출 중...";
                   else if (status === 'processing') statusMsg = "텍스트 변환 중...";
                   
                   onProgress(`${statusMsg} (${percent}%)`);
                }

                if (status === 'done') {
                   if (onProgress) onProgress("분석 완료! 텍스트 결합 중...");
                   
                   // Combine chunks
                   const fullText = chunks && Array.isArray(chunks)
                      ? chunks.sort((a: any, b: any) => (a.chunk_index || 0) - (b.chunk_index || 0))
                          .map((c: any) => c.text || "")
                          .join(" ")
                      : "";

                   if (!fullText) {
                      throw new Error("Transcript is empty");
                   }

                   return {
                      title: job.title || `YouTube Video (${videoId})`,
                      content: fullText,
                      links: [url]
                   };
                }

                if (status === 'failed') {
                   throw new Error(`YouTube Analysis Failed: ${job.error_text || 'Unknown Error'}`);
                }
             }
             
             throw new Error("Timeout: 영상 분석 시간이 너무 오래 걸립니다.");

         } catch (edgeError: any) {
             console.error("Edge Function Pipeline Failed:", edgeError);
             
             // Fallback: If edge function fails, try Gemini Grounding
             if (onProgress) onProgress("서버 분석 실패. AI 검색으로 재시도 중...");
             console.warn("Falling back to Gemini Search Grounding...");
             // Proceed to default flow below
         }
      }
  }
  
  // --- ROBUST PROMPT ENGINEERING (FOR OTHER PLATFORMS OR FALLBACK) ---
  
  let instruction = "";
  
  const styleFocus = isStyle 
    ? "Your GOAL is to capture the author's exact 'Style DNA'. Extract VERBATIM text. Do not summarize. I need the exact sentence structure, word choices, colloquialisms, and rhythm."
    : "Your GOAL is to extract 'Knowledge'. Get the key facts, detailed explanations, and arguments. A detailed summary is acceptable if verbatim text is unavailable.";

  switch (platform) {
    case 'YOUTUBE':
      instruction = `
        This is a YouTube video URL.
        ${styleFocus}
        
        **CRITICAL:**
        1. Use Google Search to find the **transcript**, **captions**, or a **detailed summary** of this video.
        2. Do NOT just describe the YouTube page layout.
        3. Try to reconstruct the spoken script of the video.
      `;
      break;

    case 'NAVER_BLOG':
    case 'TISTORY':
    case 'BRUNCH':
      instruction = `
        This is a Korean blog post (Naver/Tistory/Brunch).
        ${styleFocus}
        
        **CRITICAL:**
        1. Extract the **MAIN BODY TEXT** of the article.
        2. IGNORE navigation bars, sidebars, comments, and footers.
        3. If it is Naver Blog, it might be in an iframe. Use Google Search to find the actual content text indexed from this URL.
      `;
      break;

    case 'X_TWITTER':
    case 'THREADS':
      instruction = `
        This is a social media thread/profile.
        ${styleFocus}
        
        **CRITICAL:**
        1. Aggregate the text from the posts/tweets.
        2. Focus on the *voice* of the author. Short, punchy sentences? Emojis?
      `;
      break;

    default:
      instruction = `
        Extract the content from this webpage.
        ${styleFocus}
        
        **CRITICAL:**
        1. Ignore cookie banners, popups, and ads.
        2. Get the main article text.
      `;
      break;
  }

  const prompt = `
    You are an advanced web crawler and content extractor agent.
    Target URL: ${url}
    Platform: ${platform}
    Mode: ${category} Analysis

    ${instruction}
    
    Format your response EXACTLY as follows using the delimiters:
    
    [[TITLE_START]]
    (Insert Page Title Here)
    [[TITLE_END]]
    
    [[CONTENT_START]]
    (Insert Extracted Content Here. Length must be sufficient for analysis.)
    [[CONTENT_END]]
  `;

  const ai = getGenAI();
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        tools: [{ googleSearch: {} }],
        temperature: 0.1, // Low temp for extraction
      }
    });

    const text = response.text || "";
    
    // Extract Grounding Links
    const links: string[] = [];
    const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
    if (chunks) {
      chunks.forEach((chunk: any) => {
        if (chunk.web?.uri) links.push(chunk.web.uri);
      });
    }
    const uniqueLinks = Array.from(new Set(links));

    // Robust Parsing using Delimiters
    const titleMatch = text.match(/\[\[TITLE_START\]\]([\s\S]*?)\[\[TITLE_END\]\]/);
    const contentMatch = text.match(/\[\[CONTENT_START\]\]([\s\S]*?)\[\[CONTENT_END\]\]/);

    const title = titleMatch 
      ? titleMatch[1].trim() 
      : (text.match(/Title:\s*(.*)/i)?.[1]?.trim() || `Source: ${new URL(url).hostname}`);
      
    let content = contentMatch 
      ? contentMatch[1].trim() 
      : text.replace(/\[\[.*?\]\]/g, '').trim(); 

    // Validation: If content is too short or looks like an error, try to salvage
    if (!content || content.length < 50) {
       const cleanText = text.replace(/\[\[.*?\]\]/g, '').trim();
       if (cleanText.length > 50) {
         content = cleanText;
       } else {
         throw new Error("CONTENT_NOT_FOUND"); 
       }
    }

    return { title, content, links: uniqueLinks };
  } catch (error: any) {
    console.error("URL Extraction Error:", error);
    if (error.message?.includes("candidates") || error.message?.includes("safety")) throw new Error("SAFETY_ERROR");
    if (error.message?.includes("404")) throw new Error("CONTENT_NOT_FOUND");
    throw error;
  }
};

/**
 * --------------------------------------------------------------------------------
 * MULTI-LLM SUPPORT HANDLERS
 * --------------------------------------------------------------------------------
 */

// OpenAI Compatible (OpenAI, Grok, Perplexity)
const callOpenAICompatible = async (apiKey: string, baseUrl: string, model: string, systemPrompt: string, userPrompt: string, jsonMode: boolean = false) => {
  if (!apiKey) throw new Error("API Key is missing for the selected provider.");
  
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${apiKey}`
  };

  const body: any = {
    model: model,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt }
    ]
  };

  if (jsonMode) {
    body.response_format = { type: "json_object" };
  }

  try {
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body)
    });

    if (!response.ok) {
      const errData = await response.json();
      throw new Error(errData.error?.message || `API Error: ${response.status}`);
    }

    const data = await response.json();
    return data.choices[0].message.content;
  } catch (e: any) {
    console.error("LLM Call Error:", e);
    throw new Error(e.message || "Provider API call failed");
  }
};

// Anthropic (Claude)
const callAnthropic = async (apiKey: string, model: string, systemPrompt: string, userPrompt: string) => {
  if (!apiKey) throw new Error("Anthropic API Key is missing.");

  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
        // IMPORTANT: This header is required for client-side calls to Anthropic
        'anthropic-dangerously-allow-browser-requests': 'true' 
      },
      body: JSON.stringify({
        model: model,
        max_tokens: 4096,
        system: systemPrompt,
        messages: [{ role: "user", content: userPrompt }]
      })
    });

    if (!response.ok) {
      const err = await response.json();
      throw new Error(err.error?.message || "Anthropic API Failed");
    }

    const data = await response.json();
    return data.content[0].text;
  } catch (e: any) {
    console.error("Claude Error:", e);
    throw new Error(e.message);
  }
};

// Ollama (Local)
const callOllama = async (host: string, model: string, systemPrompt: string, userPrompt: string, jsonMode: boolean = false) => {
  const url = host ? `${host.replace(/\/$/, '')}/api/chat` : 'http://localhost:11434/api/chat';
  
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ],
        stream: false,
        format: jsonMode ? 'json' : undefined
      })
    });

    if (!response.ok) throw new Error(`Ollama Error: ${response.statusText}`);
    const data = await response.json();
    return data.message.content;
  } catch (e: any) {
    console.error("Ollama Error:", e);
    if (e.message.includes("Failed to fetch")) {
      throw new Error("Ollama 연결 실패. Ollama가 실행 중인지 확인하고, OLLAMA_ORIGINS 환경 변수를 설정해주세요.");
    }
    throw new Error(e.message);
  }
};

/**
 * --------------------------------------------------------------------------------
 * MAIN FUNCTIONS (DISPATCHER)
 * --------------------------------------------------------------------------------
 */

/**
 * Analyzes style using the active provider.
 * Implements the 5-Level Persona Database Hierarchy (Academic Framework + Variance)
 */
export const analyzeStyle = async (sources: SourceMaterial[]): Promise<DigitalTwinProfile> => {
  const styleSources = sources.filter(s => s.category === 'STYLE');
  if (styleSources.length === 0) throw new Error("분석할 '말투 학습용(Style)' 소스 데이터가 없습니다.");

  const combinedText = styleSources.map(s => `[Title: ${s.title}]\n${s.content}`).join("\n\n---\n\n");
  const { provider, apiKey } = getProviderConfig();

  // MASTER PROMPT: Based on 5-Level Persona Database Hierarchy
  const systemInstruction = `
    You are an expert Psycholinguist and Discourse Analyst specializing in creating "Digital Twins" for Korean content creators.
    Your task is to analyze the provided text samples to construct a comprehensive Persona Database based on the 5-Level Hierarchy Academic Framework.

    ### The Framework:
    
    **Level 1: Core Identity (The Psychological Root)**
    - Core Values: Self-direction, Relational, Achievement, etc.
    - Worldview: Optimism vs Cynicism, Determinism vs Free Will.
    
    **Level 2: Expression Style (The Surface Layer)**
    - Tone: Attitude (Affect, Judgement).
    - Diction: Lexical sophistication, Semantic fields (e.g., using 'insight' vs 'gg꿀tip').
    - Rhythm: Sentence length variation.

    **Level 3: Structural Patterns (The Discourse Layer)**
    - Logic: Deductive/Inductive reasoning.
    - Narrative: Storytelling structure (e.g., Hook -> Story -> Lesson).
    - Persuasion: Rhetorical devices used.

    **Level 4: Contextual Variations (The Adaptive Layer)**
    - Adaptability: Shifts based on audience.

    **Level 5: Variance & Imperfection (The Human Touch - CRITICAL)**
    *Identify the flaws/quirks that make it human.*
    - **Sentence Endings (Eomi)**: Analyze the specific mix of '~다', '~요', '~죠', '~함/음' (noun endings). Does the author mix polite and plain forms?
    - **Punctuation DNA**: Specific habits like '...', '?!', '^^', 'ㅠㅠ', or using tildes '~'.
    - **Visual Rhythm**: Preference for short single-line paragraphs vs dense text blocks.
    - **Start Patterns**: Do they use specific conjunctions (Geunde, Soljikhi) frequently at the start?
    - **Human Quirks**: Parenthetical asides (like this), self-correction, or slang usage.

    ### Instruction:
    Analyze the texts deeply. Look beyond surface-level words.
    Return a strictly structured JSON object.
  `;

  const userPrompt = `
    Analyze the following texts (max 50000 chars):
    ${combinedText.substring(0, 50000)}

    Output JSON matching this schema:
    {
      "tone": ["string", "string"], 
      "keywords": ["string", "string"], 
      "sentenceStructure": "string",
      "targetAudience": "string",
      "analysisRaw": "string",
      "deepAnalysis": {
        "level1_core": { "coreValues": ["string"], "worldview": "string", "selfConcept": "string" },
        "level2_style": { 
          "tone": { "attitude": "string", "engagement": "string" },
          "diction": { "complexity": "string", "preferredSemantics": ["string"] },
          "rhythm": "string"
        },
        "level3_structure": { "logic": "string", "narrative": "string", "persuasion": ["string"] },
        "level4_context": { "situationalAdaptability": "string", "audienceDesign": "string" },
        "level5_variance": {
           "sentenceBreathing": "string",
           "endingHabits": ["string"],
           "startPatterns": "string",
           "humanQuirks": ["string"]
        }
      }
    }
  `;

  // Define Schema for Gemini (Used in both main and fallback)
  const analysisResponseSchema: Schema = {
    type: Type.OBJECT,
    properties: {
      tone: { type: Type.ARRAY, items: { type: Type.STRING } },
      keywords: { type: Type.ARRAY, items: { type: Type.STRING } },
      sentenceStructure: { type: Type.STRING },
      targetAudience: { type: Type.STRING },
      analysisRaw: { type: Type.STRING },
      deepAnalysis: {
        type: Type.OBJECT,
        properties: {
          level1_core: {
            type: Type.OBJECT,
            properties: {
              coreValues: { type: Type.ARRAY, items: { type: Type.STRING } },
              worldview: { type: Type.STRING },
              selfConcept: { type: Type.STRING }
            }
          },
          level2_style: {
            type: Type.OBJECT,
            properties: {
              tone: {
                type: Type.OBJECT,
                properties: {
                  attitude: { type: Type.STRING },
                  engagement: { type: Type.STRING }
                }
              },
              diction: {
                type: Type.OBJECT,
                properties: {
                  complexity: { type: Type.STRING },
                  preferredSemantics: { type: Type.ARRAY, items: { type: Type.STRING } }
                }
              },
              rhythm: { type: Type.STRING }
            }
          },
          level3_structure: {
            type: Type.OBJECT,
            properties: {
              logic: { type: Type.STRING },
              narrative: { type: Type.STRING },
              persuasion: { type: Type.ARRAY, items: { type: Type.STRING } }
            }
          },
          level4_context: {
            type: Type.OBJECT,
            properties: {
              situationalAdaptability: { type: Type.STRING },
              audienceDesign: { type: Type.STRING }
            }
          },
          level5_variance: {
            type: Type.OBJECT,
            properties: {
              sentenceBreathing: { type: Type.STRING },
              endingHabits: { type: Type.ARRAY, items: { type: Type.STRING } },
              startPatterns: { type: Type.STRING },
              humanQuirks: { type: Type.ARRAY, items: { type: Type.STRING } }
            }
          }
        }
      }
    },
    required: ["tone", "keywords", "sentenceStructure", "targetAudience", "analysisRaw", "deepAnalysis"]
  };

  let responseText = "";

  // 1. Gemini (Recommended for this complex task)
  if (provider === 'GEMINI') {
    const ai = getGenAI();
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-3-pro-preview', // High reasoning model required
        contents: userPrompt,
        config: {
          systemInstruction: systemInstruction,
          thinkingConfig: { thinkingBudget: 8192 }, // Increased budget for deeper analysis
          responseMimeType: "application/json",
          responseSchema: analysisResponseSchema
        }
      });
      responseText = response.text || "";
    } catch (error) {
      console.warn("Gemini 3 Pro Analysis Failed, falling back to Flash...", error);
      // Fallback to Flash (Disable thinking to avoid instability on preview features)
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: userPrompt,
        config: {
          systemInstruction: systemInstruction,
          responseMimeType: "application/json",
          responseSchema: analysisResponseSchema
        }
      });
      responseText = response.text || "";
    }
  } 
  
  // 2. Other Providers (Fallback to JSON Mode)
  else if (provider === 'OPENAI') {
    responseText = await callOpenAICompatible(apiKey || '', 'https://api.openai.com/v1', 'gpt-4o', systemInstruction, userPrompt, true);
  }
  else if (provider === 'CLAUDE') {
    responseText = await callAnthropic(apiKey || '', 'claude-3-5-sonnet-latest', systemInstruction, userPrompt);
  }
  else if (provider === 'GROK') {
    responseText = await callOpenAICompatible(apiKey || '', 'https://api.x.ai/v1', 'grok-2-latest', systemInstruction, userPrompt, true);
  }
  else if (provider === 'PERPLEXITY') {
    responseText = await callOpenAICompatible(apiKey || '', 'https://api.perplexity.ai', 'llama-3.1-sonar-large-128k-online', systemInstruction, userPrompt, false);
  }
  else if (provider === 'OLLAMA') {
    responseText = await callOllama(apiKey || '', 'llama3', systemInstruction, userPrompt, true);
  }

  if (!responseText) throw new Error("분석 결과를 생성하지 못했습니다.");

  try {
    // Robust cleanup for JSON parsing (removes markdown code blocks if present)
    const jsonStr = responseText.replace(/```json\n?|\n?```/g, '').trim();
    const profile = JSON.parse(jsonStr) as DigitalTwinProfile;
    profile.analyzedAt = Date.now();
    return profile;
  } catch (e) {
    console.error("JSON Parse Error", responseText);
    throw new Error("AI 응답을 처리하는 중 오류가 발생했습니다. (JSON Parsing Failed)");
  }
};

/**
 * Phase 3: Determines Generation Configuration based on Deep Analysis & Variance
 * "Human Touch Entropy Control"
 */
const determineGenerationConfig = (profile: DigitalTwinProfile, type: ContentType, hasExperience: boolean) => {
  // Default Balanced State
  let temperature = 0.7;
  let topK = 40;
  let topP = 0.95;
  let entropyFactors: string[] = [];

  // 1. Analyze Deep Profile for "Entropy Score"
  if (profile.deepAnalysis) {
    const da = profile.deepAnalysis;
    const toneAttitude = da.level2_style.tone.attitude.toLowerCase();
    const variance = da.level5_variance;

    // A. Tone Analysis (+ for Creative, - for Analytical)
    const creativeKeywords = ['creative', 'witty', 'emotional', 'casual', 'humorous', 'sarcastic', 'friendly', 'conversational', 'storytelling'];
    const analyticalKeywords = ['professional', 'academic', 'dry', 'objective', 'formal', 'structured', 'concise', 'informative'];

    let toneScore = 0;
    creativeKeywords.forEach(k => { if (toneAttitude.includes(k)) toneScore += 0.1; });
    analyticalKeywords.forEach(k => { if (toneAttitude.includes(k)) toneScore -= 0.1; });

    // B. Variance Analysis (+ for Human Quirks)
    let varianceScore = 0;
    if (variance) {
        // More quirks = higher entropy needed
        if (variance.humanQuirks && variance.humanQuirks.length > 0) {
            varianceScore += 0.1 * Math.min(variance.humanQuirks.length, 3);
        }
        // Varied sentence breathing
        if (variance.sentenceBreathing && (variance.sentenceBreathing.includes('varied') || variance.sentenceBreathing.includes('mix'))) {
            varianceScore += 0.1;
        }
        // Non-standard endings
        if (variance.endingHabits && variance.endingHabits.some(h => h.includes('함') || h.includes('음') || h.includes('...'))) {
            varianceScore += 0.1;
        }
    }

    // C. Calculate Final Entropy Modifier
    const totalEntropy = toneScore + varianceScore;
    
    // D. Apply to Temperature (Base 0.7)
    // Range: 0.3 (Very Strict) to 1.3 (Very Creative/Chaotic)
    temperature = 0.7 + totalEntropy;
    temperature = Math.max(0.3, Math.min(1.3, temperature)); // Clamp

    // E. Apply to Top-K (Sampling Diversity)
    // Higher Top-K allows less probable words (more human-like unpredictability)
    if (totalEntropy > 0.3) {
        topK = 80;
        entropyFactors.push("High Variance");
    } else if (totalEntropy < -0.2) {
        topK = 20; // Strict vocabulary
        entropyFactors.push("High Consistency");
    }
  } else {
    // Legacy fallback
    const toneStr = profile.tone.join(' ').toLowerCase();
    if (toneStr.includes('witty') || toneStr.includes('friendly')) temperature = 0.85;
    if (toneStr.includes('professional')) temperature = 0.4;
  }

  // 2. Task-based Overrides
  if (type === ContentType.X_THREAD || type === ContentType.THREADS) {
    temperature = Math.min(temperature + 0.15, 1.2); // Social needs distinct voice
  }
  if (type === ContentType.PRESS_RELEASE || type === ContentType.SUMMARY) {
    temperature = Math.max(0.2, temperature - 0.3); // Strict facts
    topK = 10;
  }

  // 3. Experience Injection Boost (Phase 1 Logic Integrated)
  if (hasExperience) {
    // Storytelling requires higher temperature to weave the episode naturally
    temperature = Math.max(temperature, 0.85); 
    topP = 0.98; // Allow slightly more tail probability for unique story elements
  }

  // Round for cleaner logs/usage
  temperature = Math.round(temperature * 100) / 100;

  console.log(`[Auto-Entropy] Temp: ${temperature}, TopK: ${topK}, Factors: ${entropyFactors.join(', ')}`);

  return {
    temperature,
    topK,
    topP
  };
};

/**
 * Generates content using the active provider.
 */
export const generateContent = async (
  profile: DigitalTwinProfile, 
  sources: SourceMaterial[], 
  topic: string, 
  type: ContentType,
  onStream?: (chunk: string) => void,
  specificSourceIds?: string[],
  experienceContext?: string // Phase 1: Experience Injection
): Promise<string> => {
  const { provider, apiKey } = getProviderConfig();
  
  // 1. Filter Knowledge Sources
  let knowledgeSources: SourceMaterial[] = [];
  
  if (specificSourceIds && specificSourceIds.length > 0) {
    knowledgeSources = sources.filter(s => 
      s.category === 'KNOWLEDGE' && specificSourceIds.includes(s.id)
    );
  } else {
    knowledgeSources = sources.filter(s => s.category === 'KNOWLEDGE');
  }

  const styleSources = sources.filter(s => s.category === 'STYLE');

  // --- RELEVANCE SCORING LOGIC ---
  const scoredKnowledge = knowledgeSources.map(source => {
    const keywords = topic.toLowerCase().split(/\s+/).filter(w => w.length > 1);
    let score = 0;
    const titleLower = source.title.toLowerCase();
    const contentLower = source.content.toLowerCase();

    keywords.forEach(word => {
      if (titleLower.includes(word)) score += 5;
    });

    const checkContent = contentLower.substring(0, 5000);
    keywords.forEach(word => {
      const matches = checkContent.split(word).length - 1;
      score += matches;
    });

    const daysOld = (Date.now() - source.dateAdded) / (1000 * 60 * 60 * 24);
    score += Math.max(0, 5 - (daysOld * 0.1));

    if (specificSourceIds?.includes(source.id)) {
      score += 100;
    }

    return { source, score };
  });

  scoredKnowledge.sort((a, b) => b.score - a.score);

  // --- CONTEXT ASSEMBLY ---
  const MAX_TOTAL_CONTEXT_CHARS = 200000;
  const MAX_SOURCE_CHARS = 30000; 
  
  let currentChars = 0;
  const selectedContextParts: string[] = [];

  for (const item of scoredKnowledge) {
    if (currentChars >= MAX_TOTAL_CONTEXT_CHARS) break;
    const contentChunk = item.source.content.substring(0, MAX_SOURCE_CHARS);
    const sourceUrl = item.source.metadata?.url || item.source.metadata?.links?.[0] || '';
    const sourceRef = sourceUrl ? ` (${sourceUrl})` : '';
    const contextEntry = `[Source (Relevance: ${item.score.toFixed(1)}): ${item.source.title}${sourceRef}]\n${contentChunk}`;
    selectedContextParts.push(contextEntry);
    currentChars += contextEntry.length;
  }

  const contextSample = selectedContextParts.join("\n\n");
  const styleSample = styleSources
    .slice(0, 3)
    .map(s => `[Style Example: ${s.title}]\n${s.content.substring(0, 2000)}`)
    .join("\n\n");

  // Deep Analysis Injection
  let profileContext = "";
  if (profile.deepAnalysis) {
    const da = profile.deepAnalysis;
    profileContext = `
      === DEEP STYLE DNA (Strictly adhere to this) ===
      1. Core Identity:
         - Values: ${da.level1_core.coreValues.join(', ')}
         - Worldview: ${da.level1_core.worldview}
      2. Expression Style:
         - Tone: ${da.level2_style.tone.attitude} (Engagement: ${da.level2_style.tone.engagement})
         - Diction: ${da.level2_style.diction.complexity}
         - Rhythm: ${da.level2_style.rhythm}
      3. Structure:
         - Logic: ${da.level3_structure.logic}
         - Persuasion: ${da.level3_structure.persuasion.join(', ')}
      4. Context:
         - Audience Design: ${da.level4_context.audienceDesign}
    `;
    
    // Add Level 5 Variance Instructions if available
    if (da.level5_variance) {
      profileContext += `
      5. Variance (Human Imperfections & Habits):
         - Sentence Endings: ${da.level5_variance.endingHabits.join(', ')} (STRICTLY MIMIC THIS)
         - Breathing/Pacing: ${da.level5_variance.sentenceBreathing}
         - Punctuation & Quirks: ${da.level5_variance.humanQuirks.join(', ')}
         - Start Patterns: ${da.level5_variance.startPatterns}
      `;
    }
  } else {
    // Fallback for old profiles
    profileContext = `
      Tone: ${profile.tone.join(", ")}
      Keywords: ${profile.keywords.join(", ")}
      Structure: ${profile.sentenceStructure}
      Audience: ${profile.targetAudience}
    `;
  }

  let formatInstruction = "";
  switch (type) {
    case ContentType.BLOG:
      formatInstruction = "Structure: SEO-friendly Blog Post. Use Markdown headers (H1, H2, H3), bullet points, and short paragraphs. Focus on readability and depth.";
      break;
    case ContentType.INSTAGRAM:
      formatInstruction = "Structure: Instagram Caption. Engaging hook (first line is critical), spacing for readability, relevant emojis, and 5-10 targeted hashtags at the very end. Casual, visual tone. Length: 150-300 words.";
      break;
    case ContentType.LINKEDIN:
      formatInstruction = "Structure: LinkedIn Post. Professional yet personal. Use line breaks for readability. Start with a strong hook or insight. End with a thought-provoking question or call to action.";
      break;
    case ContentType.X_THREAD:
      formatInstruction = "Structure: X (Twitter) Thread. A series of connected short posts. CRITICAL constraint: Each individual post MUST be strictly under 280 characters. Use '---' or '(1/N)' to separate tweets clearly. Tone: Fast-paced, punchy, conversational. No long paragraphs.";
      break;
    case ContentType.THREADS:
      formatInstruction = "Structure: Threads Post. Conversational, stream-of-consciousness style. CRITICAL constraint: Total length MUST be under 500 characters. If the topic requires more depth, split into a numbered thread (e.g., 1/3, 2/3). Casual, inviting, no hashtags in body.";
      break;
    case ContentType.YOUTUBE_SCRIPT:
      formatInstruction = "Structure: YouTube Video Script (Long-form). Include [Intro], [Body], and [Outro]. Use spoken language, colloquialisms, and indicate visual cues if necessary (e.g., [Cut to B-Roll]).";
      break;
    case ContentType.SHORT_FORM_SCRIPT:
      formatInstruction = "Structure: Short-form Video Script (TikTok/Reels/Shorts). Under 60 seconds reading time (approx 150-200 words). Fast-paced. Hook in the first 3 seconds. Visual descriptions in brackets. Very colloquial.";
      break;
    case ContentType.PODCAST_SCRIPT:
      formatInstruction = "Structure: Podcast Script/Outline. Audio-first format. Conversational, natural flow, pauses, and clear structure for listening. Use spoken grammar.";
      break;
    case ContentType.EMAIL:
      formatInstruction = "Structure: Professional Email. Subject line included. Clear purpose, persuasive body, and professional sign-off.";
      break;
    default:
      formatInstruction = `Structure: ${type}. Adapt the style accordingly.`;
  }

  // --- EXPERIENCE INJECTION (STORY ANCHORING) ---
  let experienceConstraint = "";
  if (experienceContext) {
    experienceConstraint = `
    *** STORY ANCHOR (HIGHEST PRIORITY) ***
    The user has provided a specific personal experience/episode to anchor this content:
    "${experienceContext}"
    
    MANDATORY RULES:
    1. You MUST start the content immediately with this experience/episode. Use it as the "Hook".
    2. Do NOT write a generic introduction (e.g., "Today we will talk about..."). Dive straight into the story.
    3. Narrate the experience using the author's voice/style (1st person perspective).
    4. Connect the story to the main topic naturally ONLY AFTER telling the story.
    `;
  }

  // --- CALCULATE DYNAMIC CONFIG ---
  const config = determineGenerationConfig(profile, type, !!experienceContext);

  // --- ADAPTIVE SYSTEM PROMPT ---
  const systemPrompt = `
    Act as the "Digital Twin" of the author. 
    You MUST mimic their specific tone, vocabulary, and sentence structure perfectly.
    Use the provided 'Deep Style DNA' (especially Level 5 Variance) to guide your psychological and linguistic choices.
    
    CRITICAL INSTRUCTION - "ANTI-AVERAGE & STRUCTURE BREAKER":
    - Do NOT write like a generic AI. Do NOT use standard AI transitions like "In conclusion", "Moreover", "Furthermore", "To summarize".
    - Do NOT start with a dictionary definition unless the profile style explicitly does so.
    - BREAK THE MOLD: Mix short and long sentences aggressively to match the author's 'Breathing' pattern.
    - USE IMPERFECTIONS: If the author uses fragments, parentheses, or specific start patterns (e.g., starting sentences with conjunctions), USE THEM.
    - BE RAW: If the tone is casual, allow for colloquialisms and slight grammatical looseness typical of spoken language.
    
    ${config.temperature > 0.8 ? "**HIGH VARIANCE MODE:** The user profile indicates a creative/unpredictable style. Be bold. Use sentence fragments. Mimic human inconsistency." : ""}

    NEGATIVE CONSTRAINT - NO PARENTHETICAL TRANSLATIONS:
    - Absolutely DO NOT provide translations in parentheses.
    - Incorrect examples: "단어(word)", "지휘관의 의도(Commander's Intent)".
    - Only use parentheses if they are part of the author's natural style for non-translation purposes (e.g. asides).

    ${experienceConstraint ? "NOTE: A Story Anchor is present. Prioritize the user's experience over general facts." : ""}
  `;

  const userPrompt = `
    === PROFILE ===
    ${profileContext}

    === STYLE SAMPLES ===
    ${styleSample}

    === KNOWLEDGE BASE (Prioritized by Relevance) ===
    ${contextSample || "Use general knowledge."}

    === TASK ===
    Topic: "${topic}"
    Format Instruction: ${formatInstruction}
    Language: Korean (default).
    Output: Only the content body.

    ${experienceConstraint}
  `;

  // 1. Gemini
  if (provider === 'GEMINI') {
    const ai = getGenAI();
    
    if (onStream) {
      const response = await ai.models.generateContentStream({
        model: 'gemini-3-pro-preview',
        contents: userPrompt,
        config: {
          systemInstruction: systemPrompt,
          temperature: config.temperature,
          topK: config.topK,
          topP: config.topP,
          thinkingConfig: { thinkingBudget: 2048 }
        }
      });
      
      let fullText = "";
      for await (const chunk of response) {
        const chunkText = chunk.text;
        if (chunkText) {
          fullText += chunkText;
          onStream(chunkText);
        }
      }
      return fullText || "생성 실패";
    } else {
      const response = await ai.models.generateContent({
        model: 'gemini-3-pro-preview',
        contents: userPrompt,
        config: {
          systemInstruction: systemPrompt,
          temperature: config.temperature,
          topK: config.topK,
          topP: config.topP,
          thinkingConfig: { thinkingBudget: 2048 }
        }
      });
      return response.text || "생성 실패";
    }
  }

  // 2. OpenAI
  else if (provider === 'OPENAI') {
    const res = await callOpenAICompatible(apiKey || '', 'https://api.openai.com/v1', 'gpt-4o', systemPrompt, userPrompt);
    if (onStream) onStream(res);
    return res;
  }

  // 3. Claude
  else if (provider === 'CLAUDE') {
    const res = await callAnthropic(apiKey || '', 'claude-3-5-sonnet-latest', systemPrompt, userPrompt);
    if (onStream) onStream(res);
    return res;
  }

  // 4. Grok
  else if (provider === 'GROK') {
    const res = await callOpenAICompatible(apiKey || '', 'https://api.x.ai/v1', 'grok-2-latest', systemPrompt, userPrompt);
    if (onStream) onStream(res);
    return res;
  }

  // 5. Perplexity
  else if (provider === 'PERPLEXITY') {
    const res = await callOpenAICompatible(apiKey || '', 'https://api.perplexity.ai', 'llama-3.1-sonar-large-128k-online', systemPrompt, userPrompt);
    if (onStream) onStream(res);
    return res;
  }

  // 6. Ollama
  else if (provider === 'OLLAMA') {
    const res = await callOllama(apiKey || '', 'llama3', systemPrompt, userPrompt);
    if (onStream) onStream(res);
    return res;
  }

  return "Provider not supported";
};

/**
 * --------------------------------------------------------------------------------
 * LONG FORM BLOG GENERATION FUNCTIONS
 * --------------------------------------------------------------------------------
 */

// 1. Generate Outline (Table of Contents) - UPDATED with Deep Analysis & Story Anchor
export const generateBlogOutline = async (
  topic: string, 
  profile: DigitalTwinProfile,
  experienceContext?: string // Added Story Anchor
): Promise<OutlineItem[]> => {
  const ai = getGenAI();
  
  // Construct Deep Context for better structuring
  let profileContext = "";
  if (profile.deepAnalysis) {
     const da = profile.deepAnalysis;
     profileContext = `
        Values: ${da.level1_core.coreValues.join(', ')}
        Tone: ${da.level2_style.tone.attitude}
        Logic: ${da.level3_structure.logic}
        Narrative: ${da.level3_structure.narrative}
     `;
  } else {
     profileContext = `Tone: ${profile.tone.join(', ')}`;
  }

  // Phase 1: Inject Experience into Outline Prompt
  let experienceInstruction = "";
  if (experienceContext) {
    experienceInstruction = `
    *** CORE STORY ANCHOR ***
    The user provided this specific experience: "${experienceContext}".
    CRITICAL: Ensure this story is integrated into the outline. 
    It MUST be the main hook in the Introduction or the very first body paragraph.
    `;
  }

  const prompt = `
    Create a detailed blog post outline for the topic: "${topic}".
    
    User Profile (Style DNA):
    ${profileContext}
    
    ${experienceInstruction}
    
    Structure the outline with 4 to 8 distinct chapters/sections.
    The structure should reflect the user's "Logic" and "Narrative" style defined above.
    
    Return ONLY a JSON array.
  `;

  // Upgraded to Pro model for better structural reasoning
  const response = await ai.models.generateContent({
    model: 'gemini-3-pro-preview', 
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            id: { type: Type.STRING },
            title: { type: Type.STRING },
            description: { type: Type.STRING },
          },
          required: ["id", "title", "description"]
        }
      }
    }
  });

  return JSON.parse(response.text || "[]");
};

// 2. Generate Section Content - UPDATED with Deep Analysis & Experience Hook
export const generateBlogSection = async (
  topic: string,
  section: OutlineItem,
  profile: DigitalTwinProfile,
  previousContentSummary: string,
  sources: SourceMaterial[],
  isFirstSection: boolean = false, // Added to trigger hook
  experienceContext?: string // Added story anchor
): Promise<string> => {
  const ai = getGenAI();
  
  // Reuse context logic (Simplified for section)
  const knowledgeText = sources
    .filter(s => s.category === 'KNOWLEDGE')
    .map(s => s.content.substring(0, 5000))
    .join("\n\n");
  
  // Deep Analysis Injection (Full)
  let profileContext = "";
  if (profile.deepAnalysis) {
    const da = profile.deepAnalysis;
    profileContext = `
      === DEEP STYLE DNA (Strictly adhere to this) ===
      1. Core Identity:
         - Values: ${da.level1_core.coreValues.join(', ')}
         - Worldview: ${da.level1_core.worldview}
      2. Expression Style:
         - Tone: ${da.level2_style.tone.attitude} (Engagement: ${da.level2_style.tone.engagement})
         - Diction: ${da.level2_style.diction.complexity}
         - Rhythm: ${da.level2_style.rhythm}
      3. Structure:
         - Logic: ${da.level3_structure.logic}
         - Persuasion: ${da.level3_structure.persuasion.join(', ')}
      4. Context:
         - Audience Design: ${da.level4_context.audienceDesign}
    `;
    // Level 5 Variance Injection
    if (da.level5_variance) {
      profileContext += `
      5. Variance (Human Imperfections & Habits):
         - Sentence Endings: ${da.level5_variance.endingHabits.join(', ')} (STRICTLY MIMIC THIS)
         - Breathing/Pacing: ${da.level5_variance.sentenceBreathing}
         - Punctuation & Quirks: ${da.level5_variance.humanQuirks.join(', ')}
         - Start Patterns: ${da.level5_variance.startPatterns}
      `;
    }
  } else {
    // Fallback
    profileContext = `
      Tone: ${profile.tone.join(', ')}
      Keywords: ${profile.keywords.join(', ')}
      Sentence Structure: ${profile.sentenceStructure}
    `;
  }

  // Phase 1: Experience Constraint (Only for first section if provided)
  let experienceConstraint = "";
  if (isFirstSection && experienceContext) {
     experienceConstraint = `
     *** CRITICAL INSTRUCTION (STORY HOOK) ***
     Start this section immediately with the following personal story/experience provided by the user:
     "${experienceContext}"
     
     Rules:
     1. Do NOT summarize it. Narrate it as if you are the protagonist (the user).
     2. Connect it to the main topic naturally after telling the story.
     3. Do NOT write a generic introduction. Start with the story.
     `;
  }

  const prompt = `
    You are writing a section for a long-form blog post.
    Topic: "${topic}"
    Current Section: "${section.title}" - ${section.description}
    
    ${profileContext}

    Context from previous sections:
    ${previousContentSummary || "This is the first section."}

    Knowledge Base:
    ${knowledgeText.substring(0, 20000)}

    Task:
    Write the body content for this section.
    - IMPORTANT: Do NOT repeat the section title as a header (H1, H2, H3) at the beginning. Start writing the paragraph content immediately.
    - Do NOT write a general introduction or conclusion for the whole post.
    - Focus ONLY on this section's topic.
    - Write about 400-600 words.
    - Use Markdown formatting.
    - Apply the "Variance" and "Imperfections" defined in the Style DNA to make it sound human and unpolished.
    - **ANTI-TEMPLATE**: Do not use "In conclusion", "To summarize", or generic AI transitions. Use the author's specific transition habits.
    - **NO PARENTHETICAL TRANSLATIONS**: Do not translate words in parentheses like "단어(word)". Write only the target language term naturally.

    ${experienceConstraint}
  `;

  // Auto Entropy for Long Form
  // We reuse the logic but inline here or call helper
  const config = determineGenerationConfig(profile, ContentType.BLOG, !!experienceConstraint);

  const response = await ai.models.generateContent({
    model: 'gemini-3-pro-preview', // High quality for writing
    contents: prompt,
    config: {
      temperature: config.temperature,
      topK: config.topK,
      topP: config.topP,
      thinkingConfig: { thinkingBudget: 1024 }
    }
  });

  return response.text || "";
};

// 3. Generate Final Metadata (Title, Intro, Outro, Summary)
export const generateBlogMetadata = async (
  fullBodyText: string,
  profile: DigitalTwinProfile
): Promise<{ title: string; intro: string; outro: string; summary: string }> => {
  const ai = getGenAI();
  const prompt = `
    Based on the following blog post body, generate the missing pieces to complete the article.
    
    Body Content:
    ${fullBodyText.substring(0, 30000)}... (truncated)

    Author Style: ${profile.tone.join(', ')}

    Requirements:
    1. Title: Catchy, under 60 characters, click-worthy.
    2. Intro: A hook (100 words) that introduces the topic and matches the body's flow.
    3. Outro: A conclusion (100 words) that summarizes and gives a call to action.
    4. Summary: 3-5 bullet points summarizing the key takeaways.

    Return JSON.
  `;

  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash',
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          intro: { type: Type.STRING },
          outro: { type: Type.STRING },
          summary: { type: Type.STRING },
        },
        required: ["title", "intro", "outro", "summary"]
      }
    }
  });

  return JSON.parse(response.text || "{}");
};

// 4. Generate Thumbnail Image
export const generateBlogThumbnail = async (topic: string, summary: string): Promise<string | null> => {
  const ai = getGenAI();
  const prompt = `
    Create a high-quality, minimalistic, and professional blog post thumbnail image.
    Topic: ${topic}
    Context: ${summary}
    Style: Modern, abstract, clean lines, suitable for a tech or business blog. No text on image.
  `;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image', // Or 'imagen-3.0-generate-001' if available/preferred
      contents: { parts: [{ text: prompt }] },
      config: {
        imageConfig: {
          aspectRatio: "16:9",
          // imageSize: "1K" // Only for Pro model
        }
      }
    });

    // Check for inline data (Base64)
    for (const part of response.candidates?.[0]?.content?.parts || []) {
      if (part.inlineData) {
        return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
      }
    }
    return null;
  } catch (e) {
    console.error("Image generation failed", e);
    return null;
  }
};

/**
 * TEST API CONNECTION
 * Used to verify if the custom API key works.
 */
export const testApiConnection = async (provider: AiProvider, apiKey: string): Promise<boolean> => {
  if (!apiKey) return false;

  const testSystem = "You are a test bot. Reply with 'OK'.";
  const testUser = "Test connection.";

  try {
    if (provider === 'GEMINI') {
      const ai = new GoogleGenAI({ apiKey });
      await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: 'test',
      });
      return true;
    } 
    else if (provider === 'OPENAI') {
      await callOpenAICompatible(apiKey, 'https://api.openai.com/v1', 'gpt-3.5-turbo', testSystem, testUser);
      return true;
    }
    else if (provider === 'CLAUDE') {
      await callAnthropic(apiKey, 'claude-3-haiku-20240307', testSystem, testUser);
      return true;
    }
    else if (provider === 'GROK') {
      await callOpenAICompatible(apiKey, 'https://api.x.ai/v1', 'grok-beta', testSystem, testUser);
      return true;
    }
    else if (provider === 'PERPLEXITY') {
      await callOpenAICompatible(apiKey, 'https://api.perplexity.ai', 'llama-3-sonar-small-32k-online', testSystem, testUser);
      return true;
    }
    else if (provider === 'OLLAMA') {
      await callOllama(apiKey, 'llama3', testSystem, testUser);
      return true;
    }
    return false;
  } catch (error) {
    console.error("Connection Test Failed:", error);
    throw error;
  }
};
