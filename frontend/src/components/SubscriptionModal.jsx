import React, { useEffect, useState } from "react";

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:5000";

export default function SubscriptionModal({ isOpen, onClose, token, onRequireLogin }) {
  const [plans, setPlans] = useState([]);
  const [loadingPlans, setLoadingPlans] = useState(false);
  const [submittingId, setSubmittingId] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setError("");
    setLoadingPlans(true);

    fetch(`${API_BASE}/api/plans`)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to load subscription plans");
        return data;
      })
      .then((data) => {
        if (active) setPlans(Array.isArray(data) ? data : []);
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoadingPlans(false);
      });

    return () => {
      active = false;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const formatNaira = (amountKobo) => {
    const naira = Number(amountKobo || 0) / 100;
    return `₦${naira.toLocaleString("en-NG", { minimumFractionDigits: naira % 1 === 0 ? 0 : 2 })}`;
  };

  const handleSelectPlan = async (planId) => {
    setError("");
    if (!token) {
      onClose?.();
      onRequireLogin?.();
      return;
    }

    setSubmittingId(planId);
    try {
      const res = await fetch(`${API_BASE}/api/subscriptions/initialize`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          planId,
          callbackUrl: window.location.href,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Could not start subscription checkout");
      }

      if (data.authorization_url) {
        window.location.href = data.authorization_url;
      } else {
        throw new Error("No checkout URL returned by server");
      }
    } catch (err) {
      setError(err.message);
      setSubmittingId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md rounded-2xl bg-[#F1F1F4] p-6 text-[#2D2D33] shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#A61E4D]">
              GLOW_REA Premium
            </p>
            <h2 className="mt-1 font-serif text-2xl font-semibold">
              Unlock Full Chapters
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full px-2.5 py-1 text-sm text-[#6E6E7A] hover:bg-white/70"
          >
            ✕
          </button>
        </div>

        <p className="mt-2 text-sm text-[#6E6E7A]">
          Choose a plan to read locked chapters and support ongoing stories.
        </p>

        {error && (
          <div className="mt-4 rounded-xl border border-[#A61E4D]/30 bg-[#F8C8DC]/60 px-3.5 py-2.5 text-sm text-[#A61E4D]">
            {error}
          </div>
        )}

        <div className="mt-5 space-y-3">
          {loadingPlans ? (
            <p className="py-6 text-center text-sm text-[#6E6E7A]">Loading plans...</p>
          ) : plans.length === 0 ? (
            <div className="rounded-xl bg-white p-4 text-center text-sm text-[#6E6E7A]">
              No subscription plans have been published yet.
            </div>
          ) : (
            plans.map((plan) => (
              <div
                key={plan.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-black/10 bg-white p-4"
              >
                <div>
                  <p className="font-medium text-[#2D2D33]">{plan.name}</p>
                  <p className="text-xs capitalize text-[#6E6E7A]">
                    {formatNaira(plan.amountKobo)} / {plan.interval}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={submittingId === plan.id}
                  onClick={() => handleSelectPlan(plan.id)}
                  className="rounded-full bg-[#D6336C] px-4 py-2 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-50"
                >
                  {submittingId === plan.id ? "Starting..." : "Subscribe"}
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}