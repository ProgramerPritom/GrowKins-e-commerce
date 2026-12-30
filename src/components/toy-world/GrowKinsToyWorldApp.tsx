import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { motion, AnimatePresence, MotionConfig } from 'framer-motion';
import {
  Sparkles, Phone, ShoppingBag, ShieldCheck, Truck, RefreshCw,
  Play, Plus, Minus, ArrowRight, Star, Lightbulb,
  CheckCircle2, AlertCircle, Trash2, Check,
  Copy, Menu, X
} from 'lucide-react';
import { productService, orderService } from '../../services';
import { apiClient } from '../../lib/api/client';
import { PRODUCTS } from '../../data/products';
import type { AdminOrder } from '../../types/admin';
import { GeminiToyChatbot } from './GeminiToyChatbot';
import { getBengaliProductDetails, BENGALI_TOY_MAP } from './bengaliToyData';
import { ToyProductDetailModal } from './ToyProductDetailModal';
import { CelebrationFirecrackers } from './CelebrationFirecrackers';
import { ToyGridSkeleton } from './ToySkeletonLoader';
import {
  type ToyTestimonial,
  TESTIMONIALS_STORAGE_KEY,
  fetchTestimonialsFromSheets,
  readCachedTestimonials,
} from './testimonialsHelper';
import { TestimonialSlider } from './TestimonialSlider';

interface SelectedItem {
  productId: string;
  name: string;
  price: number;
  originalPrice: number;
  image: string;
  quantity: number;
}

type AgeFilter = 'all' | '1-3' | '3-5' | '5-8';

const CARD_PASTELS = [
  '#FDE79C', // soft yellow
  '#C7E5F8', // soft sky blue
  '#C9F2DB', // soft mint green
  '#FBD3D9', // soft blush pink
  '#E0D0F7', // soft lavender
  '#FCD8C1', // soft peach
  '#C7E5F8', // soft sky blue
  '#C9F2DB', // soft mint green
];

const AGE_FILTERS: { id: AgeFilter; label: string; range?: [number, number] }[] = [
  { id: 'all', label: 'সব খেলনা' },
  { id: '1-3', label: '১–৩ বছর', range: [1, 3] },
  { id: '3-5', label: '৩–৫ বছর', range: [3, 5] },
  { id: '5-8', label: '৫–৮ বছর', range: [5, 8] },
];

const WHY_GROWKINS_CARDS = [
  {
    title: '১০০% নিরাপদ',
    description: 'নন-টক্সিক, শিশুবান্ধব উপাদান।',
    bg: '#FDE79C',
    icon: ShieldCheck,
  },
  {
    title: 'দ্রুত ডেলিভারি',
    description: 'সারা বাংলাদেশে ক্যাশ অন ডেলিভারি।',
    bg: '#C9F2DB',
    icon: Truck,
  },
  {
    title: 'বুদ্ধির বিকাশ',
    description: 'খেলতে খেলতে শেখার খেলনা।',
    bg: '#FBD3D9',
    icon: Lightbulb,
  },
  {
    title: 'সহজ রিটার্ন',
    description: 'সমস্যা হলে সহজে বদলে নিন।',
    bg: '#C7E5F8',
    icon: RefreshCw,
  },
];

const ORDER_STEPS = [
  { num: '১', label: 'খেলনা বেছে নিন' },
  { num: '২', label: 'ফর্ম পূরণ করুন' },
  { num: '৩', label: 'হাতে পেয়ে টাকা দিন' },
];

const PARENT_REVIEWS = [
  {
    text: 'আপনার ক্রেতার রিভিউ এখানে বসবে। খেলনার মান ও ডেলিভারি নিয়ে অভিভাবকের অভিজ্ঞতা শেয়ার করুন।',
    name: '[ক্রেতার নাম]',
  },
  {
    text: 'আপনার ক্রেতার রিভিউ এখানে বসবে। বাচ্চার খেলার আনন্দ ও স্ক্রিন-টাইম কমার গল্প যোগ করুন।',
    name: '[ক্রেতার নাম]',
  },
  {
    text: 'আপনার ক্রেতার রিভিউ এখানে বসবে। পণ্যের নিরাপত্তা ও দ্রুত ডেলিভারি নিয়ে মতামত দিন।',
    name: '[ক্রেতার নাম]',
  },
];

const BENGALI_DIGIT_MAP: Record<string, string> = {
  '০': '0', '১': '1', '২': '2', '৩': '3', '৪': '4',
  '৫': '5', '৬': '6', '৭': '7', '৮': '8', '৯': '9',
};

function parseAgeRange(badge: string): [number, number] | null {
  if (!badge) return null;
  const normalized = badge.replace(/[০-৯]/g, (d) => BENGALI_DIGIT_MAP[d] ?? d);
  const nums = normalized.match(/\d+/g);
  if (!nums || nums.length === 0) return null;
  const min = Number(nums[0]);
  const max = nums.length >= 2 ? Number(nums[1]) : min + 2;
  if (Number.isNaN(min) || Number.isNaN(max)) return null;
  return [min, max];
}

function matchesAgeFilter(ageBadge: string, filter: AgeFilter): boolean {
  if (filter === 'all') return true;
  const target = AGE_FILTERS.find((f) => f.id === filter)?.range;
  if (!target) return true;
  const range = parseAgeRange(ageBadge);
  if (!range) return true;
  return range[0] <= target[1] && range[1] >= target[0];
}

function deriveSkillTags(prod: any, bData: any): [string, string] {
  const combined = `${bData?.bName || ''} ${bData?.bSubtitle || ''} ${(bData?.features || []).join(' ')} ${prod?.name || ''}`.toLowerCase();
  const matched: string[] = [];

  const rules: { test: RegExp; label: string }[] = [
    { test: /ভাষা|শব্দ|অক্ষর|উচ্চারণ|বর্ণ|alphabet|word|flash|talking|spell|book/, label: 'ভাষা শেখা' },
    { test: /সংখ্যা|গণনা|গণিত|অংক|number|count|math|10 in 1/, label: 'সংখ্যা শেখা' },
    { test: /কল্পনা|সৃজনশীল|আর্ট|আঁকা|গল্প|draw|build|arch|camera|vegetable|cutter|magnetic/, label: 'কল্পনাশক্তি' },
    { test: /রঙ|রং|কালার|color|rainbow|led/, label: 'রঙ চেনা' },
    { test: /মনোযোগ|একাগ্রতা|ফোকাস|ধৈর্য|dart|bead|maze|balance|cube|memory|logic/, label: 'মনোযোগ' },
    { test: /আঙুল|হাত|মোটর|গ্রিপ|জিপার|বোতাম|ব্যালেন্স|motor|pin|stick|busy|lacing|fishing/, label: 'হাতের দক্ষতা' },
  ];

  for (const rule of rules) {
    if (rule.test.test(combined) && !matched.includes(rule.label)) {
      matched.push(rule.label);
      if (matched.length === 2) break;
    }
  }

  const defaults = ['বুদ্ধির বিকাশ', 'মনোযোগ', 'হাতের দক্ষতা'];
  for (const d of defaults) {
    if (matched.length >= 2) break;
    if (!matched.includes(d)) matched.push(d);
  }

  return [matched[0], matched[1]];
}

const SmoothToyImage: React.FC<{
  src: string;
  alt: string;
  className?: string;
  fallbackSrc?: string;
  priority?: boolean;
}> = ({ src, alt, className = '', fallbackSrc = '/items/busy-cube.jfif', priority = false }) => {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const primarySrc = src || fallbackSrc;
  const activeSrc = failedSrc === primarySrc ? fallbackSrc : primarySrc;
  const isLoaded = loadedSrc === activeSrc;

  return (
    <div className="relative w-full h-full overflow-hidden">
      {!isLoaded && (
        <div
          className="absolute inset-0 toy-shimmer bg-white/35"
          aria-hidden="true"
        />
      )}
      <img
        src={activeSrc}
        alt={alt}
        loading={priority ? 'eager' : 'lazy'}
        onLoad={() => setLoadedSrc(activeSrc)}
        onError={() => {
          if (activeSrc !== fallbackSrc) {
            setFailedSrc(primarySrc);
          } else {
            setLoadedSrc(activeSrc);
          }
        }}
        className={`${className} transition-all duration-500 ${isLoaded ? 'opacity-100 scale-100' : 'opacity-0 scale-[1.03]'}`}
      />
    </div>
  );
};

