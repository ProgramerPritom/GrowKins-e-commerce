import React from 'react';

const SKELETON_PASTELS = [
  '#FDE79C',
  '#C7E5F8',
  '#C9F2DB',
  '#FBD3D9',
  '#E0D0F7',
  '#FCD8C1',
  '#C7E5F8',
  '#C9F2DB',
];

export const ToyGridSkeleton: React.FC<{ count?: number }> = ({ count = 8 }) => {
  return (
    <div
      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 sm:gap-6 w-full"
      role="status"
      aria-label="খেলনার তালিকা লোড হচ্ছে"
    >
      {Array.from({ length: count }).map((_, i) => {
        const bg = SKELETON_PASTELS[i % SKELETON_PASTELS.length];
        return (
          <div
            key={i}
            className="bg-white rounded-[22px] border-[3px] border-[#221B4D] shadow-[5px_5px_0_#221B4D] overflow-hidden flex flex-col justify-between"
          >
            {/* Pastel image zone skeleton */}
            <div
              className="relative aspect-[4/3.6] border-b-[3px] border-[#221B4D] toy-shimmer"
              style={{ backgroundColor: bg }}
            >
              <div className="absolute top-3 left-3 w-16 h-6 bg-[#FDCF3E]/80 rounded-full border-2 border-[#221B4D]/40" />
              <div className="absolute top-3 right-3 w-16 h-6 bg-[#221B4D]/60 rounded-full" />
              <div className="absolute bottom-3 left-3 w-24 h-7 bg-white/90 rounded-full border-2 border-[#221B4D]/30" />
            </div>

            {/* White details zone skeleton */}
            <div className="p-4 space-y-3">
              <div className="h-5 bg-[#221B4D]/12 rounded-lg w-3/4 toy-shimmer" />
              <div className="flex items-center gap-2">
                <div className="h-5 bg-[#221B4D]/10 rounded-full w-20 toy-shimmer" />
                <div className="h-5 bg-[#221B4D]/10 rounded-full w-16 toy-shimmer" />
              </div>
              <div className="pt-1 flex items-center justify-between gap-3">
                <div className="h-7 bg-[#E04F1F]/20 rounded-lg w-20 toy-shimmer" />
                <div className="h-9 bg-[#E04F1F]/35 rounded-full w-24 border-2 border-[#221B4D]/30 toy-shimmer" />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};
