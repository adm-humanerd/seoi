
// Paddle Service for Payment Integration (V2 Billing)

declare global {
  interface Window {
    Paddle: any;
  }
}

// ==============================================================================
// [설정 가이드] Paddle Sandbox (테스트 환경) 연동을 위해 아래 값을 본인의 것으로 교체하세요.
// 1. Paddle Sandbox 접속: https://sandbox-vendors.paddle.com/
// 2. Client Token: Developer Tools > Authentication > Client-side tokens (test_... 로 시작)
// 3. Price ID: Catalog > Products > [상품] > Prices > API ID (pri_... 로 시작)
// ==============================================================================

// [TODO] 여기에 본인의 Paddle Sandbox Client Token을 입력하세요.
const PADDLE_CLIENT_TOKEN = 'test_c29b4a037a426301b8eea34fb14'; 

export const PADDLE_PRODUCT_IDS = {
  // [TODO] 여기에 본인의 Paddle Sandbox Price ID를 입력하세요.
  PRO_MONTHLY: 'pri_01kat5k16eykyt2aqhbfhr87sj',
  TEAM_MONTHLY: 'pri_01kat5m9t8q5ybchk52njphc2v'
};

// Store the callback to be executed upon successful payment
let activeSuccessCallback: (() => void) | null = null;
let isInitialized = false;

export const initializePaddle = () => {
  if (isInitialized) return;

  if (window.Paddle) {
    try {
      // Determine environment based on token prefix
      const isSandbox = PADDLE_CLIENT_TOKEN.startsWith('test_');
      
      // [FIX] Tutorial Step: Set environment explicitly BEFORE initializing
      if (isSandbox) {
        window.Paddle.Environment.set("sandbox");
        console.log("🔧 Paddle Environment set to 'sandbox'");
      }

      // Tutorial Step: Initialize with token and event callback
      window.Paddle.Initialize({ 
        token: PADDLE_CLIENT_TOKEN,
        eventCallback: (data: any) => {
          // Log all events for debugging as per tutorial
          console.log('[Paddle Event]', data);

          if (data.name === 'checkout.completed') {
            console.log('✅ Payment Successful Event Received:', data);
            
            // 1. Close the checkout overlay explicitly
            // This ensures the overlay doesn't persist when we navigate to the success page
            window.Paddle.Checkout.close();

            // 2. Execute the success callback (Provisioning & Navigation)
            if (activeSuccessCallback) {
              activeSuccessCallback();
              activeSuccessCallback = null; // Clear after execution
            }
          } else if (data.name === 'checkout.warning') {
             console.warn('⚠️ Paddle Checkout Warning:', data);
          } else if (data.name === 'checkout.closed') {
             console.log('Checkout closed');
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
  } else {
    // Script might not be loaded yet
    console.warn("⚠️ Paddle script is not loaded on window yet. Waiting for script...");
  }
};

export const openPaddleCheckout = (priceId: string, userEmail: string, successCallback: () => void) => {
  // Lazy Initialization: Ensure Paddle is initialized before opening checkout
  if (!isInitialized || !window.Paddle) {
    initializePaddle();
    
    if (!window.Paddle) {
      console.error("❌ Paddle script missing.");
      alert("결제 시스템을 불러오는 중입니다. 잠시 후 다시 시도해주세요.");
      return;
    }
  }

  // Double check environment mismatch
  if (PADDLE_CLIENT_TOKEN.startsWith('test_') && !priceId.startsWith('pri_')) {
    console.warn("⚠️ Warning: Using Sandbox Token with potential Production Price ID?");
  }

  // Register the callback to be called by the event listener
  activeSuccessCallback = successCallback;

  // Open Checkout Overlay (V2 Style)
  try {
    // Checkout options structure based on Paddle Overlay Checkout Guide
    const checkoutOptions: any = {
      items: [{ priceId: priceId, quantity: 1 }],
      settings: {
        displayMode: 'overlay',
        theme: 'light',
        locale: 'ko',
        // NOTE: successUrl is removed to prevent full page reload.
        // We rely on 'checkout.completed' event for smooth SPA navigation.
        frameTarget: 'self' 
      }
    };

    // Prefill customer information (Optional but recommended)
    if (userEmail && userEmail.trim() !== '') {
      checkoutOptions.customer = { email: userEmail.trim() };
    }

    window.Paddle.Checkout.open(checkoutOptions);
    console.log(`Open Checkout for Price: ${priceId}`);
    
  } catch (e) {
    console.error("❌ Error opening Paddle checkout:", e);
    alert("결제창을 여는 중 오류가 발생했습니다.\n(콘솔을 확인하여 오류 내용을 체크하세요)");
  }
};
