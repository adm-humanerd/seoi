// Paddle Service for Payment Integration

declare global {
  interface Window {
    Paddle: any;
  }
}

// NOTE: Replace with your actual Paddle Vendor ID and Product IDs
const PADDLE_VENDOR_ID = 123456; 
export const PADDLE_PRODUCT_IDS = {
  PRO_MONTHLY: 12345,
  TEAM_MONTHLY: 67890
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

export const openPaddleCheckout = (productId: number, userEmail: string, successCallback: () => void) => {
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