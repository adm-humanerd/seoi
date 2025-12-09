
import { serve } from "https://deno.land/std@0.168.0/http/server.ts"

declare const Deno: {
  env: {
    get(key: string): string | undefined;
  };
};

const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY')
const BREVO_API_KEY = Deno.env.get('BREVO_API_KEY')

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface EmailRequest {
  to: string;
  subject: string;
  html: string;
}

// 1. Resend Provider Logic
async function sendWithResend(request: EmailRequest): Promise<Response> {
  if (!RESEND_API_KEY) throw new Error('RESEND_API_KEY missing');

  console.log('[Email] Attempting to send via Resend...');
  
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${RESEND_API_KEY}`,
    },
    body: JSON.stringify({
      from: 'SEO-i Content Planner <noreply@mail.seo-i.com>',
      to: [request.to],
      subject: request.subject,
      html: request.html,
    }),
  });

  const data = await res.json();

  if (!res.ok) {
    throw new Error(`Resend Error: ${JSON.stringify(data)}`);
  }

  return new Response(
    JSON.stringify({ provider: 'resend', data }),
    { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
  );
}

// 2. Brevo Provider Logic (Failover)
async function sendWithBrevo(request: EmailRequest): Promise<Response> {
  if (!BREVO_API_KEY) throw new Error('BREVO_API_KEY missing');

  console.log('[Email] Failover: Attempting to send via Brevo...');

  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      'accept': 'application/json',
      'api-key': BREVO_API_KEY,
      'content-type': 'application/json'
    },
    body: JSON.stringify({
      sender: { name: 'SEO-i Content Planner', email: 'noreply@mail.seo-i.com' },
      to: [{ email: request.to }],
      subject: request.subject,
      htmlContent: request.html
    }),
  });

  const data = await res.json();

  if (!res.ok) {
    throw new Error(`Brevo Error: ${JSON.stringify(data)}`);
  }

  return new Response(
    JSON.stringify({ provider: 'brevo', data }),
    { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
  );
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const emailRequest: EmailRequest = await req.json()

    // Strategy: Try Resend -> Catch Error -> Try Brevo
    try {
      return await sendWithResend(emailRequest);
    } catch (resendError: any) {
      console.error('[Email] Resend failed:', resendError.message);
      
      // If Brevo key exists, try failover
      if (BREVO_API_KEY) {
        try {
          return await sendWithBrevo(emailRequest);
        } catch (brevoError: any) {
          console.error('[Email] Brevo failover also failed:', brevoError.message);
          throw new Error(`All providers failed. Resend: ${resendError.message}, Brevo: ${brevoError.message}`);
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
