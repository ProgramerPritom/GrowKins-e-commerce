import React, { useState, useEffect, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ShoppingBag, Volume2, VolumeX, ArrowLeft,
  RefreshCw, CheckCircle2, Play
} from 'lucide-react';
import { productService } from '../../services';
import { apiClient } from '../../lib/api/client';
import { PRODUCTS } from '../../data/products';
import { Store3DCanvas } from './Store3DCanvas';
import { StoreCheckoutDrawer, type CartItem } from './StoreCheckoutDrawer';
import { ExitWalkoutAnimation } from './ExitWalkoutAnimation';
import { ToyProductDetailModal } from '../toy-world/ToyProductDetailModal';
import { getBengaliProductDetails } from '../toy-world/bengaliToyData';
import {
  PLAYZONES,
  assignProductsToPlayzones,
  type PlayzoneProduct,
} from './playzoneZones';

export const ToyStore3DApp: React.FC = () => {
  // Catalog State (Unchanged live Google Sheets loading logic)
  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  // Showroom View State
  const [showIntro, setShowIntro] = useState<boolean>(true);
  const [focusedZone, setFocusedZone] = useState<number>(-1);
  const [selectedItem, setSelectedItem] = useState<PlayzoneProduct | null>(null);

  // Cart & Modal State
  const [cart, setCart] = useState<Record<string, CartItem>>({});
  const [isCartOpen, setIsCartOpen] = useState<boolean>(false);
  const [selectedProductForModal, setSelectedProductForModal] = useState<any | null>(null);

  // Post-Checkout Exit Animation State
  const [confirmedOrder, setConfirmedOrder] = useState<any | null>(null);

  // Audio Ambiance Synthesizer State (Gentle toy store music box)
  const [soundEnabled, setSoundEnabled] = useState<boolean>(false);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const soundTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Toast Notification
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3000);
  };

  useEffect(() => {
    document.title = 'GrowKins Playzone — ইন্টারেক্টিভ ৩ডি খেলনার শোরুম';
    return () => {
      if (soundTimerRef.current) clearInterval(soundTimerRef.current);
      if (audioCtxRef.current) audioCtxRef.current.close().catch(() => {});
    };
  }, []);

  // Fetch Live Google Sheets Products (Matching /growkins-toy-world)
  useEffect(() => {
    let isMounted = true;
    async function loadCatalog() {
      setLoading(true);
      try {
        const [res, settingsRes] = await Promise.allSettled([
          productService.list({ limit: 100, status: 'active' }),
          apiClient.get<any>('/settings/landing_products'),
        ]);

        const allCatalog =
          res.status === 'fulfilled' &&
          res.value &&
          Array.isArray(res.value.data) &&
          res.value.data.length > 0
            ? res.value.data
            : PRODUCTS;

        let serverActiveIds: string[] | null = null;
        if (
          settingsRes.status === 'fulfilled' &&
          settingsRes.value?.data?.activeIds &&
          Array.isArray(settingsRes.value.data.activeIds)
        ) {
          serverActiveIds = settingsRes.value.data.activeIds;
        }

        let localActiveIds: string[] | null = null;
        try {
          const saved = localStorage.getItem('gk_active_toy_world_ids');
          if (saved) localActiveIds = JSON.parse(saved);
        } catch {
          // ignore invalid local cache
        }

        const activeIds = serverActiveIds || localActiveIds;
        let visibleProducts: any[];
        if (activeIds && Array.isArray(activeIds) && activeIds.length > 0) {
          visibleProducts = allCatalog.filter((p) => activeIds.includes(p.id));
          if (visibleProducts.length === 0) visibleProducts = allCatalog;
        } else {
          visibleProducts = allCatalog;
        }

        if (isMounted) {
          setProducts(visibleProducts);
        }
      } catch (err) {
        console.warn('API error, falling back to local products:', err);
        if (isMounted) setProducts(PRODUCTS);
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadCatalog();
    return () => {
      isMounted = false;
    };
  }, []);

  // Distribute all active products across the 4 showroom display zones
  const playzoneItems = useMemo(
    () => assignProductsToPlayzones(products),
    [products]
  );

  // Web Audio Toy Store Melody Synthesizer
  const toggleSound = () => {
    if (!soundEnabled) {
      try {
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        const ctx = new AudioCtx();
        audioCtxRef.current = ctx;

        const notes = [523.25, 659.25, 783.99, 880.0, 1046.5, 880.0, 783.99, 659.25];
        let noteIdx = 0;

        const playChime = () => {
          if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') return;
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(notes[noteIdx % notes.length], ctx.currentTime);
          noteIdx++;
          gain.gain.setValueAtTime(0.001, ctx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.055, ctx.currentTime + 0.05);
          gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 1.2);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(ctx.currentTime);
          osc.stop(ctx.currentTime + 1.25);
        };

        soundTimerRef.current = setInterval(playChime, 800);
        setSoundEnabled(true);
        showToast('🎵 মৃদু সঙ্গীত চালু হয়েছে');
      } catch (err) {
        console.warn('Web Audio playback failed', err);
      }
    } else {
      if (soundTimerRef.current) clearInterval(soundTimerRef.current);
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
      setSoundEnabled(false);
      showToast('🔇 সঙ্গীত বন্ধ করা হয়েছে');
    }
  };

  // Cart operations (Unchanged logic)
  const handleAddToCart = (product: any, qty: number = 1) => {
    const bData = getBengaliProductDetails(product);
    const pId = product.id;
    const price = Number(product.price) || 0;
    const originalPrice =
      Number(product.originalPrice || product.compareAtPrice) || Math.round(price * 1.35);
    const image =
      product.featuredImage ||
      product.images?.main ||
      (Array.isArray(product.images) ? product.images[0]?.url : '/items/busy-cube.jfif');

    setCart((prev) => {
      const existing = prev[pId];
      return {
        ...prev,
        [pId]: {
          productId: pId,
          name: bData.bName || product.name,
          price,
          originalPrice,
          image,
          quantity: existing ? existing.quantity + qty : qty,
        },
      };
    });

    showToast(`"${bData.bName || product.name}" ঝুড়িতে যোগ করা হয়েছে!`);
  };

  const handleUpdateQuantity = (productId: string, delta: number) => {
    setCart((prev) => {
      const existing = prev[productId];
      if (!existing) return prev;
      const nextQty = existing.quantity + delta;
      if (nextQty <= 0) {
        const next = { ...prev };
        delete next[productId];
        return next;
      }
      return { ...prev, [productId]: { ...existing, quantity: nextQty } };
    });
  };

  const handleRemoveItem = (productId: string) => {
    setCart((prev) => {
      const next = { ...prev };
      delete next[productId];
      return next;
    });
  };

  const cartItemCount = Object.values(cart).reduce((sum, item) => sum + item.quantity, 0);

  const handleFocusZone = (zoneId: number) => {
    setSelectedItem(null);
    setFocusedZone(zoneId);
  };

  const handleSelectItem = (item: PlayzoneProduct) => {
    setFocusedZone(item.zoneId);
    setSelectedItem(item);
  };

  return (
    <div className="toy-world-neo relative w-screen h-screen overflow-hidden bg-[#efe9df] text-[#241f3d] select-none">
      {/* Toast Notification */}
      <AnimatePresence>
        {toastMsg && (
          <motion.div
            initial={{ opacity: 0, y: -16, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -16, scale: 0.95 }}
            className="fixed top-20 left-1/2 -translate-x-1/2 z-50 bg-[#241f3d]/95 backdrop-blur-md text-white px-5 py-2.5 rounded-full shadow-xl border border-white/15 flex items-center gap-2 text-xs sm:text-sm font-semibold max-w-[calc(100vw-2rem)]"
          >
            <CheckCircle2 className="w-4 h-4 text-[#e3b149] shrink-0" />
            <span className="truncate">{toastMsg}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Fullscreen Photorealistic 3D Showroom Canvas */}
      <div className="absolute inset-0 w-full h-full">
        {loading ? (
          <div className="w-full h-full flex flex-col items-center justify-center bg-[#efe9df] text-center p-6 space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-white/90 shadow-lg border border-[#241f3d]/10 flex items-center justify-center">
              <RefreshCw className="w-7 h-7 text-[#d45a33] animate-spin" />
            </div>
            <h3 className="toy-world-display text-2xl font-bold text-[#241f3d]">
              GrowKins শোরুম সাজানো হচ্ছে...
            </h3>
            <p className="text-sm font-medium text-[#6b6257] max-w-sm">
              Google Sheets থেকে আপনার নির্বাচিত খেলনাগুলো ডিসপ্লে স্ট্যান্ডে বসানো হচ্ছে।
            </p>
          </div>
        ) : (
          <Store3DCanvas
            items={playzoneItems}
            focusedZone={focusedZone}
            selectedIndex={selectedItem ? selectedItem.index : -1}
            onSelectItem={handleSelectItem}
            onDeselect={() => setSelectedItem(null)}
          />
        )}
      </div>

      {/* Top Showroom Header (Refined boutique glass aesthetic) */}
      <header className="fixed top-0 inset-x-0 z-30 flex items-center justify-between gap-3 px-4 pt-3.5 sm:px-6 sm:pt-4 pointer-events-none">
        {/* Left Title Plaque + Back link */}
        <div className="flex items-center gap-2.5 pointer-events-auto">
          <a
            href="/growkins-toy-world"
            className="w-11 h-11 rounded-2xl bg-white/88 hover:bg-white backdrop-blur-md border border-[#241f3d]/12 shadow-md flex items-center justify-center text-[#241f3d] transition-all shrink-0"
            title="ল্যান্ডিং পেজে ফিরে যান"
          >
            <ArrowLeft className="w-5 h-5" />
          </a>

          <div className="bg-white/88 backdrop-blur-md border border-[#241f3d]/12 rounded-2xl shadow-md px-4 sm:px-5 py-1.5 leading-tight">
            <b className="toy-world-display block text-base sm:text-lg font-extrabold text-[#241f3d] tracking-tight">
              GrowKins Playzone
            </b>
            <small className="text-[11px] font-medium text-[#6b6257] block">
              খেলতে খেলতে বেছে নিন • ৩ডি শোরুম
            </small>
          </div>
        </div>

        {/* Right Controls: Sound Toggle + Basket Button */}
        <div className="flex items-center gap-2.5 pointer-events-auto">
          <button
            type="button"
            onClick={toggleSound}
            className={`w-11 h-11 rounded-2xl backdrop-blur-md border shadow-md flex items-center justify-center transition-all cursor-pointer shrink-0 ${
              soundEnabled
                ? 'bg-[#e3b149] border-[#c89631] text-[#241f3d]'
                : 'bg-white/88 hover:bg-white border-[#241f3d]/12 text-[#241f3d]'
            }`}
            title={soundEnabled ? 'মিউজিক বন্ধ করুন' : 'মিউজিক চালু করুন'}
          >
            {soundEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
          </button>

          <button
            type="button"
            onClick={() => setIsCartOpen(true)}
            className="toy-world-display inline-flex items-center gap-2 px-4 sm:px-5 py-2.5 rounded-2xl bg-[#d45a33] hover:bg-[#be4a26] text-white text-sm sm:text-[15px] font-bold shadow-lg transition-all active:scale-95 cursor-pointer whitespace-nowrap"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>বাস্কেট ({cartItemCount})</span>
          </button>
        </div>
      </header>

      {/* Bottom Zone Navigation Pills */}
      <nav
        aria-label="জোন"
        className="fixed left-4 right-4 lg:right-auto bottom-4 z-30 flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 max-w-[calc(100%-32px)]"
      >
        <button
          type="button"
          onClick={() => handleFocusZone(-1)}
          className={`whitespace-nowrap shrink-0 px-4 py-2 rounded-full text-xs sm:text-sm font-bold backdrop-blur-md border shadow-md transition-all cursor-pointer ${
            focusedZone === -1
              ? 'bg-[#241f3d] text-white border-[#241f3d]'
              : 'bg-white/88 hover:bg-white text-[#241f3d] border-[#241f3d]/12'
          }`}
        >
          পুরো প্লেজোন
        </button>

        {PLAYZONES.map((z) => {
          const isActive = focusedZone === z.id;
          return (
            <button
              key={z.id}
              type="button"
              onClick={() => handleFocusZone(z.id)}
              className={`whitespace-nowrap shrink-0 px-4 py-2 rounded-full text-xs sm:text-sm font-bold backdrop-blur-md border shadow-md transition-all cursor-pointer ${
                isActive
                  ? 'bg-[#241f3d] text-white border-[#241f3d]'
                  : 'bg-white/88 hover:bg-white text-[#241f3d] border-[#241f3d]/12'
              }`}
            >
              {z.name}
            </button>
          );
        })}
      </nav>

      {/* Subtle Bottom-Right Camera Hint */}
      <div className="hidden xl:block fixed right-5 bottom-5 z-20 max-w-[380px] bg-white/85 backdrop-blur-md border border-[#241f3d]/12 rounded-full px-4 py-2 text-xs font-semibold text-[#4b433b] shadow-md pointer-events-none">
        ঘুরিয়ে দেখতে টানুন, জুম করতে স্ক্রল করুন। যেকোনো ডিসপ্লে ফ্রেমে ক্লিক করুন।
      </div>

      {/* Selected Product Boutique Card */}
      <AnimatePresence>
        {selectedItem && (
          <motion.aside
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.96 }}
            transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
            aria-live="polite"
            className="fixed right-4 bottom-20 sm:bottom-[76px] z-40 w-[min(344px,calc(100%-32px))] bg-white/95 backdrop-blur-xl border border-[#241f3d]/12 rounded-3xl shadow-2xl p-4 sm:p-5"
          >
            <img
              src={selectedItem.image}
              alt={selectedItem.name}
              className="w-full h-36 sm:h-44 object-cover rounded-2xl border border-[#e8e0d2] bg-[#f7f3eb] mb-3 cursor-pointer"
              onClick={() =>
                setSelectedProductForModal({ product: selectedItem.product, initialTab: 'gallery' })
              }
            />
            <h2 className="toy-world-display font-bold text-lg sm:text-xl leading-snug text-[#241f3d] mb-1.5 line-clamp-2">
              {selectedItem.name}
            </h2>
            <div className="flex flex-wrap gap-1.5 mb-2">
              {selectedItem.tags.map((tag) => (
                <span
                  key={tag}
                  className="inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold bg-[#f4efe6] text-[#594f43] border border-[#e6dfd2]"
                >
                  {tag}
                </span>
              ))}
            </div>
            <div className="toy-world-display font-extrabold text-2xl sm:text-3xl text-[#d45a33] my-2">
              ৳{selectedItem.price}
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleAddToCart(selectedItem.product, 1)}
                className="flex-1 px-4 py-2 rounded-full bg-[#d45a33] hover:bg-[#be4a26] text-white text-xs sm:text-sm font-bold shadow-md transition-all cursor-pointer"
              >
                ঝুড়িতে যোগ করুন
              </button>
              <button
                type="button"
                onClick={() =>
                  setSelectedProductForModal({ product: selectedItem.product, initialTab: 'video' })
                }
                className="px-3.5 py-2 rounded-full bg-[#f4efe6] hover:bg-[#e9e1d2] text-[#241f3d] inline-flex items-center gap-1 text-xs font-bold border border-[#dfd7c8] transition-colors cursor-pointer"
                title="ভিডিও ও বিস্তারিত দেখুন"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>ভিডিও</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                className="px-3.5 py-2 rounded-full bg-white hover:bg-gray-100 text-[#4b433b] text-xs font-bold border border-gray-200 transition-colors cursor-pointer"
              >
                বন্ধ
              </button>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Showroom Entry Splash Overlay */}
      <AnimatePresence>
        {showIntro && !loading && (
          <motion.div
            initial={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.45 }}
            className="fixed inset-0 z-50 flex items-center justify-center text-center p-6 bg-[#f2ece2]/55 backdrop-blur-md"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: -12 }}
              transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
              className="space-y-4 max-w-xl bg-white/75 backdrop-blur-xl px-8 py-10 sm:px-12 sm:py-12 rounded-[32px] border border-white/80 shadow-2xl"
            >
              <span className="inline-block px-3.5 py-1 rounded-full bg-[#241f3d]/8 text-[#594f43] text-xs font-bold tracking-wider uppercase">
                Montessori Boutique Showroom
              </span>
              <h1 className="toy-world-display font-extrabold text-[clamp(38px,7vw,68px)] leading-[1.06] text-[#241f3d]">
                GrowKins
                <br />
                <span className="text-[#d45a33]">Playzone</span>
              </h1>
              <p className="text-sm sm:text-lg font-medium text-[#594f43]">
                ঘুরে ঘুরে দেখুন, ডিসপ্লে ফ্রেমে ক্লিক করে পছন্দের খেলনা বেছে নিন।
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowIntro(false);
                    setFocusedZone(-1);
                  }}
                  className="toy-world-display text-lg sm:text-xl font-bold bg-[#d45a33] hover:bg-[#be4a26] text-white rounded-full px-9 py-3 shadow-xl transition-all hover:scale-[1.03] active:scale-[0.98] cursor-pointer"
                >
                  শোরুমে প্রবেশ করুন
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Product Detail & Video Modal */}
      {selectedProductForModal && (
        <ToyProductDetailModal
          product={selectedProductForModal.product}
          initialTab={selectedProductForModal.initialTab || 'gallery'}
          onClose={() => setSelectedProductForModal(null)}
          onAddToCart={(prod, qty) => {
            handleAddToCart(prod, qty);
          }}
          onScrollToCheckout={() => {
            setSelectedProductForModal(null);
            setIsCartOpen(true);
          }}
        />
      )}

      {/* Fast Cash On Delivery Checkout Drawer */}
      <StoreCheckoutDrawer
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        cart={cart}
        onUpdateQuantity={handleUpdateQuantity}
        onRemoveItem={handleRemoveItem}
        onOrderSuccess={(orderData) => {
          setIsCartOpen(false);
          setCart({});
          setSelectedItem(null);
          setConfirmedOrder(orderData);
        }}
      />

      {/* Exit Walkout Animation & Order Receipt */}
      {confirmedOrder && (
        <ExitWalkoutAnimation
          confirmedOrder={confirmedOrder}
          onRestart={() => {
            setConfirmedOrder(null);
            setFocusedZone(-1);
          }}
        />
      )}
    </div>
  );
};
