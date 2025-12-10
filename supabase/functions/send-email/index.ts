import { serve } from "https://deno.land/std@0.168.0/http/server.ts"

declare const Deno: {
  env: {
    get(key: string): string | undefined;
  };
};

const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY')
const BREVO_API_KEY = Deno.env.get('BREVO_API_KEY')
// Optional: Allow configuring the sender email via env var
const RESEND_FROM_EMAIL = Deno.env.get('RESEND_FROM_EMAIL') || 'onboarding@resend.dev'
const BREVO_SENDER_EMAIL = Deno.env.get('BREVO_SENDER_EMAIL') || 'noreply@seo-i.app'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface EmailRequest {
  to: string;
  subject: string;
  html: string;
}

// Resend API Types
interface ResendSuccessResponse {
  id: string;
}

interface ResendErrorResponse {
  name: string;
  message: string;
  statusCode?: number;
}

// Brevo API Types
interface BrevoEmailRequest {
  sender: {
    name?: string;
    email: string;
  };
  to: {
    email: string;
    name?: string;
  }[];
  subject: string;
  htmlContent: string;
}

interface BrevoSuccessResponse {
  messageId: string;
}

interface BrevoErrorResponse {
  code: string;
  message: string;
}

// 1. Resend Provider Logic (Reference: https://resend.com/docs/api-reference/emails/send-email)
async function sendWithResend(request: EmailRequest): Promise<Response> {
  if (!RESEND_API_KEY) throw new Error('RESEND_API_KEY missing');

  console.log('[Email] Attempting to send via Resend...');
  
  // Determine sender logic
  let fromAddress = RESEND_FROM_EMAIL;
  
  // If utilizing the default testing domain provided by Resend
  if (fromAddress.includes('@resend.dev')) {
     // Resend forces the sender to be exactly 'onboarding@resend.dev' for the testing domain
     // However, we can add a display name.
     fromAddress = `SEO-i Content Planner <onboarding@resend.dev>`;
  } else {
     // For custom domains, ensure it follows "Name <email>" format if simple email provided
     if (!fromAddress.includes('<')) {
        fromAddress = `SEO-i Content Planner <${fromAddress}>`;
     }
  }

  // Construct payload according to Resend API spec
  const payload = {
    from: fromAddress,
    to: [request.to], // Resend expects an array of strings or a single string
    subject: request.subject,
    html: request.html,
  };

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${RESEND_API_KEY}`,
    },
    body: JSON.stringify(payload),
  });

  const data = await res.json();

  if (!res.ok) {
    const errorData = data as ResendErrorResponse;
    console.error(`[Resend Error] ${errorData.name}: ${errorData.message}`);
    
    // Provide a helpful hint if using testing domain with non-whitelisted email
    if (errorData.message?.includes("can only send to")) {
       console.warn("Hint: On Resend Free/Test plan, you can only send emails to the address associated with your account.");
    }
    
    throw new Error(`Resend API Error: ${errorData.message}`);
  }

  const successData = data as ResendSuccessResponse;
  console.log(`[Resend Success] Email ID: ${successData.id}`);

  return new Response(
    JSON.stringify({ provider: 'resend', id: successData.id }),
    { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
  );
}

// 2. Brevo Provider Logic (Failover)
// Reference: https://developers.brevo.com/reference/sendtransacemail
async function sendWithBrevo(request: EmailRequest): Promise<Response> {
  if (!BREVO_API_KEY) throw new Error('BREVO_API_KEY missing');

  console.log('[Email] Failover: Attempting to send via Brevo...');

  // Use configured sender or default. 
  // Note: Brevo requires authenticated domains. Ensure BREVO_SENDER_EMAIL is verified.
  const senderEmail = BREVO_SENDER_EMAIL;
  const senderName = 'SEO-i Content Planner';

  const payload: BrevoEmailRequest = {
    sender: { name: senderName, email: senderEmail },
    to: [{ email: request.to }],
    subject: request.subject,
    htmlContent: request.html
  };

  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      'accept': 'application/json',
      'api-key': BREVO_API_KEY,
      'content-type': 'application/json'
    },
    body: JSON.stringify(payload),
  });

  const data = await res.json();

  if (!res.ok) {
    const errorData = data as BrevoErrorResponse;
    console.error(`[Brevo Error] ${errorData.code}: ${errorData.message}`);
    throw new Error(`Brevo API Error: ${errorData.message}`);
  }

  const successData = data as BrevoSuccessResponse;
  console.log(`[Brevo Success] Message ID: ${successData.messageId}`);

  return new Response(
    JSON.stringify({ provider: 'brevo', id: successData.messageId }),
    { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
  );
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const emailRequest: EmailRequest = await req.json()

    if (!emailRequest.to || !emailRequest.subject || !emailRequest.html) {
      throw new Error("Missing required fields: to, subject, html");
    }

    // Strategy: Try Resend -> Catch Error -> Try Brevo
    try {
      return await sendWithResend(emailRequest);
    } catch (resendError: any) {
      console.warn('[Email] Resend failed, attempting failover:', resendError.message);
      
      // If Brevo key exists, try failover
      if (BREVO_API_KEY) {
        try {
          return await sendWithBrevo(emailRequest);
        } catch (brevoError: any) {
          console.error('[Email] Brevo failover also failed:', brevoError.message);
          throw new Error(`All email providers failed. Resend: ${resendError.message}, Brevo: ${brevoError.message}`);
        }
      } else {
        // No failover configured
        throw resendError;
      }
    }

  } catch (error: any) {
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})