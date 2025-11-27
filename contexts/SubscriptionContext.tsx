import React, { createContext, useContext, useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { PlanTier, UserSubscription } from '../types.ts';
import { PADDLE_PRODUCT_IDS, openPaddleCheckout } from '../services/paddleService.ts';
import { useAuth } from './AuthContext.tsx';

interface SubscriptionContextType {
  subscription: UserSubscription;
  daysRemaining: number | null; // Days left in Trial
  graceDaysRemaining: number | null; // Days left in Grace Period (post-expiry)
  canGenerate: boolean;
  canAddProfile: boolean;
  upgradeToPlan: (tier: PlanTier) => void;
  incrementUsage: () => void;
  resetUsage: () => void;
  markDataAsWiped: () => void;
}

const PRO_LIMIT = 50;
const TRIAL_LIMIT = 50; // Give them full PRO experience during trial

const SUPER_ADMIN_UIDS = [
  'e9e6462a-3dc9-4bd5-9ffe-c6550512c561' // 최고 관리자
];

const UNLIMITED_PRO_UIDS = [
  'a39113d7-845e-4d9f-a392-1206d3e4837a',
  '8ca85505-1d8a-4df4-bc8f-9a1dab84b7de',
  'f67e26fe-fcd7-4099-bf2b-3e915c60b66a',
  'f334b659-0833-4bf9-b181-22186bd9c4cf'
];

const TRIAL_DURATION_MS = 14 * 24 * 60 * 60 * 1000; // 14 Days
const GRACE_PERIOD_MS = 7 * 24 * 60 * 60 * 1000;    // 7 Days after expiration

// Default is now PRO Trial, not Free
const defaultSubscription: UserSubscription = {
  tier: 'PRO',
  status: 'TRIAL',
  trialStartDate: Date.now(),
  usageCount: 0,
  usageLimit: TRIAL_LIMIT,
  maxProfiles: 3, // Increased from 1 to 3 to match PRO plan strategy
  lastReset: Date.now(),
  dataWiped: false,
};

const SubscriptionContext = createContext<SubscriptionContextType | undefined>(undefined);

export const SubscriptionProvider = ({ children }: { children?: React.ReactNode }) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [subscription, setSubscription] = useState<UserSubscription>(defaultSubscription);
  const [daysRemaining, setDaysRemaining] = useState<number | null>(null);
  const [graceDaysRemaining, setGraceDaysRemaining] = useState<number | null>(null);

  useEffect(() => {
    if (user?.id) {
      // 1. Super Admin Check
      if (SUPER_ADMIN_UIDS.includes(user.id)) {
        const adminSub: UserSubscription = {
          tier: 'ADMIN',
          status: 'ACTIVE',
          trialStartDate: Date.now(), 
          usageCount: 0,
          usageLimit: 999999,
          maxProfiles: 999,
          lastReset: Date.now(),
          dataWiped: false,
        };
        setSubscription(adminSub);
        return;
      }

      // 2. Unlimited Pro User Check (No Admin Access)
      if (UNLIMITED_PRO_UIDS.includes(user.id)) {
        const unlimitedSub: UserSubscription = {
          tier: 'PRO', // 유지하되 무제한
          status: 'ACTIVE',
          trialStartDate: Date.now(),
          usageCount: 0,
          usageLimit: 999999, // 무제한
          maxProfiles: 999,   // 무제한
          lastReset: Date.now(),
          dataWiped: false,
        };
        setSubscription(unlimitedSub);
        return;
      }

      const savedSubStr = localStorage.getItem(`seo-i_sub_${user.id}`);
      let sub: UserSubscription;

      if (savedSubStr) {
        sub = JSON.parse(savedSubStr);
        // Migration for existing users: if no status, assume TRIAL (or FREE users become PRO Trial)
        if (!sub.status) {
           sub.status = 'TRIAL';
           sub.tier = 'PRO'; // Upgrade everyone to trial
           sub.usageLimit = TRIAL_LIMIT;
           if (!sub.trialStartDate) sub.trialStartDate = Date.now();
        }
        
        // Migration: Upgrade existing profiles limit to 3 if it was 1
        if (sub.tier === 'PRO' && (sub.maxProfiles === undefined || sub.maxProfiles < 3)) {
           sub.maxProfiles = 3;
        }

        if (!sub.lastReset) sub.lastReset = sub.trialStartDate || Date.now();
      } else {
        // New User: Start 14 Day Trial
        sub = { 
          ...defaultSubscription, 
          trialStartDate: Date.now(), 
          lastReset: Date.now(),
          tier: 'PRO',
          status: 'TRIAL',
          usageLimit: TRIAL_LIMIT,
          maxProfiles: 3 // Ensure new trials get 3 profiles
        };
      }

      const now = Date.now();
      const elapsed = now - sub.trialStartDate;

      // Check Trial Expiration & Grace Period
      if (sub.status === 'TRIAL') {
        const remainingTrialMs = TRIAL_DURATION_MS - elapsed;
        const remainingTrialDays = Math.ceil(remainingTrialMs / (1000 * 60 * 60 * 24));

        setDaysRemaining(Math.max(0, remainingTrialDays));
        setGraceDaysRemaining(null);

        if (remainingTrialMs <= 0) {
          sub.status = 'EXPIRED';
          // Immediately calculate grace period upon switch
          setDaysRemaining(0);
          setGraceDaysRemaining(7); 
        }
      } else if (sub.status === 'EXPIRED') {
        setDaysRemaining(0);
        
        // Calculate Grace Period (Total time since start minus trial duration)
        // Or simply: (Trial + Grace) - Elapsed
        const totalRetentionMs = TRIAL_DURATION_MS + GRACE_PERIOD_MS;
        const remainingRetentionMs = totalRetentionMs - elapsed;
        const remainingGraceDays = Math.ceil(remainingRetentionMs / (1000 * 60 * 60 * 24));
        
        setGraceDaysRemaining(Math.max(0, remainingGraceDays));
      } else if (sub.status === 'ACTIVE') {
        setDaysRemaining(null); // Infinite
        setGraceDaysRemaining(null);
      }

      // Reset monthly usage counters if needed (for active subs)
      const oneMonthMs = 30 * 24 * 60 * 60 * 1000;
      if (now - (sub.lastReset || 0) > oneMonthMs && sub.status === 'ACTIVE') {
        sub.usageCount = 0;
        sub.lastReset = now;
      }

      setSubscription(sub);
      localStorage.setItem(`seo-i_sub_${user.id}`, JSON.stringify(sub));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]); // user 객체가 아닌 user.id만 감시하여 토큰 갱신 시 리로딩 방지

  const saveSubscription = (sub: UserSubscription) => {
    setSubscription(sub);
    // 특수 권한 유저의 경우 로컬 스토리지에 저장하지 않음 (항상 하드코딩 값 사용)
    if (user && !SUPER_ADMIN_UIDS.includes(user.id) && !UNLIMITED_PRO_UIDS.includes(user.id)) {
      localStorage.setItem(`seo-i_sub_${user.id}`, JSON.stringify(sub));
    }
  };

  const upgradeToPlan = (tier: PlanTier) => {
    if (!user) return; 
    if (subscription.tier === 'ADMIN') return;

    const handleSuccess = () => {
      let newSub = { ...subscription, tier, status: 'ACTIVE' as const };
      newSub.lastReset = Date.now();
      newSub.usageCount = 0;
      // Reset wipe flag if they pay
      newSub.dataWiped = false;

      if (tier === 'PRO') {
        newSub.usageLimit = PRO_LIMIT;
        newSub.maxProfiles = 3; // PRO now gets 3 profiles
      } else if (tier === 'TEAM') {
        newSub.usageLimit = 9999; 
        newSub.maxProfiles = 999; // TEAM is practically unlimited
      }
      
      setGraceDaysRemaining(null);
      setDaysRemaining(null);
      saveSubscription(newSub);
      navigate('/upgrade-success');
    };

    if (tier === 'FREE') return; // Should not happen in new model

    const productId = tier === 'PRO' ? PADDLE_PRODUCT_IDS.PRO_MONTHLY : PADDLE_PRODUCT_IDS.TEAM_MONTHLY;
    openPaddleCheckout(productId, user.email || '', handleSuccess);
  };

  const incrementUsage = () => {
    const newSub = { ...subscription, usageCount: subscription.usageCount + 1 };
    saveSubscription(newSub);
  };

  const resetUsage = () => {
    const newSub = { ...subscription, usageCount: 0, lastReset: Date.now() };
    saveSubscription(newSub);
  };

  const markDataAsWiped = () => {
    const newSub = { ...subscription, dataWiped: true };
    saveSubscription(newSub);
  };

  const isUsageLimitReached = subscription.usageCount >= subscription.usageLimit;
  
  // CORE CHANGE: Can Generate if (Not Limit Reached AND Not Expired) OR (Team/Admin)
  const isExpired = subscription.status === 'EXPIRED';
  const canGenerate = (!isUsageLimitReached && !isExpired) || subscription.tier === 'TEAM' || subscription.tier === 'ADMIN';
  
  // Allow adding profile only if not expired (Team gets more)
  const canAddProfile = !isExpired && (subscription.tier === 'TEAM' || subscription.tier === 'ADMIN' || (subscription.tier === 'PRO' && subscription.maxProfiles > 3));

  return (
    <SubscriptionContext.Provider value={{
      subscription,
      daysRemaining,
      graceDaysRemaining,
      canGenerate,
      canAddProfile,
      upgradeToPlan,
      incrementUsage,
      resetUsage,
      markDataAsWiped
    }}>
      {children}
    </SubscriptionContext.Provider>
  );
};

export const useSubscription = () => {
  const context = useContext(SubscriptionContext);
  if (context === undefined) throw new Error('useSubscription must be used within a SubscriptionProvider');
  return context;
};