export const GrowKinsToyWorldApp: React.FC = () => {
  // Catalog State
  const [products, setProducts] = useState<any[]>([]);
  const [loadingProducts, setLoadingProducts] = useState<boolean>(true);

  // Dynamic Testimonials State (Synced from Google Sheets via /provider)
  const [testimonials, setTestimonials] = useState<ToyTestimonial[]>(() => readCachedTestimonials());
  const [loadingTestimonials, setLoadingTestimonials] = useState<boolean>(true);
  const [previewTestimonialImage, setPreviewTestimonialImage] = useState<{ url: string; name: string } | null>(null);

  // UI Filter & Display State (design only — keeps all loaded products intact)
  const [activeAgeFilter, setActiveAgeFilter] = useState<AgeFilter>('all');
  const [showAllProducts, setShowAllProducts] = useState<boolean>(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);

  // Cart / Selection State
  const [selectedItems, setSelectedItems] = useState<Record<string, SelectedItem>>({});

  // Product Demonstration & Feature Detail Modal State
  const [selectedProductForModal, setSelectedProductForModal] = useState<any | null>(null);

  // Checkout Form State
  const [customerName, setCustomerName] = useState<string>('');
  const [customerPhone, setCustomerPhone] = useState<string>('');
  const [streetAddress, setStreetAddress] = useState<string>('');
  const [district, setDistrict] = useState<string>('ঢাকা');
  const [deliveryZone, setDeliveryZone] = useState<'inside-dhaka' | 'outside-dhaka'>('inside-dhaka');
  const [customerNote, setCustomerNote] = useState<string>('');

  // Order Submission State
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [formError, setFormError] = useState<string>('');
  const [confirmedOrder, setConfirmedOrder] = useState<any | null>(null);
  const [reloadCountdown, setReloadCountdown] = useState<number>(6);
  const [copiedOrderId, setCopiedOrderId] = useState<boolean>(false);

  // Auto-reload countdown when order is confirmed
  useEffect(() => {
    if (!confirmedOrder) return;
    setReloadCountdown(6);
    const interval = setInterval(() => {
      setReloadCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          window.location.reload();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [confirmedOrder]);

  const handleManualReload = () => {
    window.location.reload();
  };

  // Quick Notification Toast
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  }, []);

  // Sync title for SEO & branding
  useEffect(() => {
    document.title = 'GrowKins Toy World — বাচ্চাদের সেরা শিক্ষণীয় ও নিরাপদ খেলনা (স্পেশাল অফার)';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  // Fetch Products with Dynamic Provider Storefront Selection (Synced via Google Sheets Database)
  useEffect(() => {
    let isMounted = true;
    async function loadCatalog() {
      setLoadingProducts(true);
      try {
        const [res, settingsRes] = await Promise.allSettled([
          productService.list({ limit: 100, status: 'active' }),
          apiClient.get<any>('/settings/landing_products')
        ]);

        const allCatalog = (res.status === 'fulfilled' && res.value && Array.isArray(res.value.data) && res.value.data.length > 0)
          ? res.value.data
          : PRODUCTS;

        let serverActiveIds: string[] | null = null;
        if (settingsRes.status === 'fulfilled' && settingsRes.value?.data?.activeIds && Array.isArray(settingsRes.value.data.activeIds)) {
          serverActiveIds = settingsRes.value.data.activeIds;
        }

        let localActiveIds: string[] | null = null;
        try {
          const saved = localStorage.getItem('gk_active_toy_world_ids');
          if (saved) localActiveIds = JSON.parse(saved);
        } catch (e) {
          console.warn('Error reading active toy ids from storage', e);
        }

        const curatedToyIds = Object.keys(BENGALI_TOY_MAP);
        const activeIds = serverActiveIds || localActiveIds || curatedToyIds;

        let visibleProducts: any[];
        if (activeIds && Array.isArray(activeIds) && activeIds.length > 0) {
          visibleProducts = allCatalog.filter(p => activeIds.includes(p.id));
        } else {
          visibleProducts = allCatalog.filter(p => curatedToyIds.includes(p.id));
        }

        if (visibleProducts.length === 0) {
          visibleProducts = allCatalog.filter(p => curatedToyIds.includes(p.id));
        }

        if (isMounted) {
          setProducts(visibleProducts);
        }
      } catch (err) {
        console.warn('API product fetch fallback to local products:', err);
        if (isMounted) {
          const curatedToyIds = Object.keys(BENGALI_TOY_MAP);
          let activeIds: string[] | null = null;
          try {
            const saved = localStorage.getItem('gk_active_toy_world_ids');
            if (saved) activeIds = JSON.parse(saved);
          } catch (e) {}
          const targetIds = (activeIds && Array.isArray(activeIds) && activeIds.length > 0)
            ? activeIds
            : curatedToyIds;
          const visible = PRODUCTS.filter(p => targetIds.includes(p.id));
          setProducts(visible.length > 0 ? visible : PRODUCTS.slice(0, 20));
        }
      } finally {
        if (isMounted) setLoadingProducts(false);
      }
    }

    loadCatalog();

    let mountedForReviews = true;
    async function loadReviews() {
      setLoadingTestimonials(true);
      try {
        const items = await fetchTestimonialsFromSheets();
        if (mountedForReviews) {
          setTestimonials(items);
        }
      } finally {
        if (mountedForReviews) setLoadingTestimonials(false);
      }
    }
    loadReviews();

    // Listen for real-time changes across tabs (when provider toggles items in /provider)
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === 'gk_active_toy_world_ids') {
        loadCatalog();
      }
      if (e.key === TESTIMONIALS_STORAGE_KEY) {
        setTestimonials(readCachedTestimonials());
      }
    };
    window.addEventListener('storage', handleStorageChange);

    return () => {
      isMounted = false;
      mountedForReviews = false;
      window.removeEventListener('storage', handleStorageChange);
    };
  }, []);

  // Delivery Charges (Unchanged existing logic)
  const deliveryCharge = deliveryZone === 'inside-dhaka' ? 70 : 130;

  // Selected items calculations
  const itemsList = useMemo(() => Object.values(selectedItems), [selectedItems]);
  const totalItemCount = useMemo(() => itemsList.reduce((sum, item) => sum + item.quantity, 0), [itemsList]);
  const subtotal = useMemo(() => itemsList.reduce((sum, item) => sum + (item.price * item.quantity), 0), [itemsList]);
  const grandTotal = subtotal > 0 ? subtotal + deliveryCharge : 0;

  // Featured Hero Product (first active product)
  const heroProduct = useMemo(() => products[0] || null, [products]);
  const heroImage = heroProduct
    ? (heroProduct.featuredImage || heroProduct.images?.main || (Array.isArray(heroProduct.images) ? heroProduct.images[0]?.url : '/items/busy-cube.jfif'))
    : '';
  const heroName = heroProduct ? getBengaliProductDetails(heroProduct).bName : 'GrowKins শিক্ষণীয় খেলনা';

  // Age-filtered products for display
  const filteredProducts = useMemo(() => {
    if (activeAgeFilter === 'all') return products;
    return products.filter((prod) => {
      const bData = getBengaliProductDetails(prod);
      const badge = bData.ageBadge || prod.ageBadge || '১–৫ বছর';
      return matchesAgeFilter(badge, activeAgeFilter);
    });
  }, [products, activeAgeFilter]);

  const displayedProducts = useMemo(() => {
    if (showAllProducts) return filteredProducts;
    return filteredProducts.slice(0, 8);
  }, [filteredProducts, showAllProducts]);

  const hasMoreProducts = filteredProducts.length > 8;

  // Add / Increment Item
  const handleAddItem = (prod: any, qtyToAdd: number = 1) => {
    const pId = prod.id;
    const bData = getBengaliProductDetails(prod);
    const price = Number(prod.price) || 0;
    const originalPrice = Number(prod.originalPrice || prod.compareAtPrice) || Math.round(price * 1.35);
    const name = bData.bName || prod.name;
    const image = prod.featuredImage || prod.images?.main || (Array.isArray(prod.images) ? prod.images[0]?.url : '/items/busy-cube.jfif');

    setSelectedItems(prev => {
      const existing = prev[pId];
      if (existing) {
        return {
          ...prev,
          [pId]: { ...existing, quantity: existing.quantity + qtyToAdd }
        };
      } else {
        return {
          ...prev,
          [pId]: { productId: pId, name, price, originalPrice, image, quantity: qtyToAdd }
        };
      }
    });
    showToast(`'${name}' কার্টে যুক্ত হয়েছে!`);
  };

  // Decrement Item
  const handleDecrementItem = (pId: string) => {
    setSelectedItems(prev => {
      const existing = prev[pId];
      if (!existing) return prev;
      if (existing.quantity <= 1) {
        const updated = { ...prev };
        delete updated[pId];
        return updated;
      }
      return {
        ...prev,
        [pId]: { ...existing, quantity: existing.quantity - 1 }
      };
    });
  };

  // Delete / Remove Item completely
  const handleDeleteItem = (pId: string) => {
    setSelectedItems(prev => {
      const updated = { ...prev };
      delete updated[pId];
      return updated;
    });
    showToast('পণ্যটি নির্বাচন থেকে বাদ দেওয়া হয়েছে');
  };

  // Clear all items
  const handleClearAllItems = () => {
    setSelectedItems({});
    showToast('কার্ট খালি করা হয়েছে');
  };

  const scrollToSection = (id: string) => {
    setMobileMenuOpen(false);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleScrollToCheckout = () => scrollToSection('direct-checkout-section');

  // Handle Order Submit (Unchanged existing logic & validation)
  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (itemsList.length === 0) {
      setFormError('অনুগ্রহ করে উপরের ক্যাটালগ থেকে অন্তত একটি খেলনা নির্বাচন করুন!');
      return;
    }

    if (!customerName.trim()) {
      setFormError('অনুগ্রহ করে আপনার পূর্ণ নাম লিখুন।');
      return;
    }

    const cleanedPhone = customerPhone.trim().replace(/\D/g, '');
    const phoneRegex = /^01[3-9]\d{8}$/;
    if (!phoneRegex.test(cleanedPhone)) {
      setFormError('অনুগ্রহ করে সঠিক ১১ ডিজিটের মোবাইল নম্বর দিন (যেমন: 01767026831)');
      return;
    }

    if (!streetAddress.trim()) {
      setFormError('অনুগ্রহ করে আপনার সম্পূর্ণ ডেলিভারি ঠিকানা (বাসা নং, রোড, থানা) লিখুন।');
      return;
    }

    setIsSubmitting(true);

    try {
      const orderPayload: Partial<AdminOrder> = {
        orderNumber: 'GK-' + Math.floor(100000 + Math.random() * 900000),
        customer: {
          name: customerName.trim(),
          phone: cleanedPhone
        },
        deliveryAddress: {
          fullName: customerName.trim(),
          phone: cleanedPhone,
          deliveryZone: deliveryZone,
          district: district.trim(),
          thanaArea: '',
          streetAddress: streetAddress.trim()
        },
        items: itemsList.map(it => ({
          productId: it.productId,
          name: it.name,
          image: it.image,
          price: it.price,
          quantity: it.quantity,
          total: it.price * it.quantity
        })),
        subtotal,
        deliveryFee: deliveryCharge,
        discount: 0,
        total: grandTotal,
        currency: 'BDT',
        paymentMethod: 'Cash on Delivery',
        paymentStatus: 'cod_pending',
        status: 'pending',
        notes: customerNote.trim() || 'GrowKins Toy World Landing Page Order'
      };

      const res = await orderService.create(orderPayload);
      const savedData = res.data || orderPayload;

      setConfirmedOrder({
        ...savedData,
        orderNumber: savedData.orderNumber || orderPayload.orderNumber,
        items: itemsList,
        total: grandTotal,
        deliveryCharge,
        customerName: customerName.trim(),
        customerPhone: cleanedPhone,
        address: `${streetAddress.trim()}, ${district.trim()}`
      });

      // Celebration Toast Notification
      showToast('🎉 অভিনন্দন! আপনার অর্ডার সফলভাবে নিশ্চিত হয়েছে!');

      // Clear selection
      setSelectedItems({});
      setCustomerName('');
      setCustomerPhone('');
      setStreetAddress('');
      setCustomerNote('');
    } catch (err) {
      console.error('Order submission error:', err);
      setFormError('অর্ডার সাবমিট করতে সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="toy-world-neo min-h-screen bg-white text-[#221B4D] flex flex-col w-full overflow-x-clip selection:bg-[#FDCF3E] selection:text-[#221B4D]">
        {/* Toast Notification */}
        <AnimatePresence>
          {toastMessage && (
            <motion.div
              initial={{ opacity: 0, y: -20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -20, scale: 0.95 }}
              transition={{ duration: 0.22 }}
              className="fixed top-14 right-4 sm:right-6 z-50 bg-[#221B4D] text-white px-5 py-3 rounded-2xl border-[2.5px] border-[#FDCF3E] shadow-[4px_4px_0_#E04F1F] flex items-center gap-2.5 text-xs sm:text-sm font-bold max-w-[calc(100vw-2rem)]"
            >
              <CheckCircle2 className="w-4 h-4 text-[#FDCF3E] shrink-0" />
              <span>{toastMessage}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Top Announcement Strip (Exact PDF Deep Navy Bar) */}
        <div className="bg-[#221B4D] text-white text-xs sm:text-[13px] py-2 px-4 font-semibold text-center tracking-wide">
          স্পেশাল অফার চলছে! সারা বাংলাদেশে ক্যাশ অন ডেলিভারি
        </div>

        {/* Sticky Navbar (Exact PDF Design) */}
        <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b-[3px] border-[#221B4D] w-full">
          <div className="w-full max-w-[1360px] mx-auto px-4 sm:px-8 h-16 sm:h-[74px] flex items-center justify-between gap-4">
            {/* Left Logo */}
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              className="flex items-center gap-2.5 cursor-pointer group shrink-0"
            >
              <span className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#E04F1F] border-[2.5px] border-[#221B4D] shadow-[2.5px_2.5px_0_#221B4D] flex items-center justify-center text-white font-black text-lg sm:text-xl transition-transform group-hover:-rotate-6">
                G
              </span>
              <span className="toy-world-display font-extrabold text-xl sm:text-[23px] italic tracking-tight text-[#221B4D]">
                GrowKins
              </span>
            </button>

            {/* Center Nav Links (Desktop) */}
            <nav className="hidden md:flex items-center gap-7 lg:gap-9 text-[15px] font-bold text-[#221B4D]">
              <button
                type="button"
                onClick={() => scrollToSection('toy-catalog-section')}
                className="hover:text-[#E04F1F] transition-colors cursor-pointer"
              >
                খেলনা
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('why-growkins-section')}
                className="hover:text-[#E04F1F] transition-colors cursor-pointer"
              >
                কেন GrowKins
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('how-to-order-section')}
                className="hover:text-[#E04F1F] transition-colors cursor-pointer"
              >
                কীভাবে অর্ডার
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('reviews-section')}
                className="hover:text-[#E04F1F] transition-colors cursor-pointer"
              >
                রিভিউ
              </button>
              <a
                href="/3d-toy-store"
                className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#EDE4F9] hover:bg-[#FDCF3E] text-[#221B4D] border-2 border-[#221B4D] text-xs font-extrabold transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#E04F1F]" />
                <span>৩ডি স্টোর</span>
              </a>
            </nav>

            {/* Right CTA & Mobile Menu Toggle */}
            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={handleScrollToCheckout}
                className="neo-btn relative inline-flex items-center gap-2 px-4 sm:px-6 py-2 rounded-full bg-[#E04F1F] hover:bg-[#C63F14] text-white text-xs sm:text-sm font-extrabold border-[2.5px] border-[#221B4D] shadow-[3px_3px_0_#221B4D] cursor-pointer"
              >
                <span>অর্ডার করুন</span>
                {totalItemCount > 0 && (
                  <span className="w-5 h-5 rounded-full bg-[#FDCF3E] text-[#221B4D] border-[1.5px] border-[#221B4D] font-black text-[11px] flex items-center justify-center">
                    {totalItemCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setMobileMenuOpen(prev => !prev)}
                className="md:hidden w-9 h-9 rounded-xl bg-white border-[2.5px] border-[#221B4D] shadow-[2px_2px_0_#221B4D] flex items-center justify-center text-[#221B4D] cursor-pointer"
                aria-label="মেনু"
              >
                {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Mobile Drawer Menu */}
          <AnimatePresence>
            {mobileMenuOpen && (
              <motion.nav
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.22 }}
                className="md:hidden bg-[#FBF1DC] border-t-[2.5px] border-[#221B4D] overflow-hidden"
              >
                <div className="px-4 py-4 flex flex-col gap-2.5 text-sm font-bold text-[#221B4D]">
                  <button type="button" onClick={() => scrollToSection('toy-catalog-section')} className="text-left py-2 px-3 rounded-xl hover:bg-white cursor-pointer">
                    খেলনা
                  </button>
                  <button type="button" onClick={() => scrollToSection('why-growkins-section')} className="text-left py-2 px-3 rounded-xl hover:bg-white cursor-pointer">
                    কেন GrowKins
                  </button>
                  <button type="button" onClick={() => scrollToSection('how-to-order-section')} className="text-left py-2 px-3 rounded-xl hover:bg-white cursor-pointer">
                    কীভাবে অর্ডার
                  </button>
                  <button type="button" onClick={() => scrollToSection('reviews-section')} className="text-left py-2 px-3 rounded-xl hover:bg-white cursor-pointer">
                    রিভিউ
                  </button>
                  <div className="pt-2 mt-1 border-t-[2px] border-[#221B4D]/15 flex flex-wrap gap-2">
                    <a
                      href="/3d-toy-store"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#EDE4F9] text-[#221B4D] border-2 border-[#221B4D] text-xs font-extrabold"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-[#E04F1F]" />
                      <span>৩ডি ভার্চুয়াল স্টোর</span>
                    </a>
                    <a
                      href="tel:01767026831"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#C9F2DB] text-[#221B4D] border-2 border-[#221B4D] text-xs font-extrabold"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      <span>01767026831</span>
                    </a>
                  </div>
                </div>
              </motion.nav>
            )}
          </AnimatePresence>
        </header>

        {/* Main Content */}
        <main className="flex-1 w-full">
          {/* HERO SECTION (Soft Cream with Wave Bottom Divider) */}
          <section className="relative bg-[#FBF1DC] pt-10 sm:pt-14 pb-20 sm:pb-24 px-4 sm:px-8 overflow-hidden">
            <div className="w-full max-w-[1360px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
              {/* Left Column: Copy & CTA */}
              <motion.div
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                className="lg:col-span-6 space-y-5 sm:space-y-6 text-center lg:text-left"
              >
                {/* Tilted pill badge */}
                <motion.div
                  initial={{ opacity: 0, rotate: -6, scale: 0.9 }}
                  animate={{ opacity: 1, rotate: -2, scale: 1 }}
                  transition={{ delay: 0.1, duration: 0.4 }}
                  className="inline-block px-4 py-1.5 rounded-full bg-white border-[2.5px] border-[#221B4D] shadow-[3px_3px_0_#221B4D] text-xs sm:text-sm font-extrabold text-[#221B4D]"
                >
                  বাংলাদেশের প্রিয় শিক্ষণীয় খেলনা
                </motion.div>

                {/* Main Display Headline */}
                <h1 className="toy-world-display font-extrabold text-[2.35rem] sm:text-5xl xl:text-[3.7rem] leading-[1.16] tracking-tight text-[#221B4D]">
                  <span className="block">স্ক্রিন-টাইম কমিয়ে</span>
                  <span className="block mt-1">
                    বুদ্ধির বিকাশে <span className="text-[#E04F1F]">১০০%</span>
                  </span>
                  <span className="block mt-1">
                    <span className="relative inline-block">
                      <motion.span
                        initial={{ scaleX: 0 }}
                        animate={{ scaleX: 1 }}
                        transition={{ delay: 0.35, duration: 0.45, ease: 'easeOut' }}
                        className="absolute -left-1.5 -right-1.5 bottom-1.5 sm:bottom-2 h-[42%] bg-[#FDCF3E] origin-left -z-0 rounded-sm"
                        aria-hidden="true"
                      />
                      <span className="relative z-10 text-[#E04F1F]">নিরাপদ</span>
                    </span>{' '}
                    <span className="text-[#E04F1F]">খেলনা</span>
                  </span>
                </h1>

                {/* Subtitle */}
                <p className="text-sm sm:text-lg text-[#221B4D]/85 font-semibold max-w-xl mx-auto lg:mx-0 leading-relaxed">
                  হাত ও চোখের সমন্বয়, মনোযোগ আর কল্পনাশক্তি বাড়ায় খেলতে খেলতে।
                </p>

                {/* 3 Compact Trust Pills */}
                <div className="flex flex-wrap items-center justify-center lg:justify-start gap-2.5 sm:gap-3 pt-1">
                  {['১০০% নন-টক্সিক', 'ক্যাশ অন ডেলিভারি', 'সহজ রিটার্ন'].map((pill) => (
                    <span
                      key={pill}
                      className="px-3.5 py-1.5 rounded-full bg-white border-[2px] border-[#221B4D] shadow-[2px_2px_0_#221B4D] text-xs sm:text-[13px] font-bold text-[#221B4D]"
                    >
                      {pill}
                    </span>
                  ))}
                </div>

                {/* Primary Hero CTA */}
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => scrollToSection('toy-catalog-section')}
                    className="neo-btn inline-flex items-center justify-center px-8 sm:px-9 py-3.5 sm:py-4 rounded-full bg-[#E04F1F] hover:bg-[#C63F14] text-white font-extrabold text-sm sm:text-base border-[3px] border-[#221B4D] shadow-[4px_4px_0_#221B4D] cursor-pointer"
                  >
                    খেলনা দেখুন ও অর্ডার করুন
                  </button>
                </div>
              </motion.div>

              {/* Right Column: Circular Featured Toy + Floating ABC Blocks & Stickers */}
              <div className="lg:col-span-6 flex items-center justify-center relative py-6 sm:py-8">
                <div className="relative w-[290px] h-[290px] sm:w-[400px] sm:h-[400px] xl:w-[450px] xl:h-[450px] flex items-center justify-center">
                  {/* Top-Right Sky Blue Donut Ring */}
                  <motion.div
                    animate={{ y: [0, -10, 0], rotate: [0, 8, 0] }}
                    transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
                    className="absolute -top-2 right-2 sm:top-0 sm:right-3 w-12 h-12 sm:w-16 sm:h-16 rounded-full bg-[#6FC4F2] border-[3.5px] border-[#221B4D] shadow-[3px_3px_0_#221B4D] flex items-center justify-center z-20"
                    aria-hidden="true"
                  >
                    <div className="w-5 h-5 sm:w-7 sm:h-7 rounded-full bg-[#FBF1DC] border-[3px] border-[#221B4D]" />
                  </motion.div>

                  {/* Top-Left Yellow Age Sticker */}
                  <motion.div
                    animate={{ y: [0, -7, 0], rotate: [-8, -4, -8] }}
                    transition={{ duration: 3.8, repeat: Infinity, ease: 'easeInOut', delay: 0.3 }}
                    className="absolute top-6 -left-3 sm:top-10 sm:-left-6 w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-[#FDCF3E] border-[3.5px] border-[#221B4D] shadow-[4px_4px_0_#221B4D] flex flex-col items-center justify-center leading-tight z-20"
                  >
                    <span className="toy-world-display font-extrabold text-lg sm:text-2xl text-[#221B4D]">৩–৮</span>
                    <span className="text-xs sm:text-sm font-extrabold text-[#221B4D]">বছর</span>
                  </motion.div>

                  {/* Main Circular Featured Toy Image */}
                  <motion.div
                    initial={{ opacity: 0, scale: 0.88 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                    onClick={() => {
                      if (heroProduct) {
                        setSelectedProductForModal({ product: heroProduct, initialTab: 'gallery' });
                      }
                    }}
                    className={`w-[240px] h-[240px] sm:w-[340px] sm:h-[340px] xl:w-[385px] xl:h-[385px] rounded-full bg-[#DCEBFF] border-[4px] border-[#221B4D] shadow-[8px_8px_0_#221B4D] overflow-hidden relative z-10 flex items-center justify-center ${heroProduct ? 'cursor-pointer group' : ''}`}
                    title={heroProduct ? `${heroName} — বিস্তারিত দেখুন` : undefined}
                  >
                    {loadingProducts ? (
                      <div className="w-full h-full toy-shimmer flex flex-col items-center justify-center text-[#221B4D]/60 px-6 text-center gap-2">
                        <Sparkles className="w-8 h-8 text-[#E04F1F] animate-pulse" />
                        <span className="text-xs font-bold">সেরা খেলনা লোড হচ্ছে...</span>
                      </div>
                    ) : heroProduct ? (
                      <>
                        <SmoothToyImage
                          src={heroImage}
                          alt={heroName}
                          priority
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                        <div className="absolute bottom-5 left-1/2 -translate-x-1/2 px-3.5 py-1 rounded-full bg-white/95 border-[2px] border-[#221B4D] shadow-[2px_2px_0_#221B4D] text-[11px] sm:text-xs font-extrabold text-[#221B4D] whitespace-nowrap max-w-[82%] truncate opacity-0 group-hover:opacity-100 transition-opacity">
                          {heroName}
                        </div>
                      </>
                    ) : (
                      <span className="text-xs font-bold text-[#221B4D]/70 px-6 text-center">
                        অফারের সেরা খেলনার ছবি
                      </span>
                    )}
                  </motion.div>

                  {/* Bottom-Left Playful ABC Blocks */}
                  <div className="absolute -bottom-1 -left-1 sm:bottom-0 sm:left-0 w-28 h-28 sm:w-36 sm:h-36 z-20 pointer-events-none select-none" aria-hidden="true">
                    {/* C (Mint green) */}
                    <motion.div
                      animate={{ y: [0, -6, 0], rotate: [12, 16, 12] }}
                      transition={{ duration: 4.1, repeat: Infinity, ease: 'easeInOut', delay: 0.2 }}
                      className="absolute top-0 right-1 sm:right-2 w-11 h-11 sm:w-14 sm:h-14 rounded-xl bg-[#7FD9A8] border-[3px] border-[#221B4D] shadow-[3px_3px_0_#221B4D] flex items-center justify-center toy-world-display font-extrabold text-xl sm:text-2xl text-[#221B4D]"
                    >
                      C
                    </motion.div>
                    {/* A (Pink) */}
                    <motion.div
                      animate={{ y: [0, -5, 0], rotate: [-10, -5, -10] }}
                      transition={{ duration: 3.6, repeat: Infinity, ease: 'easeInOut' }}
                      className="absolute bottom-3 left-0 w-11 h-11 sm:w-14 sm:h-14 rounded-xl bg-[#F98EB4] border-[3px] border-[#221B4D] shadow-[3px_3px_0_#221B4D] flex items-center justify-center toy-world-display font-extrabold text-xl sm:text-2xl text-[#221B4D]"
                    >
                      A
                    </motion.div>
                    {/* B (Sky blue) */}
                    <motion.div
                      animate={{ y: [0, -7, 0], rotate: [5, 9, 5] }}
                      transition={{ duration: 4.4, repeat: Infinity, ease: 'easeInOut', delay: 0.5 }}
                      className="absolute bottom-0 left-10 sm:left-14 w-11 h-11 sm:w-14 sm:h-14 rounded-xl bg-[#64B5F6] border-[3px] border-[#221B4D] shadow-[3px_3px_0_#221B4D] flex items-center justify-center toy-world-display font-extrabold text-xl sm:text-2xl text-[#221B4D]"
                    >
                      B
                    </motion.div>
                  </div>

                  {/* Bottom-Right Orange 100% Safe Sticker */}
                  <motion.div
                    animate={{ y: [0, -8, 0], rotate: [6, 10, 6] }}
                    transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut', delay: 0.4 }}
                    className="absolute bottom-0 right-1 sm:bottom-2 sm:right-4 w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-[#E04F1F] border-[3.5px] border-[#221B4D] shadow-[4px_4px_0_#221B4D] flex flex-col items-center justify-center leading-tight text-white z-20"
                  >
                    <span className="toy-world-display font-extrabold text-base sm:text-xl">১০০%</span>
                    <span className="text-xs sm:text-sm font-extrabold">নিরাপদ</span>
                  </motion.div>
                </div>
              </div>
            </div>

            {/* Organic Wave Divider to White Catalog Section */}
            <div className="absolute bottom-0 left-0 right-0 leading-none pointer-events-none" aria-hidden="true">
              <svg
                viewBox="0 0 1440 72"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                className="w-full h-10 sm:h-16 block"
                preserveAspectRatio="none"
              >
                <path
                  d="M0 32C180 72 360 72 540 42C720 12 900 12 1080 42C1260 72 1360 58 1440 36V72H0V32Z"
                  fill="#FFFFFF"
                />
              </svg>
            </div>
          </section>

          {/* PRODUCT CATALOG SECTION (White Background) */}
          <section id="toy-catalog-section" className="py-12 sm:py-16 px-4 sm:px-8 w-full max-w-[1360px] mx-auto bg-white">
            {/* Heading */}
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.45 }}
              className="text-center mb-8 sm:mb-10 space-y-2"
            >
              <h2 className="toy-world-display font-extrabold text-3xl sm:text-4xl md:text-[2.7rem] text-[#221B4D] tracking-tight">
                পছন্দের খেলনা বেছে নিন
              </h2>
              <p className="text-sm sm:text-base text-[#221B4D]/75 font-semibold">
                বয়স অনুযায়ী ফিল্টার করুন।
              </p>

              {/* Age Filter Pills */}
              <div className="pt-4 flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
                {AGE_FILTERS.map((f) => {
                  const isActive = activeAgeFilter === f.id;
                  return (
                    <motion.button
                      key={f.id}
                      type="button"
                      whileTap={{ scale: 0.95 }}
                      onClick={() => {
                        setActiveAgeFilter(f.id);
                        setShowAllProducts(false);
                      }}
                      className={`neo-btn px-5 py-2 rounded-full text-xs sm:text-sm font-extrabold border-[2.5px] border-[#221B4D] shadow-[3px_3px_0_#221B4D] cursor-pointer ${
                        isActive
                          ? 'bg-[#FDCF3E] text-[#221B4D]'
                          : 'bg-white text-[#221B4D] hover:bg-[#FBF1DC]'
                      }`}
                    >
                      {f.label}
                    </motion.button>
                  );
                })}
              </div>
            </motion.div>

            {/* Grid / Loading / Empty */}
            {loadingProducts ? (
              <ToyGridSkeleton count={8} />
            ) : products.length === 0 ? (
              <div className="p-12 sm:p-16 rounded-[26px] bg-[#FBF1DC] border-[3px] border-[#221B4D] shadow-[6px_6px_0_#221B4D] text-center space-y-3">
                <ShoppingBag className="w-12 h-12 mx-auto text-[#221B4D]/40" />
                <h4 className="text-lg font-black text-[#221B4D]">বর্তমানে কোনো খেলনা সক্রিয় করা নেই</h4>
                <p className="text-xs sm:text-sm text-[#221B4D]/70 max-w-md mx-auto">
                  প্রোভাইডার পোর্টাল (<a href="/provider" target="_blank" className="text-[#E04F1F] underline font-bold">/provider</a>) থেকে যেসব খেলনা সক্রিয় করা হবে, শুধুমাত্র সেই খেলনাগুলোই এখানে প্রদর্শিত হবে।
                </p>
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="p-12 rounded-[26px] bg-[#FBF1DC] border-[3px] border-[#221B4D] shadow-[6px_6px_0_#221B4D] text-center space-y-4">
                <p className="text-base font-extrabold text-[#221B4D]">
                  এই বয়স গ্রুপে এখন কোনো খেলনা পাওয়া যায়নি।
                </p>
                <button
                  type="button"
                  onClick={() => setActiveAgeFilter('all')}
                  className="neo-btn px-6 py-2.5 rounded-full bg-[#FDCF3E] text-[#221B4D] text-sm font-extrabold border-[2.5px] border-[#221B4D] shadow-[3px_3px_0_#221B4D] cursor-pointer"
                >
                  সব খেলনা দেখুন
                </button>
              </div>
            ) : (
              <>
                <motion.div
                  layout
                  className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 sm:gap-6"
                >
                  <AnimatePresence mode="popLayout">
                    {displayedProducts.map((prod, idx) => {
                      const pId = prod.id;
                      const bData = getBengaliProductDetails(prod);
                      const name = bData.bName;
                      const price = Number(prod.price) || 0;
                      const originalPrice = Number(prod.originalPrice || prod.compareAtPrice) || Math.round(price * 1.35);
                      const image = prod.featuredImage || prod.images?.main || (Array.isArray(prod.images) ? prod.images[0]?.url : '/items/busy-cube.jfif');
                      const ageBadge = bData.ageBadge || prod.ageBadge || '১–৫ বছর';
                      const selected = selectedItems[pId];
                      const pastelBg = CARD_PASTELS[idx % CARD_PASTELS.length];
                      const [skill1, skill2] = deriveSkillTags(prod, bData);

                      return (
                        <motion.article
                          layout
                          key={pId}
                          initial={{ opacity: 0, y: 20, scale: 0.97 }}
                          whileInView={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.95 }}
                          viewport={{ once: true, amount: 0.1 }}
                          transition={{
                            duration: 0.35,
                            delay: Math.min((idx % 4) * 0.05, 0.2),
                            ease: [0.22, 1, 0.36, 1]
                          }}
                          className={`group rounded-[22px] border-[3px] bg-white overflow-hidden flex flex-col justify-between transition-all duration-200 hover:-translate-y-1 ${
                            selected
                              ? 'border-[#E04F1F] shadow-[6px_6px_0_#E04F1F]'
                              : 'border-[#221B4D] shadow-[5px_5px_0_#221B4D] hover:shadow-[7px_7px_0_#221B4D]'
                          }`}
                        >
                          {/* Top Pastel Visual Zone */}
                          <div
                            className="relative aspect-[4/3.6] border-b-[3px] border-[#221B4D] overflow-hidden cursor-pointer"
                            style={{ backgroundColor: pastelBg }}
                            onClick={() => setSelectedProductForModal({ product: prod, initialTab: 'gallery' })}
                          >
                            <SmoothToyImage
                              src={image}
                              alt={name}
                              priority={idx < 4}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                            />

                            {/* Top-Left Age Pill */}
                            <span className="absolute top-3 left-3 px-2.5 py-0.5 rounded-full bg-[#FDCF3E] text-[#221B4D] border-[2px] border-[#221B4D] text-[11px] font-extrabold shadow-[2px_2px_0_#221B4D] z-10">
                              {ageBadge}
                            </span>

                            {/* Top-Right Best Value Pill */}
                            <span className="absolute top-3 right-3 px-2.5 py-0.5 rounded-full bg-[#221B4D] text-white border-[2px] border-[#221B4D] text-[11px] font-extrabold z-10">
                              সেরা মূল্য
                            </span>

                            {/* Bottom-Left Video Button */}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedProductForModal({ product: prod, initialTab: 'video' });
                              }}
                              className="neo-btn absolute bottom-3 left-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white text-[#221B4D] border-[2px] border-[#221B4D] shadow-[2px_2px_0_#221B4D] text-[11px] font-extrabold cursor-pointer z-10"
                            >
                              <Play className="w-3 h-3 fill-[#221B4D] text-[#221B4D]" />
                              <span>ভিডিও দেখুন</span>
                            </button>
                          </div>

                          {/* Bottom White Info Zone */}
                          <div className="p-4 flex flex-col gap-2.5 flex-1">
                            <h3
                              onClick={() => setSelectedProductForModal({ product: prod, initialTab: 'gallery' })}
                              className="font-extrabold text-[15px] sm:text-base text-[#221B4D] line-clamp-1 cursor-pointer hover:text-[#E04F1F] transition-colors"
                              title={name}
                            >
                              {name}
                            </h3>

                            {/* Two Skill Tag Pills */}
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="px-2.5 py-0.5 rounded-full bg-white border-[1.5px] border-[#221B4D] text-[11px] font-bold text-[#221B4D]">
                                {skill1}
                              </span>
                              <span className="px-2.5 py-0.5 rounded-full bg-white border-[1.5px] border-[#221B4D] text-[11px] font-bold text-[#221B4D]">
                                {skill2}
                              </span>
                            </div>

                            {/* Price & Order Button Row */}
                            <div className="pt-2 mt-auto flex items-center justify-between gap-2">
                              <div className="flex flex-col leading-tight">
                                <span className="toy-world-display text-2xl font-extrabold text-[#E04F1F]">
                                  ৳{price}
                                </span>
                                {originalPrice > price && (
                                  <span className="text-[11px] font-bold text-[#221B4D]/45 line-through -mt-0.5">
                                    ৳{originalPrice}
                                  </span>
                                )}
                              </div>

                              {selected ? (
                                <div className="flex items-center gap-1.5">
                                  <div className="flex items-center bg-[#FDCF3E]/35 border-[2px] border-[#221B4D] rounded-full p-0.5 gap-1 shadow-[2px_2px_0_#221B4D]">
                                    <button
                                      type="button"
                                      onClick={() => handleDecrementItem(pId)}
                                      className="w-7 h-7 rounded-full bg-white border-[1.5px] border-[#221B4D] text-[#221B4D] flex items-center justify-center cursor-pointer hover:bg-[#FBF1DC]"
                                      title="কোয়ান্টিটি কমান"
                                    >
                                      <Minus className="w-3.5 h-3.5" />
                                    </button>
                                    <span className="font-black text-xs text-[#221B4D] px-1.5">
                                      {selected.quantity}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => handleAddItem(prod)}
                                      className="w-7 h-7 rounded-full bg-[#E04F1F] border-[1.5px] border-[#221B4D] text-white flex items-center justify-center cursor-pointer hover:bg-[#C63F14]"
                                      title="কোয়ান্টিটি বাড়ান"
                                    >
                                      <Plus className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteItem(pId)}
                                    className="w-8 h-8 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-600 border-[2px] border-[#221B4D] flex items-center justify-center cursor-pointer"
                                    title="বাদ দিন"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleAddItem(prod)}
                                  className="neo-btn px-4 py-1.5 rounded-full bg-[#E04F1F] hover:bg-[#C63F14] text-white text-xs sm:text-[13px] font-extrabold border-[2.5px] border-[#221B4D] shadow-[3px_3px_0_#221B4D] cursor-pointer shrink-0"
                                >
                                  অর্ডার করুন
                                </button>
                              )}
                            </div>
                          </div>
                        </motion.article>
                      );
                    })}
                  </AnimatePresence>
                </motion.div>

                {/* Show More / Less Yellow Pill CTA */}
                {hasMoreProducts && (
                  <div className="mt-10 sm:mt-12 text-center">
                    <button
                      type="button"
                      onClick={() => setShowAllProducts(prev => !prev)}
                      className="neo-btn px-8 py-3 rounded-full bg-[#FDCF3E] hover:bg-[#FCC419] text-[#221B4D] text-sm font-extrabold border-[2.5px] border-[#221B4D] shadow-[4px_4px_0_#221B4D] cursor-pointer"
                    >
                      {showAllProducts
                        ? 'কম খেলনা দেখুন'
                        : `আরও খেলনা দেখুন (${filteredProducts.length - 8}টি আরও)`}
                    </button>
                  </div>
                )}
              </>
            )}
          </section>

          {/* WHY PARENTS CHOOSE GROWKINS (Soft Sky Blue Background) */}
          <section id="why-growkins-section" className="py-14 sm:py-20 px-4 sm:px-8 bg-[#DCEEFF] w-full">
            <div className="w-full max-w-[1360px] mx-auto">
              <motion.h2
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.45 }}
                className="toy-world-display font-extrabold text-3xl sm:text-4xl text-center text-[#221B4D] mb-10 sm:mb-12"
              >
                অভিভাবকরা কেন GrowKins বেছে নেন?
              </motion.h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6">
                {WHY_GROWKINS_CARDS.map((card, idx) => {
                  const Icon = card.icon;
                  return (
                    <motion.div
                      key={card.title}
                      initial={{ opacity: 0, y: 20 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true, amount: 0.15 }}
                      transition={{ duration: 0.4, delay: idx * 0.07 }}
                      whileHover={{ y: -4 }}
                      className="rounded-[22px] border-[3px] border-[#221B4D] shadow-[5px_5px_0_#221B4D] p-6 space-y-3"
                      style={{ backgroundColor: card.bg }}
                    >
                      <div className="w-12 h-12 rounded-full bg-white border-[2.5px] border-[#221B4D] flex items-center justify-center text-[#221B4D]">
                        <Icon className="w-5 h-5 stroke-[2.5]" />
                      </div>
                      <h3 className="font-extrabold text-lg text-[#221B4D]">{card.title}</h3>
                      <p className="text-sm text-[#221B4D]/80 font-semibold leading-relaxed">
                        {card.description}
                      </p>
                    </motion.div>
                  );
                })}
              </div>
            </div>
          </section>

          {/* HOW TO ORDER (White Background with Dashed Stepper) */}
          <section id="how-to-order-section" className="py-14 sm:py-20 px-4 sm:px-8 bg-white w-full">
            <div className="w-full max-w-[1000px] mx-auto">
              <motion.h2
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.45 }}
                className="toy-world-display font-extrabold text-3xl sm:text-4xl text-center text-[#221B4D] mb-10 sm:mb-14"
              >
                কীভাবে অর্ডার করবেন
              </motion.h2>

              <div className="relative grid grid-cols-1 md:grid-cols-3 gap-10 md:gap-6 items-start">
                {/* Dashed Horizontal Connector Line (Desktop) */}
                <div
                  className="hidden md:block absolute top-9 left-[17%] right-[17%] border-t-[3px] border-dashed border-[#221B4D] z-0"
                  aria-hidden="true"
                />

                {ORDER_STEPS.map((step, idx) => (
                  <motion.div
                    key={step.num}
                    initial={{ opacity: 0, scale: 0.88, y: 16 }}
                    whileInView={{ opacity: 1, scale: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.2 }}
                    transition={{ duration: 0.4, delay: idx * 0.1 }}
                    className="relative z-10 flex flex-col items-center text-center gap-3"
                  >
                    <motion.div
                      whileHover={{ scale: 1.08, rotate: idx % 2 === 0 ? -5 : 5 }}
                      className="w-[72px] h-[72px] rounded-full bg-[#FDCF3E] border-[3.5px] border-[#221B4D] shadow-[4px_4px_0_#221B4D] flex items-center justify-center toy-world-display font-extrabold text-3xl text-[#221B4D]"
                    >
                      {step.num}
                    </motion.div>
                    <p className="font-extrabold text-base sm:text-lg text-[#221B4D]">
                      {step.label}
                    </p>
                  </motion.div>
                ))}
              </div>
            </div>
          </section>

          {/* PARENTS' REVIEWS (Soft Lavender Background with Dynamic Image/Text Speech Bubbles) */}
          <section id="reviews-section" className="py-14 sm:py-20 px-4 sm:px-8 bg-[#EDE4F9] w-full">
            <div className="w-full max-w-[1360px] mx-auto">
              <motion.h2
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.45 }}
                className="toy-world-display font-extrabold text-3xl sm:text-4xl text-center text-[#221B4D] mb-10 sm:mb-12"
              >
                অভিভাবকদের কথা
              </motion.h2>

              {(() => {
                const activeReviews = testimonials.filter((t) => t.isActive && (t.imageUrl || t.text));

                if (loadingTestimonials && activeReviews.length === 0) {
                  return (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-6">
                      {[1, 2, 3].map((n) => (
                        <div
                          key={n}
                          className="relative bg-white rounded-[22px] border-[3px] border-[#221B4D] shadow-[5px_5px_0_#221B4D] p-6 space-y-3"
                        >
                          <div className="h-4 w-24 rounded-full bg-[#E04F1F]/20 toy-shimmer" />
                          <div className="h-4 w-full rounded bg-[#221B4D]/10 toy-shimmer" />
                          <div className="h-4 w-4/5 rounded bg-[#221B4D]/10 toy-shimmer" />
                          <div className="h-4 w-28 rounded bg-[#221B4D]/15 toy-shimmer mt-2" />
                          <span
                            className="absolute -bottom-[14px] left-8 w-5 h-5 bg-white border-r-[3px] border-b-[3px] border-[#221B4D] rotate-45"
                            aria-hidden="true"
                          />
                        </div>
                      ))}
                    </div>
                  );
                }

                if (activeReviews.length > 0) {
                  return (
                    <TestimonialSlider
                      reviews={activeReviews}
                      onPreviewImage={setPreviewTestimonialImage}
                      paused={Boolean(previewTestimonialImage)}
                      autoSlideMs={3500}
                    />
                  );
                }

                // Fallback placeholder bubbles when no active testimonials exist yet
                return (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-6">
                    {PARENT_REVIEWS.map((review, idx) => (
                      <motion.div
                        key={idx}
                        initial={{ opacity: 0, y: 20 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true, amount: 0.15 }}
                        transition={{ duration: 0.4, delay: idx * 0.08 }}
                        className="relative bg-white rounded-[22px] border-[3px] border-[#221B4D] shadow-[5px_5px_0_#221B4D] p-6 space-y-3"
                      >
                        <div className="flex items-center gap-0.5 text-[#E04F1F]" aria-label="৫ স্টার রেটিং">
                          {Array.from({ length: 5 }).map((_, s) => (
                            <Star key={s} className="w-4 h-4 fill-[#E04F1F]" />
                          ))}
                        </div>
                        <p className="text-sm text-[#221B4D]/85 font-semibold leading-relaxed">
                          {review.text}
                        </p>
                        <p className="text-sm font-extrabold text-[#221B4D] pt-1">
                          {review.name}
                        </p>

                        {/* Speech Bubble Tail */}
                        <span
                          className="absolute -bottom-[14px] left-8 w-5 h-5 bg-white border-r-[3px] border-b-[3px] border-[#221B4D] rotate-45"
                          aria-hidden="true"
                        />
                      </motion.div>
                    ))}
                  </div>
                );
              })()}
            </div>
          </section>

          {/* ORDER CONFIRMATION FORM SECTION (Sunny Yellow Background) */}
          <section id="direct-checkout-section" className="py-14 sm:py-20 px-4 sm:px-8 bg-[#FDCF3E] w-full">
            <div className="w-full max-w-[760px] mx-auto">
              <motion.h2
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.45 }}
                className="toy-world-display font-extrabold text-3xl sm:text-4xl md:text-[2.6rem] text-center text-[#221B4D] mb-8 sm:mb-10"
              >
                অর্ডার নিশ্চিত করুন
              </motion.h2>

              <motion.div
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.12 }}
                transition={{ duration: 0.45 }}
                className="bg-white rounded-[28px] border-[3px] border-[#221B4D] shadow-[8px_8px_0_#221B4D] p-5 sm:p-9 space-y-6"
              >
                {/* Form Error Banner */}
                <AnimatePresence>
                  {formError && (
                    <motion.div
                      initial={{ opacity: 0, y: -8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      className="bg-[#FBD3D9] border-[2.5px] border-[#221B4D] text-[#221B4D] px-4 py-3 rounded-2xl text-xs sm:text-sm font-bold flex items-center gap-2.5 shadow-[3px_3px_0_#221B4D]"
                    >
                      <AlertCircle className="w-5 h-5 text-[#E04F1F] shrink-0" />
                      <span>{formError}</span>
                    </motion.div>
                  )}
                </AnimatePresence>

                <form onSubmit={handleSubmitOrder} className="space-y-5">
                  {/* Selected Items Summary (Preserves full cart logic) */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <label className="block text-sm font-extrabold text-[#221B4D]">
                        নির্বাচিত খেলনা ({totalItemCount} টি)
                      </label>
                      {itemsList.length > 0 && (
                        <button
                          type="button"
                          onClick={handleClearAllItems}
                          className="text-xs font-extrabold text-[#E04F1F] hover:underline flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>সব মুছুন</span>
                        </button>
                      )}
                    </div>

                    {itemsList.length === 0 ? (
                      <div className="p-5 rounded-2xl bg-[#FBF1DC] border-2 border-dashed border-[#221B4D] text-center space-y-2.5">
                        <p className="text-sm font-extrabold text-[#221B4D]">
                          আপনি এখনও কোনো খেলনা নির্বাচন করেননি!
                        </p>
                        <button
                          type="button"
                          onClick={() => scrollToSection('toy-catalog-section')}
                          className="neo-btn px-5 py-2 rounded-full bg-[#FDCF3E] text-[#221B4D] text-xs font-extrabold border-[2px] border-[#221B4D] shadow-[2.5px_2.5px_0_#221B4D] cursor-pointer"
                        >
                          খেলনা নির্বাচন করতে যান
                        </button>
                      </div>
                    ) : (
                      <div className="border-[2px] border-[#221B4D] rounded-2xl divide-y-[2px] divide-[#221B4D]/15 overflow-hidden bg-white">
                        {itemsList.map((item) => (
                          <div key={item.productId} className="p-3 sm:p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                            <div className="flex items-center gap-3 min-w-0">
                              <img
                                src={item.image}
                                alt={item.name}
                                className="w-11 h-11 rounded-xl object-cover border-[2px] border-[#221B4D] shrink-0 bg-[#FBF1DC]"
                              />
                              <div className="min-w-0">
                                <p className="font-extrabold text-sm text-[#221B4D] truncate max-w-[220px] sm:max-w-[280px]">
                                  {item.name}
                                </p>
                                <p className="text-xs font-bold text-[#221B4D]/65">
                                  ৳{item.price} প্রতি পিস
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0">
                              <div className="flex items-center gap-1 bg-[#FBF1DC] rounded-full p-0.5 border-[2px] border-[#221B4D]">
                                <button
                                  type="button"
                                  onClick={() => handleDecrementItem(item.productId)}
                                  className="w-6 h-6 rounded-full bg-white text-[#221B4D] border-[1.5px] border-[#221B4D] flex items-center justify-center cursor-pointer"
                                  title="কমান"
                                >
                                  <Minus className="w-3 h-3" />
                                </button>
                                <span className="font-black px-2 text-xs text-[#221B4D]">{item.quantity}</span>
                                <button
                                  type="button"
                                  onClick={() => handleAddItem({ id: item.productId, name: item.name, price: item.price, images: { main: item.image } })}
                                  className="w-6 h-6 rounded-full bg-[#E04F1F] text-white border-[1.5px] border-[#221B4D] flex items-center justify-center cursor-pointer"
                                  title="বাড়ান"
                                >
                                  <Plus className="w-3 h-3" />
                                </button>
                              </div>
                              <span className="font-black text-[#E04F1F] text-sm min-w-[60px] text-right">
                                ৳{item.price * item.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleDeleteItem(item.productId)}
                                className="p-1.5 rounded-full text-[#221B4D]/60 hover:text-[#E04F1F] hover:bg-[#FBD3D9]/60 transition-colors cursor-pointer"
                                title="আইটেমটি বাদ দিন"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Customer Name */}
                  <div>
                    <label className="block text-sm font-extrabold text-[#221B4D] mb-1.5">
                      আপনার নাম
                    </label>
                    <input
                      type="text"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="পুরো নাম"
                      className="w-full px-4 py-3 rounded-xl border-[2.5px] border-[#221B4D] text-sm font-semibold text-[#221B4D] placeholder:text-[#221B4D]/40 bg-white focus:outline-none focus:ring-2 focus:ring-[#FDCF3E]"
                    />
                  </div>

                  {/* Mobile Number */}
                  <div>
                    <label className="block text-sm font-extrabold text-[#221B4D] mb-1.5">
                      মোবাইল নম্বর
                    </label>
                    <input
                      type="tel"
                      required
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="01XXXXXXXXX"
                      className="w-full px-4 py-3 rounded-xl border-[2.5px] border-[#221B4D] text-sm font-semibold text-[#221B4D] placeholder:text-[#221B4D]/40 bg-white focus:outline-none focus:ring-2 focus:ring-[#FDCF3E]"
                    />
                  </div>

                  {/* Delivery Area Radio Cards (Keeps exact 70 / 130 logic!) */}
                  <div>
                    <label className="block text-sm font-extrabold text-[#221B4D] mb-1.5">
                      ডেলিভারি এলাকা
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => { setDeliveryZone('inside-dhaka'); setDistrict('ঢাকা'); }}
                        className={`px-4 py-3 rounded-xl border-[2.5px] border-[#221B4D] flex items-center justify-between cursor-pointer transition-all ${
                          deliveryZone === 'inside-dhaka'
                            ? 'bg-[#FBF1DC] shadow-[3px_3px_0_#221B4D]'
                            : 'bg-white hover:bg-[#FAF8F4]'
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          <span className={`w-4 h-4 rounded-full border-[2px] border-[#221B4D] flex items-center justify-center ${deliveryZone === 'inside-dhaka' ? 'bg-[#E04F1F]' : 'bg-white'}`}>
                            {deliveryZone === 'inside-dhaka' && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                          </span>
                          <span className="font-extrabold text-sm text-[#221B4D]">ঢাকার ভিতরে</span>
                        </span>
                        <span className="font-black text-sm text-[#221B4D]">৳70</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => { setDeliveryZone('outside-dhaka'); if (district === 'ঢাকা') setDistrict(''); }}
                        className={`px-4 py-3 rounded-xl border-[2.5px] border-[#221B4D] flex items-center justify-between cursor-pointer transition-all ${
                          deliveryZone === 'outside-dhaka'
                            ? 'bg-[#FBF1DC] shadow-[3px_3px_0_#221B4D]'
                            : 'bg-white hover:bg-[#FAF8F4]'
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          <span className={`w-4 h-4 rounded-full border-[2px] border-[#221B4D] flex items-center justify-center ${deliveryZone === 'outside-dhaka' ? 'bg-[#E04F1F]' : 'bg-white'}`}>
                            {deliveryZone === 'outside-dhaka' && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                          </span>
                          <span className="font-extrabold text-sm text-[#221B4D]">ঢাকার বাইরে</span>
                        </span>
                        <span className="font-black text-sm text-[#221B4D]">৳130</span>
                      </button>
                    </div>
                  </div>

                  {/* Full Address & District */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block text-sm font-extrabold text-[#221B4D] mb-1.5">
                        ঠিকানা
                      </label>
                      <input
                        type="text"
                        required
                        value={streetAddress}
                        onChange={(e) => setStreetAddress(e.target.value)}
                        placeholder="বাসা, রোড, এলাকা, থানা"
                        className="w-full px-4 py-3 rounded-xl border-[2.5px] border-[#221B4D] text-sm font-semibold text-[#221B4D] placeholder:text-[#221B4D]/40 bg-white focus:outline-none focus:ring-2 focus:ring-[#FDCF3E]"
                      />
                    </div>
                    <div className="sm:col-span-1">
                      <label className="block text-sm font-extrabold text-[#221B4D] mb-1.5">
                        জেলা
                      </label>
                      <input
                        type="text"
                        value={district}
                        onChange={(e) => setDistrict(e.target.value)}
                        placeholder="যেমন: ঢাকা"
                        className="w-full px-4 py-3 rounded-xl border-[2.5px] border-[#221B4D] text-sm font-semibold text-[#221B4D] placeholder:text-[#221B4D]/40 bg-white focus:outline-none focus:ring-2 focus:ring-[#FDCF3E]"
                      />
                    </div>
                  </div>

                  {/* Optional Note */}
                  <div>
                    <label className="block text-xs font-extrabold text-[#221B4D]/80 mb-1">
                      ডেলিভারি নোট (ঐচ্ছিক)
                    </label>
                    <input
                      type="text"
                      value={customerNote}
                      onChange={(e) => setCustomerNote(e.target.value)}
                      placeholder="যেমন: অফিসে বিকেলে ডেলিভারি দিলে ভালো হয়"
                      className="w-full px-4 py-2.5 rounded-xl border-[2px] border-[#221B4D] text-xs font-semibold text-[#221B4D] placeholder:text-[#221B4D]/40 bg-white focus:outline-none focus:ring-2 focus:ring-[#FDCF3E]"
                    />
                  </div>

                  {/* Dashed Price Summary Box (Exact PDF Style) */}
                  <div className="rounded-2xl border-[2.5px] border-dashed border-[#221B4D] bg-[#FAF8F2] p-4 space-y-2 text-sm">
                    <div className="flex justify-between font-bold text-[#221B4D]/85">
                      <span>খেলনার দাম</span>
                      <span className="font-black text-[#221B4D]">৳{subtotal}</span>
                    </div>
                    <div className="flex justify-between font-bold text-[#221B4D]/85">
                      <span>ডেলিভারি চার্জ</span>
                      <span className="font-black text-[#221B4D]">৳{deliveryCharge}</span>
                    </div>
                    {grandTotal > 0 && (
                      <div className="flex justify-between pt-2 border-t-[2px] border-dashed border-[#221B4D]/30 font-black text-base text-[#221B4D]">
                        <span>সর্বমোট প্রদেয় বিল</span>
                        <span className="text-[#E04F1F] text-lg">৳{grandTotal}</span>
                      </div>
                    )}
                  </div>

                  {/* Confirm Submit Button */}
                  <button
                    type="submit"
                    disabled={isSubmitting || itemsList.length === 0}
                    className="neo-btn w-full py-4 rounded-full bg-[#E04F1F] hover:bg-[#C63F14] text-white font-extrabold text-base sm:text-lg border-[3px] border-[#221B4D] shadow-[4px_4px_0_#221B4D] flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed"
                  >
                    {isSubmitting ? (
                      <>
                        <RefreshCw className="w-5 h-5 animate-spin" />
                        <span>অর্ডার প্রসেস হচ্ছে...</span>
                      </>
                    ) : (
                      <span>
                        অর্ডার কনফার্ম করুন{grandTotal > 0 ? ` (৳${grandTotal})` : ''}
                      </span>
                    )}
                  </button>
                </form>
              </motion.div>
            </div>
          </section>
        </main>

        {/* Footer (Exact PDF Deep Navy Band) */}
        <footer className="bg-[#221B4D] text-white py-10 px-4 sm:px-8 text-center w-full">
          <div className="w-full max-w-[1360px] mx-auto space-y-3">
            <div className="flex items-center justify-center gap-2.5">
              <span className="w-8 h-8 rounded-lg bg-[#E04F1F] border-2 border-white/25 flex items-center justify-center font-black text-sm text-white">
                G
              </span>
              <span className="toy-world-display font-extrabold text-xl italic text-white">
                GrowKins Toy World
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-4 text-xs text-white/75 font-semibold">
              <a href="tel:01767026831" className="inline-flex items-center gap-1 hover:text-[#FDCF3E] transition-colors">
                <Phone className="w-3.5 h-3.5" />
                <span>হটলাইন: 01767026831</span>
              </a>
              <span aria-hidden="true">•</span>
              <a href="/3d-toy-store" className="inline-flex items-center gap-1 hover:text-[#FDCF3E] transition-colors">
                <Sparkles className="w-3.5 h-3.5" />
                <span>৩ডি ভার্চুয়াল স্টোর</span>
              </a>
            </div>
            <p className="text-xs text-white/60 pt-1">
              © {new Date().getFullYear()} GrowKins Toy World
            </p>
          </div>
        </footer>

        {/* Sticky Bottom Selected Cart Bar */}
        <AnimatePresence>
          {itemsList.length > 0 && (
            <motion.aside
              initial={{ y: 100, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 100, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 320, damping: 28 }}
              aria-label="Selected cart bar"
              className="fixed bottom-0 left-0 right-0 z-40 bg-white border-t-[3px] border-[#221B4D] shadow-[0_-4px_0_rgba(34,27,77,0.12)] px-4 sm:px-8 py-3"
            >
              <div className="w-full max-w-[1360px] mx-auto flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="w-8 h-8 rounded-full bg-[#FDCF3E] text-[#221B4D] border-[2.5px] border-[#221B4D] font-black text-xs flex items-center justify-center shadow-[2px_2px_0_#221B4D]">
                    {totalItemCount}
                  </span>
                  <div className="leading-tight">
                    <p className="text-[11px] sm:text-xs font-bold text-[#221B4D]/75">
                      নির্বাচিত খেলনা ({totalItemCount} টি)
                    </p>
                    <p className="toy-world-display text-lg sm:text-xl font-extrabold text-[#E04F1F]">
                      ৳{subtotal}{' '}
                      <span className="text-[11px] font-sans font-bold text-[#221B4D]/60">
                        (+ ডেলিভারি ৳{deliveryCharge})
                      </span>
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleScrollToCheckout}
                  className="neo-btn inline-flex items-center gap-2 px-4 sm:px-7 py-2.5 rounded-full bg-[#E04F1F] hover:bg-[#C63F14] text-white text-xs sm:text-sm font-extrabold border-[2.5px] border-[#221B4D] shadow-[3px_3px_0_#221B4D] cursor-pointer shrink-0"
                >
                  <span className="hidden sm:inline">অর্ডার সম্পন্ন করতে এগিয়ে যান</span>
                  <span className="sm:hidden">অর্ডার করুন</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </motion.aside>
          )}
        </AnimatePresence>

        {/* Testimonial Screenshot Lightbox Modal */}
        <AnimatePresence>
          {previewTestimonialImage && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setPreviewTestimonialImage(null)}
              className="fixed inset-0 z-50 bg-[#221B4D]/80 backdrop-blur-sm flex items-center justify-center p-4"
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.92 }}
                onClick={(e) => e.stopPropagation()}
                className="relative max-w-2xl w-full bg-white rounded-[24px] border-[3.5px] border-[#221B4D] shadow-[8px_8px_0_#FDCF3E] p-3"
              >
                <button
                  type="button"
                  onClick={() => setPreviewTestimonialImage(null)}
                  className="neo-btn absolute -top-3 -right-3 w-9 h-9 rounded-full bg-[#E04F1F] border-[2.5px] border-[#221B4D] shadow-[2px_2px_0_#221B4D] text-white flex items-center justify-center cursor-pointer"
                  aria-label="বন্ধ করুন"
                >
                  <X className="w-4 h-4" />
                </button>
                <img
                  src={previewTestimonialImage.url}
                  alt={previewTestimonialImage.name}
                  className="w-full max-h-[75vh] object-contain rounded-2xl bg-[#FBF1DC]"
                />
                <p className="text-center text-sm font-extrabold text-[#221B4D] pt-2.5 pb-1">
                  {previewTestimonialImage.name}
                </p>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Rich Interactive Product Demonstration & Feature Detail Modal */}
        {selectedProductForModal && (
          <ToyProductDetailModal
            product={selectedProductForModal.product || selectedProductForModal}
            initialTab={selectedProductForModal.initialTab || 'gallery'}
            onClose={() => setSelectedProductForModal(null)}
            onAddToCart={handleAddItem}
            onScrollToCheckout={handleScrollToCheckout}
          />
        )}

        {/* Firecrackers Celebration Particle Burst */}
        {confirmedOrder && <CelebrationFirecrackers />}

        {/* Order Success Confirmation Modal */}
        <AnimatePresence>
          {confirmedOrder && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 bg-[#221B4D]/75 backdrop-blur-sm flex items-center justify-center p-4"
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.9, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.9, y: 20 }}
                transition={{ type: 'spring', stiffness: 300, damping: 24 }}
                className="bg-white rounded-[28px] max-w-lg w-full p-6 sm:p-8 border-[3.5px] border-[#221B4D] shadow-[10px_10px_0_#FDCF3E] text-center space-y-5 relative overflow-hidden"
              >
                <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#FDCF3E] border-[2px] border-[#221B4D] text-[#221B4D] text-xs font-black tracking-wide">
                  <span>অভিনন্দন! অর্ডার কনফার্ম হয়েছে!</span>
                </div>

                <div className="relative w-20 h-20 mx-auto flex items-center justify-center">
                  <div className="w-16 h-16 rounded-full bg-[#C9F2DB] border-[3px] border-[#221B4D] shadow-[3px_3px_0_#221B4D] text-[#221B4D] flex items-center justify-center">
                    <CheckCircle2 className="w-9 h-9 stroke-[2.5]" />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <h3 className="toy-world-display text-2xl sm:text-3xl font-extrabold text-[#221B4D]">
                    অর্ডার সফল হয়েছে! 🎉
                  </h3>
                  <div className="flex items-center justify-center gap-2 pt-1">
                    <span className="font-black text-xs sm:text-sm text-[#E04F1F] bg-[#FBF1DC] px-3 py-1 rounded-full border-[2px] border-[#221B4D]">
                      অর্ডার আইডি: #{confirmedOrder.orderNumber}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(confirmedOrder.orderNumber || '');
                        setCopiedOrderId(true);
                        setTimeout(() => setCopiedOrderId(false), 2000);
                      }}
                      className="p-1.5 rounded-full bg-white border-[2px] border-[#221B4D] hover:bg-[#FDCF3E] text-[#221B4D] transition-colors cursor-pointer"
                      title="অর্ডার আইডি কপি করুন"
                    >
                      {copiedOrderId ? <Check className="w-4 h-4 text-emerald-700" /> : <Copy className="w-4 h-4" />}
                    </button>
                  </div>
                  <p className="text-xs text-[#221B4D]/75 font-semibold pt-1">
                    আমাদের কাস্টমার কেয়ার প্রতিনিধি শীঘ্রই আপনার নম্বরে কল দিয়ে অর্ডারটি নিশ্চিত করবেন।
                  </p>
                </div>

                {/* Order snapshot */}
                <div className="bg-[#FBF1DC] p-4 rounded-2xl text-left text-xs space-y-2 border-[2px] border-dashed border-[#221B4D]">
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-[#221B4D]/75">গ্রাহকের নাম:</span>
                    <span className="font-extrabold text-[#221B4D]">{confirmedOrder.customerName}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-[#221B4D]/75">মোবাইল নম্বর:</span>
                    <span className="font-extrabold text-[#221B4D]">{confirmedOrder.customerPhone}</span>
                  </div>
                  <div className="flex justify-between items-start gap-2">
                    <span className="font-bold text-[#221B4D]/75 shrink-0">ডেলিভারি ঠিকানা:</span>
                    <span className="font-extrabold text-[#221B4D] text-right">{confirmedOrder.address}</span>
                  </div>

                  {Array.isArray(confirmedOrder.items) && confirmedOrder.items.length > 0 && (
                    <div className="pt-2 border-t-[2px] border-dashed border-[#221B4D]/25 space-y-1">
                      <span className="text-[10px] font-black uppercase tracking-wider text-[#221B4D]/65">
                        অর্ডারকৃত খেলনাসমূহ ({confirmedOrder.items.length}টি):
                      </span>
                      {confirmedOrder.items.map((it: any, idx: number) => (
                        <div key={idx} className="flex justify-between items-center text-[11px] font-bold text-[#221B4D]">
                          <span className="truncate max-w-[200px]">• {it.name} × {it.quantity}</span>
                          <span>৳{it.price * it.quantity}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex justify-between items-center border-t-[2px] border-[#221B4D]/20 pt-2.5 font-black text-sm text-[#221B4D]">
                    <span>সর্বমোট প্রদেয় (ক্যাশ অন ডেলিভারি):</span>
                    <span className="text-lg text-[#E04F1F]">৳{confirmedOrder.total}</span>
                  </div>
                </div>

                {/* Auto Reload Notice & Progress Bar */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-[#221B4D]">
                    <span className="flex items-center gap-1.5">
                      <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#E04F1F]" />
                      <span>পৃষ্ঠাটি স্বয়ংক্রিয়ভাবে রিলোড হবে...</span>
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#FBD3D9] text-[#221B4D] font-black text-xs border-[1.5px] border-[#221B4D]">
                      {reloadCountdown} সেকেন্ড
                    </span>
                  </div>

                  <div className="w-full bg-[#FBF1DC] border-[2px] border-[#221B4D] rounded-full h-2.5 overflow-hidden">
                    <div
                      className="bg-[#E04F1F] h-full transition-all duration-1000 ease-linear"
                      style={{ width: `${(reloadCountdown / 6) * 100}%` }}
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleManualReload}
                  className="neo-btn w-full py-3.5 rounded-full bg-[#221B4D] hover:bg-[#E04F1F] text-white font-extrabold text-sm border-[2.5px] border-[#221B4D] shadow-[3px_3px_0_#FDCF3E] flex items-center justify-center gap-2 cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>এখনই রিলোড ও নতুন অর্ডার করুন</span>
                </button>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Floating Bengali Gemini AI Product Assistant */}
        <GeminiToyChatbot
          products={products}
          onSelectProduct={handleAddItem}
          onScrollToCheckout={handleScrollToCheckout}
        />
      </div>
    </MotionConfig>
  );
};
