
import { serve } from "https://deno.land/std@0.168.0/http/server.ts"

declare const Deno: {
  env: {
    get(key: string): string | undefined;
  };
};

// Config
const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY')
// Update default to the user's specific verified domain
const RESEND_FROM_EMAIL = Deno.env.get('RESEND_FROM_EMAIL') || 'noreply@mail.seo-i.com'
const BREVO_API_KEY = Deno.env.get('BREVO_API_KEY')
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

serve(async (req) => {
  // CORS Preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const emailRequest: EmailRequest = await req.json()

    if (!emailRequest.to || !emailRequest.subject || !emailRequest.html) {
      throw new Error("Missing required fields: to, subject, html");
    }

    console.log(`[Email] Request to: ${emailRequest.to}`);

    // --- STRATEGY 1: RESEND ---
    if (RESEND_API_KEY) {
      
      // Determine Sender Address
      let fromAddress = RESEND_FROM_EMAIL;
      
      // 1. If sending via 'resend.dev' (Testing), ensure format is strict
      if (fromAddress.includes('@resend.dev')) {
         fromAddress = 'onboarding@resend.dev'; 
      } 
      // 2. If sending via Custom Domain (mail.seo-i.com), add Display Name nicely
      else if (!fromAddress.includes('<')) {
         fromAddress = `SEO-i <${fromAddress}>`;
      }

      console.log(`[Resend] API Key Present. Prefix: ${RESEND_API_KEY.slice(0, 4)}...`);
      console.log(`[Resend] Actual 'From' Header: ${fromAddress}`);

      try {
        const res = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${RESEND_API_KEY}`,
          },
          body: JSON.stringify({
            from: fromAddress,
            to: [emailRequest.to],
            subject: emailRequest.subject,
            html: emailRequest.html,
          }),
        });

        const data = await res.json();
        
        // Log Raw Response for Debugging
        console.log(`[Resend API Response] Status: ${res.status}`);
        console.log(`[Resend API Body]`, JSON.stringify(data));

        if (res.ok) {
          // Success
          return new Response(
            JSON.stringify({ provider: 'resend', id: data.id, status: 'sent' }),
            { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        } else {
          // Resend Logic Error (e.g., Domain not verified, invalid 'to' address in sandbox)
          console.error(`[Resend Logic Error]`, data);
          console.warn('Falling back to Brevo due to Resend error...');
        }
      } catch (e: any) {
        console.error('[Resend Network Exception]', e.message);
      }
    }

    // --- STRATEGY 2: BREVO (Failover) ---
    if (BREVO_API_KEY) {
      console.log('[Brevo] Attempting failover...');
      try {
        const res = await fetch('https://api.brevo.com/v3/smtp/email', {
          method: 'POST',
          headers: {
            'accept': 'application/json',
            'api-key': BREVO_API_KEY,
            'content-type': 'application/json'
          },
          body: JSON.stringify({
            sender: { name: 'SEO-i Content Planner', email: BREVO_SENDER_EMAIL },
            to: [{ email: emailRequest.to }],
            subject: emailRequest.subject,
            htmlContent: emailRequest.html
          }),
        });

        const data = await res.json();
        
        if (res.ok) {
          console.log('[Brevo Success]', data);
          return new Response(
            JSON.stringify({ provider: 'brevo', id: data.messageId, status: 'sent' }),
            { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        } else {
          console.error('[Brevo API Error]', data);
          // If both fail, throw error to client
          throw new Error(`Email failed. Resend & Brevo rejected request.`);
        }
      } catch (e: any) {
        console.error('[Brevo Network Exception]', e.message);
        throw new Error(`Email delivery failed completely. ${e.message}`);
      }
    }

    return new Response(
      JSON.stringify({ error: "No email providers configured or all failed." }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error: any) {
    console.error(`[Fatal Error] ${error.message}`);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
