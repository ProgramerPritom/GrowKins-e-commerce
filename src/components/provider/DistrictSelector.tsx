import React, { useEffect, useRef, useState } from 'react';
import { BD_DISTRICTS, findMatchingDistrict } from '../../data/bdDistricts';

interface DistrictSelectorProps {
  value: string;
  onChange: (newDistrict: string) => void;
  required?: boolean;
  accentColor?: 'emerald' | 'orange';
}

const CUSTOM_OPTION_VALUE = '__custom__';

export const DistrictSelector: React.FC<DistrictSelectorProps> = ({
  value,
  onChange,
  required = false,
  accentColor = 'emerald'
}) => {
  const matchedDistrict = findMatchingDistrict(value);
  const [isCustomMode, setIsCustomMode] = useState<boolean>(() => {
    return Boolean(value.trim() && !matchedDistrict);
  });
  const customInputRef = useRef<HTMLInputElement | null>(null);

  // Sync custom mode when external value changes to an unknown district
  useEffect(() => {
    const trimmed = value.trim();
    if (trimmed && !findMatchingDistrict(trimmed)) {
      setIsCustomMode(true);
    }
  }, [value]);

  const focusClass =
    accentColor === 'orange'
      ? 'focus:border-[#E76F51]'
      : 'focus:border-emerald-500';

  const selectValue = isCustomMode
    ? CUSTOM_OPTION_VALUE
    : matchedDistrict || '';

  const handleSelectChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const selected = e.target.value;
    if (selected === CUSTOM_OPTION_VALUE) {
      setIsCustomMode(true);
      // Clear preset district so user can type cleanly without deleting previous value
      if (findMatchingDistrict(value)) {
        onChange('');
      }
      setTimeout(() => {
        customInputRef.current?.focus();
      }, 20);
    } else {
      setIsCustomMode(false);
      onChange(selected);
    }
  };

  return (
    <div className="space-y-2">
      <select
        value={selectValue}
        onChange={handleSelectChange}
        required={required && !isCustomMode}
        className={`w-full px-3 py-2.5 rounded-xl border border-gray-200 bg-white focus:outline-none ${focusClass} font-semibold text-xs cursor-pointer`}
      >
        {!selectValue && (
          <option value="" disabled>
            -- জেলা নির্বাচন করুন --
          </option>
        )}
        {BD_DISTRICTS.map((d) => (
          <option key={d} value={d}>
            {d === 'ঢাকা' ? 'ঢাকা (ঢাকার ভিতরে ৳৭০)' : d}
          </option>
        ))}
        <option value={CUSTOM_OPTION_VALUE}>
          ✏️ অন্যান্য / ম্যানুয়ালি জেলা লিখুন...
        </option>
      </select>

      {isCustomMode && (
        <input
          ref={customInputRef}
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          required={required}
          placeholder="জেলার নাম ম্যানুয়ালি লিখুন (যেমন: সাভার, ফেনী...)"
          className={`w-full px-3.5 py-2.5 rounded-xl border border-amber-300 bg-amber-50/40 focus:outline-none ${focusClass} text-xs font-semibold`}
        />
      )}
    </div>
  );
};
