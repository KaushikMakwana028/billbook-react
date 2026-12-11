const PENDING_ORDER_KEY = 'billbook_pending_subscription_order';
const RAZORPAY_SCRIPT_SRC = 'https://checkout.razorpay.com/v1/checkout.js';

let scriptLoadPromise = null;

export const loadRazorpayScript = () => {
  if (typeof window !== 'undefined' && typeof window.Razorpay === 'function') {
    return Promise.resolve(true);
  }
  if (scriptLoadPromise) {
    return scriptLoadPromise;
  }

  scriptLoadPromise = new Promise((resolve) => {
    if (typeof document === 'undefined') {
      resolve(false);
      return;
    }

    const existing = document.querySelector(`script[src="${RAZORPAY_SCRIPT_SRC}"]`);
    if (existing) {
      existing.addEventListener('load', () => resolve(typeof window.Razorpay === 'function'));
      existing.addEventListener('error', () => {
        scriptLoadPromise = null;
        resolve(false);
      });
      return;
    }

    const script = document.createElement('script');
    script.src = RAZORPAY_SCRIPT_SRC;
    script.async = true;
    script.onload = () => resolve(typeof window.Razorpay === 'function');
    script.onerror = () => {
      scriptLoadPromise = null;
      resolve(false);
    };
    document.body.appendChild(script);
  });

  return scriptLoadPromise;
};

export const savePendingOrder = (orderData) => {
  try {
    if (!orderData?.order_id) return;
    localStorage.setItem(
      PENDING_ORDER_KEY,
      JSON.stringify({
        order_id: orderData.order_id,
        plan_name: orderData.plan?.name || 'Subscription Plan',
        amount: orderData.amount || 0,
        saved_at: Date.now(),
      })
    );
  } catch {
    // ignore storage errors
  }
};

export const getPendingOrder = () => {
  try {
    const raw = localStorage.getItem(PENDING_ORDER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed?.order_id ? parsed : null;
  } catch {
    return null;
  }
};

export const clearPendingOrder = () => {
  try {
    localStorage.removeItem(PENDING_ORDER_KEY);
  } catch {
    // ignore
  }
};

export const openRazorpayWebCheckout = async (
  orderData,
  { onSuccess, onDismiss, onError } = {}
) => {
  const loaded = await loadRazorpayScript();
  if (!loaded || typeof window.Razorpay !== 'function') {
    if (onError) {
      onError('Unable to load Razorpay Checkout. Check your internet connection and retry.');
    }
    return false;
  }

  let contact = String(orderData?.prefill?.contact || '').replace(/\D+/g, '');
  if (contact.length === 10) {
    contact = `+91${contact}`;
  }

  const options = {
    key: orderData.key_id,
    amount: orderData.amount_paise,
    currency: orderData.currency || 'INR',
    name: orderData.company_name || 'VISION TECHNOLABS',
    description: `${orderData.plan?.name || 'Subscription'} (${orderData.plan?.duration_label || ''})`,
    image: orderData.logo_url || undefined,
    order_id: orderData.order_id,
    prefill: {
      name: orderData.prefill?.name || '',
      email: orderData.prefill?.email || '',
      contact,
    },
    notes: {
      plan_id: String(orderData.plan?.id || ''),
      plan_slug: String(orderData.plan?.slug || ''),
    },
    theme: {
      color: orderData.theme_color || '#2563eb',
    },
    handler: (response) => {
      if (onSuccess) onSuccess(response);
    },
    modal: {
      ondismiss: () => {
        if (onDismiss) onDismiss();
      },
      escape: true,
      confirm_close: true,
    },
  };

  try {
    const rzp = new window.Razorpay(options);
    rzp.on('payment.failed', (resp) => {
      const desc =
        resp?.error?.description ||
        resp?.error?.reason ||
        'Payment failed. Please try again.';
      if (onError) onError(desc);
    });
    rzp.open();
    return true;
  } catch (err) {
    if (onError) onError(err?.message || 'Could not launch Razorpay Checkout.');
    return false;
  }
};
