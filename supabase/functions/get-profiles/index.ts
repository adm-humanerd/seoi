import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

declare const Deno: {
  env: {
    get(key: string): string | undefined;
  };
};

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) {
      throw new Error('Missing Authorization header')
    }

    const apiKey = authHeader.replace('Bearer ', '').trim()
    
    // Initialize Supabase Admin Client
    // Service Role Key is required to bypass RLS and search api_keys table globally
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    // 1. Verify API Key using SHA-256 Hashing (Security Hardening)
    const encoder = new TextEncoder();
    const data = encoder.encode(apiKey);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const keyHash = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');

    const { data: keyData, error: keyError } = await supabaseAdmin
      .from('api_keys')
      .select('user_id, last_used_at')
      .eq('key_hash', keyHash)
      .single()

    if (keyError || !keyData) {
      return new Response(
        JSON.stringify({ error: 'Invalid API Key' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const userId = keyData.user_id

    // 2. Fetch Profiles
    const { data: profiles, error: profileError } = await supabaseAdmin
      .from('profiles')
      .select('id, name, tone, analysis_raw, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: true })

    if (profileError) {
      throw profileError
    }

    // 3. Update API Key Usage Stats
    // Fire and forget update to not block response
    supabaseAdmin
      .from('api_keys')
      .update({ last_used_at: Date.now() })
      .eq('key_hash', keyHash)
      .then(() => {})

    return new Response(
      JSON.stringify({ 
        profiles: profiles.map((p: any) => ({
          id: p.id,
          name: p.name,
          tone: p.tone,
          summary: p.analysis_raw,
          created_at: p.created_at
        })) 
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )

  } catch (error: any) {
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})