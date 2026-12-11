import { useCallback, useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import subscriptionService from '../services/subscriptionService';
import { setSubscription } from '../redux/authSlice';
import {
  clearPendingOrder,
  getPendingOrder,
  openRazorpayWebCheckout,
  savePendingOrder,
} from '../utils/razorpayWeb';
import { showErrorAlert, showSuccessAlert } from '../utils/swal';

const formatRupees = (val) => {
  const num = Number(val) || 0;
  return `Rs. ${num.toLocaleString('en-IN', {
    minimumFractionDigits: num % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
};

const formatDisplayDate = (raw) => {
  if (!raw) return '—';
  const clean = String(raw).slice(0, 10);
  const dt = new Date(`${clean}T00:00:00`);
  if (Number.isNaN(dt.getTime())) return clean;
  return dt.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

const Plans = () => {
  const dispatch = useDispatch();
  const { subscription: reduxSub, isPlanExpired } = useSelector((state) => state.auth);

  const [loading, setLoading] = useState(true);
  const [plans, setPlans] = useState([]);
  const [subscription, setLocalSub] = useState(reduxSub || null);
  const [history, setHistory] = useState([]);
  const [buyingPlanId, setBuyingPlanId] = useState(null);
  const [verifyingOrder, setVerifyingOrder] = useState(false);
  const [pendingOrder, setPendingOrder] = useState(() => getPendingOrder());

  const applySubscriptionPayload = useCallback(
    (payload) => {
      if (!payload) return;
      const nextSub = payload.subscription || null;
      if (nextSub) {
        setLocalSub(nextSub);
        dispatch(setSubscription(nextSub));
      }
      if (Array.isArray(payload.plans)) {
        setPlans(payload.plans);
      }
      if (Array.isArray(payload.history)) {
        setHistory(payload.history);
      }
    },
    [dispatch]
  );

  const loadSubscriptionData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await subscriptionService.getMySubscription();
      if (res?.status && res?.data) {
        applySubscriptionPayload(res.data);
      } else {
        const fallback = await subscriptionService.getPlans();
        if (fallback?.status && fallback?.data) {
          applySubscriptionPayload(fallback.data);
        }
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Unable to load subscription plans.');
    } finally {
      setLoading(false);
    }
  }, [applySubscriptionPayload]);

  useEffect(() => {
    let cancelled = false;
    subscriptionService
      .getMySubscription()
      .then((res) => {
        if (!cancelled && res?.status && res?.data) {
          applySubscriptionPayload(res.data);
          return null;
        }
        return subscriptionService.getPlans();
      })
      .then((fallback) => {
        if (!cancelled && fallback?.status && fallback?.data) {
          applySubscriptionPayload(fallback.data);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          toast.error(err?.response?.data?.message || 'Unable to load subscription plans.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [applySubscriptionPayload]);

  const verifyOrderOnServer = useCallback(
    async ({ order_id, razorpay_payment_id = '', razorpay_signature = '', quiet = false }) => {
      if (!order_id) return false;
      setVerifyingOrder(true);
      try {
        const res = await subscriptionService.verifySubscriptionPayment({
          order_id,
          razorpay_payment_id,
          razorpay_signature,
        });

        if (res?.status && res?.data?.verified) {
          clearPendingOrder();
          setPendingOrder(null);
          if (res.data.subscription) {
            setLocalSub(res.data.subscription);
            dispatch(setSubscription(res.data.subscription));
          }
          await loadSubscriptionData();
          await showSuccessAlert({
            title: 'Plan Activated!',
            html: `<p style="font-size:13px;color:var(--mut);">Your <b>${
              res.data.subscription?.plan_name || 'BillBook Subscription'
            }</b> plan is now active. All modules are unlocked.</p>`,
            timer: 0,
          });
          return true;
        }

        if (!quiet) {
          toast(res?.message || 'Payment not confirmed yet. Complete checkout or check again.');
        }
        return false;
      } catch (err) {
        if (!quiet) {
          showErrorAlert({
            title: 'Verification Error',
            text: err?.response?.data?.message || 'Could not verify subscription payment.',
          });
        }
        return false;
      } finally {
        setVerifyingOrder(false);
      }
    },
    [dispatch, loadSubscriptionData]
  );

  const handleBuyPlan = async (plan) => {
    if (!plan || plan.is_free || Number(plan.price) <= 0) return;

    setBuyingPlanId(plan.id);
    try {
      const orderRes = await subscriptionService.createSubscriptionOrder(plan.id);
      if (!orderRes?.status || !orderRes?.data?.order_id) {
        showErrorAlert({
          title: 'Order Failed',
          text: orderRes?.message || 'Could not initiate Razorpay order.',
        });
        setBuyingPlanId(null);
        return;
      }

      const orderData = orderRes.data;
      savePendingOrder(orderData);
      setPendingOrder(getPendingOrder());

      const opened = await openRazorpayWebCheckout(orderData, {
        onSuccess: async (rzpResponse) => {
          setBuyingPlanId(null);
          await verifyOrderOnServer({
            order_id: rzpResponse?.razorpay_order_id || orderData.order_id,
            razorpay_payment_id: rzpResponse?.razorpay_payment_id || '',
            razorpay_signature: rzpResponse?.razorpay_signature || '',
          });
        },
        onDismiss: async () => {
          setBuyingPlanId(null);
          // Check once silently in case UPI payment settled right as modal closed
          const confirmed = await verifyOrderOnServer({
            order_id: orderData.order_id,
            quiet: true,
          });
          if (!confirmed) {
            toast('Checkout closed. You can retry or verify status below.');
          }
        },
        onError: (errMsg) => {
          setBuyingPlanId(null);
          showErrorAlert({
            title: 'Payment Failed',
            text: errMsg || 'Razorpay checkout did not complete.',
          });
        },
      });

      if (!opened) {
        setBuyingPlanId(null);
      }
    } catch (err) {
      setBuyingPlanId(null);
      showErrorAlert({
        title: 'Checkout Error',
        text: err?.response?.data?.message || 'Could not create Razorpay payment order.',
      });
    }
  };

  const activeSub = subscription || reduxSub;
  const expired = Boolean(isPlanExpired || activeSub?.is_expired || activeSub?.status === 'expired');
  const isTrial = Boolean(!expired && activeSub?.is_trial);
  const isPaidActive = Boolean(!expired && activeSub?.is_paid && activeSub?.has_active_plan);

  const isPlanCurrentlyActive = (plan) => {
    if (!activeSub || expired) return false;
    if (activeSub.plan_id && Number(activeSub.plan_id) === Number(plan.id)) return true;
    if (activeSub.plan_slug && activeSub.plan_slug === plan.slug) return true;
    return false;
  };

  const progressPct = Math.min(100, Math.max(0, Number(activeSub?.progress_percent || 0)));

  return (
    <div className="space-y-5">
      {/* Page Title Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--blue)] mb-1">
            <i className="bi bi-gem"></i>
            <span>Plans &amp; Billing</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-[var(--ink)] tracking-tight">
            Subscription Plans
          </h1>
          <p className="text-xs text-[var(--mut)] mt-0.5">
            Transparent INR plans with instant Razorpay activation and zero hidden charges.
          </p>
        </div>

        <button
          type="button"
          onClick={loadSubscriptionData}
          disabled={loading}
          className="chip text-xs font-semibold hover:bg-[var(--soft)] self-start sm:self-auto"
        >
          <i className={`bi bi-arrow-clockwise ${loading ? 'animate-spin' : ''}`}></i>
          <span>Refresh Status</span>
        </button>
      </div>

      {/* Expired Lock Alert */}
      {expired && (
        <div className="rounded-2xl border border-rose-300 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-500 text-white flex items-center justify-center shrink-0">
              <i className="bi bi-lock-fill text-lg"></i>
            </div>
            <div>
              <h2 className="text-sm font-bold text-rose-800 dark:text-rose-200">
                Subscription Expired — Features Restricted
              </h2>
              <p className="text-xs text-rose-700 dark:text-rose-300 mt-0.5 leading-relaxed">
                Your {activeSub?.plan_name || 'plan'} ended on {formatDisplayDate(activeSub?.end_date)}.
                Choose any plan below and complete Razorpay payment to unlock Sales, Products, Parties, Templates &amp; WhatsApp immediately.
              </p>
            </div>
          </div>
          <a
            href="#plans-grid"
            className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shrink-0 text-center"
          >
            Choose a Plan
          </a>
        </div>
      )}

      {/* Pending Payment Verification Banner */}
      {pendingOrder?.order_id && (
        <div className="card2 !p-4 border border-amber-300 dark:border-amber-700/60 bg-amber-50/70 dark:bg-amber-950/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-300 flex items-center justify-center shrink-0">
              <i className="bi bi-receipt-cutoff text-base"></i>
            </div>
            <div>
              <p className="text-xs font-bold text-[var(--ink)]">
                Unverified Razorpay Order Found ({pendingOrder.plan_name})
              </p>
              <p className="text-[11px] text-[var(--mut)] mt-0.5">
                Order ID: <span className="font-mono">{pendingOrder.order_id}</span> · Already completed payment? Verify status now.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={verifyingOrder}
              onClick={() => verifyOrderOnServer({ order_id: pendingOrder.order_id })}
              className="btn-b !h-9 px-3.5 text-xs font-semibold"
            >
              {verifyingOrder ? 'Verifying...' : 'Verify Payment'}
            </button>
            <button
              type="button"
              onClick={() => {
                clearPendingOrder();
                setPendingOrder(null);
              }}
              className="chip !h-9 px-2.5 text-xs"
              title="Dismiss"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Current Subscription Status Card */}
      {loading && !activeSub ? (
        <div className="card2 p-6 animate-pulse">
          <div className="h-5 w-48 bg-[var(--soft)] rounded mb-3"></div>
          <div className="h-3 w-full bg-[var(--soft)] rounded mb-2"></div>
          <div className="h-3 w-2/3 bg-[var(--soft)] rounded"></div>
        </div>
      ) : activeSub ? (
        <div className="rounded-2xl overflow-hidden border border-[var(--line)] bg-[var(--card)] shadow-[var(--sh)]">
          <div
            className="p-5 sm:p-6 text-white"
            style={{
              background: expired
                ? 'linear-gradient(135deg, #7f1d1d 0%, #b91c1c 100%)'
                : isPaidActive
                  ? 'linear-gradient(135deg, #0e1a38 0%, #1d4ed8 100%)'
                  : 'linear-gradient(135deg, #0e1a38 0%, #16336e 100%)',
            }}
          >
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/15 text-[11px] font-bold uppercase tracking-wider mb-2">
                  <i
                    className={`bi ${
                      expired
                        ? 'bi-exclamation-octagon'
                        : isPaidActive
                          ? 'bi-patch-check-fill text-emerald-300'
                          : 'bi-stars text-amber-300'
                    }`}
                  ></i>
                  <span>
                    {expired
                      ? 'Plan Expired'
                      : isTrial
                        ? 'Free 30-Day Trial Active'
                        : 'Active Paid Plan'}
                  </span>
                </div>
                <h2 className="text-xl sm:text-2xl font-extrabold">
                  {activeSub.plan_name || 'Free Trial'}
                </h2>
                <p className="text-xs text-white/80 mt-1">
                  Valid from <b>{formatDisplayDate(activeSub.start_date)}</b> to{' '}
                  <b>{formatDisplayDate(activeSub.end_date)}</b>
                  {activeSub.timezone ? ` (${activeSub.timezone})` : ''}
                </p>
              </div>

              <div className="flex items-center gap-4 bg-white/10 rounded-2xl px-4 py-3 backdrop-blur-sm self-start md:self-auto">
                <div>
                  <span className="text-[10.5px] uppercase tracking-wider text-white/75 block font-semibold">
                    Days Remaining
                  </span>
                  <span className="text-2xl font-extrabold">
                    {expired ? 0 : activeSub.days_remaining ?? 0}
                    <span className="text-xs font-medium text-white/75 ml-1">
                      / {activeSub.days_total ?? activeSub.duration_days ?? 30} days
                    </span>
                  </span>
                </div>
                {Number(activeSub.amount_paid || 0) > 0 && (
                  <div className="pl-4 border-l border-white/20">
                    <span className="text-[10.5px] uppercase tracking-wider text-white/75 block font-semibold">
                      Paid
                    </span>
                    <span className="text-base font-bold">
                      {formatRupees(activeSub.amount_paid)}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Usage Progress Bar */}
            <div className="mt-5">
              <div className="flex justify-between text-[11px] text-white/80 mb-1.5 font-medium">
                <span>Plan Usage ({activeSub.days_used ?? 0} days used)</span>
                <span>{progressPct}%</span>
              </div>
              <div className="h-2 rounded-full bg-white/20 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${progressPct}%`,
                    background: expired ? '#fca5a5' : '#f59e0b',
                  }}
                />
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* Plans Grid */}
      <div id="plans-grid">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-bold text-[var(--ink)] uppercase tracking-wider">
            Available Plans
          </h3>
          <span className="text-xs text-[var(--mut)] flex items-center gap-1">
            <i className="bi bi-shield-lock text-emerald-600"></i>
            Secured by Razorpay
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {plans.map((plan) => {
            const current = isPlanCurrentlyActive(plan);
            const isFree = Boolean(plan.is_free || Number(plan.price) <= 0);
            const isPopular = Boolean(plan.is_featured);
            const isBuying = buyingPlanId === plan.id;
            const hasDiscount =
              plan.original_price && Number(plan.original_price) > Number(plan.price);
            const savePct = hasDiscount
              ? Math.round(
                  ((Number(plan.original_price) - Number(plan.price)) /
                    Number(plan.original_price)) *
                    100
                )
              : 0;

            return (
              <div
                key={plan.id}
                className={`card2 flex flex-col justify-between transition-all relative ${
                  current
                    ? '!border-2 !border-emerald-500 ring-2 ring-emerald-500/15'
                    : isPopular
                      ? '!border-2 !border-[var(--blue)] ring-2 ring-[var(--blue)]/10'
                      : ''
                }`}
              >
                <div>
                  {/* Top Badge Row */}
                  <div className="flex items-center justify-between gap-2 mb-3 min-h-[24px]">
                    <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[var(--soft)] text-[var(--blue)]">
                      {plan.duration_label || `${plan.duration_days} Days`}
                    </span>

                    {current ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                        <i className="bi bi-check-circle-fill"></i>
                        Active Plan
                      </span>
                    ) : plan.badge ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                        <i className="bi bi-lightning-charge-fill"></i>
                        {plan.badge}
                      </span>
                    ) : null}
                  </div>

                  {/* Plan Title & Tagline */}
                  <h4 className="text-lg font-extrabold text-[var(--ink)]">{plan.name}</h4>
                  {plan.tagline && (
                    <p className="text-xs text-[var(--mut)] mt-0.5 min-h-[32px]">
                      {plan.tagline}
                    </p>
                  )}

                  {/* Pricing */}
                  <div className="my-4 pb-4 border-b border-[var(--line)]">
                    <div className="flex items-baseline gap-2">
                      <span className="text-2xl font-extrabold text-[var(--ink)]">
                        {isFree ? 'FREE' : formatRupees(plan.price)}
                      </span>
                      {hasDiscount && (
                        <span className="text-xs line-through text-[var(--mut)]">
                          {formatRupees(plan.original_price)}
                        </span>
                      )}
                      {savePct > 0 && (
                        <span className="text-[10.5px] font-bold text-emerald-600 dark:text-emerald-400">
                          Save {savePct}%
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] text-[var(--mut)] block mt-0.5">
                      {isFree
                        ? 'Auto-activated from signup date'
                        : `Valid for ${plan.duration_days} days`}
                    </span>
                  </div>

                  {/* Features List */}
                  <ul className="space-y-2 mb-5">
                    {(plan.features && plan.features.length > 0
                      ? plan.features
                      : [
                          'Unlimited GST & Non-GST Invoices',
                          'Products, Barcodes & Stock Control',
                          'WhatsApp PDF Invoice Sharing',
                          'Party Ledger & Analytics',
                        ]
                    ).map((feat, idx) => (
                      <li key={idx} className="flex items-start gap-2 text-xs text-[var(--ink)]">
                        <i className="bi bi-check2-circle text-emerald-600 dark:text-emerald-400 text-sm shrink-0 mt-0.5"></i>
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Action Button */}
                <div>
                  {isFree ? (
                    <div
                      className={`w-full py-2.5 rounded-xl text-center text-xs font-bold border ${
                        current
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-700 dark:bg-emerald-950/30 dark:border-emerald-800 dark:text-emerald-300'
                          : 'bg-[var(--soft)] border-[var(--line)] text-[var(--mut)]'
                      }`}
                    >
                      {current
                        ? 'Currently on Free Trial'
                        : expired
                          ? 'Trial Period Used'
                          : 'Included on Signup'}
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={buyingPlanId !== null || verifyingOrder}
                      onClick={() => handleBuyPlan(plan)}
                      className={`w-full py-2.5 px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all disabled:opacity-60 ${
                        current
                          ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                          : isPopular
                            ? 'btn-b !h-10'
                            : 'btn-d !h-10'
                      }`}
                    >
                      {isBuying ? (
                        <>
                          <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                          <span>Opening Razorpay...</span>
                        </>
                      ) : (
                        <>
                          <i className="bi bi-credit-card-2-front"></i>
                          <span>
                            {current
                              ? 'Extend This Plan'
                              : expired
                                ? 'Activate Now'
                                : 'Upgrade Now'}
                          </span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Payment History Table */}
      <div className="card2">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h3 className="text-sm font-bold text-[var(--ink)]">Payment History</h3>
            <p className="text-xs text-[var(--mut)]">Recent Razorpay subscription transactions</p>
          </div>
          <span className="text-xs font-semibold text-[var(--mut)]">
            {history.length} {history.length === 1 ? 'record' : 'records'}
          </span>
        </div>

        {history.length === 0 ? (
          <div className="py-8 text-center text-xs text-[var(--mut)]">
            <i className="bi bi-receipt text-2xl opacity-40 block mb-1.5"></i>
            No paid subscription transactions recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[var(--line)] text-[11px] uppercase tracking-wider text-[var(--mut)]">
                  <th className="py-2.5 pr-3">Plan</th>
                  <th className="py-2.5 px-3">Order ID</th>
                  <th className="py-2.5 px-3">Amount</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 pl-3 text-right">Date / Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line)]">
                {history.map((item) => {
                  const paid = String(item.status || '').toLowerCase() === 'paid';
                  return (
                    <tr key={item.id || item.razorpay_order_id}>
                      <td className="py-2.5 pr-3 font-semibold text-[var(--ink)]">
                        {item.plan_name || 'Subscription'}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-[var(--mut)]">
                        {item.razorpay_order_id || '—'}
                      </td>
                      <td className="py-2.5 px-3 font-bold text-[var(--ink)]">
                        {formatRupees(item.amount)}
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-bold uppercase ${
                            paid
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                          }`}
                        >
                          {item.status || 'created'}
                        </span>
                      </td>
                      <td className="py-2.5 pl-3 text-right">
                        {paid ? (
                          <span className="text-[11px] text-[var(--mut)]">
                            {formatDisplayDate(item.paid_at || item.created_at)}
                          </span>
                        ) : item.razorpay_order_id ? (
                          <button
                            type="button"
                            disabled={verifyingOrder}
                            onClick={() =>
                              verifyOrderOnServer({ order_id: item.razorpay_order_id })
                            }
                            className="text-[11px] font-bold text-[var(--blue)] hover:underline"
                          >
                            Verify Status
                          </button>
                        ) : (
                          '—'
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default Plans;
