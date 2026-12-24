import React from 'react';
import { Star } from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';
import { getPortalTabsCopy } from '../../utils/portalTabsI18n';

export interface PortalNpsCardProps {
  npsNota: number;
  npsComent: string;
  onChangeNota: (nota: number) => void;
  onChangeComent: (coment: string) => void;
  onSubmit: () => void;
}

export const PortalNpsCard: React.FC<PortalNpsCardProps> = ({
  npsNota,
  npsComent,
  onChangeNota,
  onChangeComent,
  onSubmit,
}) => {
  const { locale } = useLanguage();
  const t = getPortalTabsCopy(locale).nps;

  return (
    <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-6 space-y-3.5">
      <div>
        <p className="text-xs font-semibold text-[#8C6D14] dark:text-[#C9A86A]">{t.kicker}</p>
        <h2 className="text-base font-bold text-[#070E1C] dark:text-white mt-0.5">
          {t.question}
        </h2>
      </div>
      <div className="flex items-center gap-2">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => onChangeNota(n)}
            className={`px-3.5 py-2 rounded-lg border text-xs font-bold font-mono inline-flex items-center gap-1 transition-colors ${
              npsNota === n
                ? 'bg-[#070E1C] dark:bg-[#0F3D91] text-white border-[#070E1C] dark:border-[#3B82F6]'
                : 'bg-[#F7F8FA] dark:bg-[#0B1220] text-[#070E1C] dark:text-slate-200 border-[#E5E7EB] dark:border-[#1E293B] hover:border-[#0F3D91]'
            }`}
          >
            <Star className={`w-3.5 h-3.5 ${npsNota === n ? 'text-[#C9A86A]' : 'text-[#9A7B3E] dark:text-[#C9A86A]'}`} />
            {n}
          </button>
        ))}
      </div>
      <textarea
        rows={2}
        value={npsComent}
        onChange={(e) => onChangeComent(e.target.value)}
        placeholder={t.commentPlaceholder}
        className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0B1220] text-sm text-[#070E1C] dark:text-white focus:bg-white dark:focus:bg-[#111B2E] focus:border-[#0F3D91] dark:focus:border-[#60A5FA] focus:outline-none"
      />
      <button
        type="button"
        onClick={onSubmit}
        className="px-4 py-2 rounded-lg bg-[#070E1C] dark:bg-[#0F3D91] text-xs font-semibold text-white hover:opacity-95"
      >
        {t.submitBtn}
      </button>
    </div>
  );
};
