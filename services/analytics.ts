import posthog from 'posthog-js';

// Get Environment Variables
// Note: We use process.env here because vite.config.ts defines them via DefinePlugin
const POSTHOG_KEY = process.env.POSTHOG_KEY;
const POSTHOG_HOST = process.env.POSTHOG_HOST || 'https://us.i.posthog.com';

export const initAnalytics = () => {
  if (POSTHOG_KEY) {
    posthog.init(POSTHOG_KEY, {
      api_host: POSTHOG_HOST,
      person_profiles: 'identified_only', // or 'always' to create profiles for anonymous users as well
      capture_pageview: false, // We will manually capture page views if using React Router
      autocapture: true, // Automatically capture clicks, inputs, etc.
    });
    console.log('📊 PostHog Initialized');
  } else {
    console.warn('⚠️ PostHog API Key is missing. Analytics disabled.');
  }
};

export const identifyUser = (userId: string, email?: string) => {
  if (!POSTHOG_KEY) return;
  posthog.identify(userId, {
    email: email
  });
};

export const resetAnalytics = () => {
  if (!POSTHOG_KEY) return;
  posthog.reset();
};

export const trackEvent = (eventName: string, properties?: Record<string, any>) => {
  if (!POSTHOG_KEY) return;
  posthog.capture(eventName, properties);
};

export default posthog;
