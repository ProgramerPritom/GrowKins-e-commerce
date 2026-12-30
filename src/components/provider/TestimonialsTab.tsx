import React, { useState, useRef } from 'react';
import {
  Plus, Upload, Image as ImageIcon, Star, Trash2, Edit,
  RefreshCw, Eye, EyeOff, CheckCircle2, AlertCircle, X, MessageSquareQuote
} from 'lucide-react';
import { mediaService } from '../../services';
import { MediaPicker } from '../admin/common/MediaPicker';
import {
  type ToyTestimonial,
  saveTestimonialsToSheets,
} from '../toy-world/testimonialsHelper';

interface TestimonialsTabProps {
  testimonials: ToyTestimonial[];
  loading: boolean;
  onChange: (next: ToyTestimonial[]) => void;
  onRefresh: () => void;
  showToast: (msg: string) => void;
}

export const TestimonialsTab: React.FC<TestimonialsTabProps> = ({
  testimonials,
  loading,
  onChange,
  onRefresh,
  showToast,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [customerName, setCustomerName] = useState<string>('');
  const [reviewText, setReviewText] = useState<string>('');
  const [imageUrl, setImageUrl] = useState<string>('');
  const [rating, setRating] = useState<number>(5);
  const [isActive, setIsActive] = useState<boolean>(true);
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [pickerOpen, setPickerOpen] = useState<boolean>(false);
  const [previewImage, setPreviewImage] = useState<{ url: string; name: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeCount = testimonials.filter((t) => t.isActive).length;
  const imageCount = testimonials.filter((t) => Boolean(t.imageUrl)).length;
  const textCount = testimonials.filter((t) => !t.imageUrl && Boolean(t.text)).length;

  const resetForm = () => {
    setEditingId(null);
    setCustomerName('');
    setReviewText('');
    setImageUrl('');
    setRating(5);
    setIsActive(true);
    setErrorMsg('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleEdit = (item: ToyTestimonial) => {
    setEditingId(item.id);
    setCustomerName(item.customerName);
    setReviewText(item.text || '');
    setImageUrl(item.imageUrl || '');
    setRating(item.rating || 5);
    setIsActive(item.isActive);
    setErrorMsg('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDirectUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    setIsUploading(true);
    try {
      const res = await mediaService.upload(file, {
        alt: customerName.trim() ? `${customerName.trim()} testimonial` : 'Customer testimonial',
      });
      if (res?.data?.url) {
        setImageUrl(res.data.url);
        showToast('ছবি গুগল ড্রাইভে সফলভাবে আপলোড হয়েছে!');
      } else {
        setErrorMsg('ছবি আপলোড করা যায়নি। আবার চেষ্টা করুন।');
      }
    } catch (err) {
      console.error('Testimonial image upload failed:', err);
      setErrorMsg('ছবি আপলোড করতে সমস্যা হয়েছে। ইন্টারনেট চেক করে আবার চেষ্টা করুন বা লাইব্রেরি থেকে বাছাই করুন।');
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanName = customerName.trim();
    const cleanText = reviewText.trim();
    const cleanImage = imageUrl.trim();

    if (!cleanName) {
      setErrorMsg('অনুগ্রহ করে কাস্টমারের নাম লিখুন।');
      return;
    }

    if (!cleanText && !cleanImage) {
      setErrorMsg('রিভিউর ছবি আপলোড করুন অথবা রিভিউ টেক্সট লিখুন (যেকোনো একটি অথবা দুটিই দিতে পারবেন)।');
      return;
    }

    setIsSaving(true);
    try {
      const now = new Date().toISOString();
      let updated: ToyTestimonial[];

      if (editingId) {
        updated = testimonials.map((item) =>
          item.id === editingId
            ? {
                ...item,
                customerName: cleanName,
                text: cleanText || undefined,
                imageUrl: cleanImage || undefined,
                rating,
                isActive,
                updatedAt: now,
              }
            : item
        );
      } else {
        const newItem: ToyTestimonial = {
          id: `test_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          customerName: cleanName,
          text: cleanText || undefined,
          imageUrl: cleanImage || undefined,
          rating,
          isActive,
          createdAt: now,
          updatedAt: now,
        };
        updated = [newItem, ...testimonials];
      }

      onChange(updated);
      const synced = await saveTestimonialsToSheets(updated);
      if (synced) {
        showToast(
          editingId
            ? 'রিভিউ আপডেট হয়ে গুগল শিটে সেভ হয়েছে!'
            : 'নতুন রিভিউ সফলভাবে গুগল শিটে সেভ হয়েছে!'
        );
      } else {
        showToast('রিভিউ লোকালি সেভ হয়েছে (গুগল শিট সিঙ্ক ব্যর্থ — পরে রিফ্রেশ করুন)');
      }
      resetForm();
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleActive = async (id: string) => {
    const updated = testimonials.map((item) =>
      item.id === id
        ? { ...item, isActive: !item.isActive, updatedAt: new Date().toISOString() }
        : item
    );
    onChange(updated);
    const target = updated.find((t) => t.id === id);
    const synced = await saveTestimonialsToSheets(updated);
    showToast(
      synced
        ? target?.isActive
          ? 'রিভিউটি ল্যান্ডিং পেজে সক্রিয় করা হয়েছে'
          : 'রিভিউটি ল্যান্ডিং পেজ থেকে লুকানো হয়েছে'
        : 'স্ট্যাটাস লোকালি আপডেট হয়েছে (শিট সিঙ্ক ব্যর্থ)'
    );
  };

  const handleDelete = async (item: ToyTestimonial) => {
    if (!window.confirm(`আপনি কি "${item.customerName}"-এর রিভিউটি মুছে ফেলতে চান?`)) return;
    const updated = testimonials.filter((t) => t.id !== item.id);
    onChange(updated);
    if (editingId === item.id) resetForm();
    const synced = await saveTestimonialsToSheets(updated);
    showToast(
      synced
        ? 'রিভিউটি গুগল শিট থেকে মুছে ফেলা হয়েছে'
        : 'রিভিউটি লোকালি মুছে ফেলা হয়েছে'
    );
  };

  return (
    <div className="p-4 sm:p-8 space-y-6">
      {/* Media Picker (Google Drive Library) */}
      <MediaPicker
        isOpen={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onSelect={(asset) => {
          setImageUrl(asset.url);
          setPickerOpen(false);
          showToast('গুগল ড্রাইভ থেকে রিভিউ ছবি নির্বাচন করা হয়েছে!');
        }}
        title="গুগল ড্রাইভ থেকে রিভিউ / কাস্টমার ছবি বেছে নিন"
      />

      {/* Full Image Lightbox */}
      {previewImage && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPreviewImage(null)}
        >
          <div
            className="relative max-w-2xl w-full bg-white rounded-3xl p-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setPreviewImage(null)}
              className="absolute -top-3 -right-3 w-9 h-9 rounded-full bg-[#24221F] text-white flex items-center justify-center shadow-lg cursor-pointer"
              aria-label="বন্ধ করুন"
            >
              <X className="w-4 h-4" />
            </button>
            <img
              src={previewImage.url}
              alt={previewImage.name}
              className="w-full max-h-[75vh] object-contain rounded-2xl bg-gray-50"
            />
            <p className="text-center text-sm font-bold text-gray-800 pt-2 pb-1">
              {previewImage.name}
            </p>
          </div>
        </div>
      )}

      {/* Header & Metrics */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-xl font-black text-gray-900 flex items-center gap-2">
            <MessageSquareQuote className="w-6 h-6 text-[#E76F51]" />
            <span>রিভিউ ও টেস্টিমোনিয়াল ম্যানেজমেন্ট</span>
          </h3>
          <p className="text-xs text-gray-500 mt-1">
            ছবি (স্ক্রিনশট/কাস্টমার ফটো) অথবা টেক্সট রিভিউ আপলোড করুন — সরাসরি গুগল শিটে সেভ হয়ে{' '}
            <a href="/growkins-toy-world" target="_blank" rel="noopener noreferrer" className="text-[#E76F51] font-bold underline">
              /growkins-toy-world
            </a>{' '}
            পেজে লাইভ দেখাবে।
          </p>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          className="px-4 py-2 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-xs font-bold text-gray-700 flex items-center justify-center gap-1.5 cursor-pointer shadow-xs shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-blue-600 ${loading ? 'animate-spin' : ''}`} />
          <span>গুগল শিট থেকে রিফ্রেশ</span>
        </button>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-xs">
          <p className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">মোট রিভিউ</p>
          <p className="text-xl font-black text-gray-900 mt-0.5">{testimonials.length} টি</p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-xs">
          <p className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">লাইভে সক্রিয়</p>
          <p className="text-xl font-black text-emerald-600 mt-0.5">{activeCount} টি</p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-xs">
          <p className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">ছবি রিভিউ</p>
          <p className="text-xl font-black text-purple-600 mt-0.5">{imageCount} টি</p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-xs">
          <p className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">টেক্সট রিভিউ</p>
          <p className="text-xl font-black text-blue-600 mt-0.5">{textCount} টি</p>
        </div>
      </div>

      {/* Add / Edit Testimonial Form */}
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-3xl border border-gray-200 p-5 sm:p-7 shadow-xs space-y-5"
      >
        <div className="flex items-center justify-between border-b border-gray-100 pb-3">
          <h4 className="font-black text-base text-gray-900 flex items-center gap-2">
            {editingId ? (
              <>
                <Edit className="w-4 h-4 text-blue-600" />
                <span>রিভিউ সম্পাদনা করুন</span>
              </>
            ) : (
              <>
                <Plus className="w-4 h-4 text-[#E76F51]" />
                <span>নতুন রিভিউ যোগ করুন (ছবি অথবা টেক্সট)</span>
              </>
            )}
          </h4>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-bold text-gray-500 hover:text-gray-800 cursor-pointer"
            >
              বাতিল করুন
            </button>
          )}
        </div>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Customer Name */}
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1.5">
              কাস্টমারের নাম <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="যেমন: নুসরাত জাহান, ঢাকা"
              className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-[#E76F51] bg-gray-50/60"
            />
          </div>

          {/* Star Rating */}
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1.5">
              রেটিং (স্টার)
            </label>
            <div className="flex items-center gap-2 h-[42px]">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  className="p-1 cursor-pointer transition-transform hover:scale-110"
                  title={`${star} স্টার`}
                >
                  <Star
                    className={`w-6 h-6 ${
                      star <= rating
                        ? 'text-amber-500 fill-amber-400'
                        : 'text-gray-300'
                    }`}
                  />
                </button>
              ))}
              <span className="text-xs font-bold text-gray-500 ml-1">({rating}/5)</span>
            </div>
          </div>
        </div>

        {/* Image Upload & Text Inputs */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Left: Image Option (Google Drive Upload / Library / URL) */}
          <div className="space-y-3 bg-purple-50/40 p-4 rounded-2xl border border-purple-100">
            <div className="flex items-center justify-between">
              <label className="text-xs font-extrabold text-purple-950 flex items-center gap-1.5">
                <ImageIcon className="w-4 h-4 text-purple-600" />
                <span>রিভিউ ছবি / স্ক্রিনশট (ঐচ্ছিক)</span>
              </label>
              {imageUrl && (
                <button
                  type="button"
                  onClick={() => setImageUrl('')}
                  className="text-[11px] font-bold text-rose-600 hover:underline cursor-pointer"
                >
                  ছবি মুছুন
                </button>
              )}
            </div>

            {imageUrl ? (
              <div className="relative rounded-2xl overflow-hidden border border-purple-200 bg-white">
                <img
                  src={imageUrl}
                  alt="Preview"
                  className="w-full h-44 object-contain bg-gray-50 cursor-pointer"
                  onClick={() => setPreviewImage({ url: imageUrl, name: customerName || 'রিভিউ প্রিভিউ' })}
                />
                <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-bold">
                  ✓ ছবি সংযুক্ত
                </span>
              </div>
            ) : (
              <div className="border-2 border-dashed border-purple-200 rounded-2xl p-4 text-center bg-white/80 space-y-3">
                <p className="text-[11px] text-gray-500">
                  মেসেঞ্জার/ফেসবুক রিভিউ স্ক্রিনশট বা কাস্টমারের ছবি আপলোড করুন (গুগল ড্রাইভে সেভ হবে)
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleDirectUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={isUploading}
                    onClick={() => fileInputRef.current?.click()}
                    className="px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    {isUploading ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>আপলোড হচ্ছে...</span>
                      </>
                    ) : (
                      <>
                        <Upload className="w-3.5 h-3.5" />
                        <span>ছবি আপলোড করুন</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setPickerOpen(true)}
                    className="px-3.5 py-2 rounded-xl bg-white hover:bg-gray-50 text-purple-800 border border-purple-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                    <span>ড্রাইভ থেকে বাছাই</span>
                  </button>
                </div>
              </div>
            )}

            <input
              type="url"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              placeholder="অথবা সরাসরি ছবির URL পেস্ট করুন (https://...)"
              className="w-full px-3.5 py-2 rounded-xl border border-purple-200 text-xs focus:outline-none focus:border-purple-500 bg-white"
            />
          </div>

          {/* Right: Text Option */}
          <div className="space-y-3 bg-amber-50/40 p-4 rounded-2xl border border-amber-100 flex flex-col">
            <label className="text-xs font-extrabold text-amber-950 flex items-center gap-1.5">
              <MessageSquareQuote className="w-4 h-4 text-amber-600" />
              <span>রিভিউ টেক্সট (ছবি না দিলে অবশ্যই লিখুন)</span>
            </label>
            <textarea
              rows={6}
              value={reviewText}
              onChange={(e) => setReviewText(e.target.value)}
              placeholder="কাস্টমারের মতামত এখানে লিখুন (যেমন: খেলনাটির মান খুব ভালো, আমার বাচ্চা খুব পছন্দ করেছে এবং মোবাইল থেকে দূরে থাকছে...)"
              className="flex-1 w-full p-3.5 rounded-2xl border border-amber-200 text-xs sm:text-sm focus:outline-none focus:border-amber-500 bg-white resize-y min-h-[150px]"
            />
            <p className="text-[11px] text-amber-800/80">
              টিপস: শুধু ছবি দিলে শুধু ছবি ও নাম দেখাবে; শুধু টেক্সট দিলে টেক্সট ও নাম দেখাবে; দুটিই দিলে একসাথে দেখাবে।
            </p>
          </div>
        </div>

        {/* Active toggle & Submit */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 border-t border-gray-100">
          <label className="inline-flex items-center gap-2.5 text-xs font-bold text-gray-700 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="w-4 h-4 accent-emerald-600 rounded"
            />
            <span>ল্যান্ডিং পেজে (/growkins-toy-world) সাথে সাথে দেখান</span>
          </label>

          <button
            type="submit"
            disabled={isSaving || isUploading}
            className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#E76F51] to-[#D45A3D] hover:opacity-95 text-white text-xs sm:text-sm font-black shadow-md flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            {isSaving ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>গুগল শিটে সেভ হচ্ছে...</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4" />
                <span>{editingId ? 'পরিবর্তন সেভ করুন' : 'রিভিউ যোগ ও শিটে সেভ করুন'}</span>
              </>
            )}
          </button>
        </div>
      </form>

      {/* Saved Testimonials List */}
      <div className="space-y-3">
        <h4 className="text-sm font-black text-gray-800">
          সংরক্ষিত রিভিউসমূহ ({testimonials.length} টি)
        </h4>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-44 rounded-2xl bg-gray-100 animate-pulse border border-gray-200" />
            ))}
          </div>
        ) : testimonials.length === 0 ? (
          <div className="bg-white rounded-3xl p-12 text-center border border-gray-200 text-gray-500 space-y-2">
            <MessageSquareQuote className="w-10 h-10 mx-auto text-gray-300" />
            <p className="text-sm font-bold text-gray-700">এখনো কোনো রিভিউ যোগ করা হয়নি</p>
            <p className="text-xs text-gray-400">
              উপরের ফর্ম থেকে ছবি বা টেক্সটসহ প্রথম রিভিউটি যোগ করুন।
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {testimonials.map((item) => (
              <div
                key={item.id}
                className={`bg-white rounded-2xl border p-4 shadow-xs flex flex-col justify-between gap-3 transition-all ${
                  item.isActive
                    ? 'border-emerald-200 ring-1 ring-emerald-500/10'
                    : 'border-gray-200 opacity-65'
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-0.5">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          className={`w-3.5 h-3.5 ${
                            i < (item.rating || 5)
                              ? 'text-amber-500 fill-amber-400'
                              : 'text-gray-200'
                          }`}
                        />
                      ))}
                    </div>
                    <span
                      className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                        item.isActive
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-gray-100 text-gray-500 border border-gray-200'
                      }`}
                    >
                      {item.isActive ? '✓ লাইভে সক্রিয়' : 'লুকানো'}
                    </span>
                  </div>

                  {item.imageUrl && (
                    <img
                      src={item.imageUrl}
                      alt={item.customerName}
                      onClick={() => setPreviewImage({ url: item.imageUrl!, name: item.customerName })}
                      className="w-full h-40 object-cover rounded-xl border border-gray-100 bg-gray-50 cursor-pointer hover:opacity-95 transition-opacity"
                    />
                  )}

                  {item.text && (
                    <p className="text-xs text-gray-700 leading-relaxed whitespace-pre-wrap">
                      {item.text}
                    </p>
                  )}

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-xs font-extrabold text-gray-900">
                      — {item.customerName}
                    </span>
                    <span className="text-[10px] font-bold text-gray-400">
                      {item.imageUrl && item.text ? 'ছবি + টেক্সট' : item.imageUrl ? 'ছবি রিভিউ' : 'টেক্সট রিভিউ'}
                    </span>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-gray-100">
                  <button
                    type="button"
                    onClick={() => handleToggleActive(item.id)}
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors ${
                      item.isActive
                        ? 'bg-gray-100 hover:bg-gray-200 text-gray-700'
                        : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                    }`}
                  >
                    {item.isActive ? (
                      <>
                        <EyeOff className="w-3.5 h-3.5" />
                        <span>লুকান</span>
                      </>
                    ) : (
                      <>
                        <Eye className="w-3.5 h-3.5" />
                        <span>দেখান</span>
                      </>
                    )}
                  </button>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleEdit(item)}
                      className="p-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 cursor-pointer"
                      title="এডিট করুন"
                    >
                      <Edit className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(item)}
                      className="p-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 cursor-pointer"
                      title="মুছুন"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
