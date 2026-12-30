import { apiClient } from '../../lib/api/client';

export interface ToyTestimonial {
  id: string;
  customerName: string;
  text?: string;
  imageUrl?: string;
  rating: number;
  isActive: boolean;
  createdAt: string;
  updatedAt?: string;
}

export const TESTIMONIALS_ENDPOINT = '/settings/testimonials';
export const TESTIMONIALS_STORAGE_KEY = 'gk_toy_world_testimonials';

export function readCachedTestimonials(): ToyTestimonial[] {
  try {
    const saved = localStorage.getItem(TESTIMONIALS_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore corrupt local cache
  }
  return [];
}

export function writeCachedTestimonials(items: ToyTestimonial[]): void {
  try {
    localStorage.setItem(TESTIMONIALS_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // ignore storage quota errors
  }
}

export async function fetchTestimonialsFromSheets(): Promise<ToyTestimonial[]> {
  try {
    const res = await apiClient.get<{ success?: boolean; data?: { items?: ToyTestimonial[] } }>(
      TESTIMONIALS_ENDPOINT
    );
    const items = res?.data?.items;
    if (Array.isArray(items)) {
      writeCachedTestimonials(items);
      return items;
    }
    return readCachedTestimonials();
  } catch (err) {
    console.warn('Could not fetch testimonials from Google Sheets, using local cache:', err);
    return readCachedTestimonials();
  }
}

export async function saveTestimonialsToSheets(items: ToyTestimonial[]): Promise<boolean> {
  writeCachedTestimonials(items);
  try {
    await apiClient.patch(TESTIMONIALS_ENDPOINT, { items });
    return true;
  } catch (err) {
    console.warn('Failed to persist testimonials to Google Sheets:', err);
    return false;
  }
}
