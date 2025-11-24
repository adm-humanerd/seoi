
// Paddle Service for Payment Integration (V2 Billing)

declare global {
  interface Window {
    Paddle: any;
  }
}

// Client-side Token for Paddle Billing (V2)
// [중요] Paddle Sandbox 대시보드 > Developer Tools > Authentication > Client-side tokens에서 복사한 값을 넣으세요.
const PADDLE_CLIENT_TOKEN = 'test_82c407f0f622915802271815147'; 

export const PADDLE_PRODUCT_IDS = {
  // Paddle Dashboard > Catalog > Products에서 생성한 Price ID를 입력하세요.
  PRO_MONTHLY: 'pri_01kat5k16eykyt2aqhbfhr87sj',
  TEAM_MONTHLY: 'pri_01kat5m9t8q5ybchk52njphc2v'
};

// Store the callback to be executed upon successful payment
let activeSuccessCallback: (() => void) | null = null;
let isInitialized = false;

export const initializePaddle = () => {
  if (isInitialized) return;

  if (window.Paddle) {
    // Initialize Paddle V2
    try {
      // Determine environment based on token prefix
      const isSandbox = PADDLE_CLIENT_TOKEN.startsWith('test_');
      
      window.Paddle.Initialize({ 
        token: PADDLE_CLIENT_TOKEN,
        environment: isSandbox ? 'sandbox' : 'production', // Explicitly set environment
        eventCallback: (data: any) => {
          // Listen for checkout completion events
          if (data.name === 'checkout.completed') {
            console.log('Payment Successful Event Received:', data);
            if (activeSuccessCallback) {
              activeSuccessCallback();
              activeSuccessCallback = null; // Clear after execution
            }
          }
        }
      });
      isInitialized = true;
      console.log(`Paddle V2 Initialized successfully (${isSandbox ? 'Sandbox' : 'Production'}).`);
    } catch (e) {
      console.error("Failed to initialize Paddle:", e);
    }
  } else {
    // Script might not be loaded yet, will retry lazily on checkout open
    console.warn("Paddle script is not loaded on window yet. Initialization deferred.");
  }
};

export const openPaddleCheckout = (priceId: string, userEmail: string, successCallback: () => void) => {
  // Lazy Initialization: Ensure Paddle is initialized before opening checkout
  if (!isInitialized || !window.Paddle) {
    initializePaddle();
    
    if (!window.Paddle) {
      console.error("Paddle is not initialized");
      alert("결제 시스템(Paddle)을 불러오지 못했습니다. 페이지를 새로고침하거나 광고 차단 기능을 끄고 다시 시도해주세요.");
      return;
    }
  }

  // Register the callback
  activeSuccessCallback = successCallback;

  // Open Checkout Overlay (V2 Style)
  try {
    const checkoutOptions: any = {
      items: [{ priceId: priceId, quantity: 1 }],
      settings: {
        displayMode: 'overlay',
        theme: 'light',
        locale: 'ko',
        successUrl: window.location.origin + '/upgrade-success', // Optional fallback
      }
    };

    // Add customer email only if valid (not empty string)
    if (userEmail && userEmail.trim() !== '') {
      checkoutOptions.customer = { email: userEmail.trim() };
    }

    window.Paddle.Checkout.open(checkoutOptions);
  } catch (e) {
    console.error("Error opening Paddle checkout:", e);
    alert("결제창을 여는 중 오류가 발생했습니다. (Error: 403 Forbidden이 발생하면 Price ID와 Token이 일치하는지 확인하세요)");
  }
};
