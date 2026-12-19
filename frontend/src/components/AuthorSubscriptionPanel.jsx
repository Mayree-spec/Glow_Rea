import React, { useEffect, useState } from 'react';
import { Crown, Plus, Users } from 'lucide-react';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000';

export default function AuthorSubscriptionPanel() {
  const [plans, setPlans] = useState([]);
  const [subscribers, setSubscribers] = useState([]);
  const [name, setName] = useState('');
  const [priceNaira, setPriceNaira] = useState('');
  const [interval, setInterval] = useState('monthly');
  const [paystackCode, setPaystackCode] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const token = localStorage.getItem('token');

  const loadSubscriptionData = async () => {
    setLoading(true);
    setError('');
    try {
      const [plansRes, subsRes] = await Promise.all([
        fetch(`${API_BASE}/api/plans`),
        fetch(`${API_BASE}/api/admin/subscribers`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {}
        })
      ]);

      const plansData = await plansRes.json();
      if (plansRes.ok) {
        setPlans(Array.isArray(plansData) ? plansData : []);
      }

      if (subsRes.ok) {
        const subsData = await subsRes.json();
        setSubscribers(Array.isArray(subsData) ? subsData : []);
      }
    } catch (err) {
      setError('Failed to load subscription settings');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSubscriptionData();
  }, []);

  const handleCreatePlan = async (e) => {
    e.preventDefault();
    setMessage('');
    setError('');

    const numericNaira = Number(priceNaira);
    if (!name.trim() || Number.isNaN(numericNaira) || numericNaira <= 0) {
      setError('Enter a valid plan name and price in Naira.');
      return;
    }

    setSaving(true);
    try {
      const amountKobo = Math.round(numericNaira * 100);
      const res = await fetch(`${API_BASE}/api/plans`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          name: name.trim(),
          amountKobo,
          interval,
          paystackCode: paystackCode.trim() || null
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not create plan');
      }

      setPlans((prev) => [...prev, data].sort((a, b) => a.amountKobo - b.amountKobo));
      setName('');
      setPriceNaira('');
      setPaystackCode('');
      setMessage(`Plan "${data.name}" created.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const formatNaira = (amountKobo) => {
    const naira = Number(amountKobo || 0) / 100;
    return `₦${naira.toLocaleString('en-NG', {
      minimumFractionDigits: naira % 1 === 0 ? 0 : 2
    })}`;
  };

  return (
    <section className="bg-glow-greyCard border border-glow-greyBorder rounded-2xl p-5 sm:p-6 shadow-xl space-y-6">
      <div className="flex items-center justify-between gap-2 border-b border-glow-greyBorder pb-4">
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-white flex items-center gap-2">
            <Crown size={18} className="text-glow-pink" />
            Subscription Plans & Readers
          </h2>
          <p className="text-xs text-glow-greyText mt-0.5">
            Set reader subscription plans and monitor active subscribers.
          </p>
        </div>
      </div>

      {message && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-300">
          {message}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-xs text-red-300">
          {error}
        </div>
      )}

      <form onSubmit={handleCreatePlan} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div>
          <label className="block text-xs text-glow-greyText mb-1">Plan Name</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Monthly Reader"
            className="w-full px-3.5 py-2 bg-glow-greyDark border border-glow-greyBorder rounded-xl text-sm text-white focus:outline-none focus:border-glow-pink"
          />
        </div>

        <div>
          <label className="block text-xs text-glow-greyText mb-1">Price (₦ NGN)</label>
          <input
            type="number"
            min="1"
            step="any"
            value={priceNaira}
            onChange={(e) => setPriceNaira(e.target.value)}
            placeholder="e.g. 2000"
            className="w-full px-3.5 py-2 bg-glow-greyDark border border-glow-greyBorder rounded-xl text-sm text-white focus:outline-none focus:border-glow-pink"
          />
        </div>

        <div>
          <label className="block text-xs text-glow-greyText mb-1">Billing Interval</label>
          <select
            value={interval}
            onChange={(e) => setInterval(e.target.value)}
            className="w-full px-3.5 py-2 bg-glow-greyDark border border-glow-greyBorder rounded-xl text-sm text-white focus:outline-none focus:border-glow-pink"
          >
            <option value="monthly">Monthly</option>
            <option value="yearly">Yearly</option>
          </select>
        </div>

        <div className="flex flex-col justify-end">
          <button
            type="submit"
            disabled={saving}
            className="w-full flex items-center justify-center gap-1.5 px-4 py-2.5 bg-glow-pink hover:bg-glow-pinkHover text-white text-sm font-semibold rounded-xl transition-colors disabled:opacity-50"
          >
            <Plus size={16} />
            {saving ? 'Saving...' : 'Create Plan'}
          </button>
        </div>

        <div className="sm:col-span-2 lg:col-span-4">
          <label className="block text-xs text-glow-greyText mb-1">
            Paystack Plan Code (Optional)
          </label>
          <input
            type="text"
            value={paystackCode}
            onChange={(e) => setPaystackCode(e.target.value)}
            placeholder="e.g. PLN_xxxxxxxxxx (leave blank until configured in Paystack)"
            className="w-full px-3.5 py-2 bg-glow-greyDark border border-glow-greyBorder rounded-xl text-xs text-white focus:outline-none focus:border-glow-pink"
          />
        </div>
      </form>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 pt-2">
        <div className="bg-glow-greyDark border border-glow-greyBorder rounded-xl p-4">
          <h3 className="text-sm font-bold text-white mb-3">Active Plans ({plans.length})</h3>
          {loading ? (
            <p className="text-xs text-glow-greyText">Loading plans...</p>
          ) : plans.length === 0 ? (
            <p className="text-xs text-glow-greyText">No plans created yet.</p>
          ) : (
            <div className="space-y-2">
              {plans.map((plan) => (
                <div
                  key={plan.id}
                  className="flex items-center justify-between bg-glow-greyCard border border-glow-greyBorder/70 rounded-lg px-3.5 py-2.5 text-sm"
                >
                  <div>
                    <p className="font-semibold text-white">{plan.name}</p>
                    <p className="text-xs text-glow-greyText capitalize">{plan.interval}</p>
                  </div>
                  <span className="text-sm font-bold text-glow-pink">
                    {formatNaira(plan.amountKobo)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-glow-greyDark border border-glow-greyBorder rounded-xl p-4">
          <h3 className="text-sm font-bold text-white mb-3 flex items-center gap-1.5">
            <Users size={15} className="text-glow-pink" />
            Subscribers ({subscribers.length})
          </h3>
          {loading ? (
            <p className="text-xs text-glow-greyText">Loading subscribers...</p>
          ) : subscribers.length === 0 ? (
            <p className="text-xs text-glow-greyText">No subscriptions recorded yet.</p>
          ) : (
            <div className="space-y-2">
              {subscribers.map((sub) => (
                <div
                  key={sub.id}
                  className="flex items-center justify-between gap-2 bg-glow-greyCard border border-glow-greyBorder/70 rounded-lg px-3.5 py-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-white truncate">
                      {sub.user?.name || sub.user?.email}
                    </p>
                    <p className="text-glow-greyText truncate">
                      {sub.plan?.name} • {sub.status}
                    </p>
                  </div>
                  <span className="text-glow-greyText shrink-0">
                    Exp: {new Date(sub.currentPeriodEnd).toLocaleDateString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}