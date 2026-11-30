import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { PackageCheck, Search } from 'lucide-react';
import { trackOrderStatus } from '../lib/api';
import { SeoHead } from '../components/SeoHead';

interface TrackedOrder {
  orderNumber: string;
  customerName: string;
  area: string;
  district: string;
  subtotal: number;
  deliveryCharge: number;
  totalAmount: number;
  status: string;
  createdAt: string;
  items: Array<{
    productName: string;
    selectedColor: string | null;
    selectedSize: string | null;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
  }>;
}

export const TrackOrderPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [orderNumber, setOrderNumber] = useState(searchParams.get('order') || '');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [order, setOrder] = useState<TrackedOrder | null>(null);

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setOrder(null);
    try {
      const res = await trackOrderStatus(orderNumber.trim(), phone.trim());
      setOrder(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to find order.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <SeoHead
        title="Track Your Order – Niventa Mart"
        description="Check live status of your Niventa Mart Cash on Delivery order using your order number and phone number."
        canonicalPath="/track-order"
      />

      <div className="mx-auto max-w-xl px-4 sm:px-6 py-12 sm:py-16">
        <div className="text-center mb-8">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#00875A]">
            Order Verification
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-[#0B0D0C]">
            Track Your Order
          </h1>
          <p className="mt-2 text-sm text-[#525855]">
            Enter both your order number and the mobile number used at checkout.
          </p>
        </div>

        <form
          onSubmit={handleTrack}
          className="rounded-xl border border-[#E4E7E5] bg-white p-6 space-y-4"
        >
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-[#0B0D0C] mb-1.5">
              Order Number
            </label>
            <input
              type="text"
              required
              value={orderNumber}
              onChange={(e) => setOrderNumber(e.target.value)}
              placeholder="e.g. NM-123456-789"
              className="w-full rounded-lg border border-[#E4E7E5] px-3.5 py-2.5 text-sm font-mono focus:border-[#00875A] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#0B0D0C] mb-1.5">
              Mobile Number
            </label>
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="017XXXXXXXX"
              className="w-full rounded-lg border border-[#E4E7E5] px-3.5 py-2.5 text-sm font-mono focus:border-[#00875A] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#0B0D0C] py-3 px-5 text-sm font-semibold text-white hover:bg-[#00875A] transition-colors disabled:opacity-50 cursor-pointer"
          >
            <Search className="h-4 w-4" />
            {loading ? 'Checking...' : 'Check Status'}
          </button>
        </form>

        {order && (
          <div className="mt-6 rounded-xl border border-[#E4E7E5] bg-[#F8F9F8] p-6 space-y-4">
            <div className="flex items-center justify-between gap-4 border-b border-[#E4E7E5] pb-4">
              <div>
                <p className="font-mono text-xs text-[#525855]">{order.orderNumber}</p>
                <h2 className="text-base font-semibold text-[#0B0D0C]">{order.customerName}</h2>
                <p className="text-xs text-[#525855]">
                  {order.area}, {order.district}
                </p>
              </div>
              <div className="inline-flex items-center gap-1.5 rounded-lg border border-[#00875A]/30 bg-white px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-[#00875A]">
                <PackageCheck className="h-3.5 w-3.5" />
                {order.status}
              </div>
            </div>

            <div className="space-y-2 text-sm">
              {order.items.map((item, i) => (
                <div key={i} className="flex justify-between gap-4">
                  <span className="text-[#0B0D0C]">
                    {item.productName} × {item.quantity}
                  </span>
                  <span className="font-mono tabular-nums">
                    ৳{item.lineTotal.toLocaleString()}
                  </span>
                </div>
              ))}
              <div className="border-t border-[#E4E7E5] pt-2 flex justify-between font-semibold text-[#0B0D0C]">
                <span>Total (incl. ৳{order.deliveryCharge} delivery)</span>
                <span className="font-mono tabular-nums text-[#00875A]">
                  ৳{order.totalAmount.toLocaleString()}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
};
