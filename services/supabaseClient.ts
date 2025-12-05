import { createClient } from '@supabase/supabase-js';

// Helper to safely access env vars
const getEnv = (key: string) => {
  if (typeof process !== 'undefined' && process.env) {
    return process.env[key];
  }
  return undefined;
};

// NOTE: In a real environment, these must be set in .env
// We provide placeholders to prevent the app from crashing immediately if keys are missing.
// The AuthContext and LoginPage handle the "missing configuration" state gracefully.
export const supabaseUrl = getEnv('SUPABASE_URL') || 'https://ulrtrahqcfzwmucijdpd.supabase.co';
export const supabaseAnonKey = getEnv('SUPABASE_ANON_KEY') || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVscnRyYWhxY2Z6d211Y2lqZHBkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjM5MDU0MDQsImV4cCI6MjA3OTQ4MTQwNH0.i9gm-alC_hQZIlv88TAOCc5XV_phZAbn58MmkUXY3Zo';

// Custom Domain Proxy URL for Edge Functions (Reverse Proxy)
// Maps https://seo-i.com/api/* -> https://[project].supabase.co/functions/*
export const apiBaseUrl = 'https://seo-i.com/api';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);