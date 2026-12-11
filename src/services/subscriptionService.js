import axiosInstance from '../api/axiosInstance';

export const subscriptionService = {
  // Fetch all active subscription plans and current subscription status
  getPlans: async () => {
    const response = await axiosInstance.get('api/plans');
    return response.data;
  },

  // Fetch authenticated user's current subscription, active plans, and payment history
  getMySubscription: async () => {
    const response = await axiosInstance.get('api/my-subscription');
    return response.data;
  },

  // Create Razorpay order on server for a paid plan
  createSubscriptionOrder: async (planId) => {
    const response = await axiosInstance.post('api/create-subscription-order', {
      plan_id: planId,
    });
    return response.data;
  },

  // Verify Razorpay payment signature or poll Razorpay order payments API
  verifySubscriptionPayment: async (payload) => {
    const response = await axiosInstance.post('api/verify-subscription-payment', payload);
    return response.data;
  },
};

export default subscriptionService;
