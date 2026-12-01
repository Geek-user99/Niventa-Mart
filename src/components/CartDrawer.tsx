import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { SafeImage } from './SafeImage';

export const CartDrawer: React.FC = () => {
  const {
    cart,
    isCartOpen,
    setIsCartOpen,
    updateCartQty,
    removeFromCart,
    cartSubtotal,
    settings,
  } = useStore();
  const navigate = useNavigate();

  if (!isCartOpen) return null;

  const handleCheckout = () => {
    setIsCartOpen(false);
    navigate('/checkout');
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[1px]">
      <div
        className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl border-l border-[#E4E7E5]"
        role="dialog"
        aria-modal="true"
        aria-label="Shopping Bag"
      >
        <div className="flex items-center justify-between border-b border-[#E4E7E5] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-5 w-5 text-[#00875A]" />
            <h2 className="text-base font-semibold text-[#0B0D0C]">Shopping Bag</h2>
          </div>
          <button
            type="button"
            onClick={() => setIsCartOpen(false)}
            aria-label="Close bag"
            className="rounded-lg p-1.5 text-[#525855] hover:bg-[#F8F9F8] hover:text-[#0B0D0C] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {cart.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center py-12">
              <ShoppingBag className="h-10 w-10 text-[#E4E7E5] mb-3" />
              <p className="text-sm font-medium text-[#0B0D0C]">Your bag is empty</p>
              <p className="mt-1 text-xs text-[#525855] max-w-xs">
                Explore our heavyweight 350 GSM hoodies, combos, and everyday cotton essentials.
              </p>
              <Link
                to="/shop"
                onClick={() => setIsCartOpen(false)}
                className="mt-5 inline-flex items-center justify-center rounded-lg bg-[#0B0D0C] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#00875A] transition-colors"
              >
                Browse Collection
              </Link>
            </div>
          ) : (
            <ul className="divide-y divide-[#E4E7E5]">
              {cart.map((item) => {
                const variantLabel = [item.selectedColor, item.selectedSize].filter(Boolean).join(' · ');
                return (
                  <li
                    key={`${item.productId}-${item.selectedColor}-${item.selectedSize}`}
                    className="flex gap-4 py-4 first:pt-0"
                  >
                    <Link
                      to={`/product/${item.slug}`}
                      onClick={() => setIsCartOpen(false)}
                      className="h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-[#F8F9F8] border border-[#E4E7E5]"
                    >
                      <SafeImage
                        src={item.image}
                        alt={item.name}
                        className="h-full w-full object-cover"
                      />
                    </Link>

                    <div className="flex flex-1 flex-col justify-between min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <Link
                            to={`/product/${item.slug}`}
                            onClick={() => setIsCartOpen(false)}
                            className="text-sm font-semibold text-[#0B0D0C] hover:text-[#00875A] line-clamp-2"
                          >
                            {item.name}
                          </Link>
                          {variantLabel && (
                            <p className="mt-0.5 text-xs text-[#525855]">{variantLabel}</p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            removeFromCart(item.productId, item.selectedColor, item.selectedSize)
                          }
                          aria-label={`Remove ${item.name}`}
                          className="p-1 text-[#525855] hover:text-red-600 cursor-pointer shrink-0"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="mt-2 flex items-center justify-between">
                        <div className="inline-flex items-center rounded-lg border border-[#E4E7E5] bg-[#F8F9F8]">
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
                            className="p-1.5 text-[#0B0D0C] hover:bg-white rounded-l-lg cursor-pointer"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="px-2.5 text-xs font-mono font-semibold tabular-nums">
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
                            className="p-1.5 text-[#0B0D0C] hover:bg-white rounded-r-lg cursor-pointer"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <span className="font-mono text-sm font-semibold tabular-nums text-[#0B0D0C]">
                          ৳{(item.unitPrice * item.quantity).toLocaleString()}
                        </span>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {cart.length > 0 && (
          <div className="border-t border-[#E4E7E5] bg-[#F8F9F8] px-6 py-5 space-y-4">
            <div className="space-y-1.5 text-sm">
              <div className="flex items-center justify-between text-[#525855]">
                <span>Subtotal</span>
                <span className="font-mono font-semibold tabular-nums text-[#0B0D0C]">
                  ৳{cartSubtotal.toLocaleString()}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs text-[#525855]">
                <span>Delivery Charge</span>
                <span className="font-mono tabular-nums">
                  {settings.deliveryChargeEnabled ? (
                    <>
                      ৳{settings.deliveryInsideDhaka} (Dhaka) / ৳{settings.deliveryOutsideDhaka} (Outside)
                    </>
                  ) : (
                    <span className="font-semibold text-[#00875A]">Free Delivery</span>
                  )}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleCheckout}
              className="w-full rounded-lg bg-[#0B0D0C] py-3 px-4 text-sm font-semibold text-white transition-colors hover:bg-[#00875A] cursor-pointer"
            >
              Proceed to Checkout
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
