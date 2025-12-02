

// Paddle Service for Payment Integration (V2 Billing)

declare global {
  interface Window {
    Paddle: any;
  }
}

// ==============================================================================
// [LIVE MODE SETUP]
// 1. Live Token: 'live_...' (Provided by user)
// 2. IMPORTANT: You MUST update PADDLE_PRODUCT_IDS with production IDs starting with 'pri_'
//    Sandbox IDs will NOT work with a Live Token.
// ==============================================================================

// Use the provided live token default, or fallback to environment variable
// @ts-ignore
const PADDLE_CLIENT_TOKEN = process.env.PADDLE_CLIENT_TOKEN || 'live_6889baec8a413be6df91f37a005';

if (!PADDLE_CLIENT_TOKEN) {
  console.warn("⚠️ PADDLE_CLIENT_TOKEN is missing. Payment features will not work.");
}

export const PADDLE_PRODUCT_IDS = {
  // [CRITICAL TODO] Update these with actual Paddle Price IDs for the new structure
  PERSONAL_MONTHLY: 'pri_01kbftgttpx88zz5ktkk8df5sf', // Replace with actual Personal ID
  PERSONAL_ANNUAL: 'pri_personal_annual_placeholder', // Placeholder for Annual
  
  PRO_MONTHLY: 'pri_01k8nwas0wfgss8k73gzb8m31k', // Replace with actual Pro ID
  PRO_ANNUAL: 'pri_pro_annual_placeholder', // Placeholder for Annual

  BUSINESS_MONTHLY: 'pri_01kaxywap0acwmjmpvfp75h0xk', // Replace with actual Business ID
  BUSINESS_ANNUAL: 'pri_business_annual_placeholder', // Placeholder for Annual
  
  ENTERPRICE_MONTHLY: 'pri_01kaxywap0acwmjmpvfp75h0xk' // Legacy/Enterprise fallback
};

// Store the callback to be executed upon successful payment
let activeSuccessCallback: (() => void) | null = null;
let isInitialized = false;

// Internal function to run the actual initialization logic
const performPaddleSetup = () => {
  if (isInitialized) return;

  if (!PADDLE_CLIENT_TOKEN) {
    console.warn("⚠️ Skipping Paddle initialization: PADDLE_CLIENT_TOKEN is missing.");
    return;
  }

  try {
    const isSandbox = PADDLE_CLIENT_TOKEN.trim().startsWith('test_');
    
    if (isSandbox) {
      window.Paddle.Environment.set("sandbox");
      console.log("🔧 Paddle Environment set to 'sandbox'");
    } else {
      console.log("🚀 Paddle Environment set to 'live'");
    }

    window.Paddle.Initialize({ 
      token: PADDLE_CLIENT_TOKEN.trim(),
      eventCallback: (data: any) => {
        // Only log important events to avoid console clutter
        if (data.name === 'checkout.completed' || data.name === 'checkout.warning') {
           console.log('[Paddle Event]', data);
        }

        if (data.name === 'checkout.completed') {
          console.log('✅ Payment Successful Event Received:', data);
          
          // 1. Close the checkout overlay explicitly
          window.Paddle.Checkout.close();

          // 2. Execute the success callback
          if (activeSuccessCallback) {
            activeSuccessCallback();
            activeSuccessCallback = null; 
          }
        }
      }
    });

    isInitialized = true;
    console.log(`💳 Paddle V2 Initialized.`);
    
    if (isSandbox) {
      console.log("ℹ️ Sandbox Mode: Use test cards (e.g., 4242...) for payment.");
    }

  } catch (e) {
    console.error("❌ Failed to initialize Paddle:", e);
  }
};

export const initializePaddle = () => {
  if (isInitialized) return;

  // If script is already loaded, run setup immediately
  if (window.Paddle) {
    performPaddleSetup();
  } else {
    // Poll for the script every 500ms
    const checkInterval = setInterval(() => {
      if (window.Paddle) {
        clearInterval(checkInterval);
        performPaddleSetup();
      }
    }, 500);

    // Safety timeout: Stop checking after 10 seconds
    setTimeout(() => {
      if (!isInitialized && !window.Paddle) {
        clearInterval(checkInterval);
        console.error("❌ Failed to load Paddle script after 10 seconds. Please check your connection or ad blocker.");
      }
    }, 10000);
  }
};

export const openPaddleCheckout = (priceId: string, userEmail: string, successCallback: () => void) => {
  // Ensure initialization before opening (handles late calls)
  if (!isInitialized) {
    if (window.Paddle) {
       performPaddleSetup();
    } else {
       console.error("❌ Paddle script missing or failed to initialize.");
       alert("결제 시스템 연결에 실패했습니다. 페이지를 새로고침 해주세요.");
       return;
    }
  }

  // Double check environment mismatch
  if (PADDLE_CLIENT_TOKEN.startsWith('test_') && !priceId.startsWith('pri_')) {
    console.warn("⚠️ Warning: Using Sandbox Token with potential Production Price ID?");
  }

  activeSuccessCallback = successCallback;

  try {
    const checkoutOptions: any = {
      items: [{ priceId: priceId, quantity: 1 }],
      settings: {
        displayMode: 'overlay',
        theme: 'light',
        locale: 'ko',
        frameTarget: 'self' 
      }
    };

    if (userEmail && userEmail.trim() !== '') {
      checkoutOptions.customer = { email: userEmail.trim() };
    }

    window.Paddle.Checkout.open(checkoutOptions);
    console.log(`Open Checkout for Price: ${priceId}`);
    
  } catch (e) {
    console.error("❌ Error opening Paddle checkout:", e);
    alert("결제창을 여는 중 오류가 발생했습니다.");
  }
};