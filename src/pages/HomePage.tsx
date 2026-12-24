import React, { Suspense, useState } from 'react';
import { HomeSectionsView } from '../components/HomeSectionsView';
import { useSeoMetadata } from '../components/ui/DesignSystem';
import { lazyWithRetry } from '../utils/dynamicImportRecovery';

const CalendlyModal = lazyWithRetry(() =>
  import('../components/CalendlyModal').then((m) => ({ default: m.CalendlyModal })),
);
const LegalBaseModal = lazyWithRetry(() =>
  import('../components/LegalBaseModal').then((m) => ({ default: m.LegalBaseModal })),
);
import { useApp } from '../contexts/AppContext';
import { useLanguage } from '../contexts/LanguageContext';

interface HomePageProps {
  onNavigate: (path: string) => void;
}

export const HomePage: React.FC<HomePageProps> = ({ onNavigate }) => {
  const { empresa, siteContent, partnersPublic, legalSources } = useApp();
  const { isPtBR, t } = useLanguage();
  const [lawModalOpen, setLawModalOpen] = useState(false);
  const [calendlyOpen, setCalendlyOpen] = useState(false);

  const heroSec = siteContent.find((s) => s.secao === 'hero');

  useSeoMetadata({
    title: !isPtBR
      ? t.seo.homeTitle(empresa.nome_empresa)
      : heroSec?.seoTitulo || empresa.seoTituloPadrao || empresa.nome_empresa,
    description: !isPtBR
      ? t.seo.homeDescription
      : heroSec?.seoDescricao || empresa.seoDescricaoPadrao || t.seo.homeDescription,
    orgName: empresa.nome_empresa,
    email: empresa.email,
    whatsapp: empresa.whatsapp,
  });

  return (
    <>
      <HomeSectionsView
        empresa={empresa}
        siteContent={siteContent}
        partnersPublic={partnersPublic}
        onNavigate={onNavigate}
        onOpenLawModal={() => setLawModalOpen(true)}
        onOpenCalendly={() => setCalendlyOpen(true)}
      />

      {calendlyOpen && (
        <Suspense fallback={null}>
          <CalendlyModal open={calendlyOpen} onClose={() => setCalendlyOpen(false)} />
        </Suspense>
      )}

      {lawModalOpen && (
        <Suspense fallback={null}>
          <LegalBaseModal
            open={lawModalOpen}
            onClose={() => setLawModalOpen(false)}
            title={t.seo.legalModalTitle}
            sources={legalSources}
            clientFriendlyOnly
          />
        </Suspense>
      )}
    </>
  );
};
