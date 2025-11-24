import React, { createContext, useContext, useState, useEffect } from 'react';
import { PlanTier, UserSubscription } from '../types.ts';
import { PADDLE_PRODUCT_IDS, openPaddleCheckout } from '../services/paddleService.ts';
import { useAuth } from './AuthContext.tsx';

interface SubscriptionContextType {
  subscription: UserSubscription;
  daysRemaining: number | null; 
  canGenerate: boolean;
  canAddProfile: boolean;
  upgradeToPlan: (tier: PlanTier) => void;
  incrementUsage: () => void;
  resetUsage: () => void;
}

const PRO_LIMIT = 50;
const FREE_LIMIT = 5;

const defaultSubscription: UserSubscription = {
  tier: 'FREE',
  trialStartDate: Date.now(),
  usageCount: 0,
  usageLimit: FREE_LIMIT,
  maxProfiles: 1,
  lastReset: Date.now(),
};

const SubscriptionContext = createContext<SubscriptionContextType | undefined>(undefined);

export const SubscriptionProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [subscription, setSubscription] = useState<UserSubscription>(defaultSubscription);
  const [daysRemaining, setDaysRemaining] = useState<number | null>(null);

  useEffect(() => {
    if (user) {
      const savedSubStr = localStorage.getItem(`seo-i_sub_${user.id}`);
      let sub: UserSubscription;

      if (savedSubStr) {
        sub = JSON.parse(savedSubStr);
        if (!sub.lastReset) sub.lastReset = sub.trialStartDate || Date.now();
      } else {
        sub = { ...defaultSubscription, trialStartDate: Date.now(), lastReset: Date.now() };
      }

      const now = Date.now();
      const oneMonthMs = 30 * 24 * 60 * 60 * 1000;
      
      if (now - (sub.lastReset || 0) > oneMonthMs) {
        sub.usageCount = 0;
        sub.lastReset = now;
        if (sub.tier === 'FREE') sub.usageLimit = FREE_LIMIT;
      }

      setSubscription(sub);
      localStorage.setItem(`seo-i_sub_${user.id}`, JSON.stringify(sub));
    }
  }, [user]);

  useEffect(() => {
    setDaysRemaining(null); 
  }, [subscription]);

  const saveSubscription = (sub: UserSubscription) => {
    setSubscription(sub);
    if (user) localStorage.setItem(`seo-i_sub_${user.id}`, JSON.stringify(sub));
  };

  const upgradeToPlan = (tier: PlanTier) => {
    if (!user) return; 

    const handleSuccess = () => {
      let newSub = { ...subscription, tier };
      newSub.lastReset = Date.now();
      newSub.usageCount = 0;

      if (tier === 'PRO') {
        newSub.usageLimit = PRO_LIMIT;
        newSub.maxProfiles = 1;
      } else if (tier === 'TEAM') {
        newSub.usageLimit = 9999; 
        newSub.maxProfiles = 10;
      }
      saveSubscription(newSub);
    };

    if (tier === 'FREE') return;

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

  const isUsageLimitReached = subscription.usageCount >= subscription.usageLimit;
  const canGenerate = !isUsageLimitReached || subscription.tier === 'TEAM';
  const canAddProfile = subscription.tier === 'TEAM';

  return (
    <SubscriptionContext.Provider value={{
      subscription,
      daysRemaining,
      canGenerate,
      canAddProfile,
      upgradeToPlan,
      incrementUsage,
      resetUsage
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