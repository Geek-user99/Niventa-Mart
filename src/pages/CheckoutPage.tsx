import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Minus, Plus, ShieldCheck, Trash2, Truck } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { submitOrder, type OrderConfirmation } from '../lib/api';
import { SafeImage } from '../components/SafeImage';
import { SeoHead } from '../components/SeoHead';

const BD_DIVISIONS = [
  'Dhaka',
  'Chattogram',
  'Rajshahi',
  'Khulna',
  'Barishal',
  'Sylhet',
  'Rangpur',
  'Mymensingh',
];

export const CheckoutPage: React.FC = () => {
  const { cart, cartSubtotal, settings, updateCartQty, removeFromCart, clearCart } = useStore();

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerDivision, setCustomerDivision] = useState('Dhaka');
  const [customerDistrict, setCustomerDistrict] = useState('Dhaka');
  const [customerArea, setCustomerArea] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [customerNote, setCustomerNote] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<OrderConfirmation | null>(null);

  const isInsideDhaka = customerDistrict.trim().toLowerCase() === 'dhaka';
  const deliveryCharge = isInsideDhaka
    ? settings.deliveryInsideDhaka
    : settings.deliveryOutsideDhaka;
  const totalPayable = cartSubtotal + (cart.length > 0 ? deliveryCharge : 0);

  const handleDivisionChange = (div: string) => {
    setCustomerDivision(div);
    if (div === 'Dhaka') {
      setCustomerDistrict('Dhaka');
    } else if (customerDistrict === 'Dhaka') {
      setCustomerDistrict(div);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) return;

    setSubmitting(true);
    setError(null);

    try {
      const order = await submitOrder({
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        customerDivision: customerDivision.trim(),
        customerDistrict: customerDistrict.trim(),
        customerArea: customerArea.trim(),
        customerAddress: customerAddress.trim(),
        customerNote: customerNote.trim(),
        items: cart.map((item) => ({
          productId: item.productId,
          selectedColor: item.selectedColor,
          selectedSize: item.selectedSize,
          quantity: item.quantity,
        })),
      });
      setConfirmation(order);
      clearCart();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete your order.');
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmation) {
    return (
      <>
        <SeoHead
          title={`Order ${confirmation.orderNumber} Confirmed – Niventa Mart`}
          description="Your Niventa Mart order has been received."
          canonicalPath="/checkout"
        />
        <div className="mx-auto max-w-2xl px-4 sm:px-6 py-14">
          <div className="rounded-xl border border-[#E4E7E5] bg-white p-6 sm:p-10">
            <div className="flex items-center gap-3 text-[#00875A]">
              <CheckCircle2 className="h-7 w-7 shrink-0" />
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider">Order Received</p>
                <h1 className="text-2xl font-bold text-[#0B0D0C]">
                  Thank you! Order {confirmation.orderNumber}
                </h1>
              </div>
            </div>

            <p className="mt-4 text-sm text-[#525855]">
              Your Cash on Delivery order is confirmed and queued for dispatch. Save your order number below to track delivery status anytime.
            </p>

            <div className="mt-6 rounded-lg border border-[#E4E7E5] bg-[#F8F9F8] p-4 space-y-2.5 text-sm">
              {confirmation.items.map((item, idx) => (
                <div key={idx} className="flex items-center justify-between gap-4">
                  <span className="text-[#0B0D0C]">
                    {item.productName}
                    {(item.selectedColor || item.selectedSize) && (
                      <span className="text-xs text-[#525855]">
                        {' '}
                        ({[item.selectedColor, item.selectedSize].filter(Boolean).join(' / ')})
                      </span>
                    )}{' '}
                    × {item.quantity}
                  </span>
                  <span className="font-mono font-semibold tabular-nums text-[#0B0D0C]">
                    ৳{item.lineTotal.toLocaleString()}
                  </span>
                </div>
              ))}
              <div className="border-t border-[#E4E7E5] pt-2.5 flex justify-between text-[#525855]">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums">
                  ৳{confirmation.subtotal.toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between text-[#525855]">
                <span>
                  Delivery ({confirmation.deliveryZone === 'inside_dhaka' ? 'Inside Dhaka' : 'Outside Dhaka'})
                </span>
                <span className="font-mono tabular-nums">
                  ৳{confirmation.deliveryCharge.toLocaleString()}
                </span>
              </div>
              <div className="border-t border-[#E4E7E5] pt-2.5 flex justify-between font-semibold text-[#0B0D0C] text-base">
                <span>Total Payable (COD)</span>
                <span className="font-mono tabular-nums text-[#00875A]">
                  ৳{confirmation.totalAmount.toLocaleString()}
                </span>
              </div>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                to={`/track-order?order=${encodeURIComponent(confirmation.orderNumber)}`}
                className="rounded-lg bg-[#0B0D0C] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#00875A] transition-colors"
              >
                Track Order
              </Link>
              <Link
                to="/shop"
                className="rounded-lg border border-[#E4E7E5] bg-white px-5 py-2.5 text-sm font-semibold text-[#0B0D0C] hover:bg-[#F8F9F8]"
              >
                Continue Shopping
              </Link>
            </div>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <SeoHead
        title="Checkout – Niventa Mart"
        description="Complete your Cash on Delivery order across Bangladesh with Niventa Mart."
        canonicalPath="/checkout"
      />

      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
        <div className="pb-6 border-b border-[#E4E7E5]">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#00875A]">
            Cash on Delivery
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-[#0B0D0C]">
            Checkout
          </h1>
        </div>

        {cart.length === 0 ? (
          <div className="my-12 rounded-xl border border-[#E4E7E5] bg-[#F8F9F8] p-12 text-center">
            <p className="text-base font-semibold text-[#0B0D0C]">Your shopping bag is empty</p>
            <p className="mt-1 text-sm text-[#525855]">
              Add products to your bag before proceeding to checkout.
            </p>
            <Link
              to="/shop"
              className="mt-5 inline-flex rounded-lg bg-[#0B0D0C] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#00875A]"
            >
              Browse Products
            </Link>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
            {/* Left: Delivery Details Form */}
            <form onSubmit={handleSubmit} className="lg:col-span-7 space-y-6">
              <div className="rounded-xl border border-[#E4E7E5] bg-white p-6 sm:p-8 space-y-5">
                <h2 className="text-lg font-semibold text-[#0B0D0C]">Delivery Information</h2>

                {error && (
                  <div
                    role="alert"
                    className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
                  >
                    {error}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#0B0D0C] mb-1.5">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      minLength={2}
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="e.g. Tanvir Ahmed"
                      className="w-full rounded-lg border border-[#E4E7E5] bg-white px-3.5 py-2.5 text-sm text-[#0B0D0C] focus:border-[#00875A] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#0B0D0C] mb-1.5">
                      Mobile Number *
                    </label>
                    <input
                      type="tel"
                      required
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="017XXXXXXXX"
                      className="w-full rounded-lg border border-[#E4E7E5] bg-white px-3.5 py-2.5 text-sm font-mono text-[#0B0D0C] focus:border-[#00875A] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#0B0D0C] mb-1.5">
                      Division *
                    </label>
                    <select
                      value={customerDivision}
                      onChange={(e) => handleDivisionChange(e.target.value)}
                      className="w-full rounded-lg border border-[#E4E7E5] bg-white px-3.5 py-2.5 text-sm text-[#0B0D0C] focus:border-[#00875A] focus:outline-none"
                    >
                      {BD_DIVISIONS.map((div) => (
                        <option key={div} value={div}>
                          {div}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#0B0D0C] mb-1.5">
                      District *
                    </label>
                    <input
                      type="text"
                      required
                      value={customerDistrict}
                      onChange={(e) => setCustomerDistrict(e.target.value)}
                      placeholder="e.g. Dhaka"
                      className="w-full rounded-lg border border-[#E4E7E5] bg-white px-3.5 py-2.5 text-sm text-[#0B0D0C] focus:border-[#00875A] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#0B0D0C] mb-1.5">
                      Area / Thana *
                    </label>
                    <input
                      type="text"
                      required
                      value={customerArea}
                      onChange={(e) => setCustomerArea(e.target.value)}
                      placeholder="e.g. Mirpur 10"
                      className="w-full rounded-lg border border-[#E4E7E5] bg-white px-3.5 py-2.5 text-sm text-[#0B0D0C] focus:border-[#00875A] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#0B0D0C] mb-1.5">
                    Full Delivery Address *
                  </label>
                  <textarea
                    required
                    rows={3}
                    minLength={5}
                    value={customerAddress}
                    onChange={(e) => setCustomerAddress(e.target.value)}
                    placeholder="House, Road, Block, Flat number, and nearby landmark"
                    className="w-full rounded-lg border border-[#E4E7E5] bg-white px-3.5 py-2.5 text-sm text-[#0B0D0C] focus:border-[#00875A] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#0B0D0C] mb-1.5">
                    Order Note (Optional)
                  </label>
                  <input
                    type="text"
                    value={customerNote}
                    onChange={(e) => setCustomerNote(e.target.value)}
                    placeholder="Preferred delivery time or call instruction"
                    className="w-full rounded-lg border border-[#E4E7E5] bg-white px-3.5 py-2.5 text-sm text-[#0B0D0C] focus:border-[#00875A] focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-lg bg-[#00875A] py-3.5 px-6 text-sm font-semibold text-white transition-colors hover:bg-[#006B47] disabled:opacity-50 cursor-pointer"
              >
                {submitting
                  ? 'Confirming Order...'
                  : `Confirm Order · ৳${totalPayable.toLocaleString()} (Cash on Delivery)`}
              </button>
            </form>

            {/* Right: Order Summary */}
            <div className="lg:col-span-5 rounded-xl border border-[#E4E7E5] bg-[#F8F9F8] p-6 sm:p-8 space-y-5">
              <h2 className="text-lg font-semibold text-[#0B0D0C]">Order Summary</h2>

              <ul className="divide-y divide-[#E4E7E5]">
                {cart.map((item) => (
                  <li
                    key={`${item.productId}-${item.selectedColor}-${item.selectedSize}`}
                    className="py-3.5 first:pt-0 flex gap-3.5"
                  >
                    <SafeImage
                      src={item.image}
                      alt={item.name}
                      className="h-16 w-16 rounded-lg object-cover bg-white border border-[#E4E7E5] shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-semibold text-[#0B0D0C] line-clamp-2">
                          {item.name}
                        </p>
                        <button
                          type="button"
                          onClick={() =>
                            removeFromCart(item.productId, item.selectedColor, item.selectedSize)
                          }
                          aria-label="Remove item"
                          className="text-[#525855] hover:text-red-600 cursor-pointer shrink-0"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      {(item.selectedColor || item.selectedSize) && (
                        <p className="text-xs text-[#525855]">
                          {[item.selectedColor, item.selectedSize].filter(Boolean).join(' · ')}
                        </p>
                      )}
                      <div className="mt-2 flex items-center justify-between">
                        <div className="inline-flex items-center rounded border border-[#E4E7E5] bg-white">
                          <button
                            type="button"
                            onClick={() =>
                              updateCartQty(
                                item.productId,
                                item.selectedColor,
                                item.selectedSize,
                                item.quantity - 1
                              )
                            }
                            aria-label="Decrease quantity"
                            className="p-1 text-[#0B0D0C] cursor-pointer"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="px-2 text-xs font-mono tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              updateCartQty(
                                item.productId,
                                item.selectedColor,
                                item.selectedSize,
                                item.quantity + 1
                              )
                            }
                            aria-label="Increase quantity"
                            className="p-1 text-[#0B0D0C] cursor-pointer"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                        <span className="font-mono text-sm font-semibold tabular-nums text-[#0B0D0C]">
                          ৳{(item.unitPrice * item.quantity).toLocaleString()}
                        </span>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>

              <div className="border-t border-[#E4E7E5] pt-4 space-y-2.5 text-sm">
                <div className="flex items-center justify-between text-[#525855]">
                  <span>Product Subtotal</span>
                  <span className="font-mono font-semibold tabular-nums text-[#0B0D0C]">
                    ৳{cartSubtotal.toLocaleString()}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[#525855]">
                  <span className="inline-flex items-center gap-1.5">
                    <Truck className="h-3.5 w-3.5 text-[#00875A]" />
                    Delivery ({isInsideDhaka ? 'Inside Dhaka' : 'Outside Dhaka'})
                  </span>
                  <span className="font-mono font-semibold tabular-nums text-[#0B0D0C]">
                    ৳{deliveryCharge.toLocaleString()}
                  </span>
                </div>
                <div className="border-t border-[#E4E7E5] pt-3 flex items-center justify-between text-base font-bold text-[#0B0D0C]">
                  <span>Total Payable</span>
                  <span className="font-mono tabular-nums text-[#00875A]">
                    ৳{totalPayable.toLocaleString()}
                  </span>
                </div>
              </div>

              <div className="flex items-start gap-2.5 rounded-lg border border-[#E4E7E5] bg-white p-3.5 text-xs text-[#525855]">
                <ShieldCheck className="h-4 w-4 text-[#00875A] shrink-0 mt-0.5" />
                <span>
                  Pay the product price plus delivery charge in cash upon receiving your parcel. Prices are verified server-side.
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
};
