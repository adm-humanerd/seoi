// Paddle Service for Payment Integration (V2 Billing)

declare global {
  interface Window {
    Paddle: any;
  }
}

// Client-side Token for Paddle Billing (V2)
// NOTE: Ensure this matches your Paddle Sandbox Client Token
const PADDLE_CLIENT_TOKEN = 'pdl_sdbx_apikey_01ka1k3tcaapepfycta5zn7sj4_SPsqcdnxfVq82qXX732V8N_A6c'; 

export const PADDLE_PRODUCT_IDS = {
  PRO_MONTHLY: 'pri_01kat5k16eykyt2aqhbfhr87sj',
  TEAM_MONTHLY: 'pri_01kat5m9t8q5ybchk52njphc2v'
};

// Store the callback to be executed upon successful payment
let activeSuccessCallback: (() => void) | null = null;

export const initializePaddle = () => {
  if (window.Paddle) {
    // Initialize Paddle V2
    window.Paddle.Initialize({ 
      token: PADDLE_CLIENT_TOKEN,
      environment: 'sandbox', // Explicitly set to sandbox for testing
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
  }
};

export const openPaddleCheckout = (priceId: string, userEmail: string, successCallback: () => void) => {
  if (!window.Paddle) {
    console.error("Paddle is not initialized");
    alert("결제 시스템을 불러오는데 실패했습니다. 페이지를 새로고침 해주세요.");
    return;
  }

  // Register the callback
  activeSuccessCallback = successCallback;

  // Open Checkout Overlay (V2 Style)
  window.Paddle.Checkout.open({
    items: [{ priceId: priceId, quantity: 1 }],
    customer: { email: userEmail },
    settings: {
      displayMode: 'overlay',
      theme: 'light',
      locale: 'ko',
      // Optional: successUrl can be used for redirect, but we use callback for SPA flow
    }
  });
};