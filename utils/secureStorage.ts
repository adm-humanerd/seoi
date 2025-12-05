
import * as CryptoJSModule from 'crypto-js';

// Handle potential ESM/UMD interop issues with CDN imports
const CryptoJS = (CryptoJSModule as any).default || CryptoJSModule;

// A simple salt based on the browser's user agent to prevent simple copy-pasting of local storage to another machine/browser
// Note: This is client-side obfuscation. True security requires server-side key management, 
// but this prevents plain text API keys from sitting in LocalStorage.
const SECRET_KEY = 'SEO-I-CLIENT-SECRET-' + (navigator.userAgent || 'default-ua-salt');

/**
 * Encrypts a string using AES.
 */
export const encryptData = (data: string): string => {
  if (!data) return '';
  try {
    if (!CryptoJS || !CryptoJS.AES) {
      console.warn("CryptoJS not loaded properly, storing as plain text (fallback)");
      return data;
    }
    return CryptoJS.AES.encrypt(data, SECRET_KEY).toString();
  } catch (error) {
    console.error("Encryption failed", error);
    return data; // Fallback to raw data if encryption fails (better than losing data)
  }
};

/**
 * Decrypts an AES encrypted string.
 * Returns the original text if decryption fails (backward compatibility for unencrypted data).
 */
export const decryptData = (ciphertext: string): string => {
  if (!ciphertext) return '';
  try {
    if (!CryptoJS || !CryptoJS.AES) return ciphertext;

    const bytes = CryptoJS.AES.decrypt(ciphertext, SECRET_KEY);
    const originalText = bytes.toString(CryptoJS.enc.Utf8);
    
    // If decryption results in empty string but ciphertext wasn't empty, 
    // it might be a malformed UTF8 or wrong key.
    if (!originalText && ciphertext.length > 0) return ciphertext;
    
    return originalText;
  } catch (error) {
    // Return original if decryption fails (backward compatibility for unencrypted keys)
    return ciphertext;
  }
};

/**
 * Creates a SHA-256 hash of the API key for secure storage.
 * This matches the verification logic in Supabase Edge Functions.
 */
export const hashApiKey = (key: string): string => {
  if (!key) return '';
  try {
    return CryptoJS.SHA256(key).toString(CryptoJS.enc.Hex);
  } catch (error) {
    console.error("Hashing failed", error);
    // Fallback shouldn't happen, but returning empty prevents storing compromised keys
    return '';
  }
};
