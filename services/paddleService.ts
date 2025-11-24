
// Paddle Service for Payment Integration (V2 Billing)

declare global {
  interface Window {
    Paddle: any;
  }
}

// Client-side Token for Paddle Billing (V2)
// [중요] Paddle Sandbox 대시보드 > Developer Tools > Authentication > Client-side tokens에서 복사한 값을 넣으세요.
// 올바른 형식은 'test_' (Sandbox) 또는 'live_' (Production)로 시작하는 문자열입니다.
// 아래 값은 테스트용 예시입니다. 반드시 본인의 Sandbox 계정에서 발급받은 토큰으로 교체하세요.
const PADDLE_CLIENT_TOKEN = 'test_82c407f0f622915802271815147'; 

export const PADDLE_PRODUCT_IDS = {
  // Paddle Dashboard > Catalog > Products에서 생성한 Price ID를 입력하세요.
  // 아래 값들은 예시 ID입니다. 본인의 상품 ID로 교체해야 결제창이 열립니다.
  PRO_MONTHLY: 'pri_01kat5k16eykyt2aqhbfhr87sj',
  TEAM_MONTHLY: 'pri_01kat5m9t8q5ybchk52njphc2v'
};

// Store the callback to be executed upon successful payment
let activeSuccessCallback: (() => void) | null = null;

export const initializePaddle = () => {
  if (window.Paddle) {
    // Initialize Paddle V2
    // environment 옵션은 V2 Initialize에서 사용하지 않습니다. 토큰(test_...)에 따라 자동 결정됩니다.
    window.Paddle.Initialize({ 
      token: PADDLE_CLIENT_TOKEN,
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
    alert("결제 시스템을 불러오는데 실패했습니다. 잠시 후 다시 시도해주세요.");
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
    }
  });
};
