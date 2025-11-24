// Paddle Service for Payment Integration

declare global {
  interface Window {
    Paddle: any;
  }
}

// NOTE: Replace with your actual Paddle Vendor ID and Product IDs
// Added quotes to fix syntax error
const PADDLE_VENDOR_ID = 'pdl_sdbx_apikey_01ka1k3tcaapepfycta5zn7sj4_SPsqcdnxfVq82qXX732V8N_A6c'; 
export const PADDLE_PRODUCT_IDS = {
  PRO_MONTHLY: 'pri_01kat5k16eykyt2aqhbfhr87sj',
  TEAM_MONTHLY: 'pri_01kat5m9t8q5ybchk52njphc2v'
};

export const initializePaddle = () => {
  if (window.Paddle) {
    // In Sandbox mode for development. Remove 'debug: true' for production.
    window.Paddle.Setup({ 
      vendor: PADDLE_VENDOR_ID,
      debug: true 
    });
  }
};

export const openPaddleCheckout = (productId: string, userEmail: string, successCallback: () => void) => {
  if (!window.Paddle) {
    console.error("Paddle is not initialized");
    // For Development/Demo purposes, we'll simulate success if Paddle script isn't loaded or config is missing
    const mockSuccess = confirm("[DEV MODE] Paddle Script not configured. Simulate successful payment?");
    if (mockSuccess) successCallback();
    return;
  }

  window.Paddle.Checkout.open({
    product: productId,
    email: userEmail,
    successCallback: (data: any) => {
      console.log("Payment Successful", data);
      successCallback();
    },
    closeCallback: () => {
      console.log("Checkout closed");
    }
  });
};