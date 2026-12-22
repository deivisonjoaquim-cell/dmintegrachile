import React, { useState } from 'react';
import { CheckCircle2, MessageSquareQuote, Star } from 'lucide-react';
import { submitClientTestimonialPublic } from '../../services/firestoreService';
import { validateTestimonialDraft } from '../../utils/clientTestimonials';

interface ClientTestimonialOptInCardProps {
  defaultNome?: string;
  defaultCidadeOrigem?: string;
  defaultTipoVisto?: string;
}

export const ClientTestimonialOptInCard: React.FC<ClientTestimonialOptInCardProps> = ({
  defaultNome = '',
  defaultCidadeOrigem = '',
  defaultTipoVisto = '',
}) => {
  const [nome, setNome] = useState(defaultNome);
  const [cidadeOrigem, setCidadeOrigem] = useState(defaultCidadeOrigem);
  const [cidadeDestino, setCidadeDestino] = useState('Santiago');
  const [tipoVisto, setTipoVisto] = useState(defaultTipoVisto);
  const [avaliacao, setAvaliacao] = useState<number>(5);
  const [depoimento, setDepoimento] = useState('');
  const [autorizado, setAutorizado] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const check = validateTestimonialDraft({ nome, depoimento, autorizado, avaliacao });
    if (!check.ok) {
      if (check.reason === 'nome_curto') {
        setError('Informe seu nome ou iniciais (mínimo de 2 caracteres).');
      } else if (check.reason === 'depoimento_curto') {
        setError('Escreva um relato com pelo menos 10 caracteres.');
      } else {
        setError('Marque a caixa de autorização para enviar o depoimento para revisão.');
      }
      return;
    }

    setSubmitting(true);
    try {
      await submitClientTestimonialPublic({
        nome: nome.trim(),
        cidadeOrigem: cidadeOrigem.trim(),
        cidadeDestino: cidadeDestino.trim(),
        tipoVisto: tipoVisto.trim(),
        depoimento: depoimento.trim(),
        avaliacao,
        autorizado: true,
      });
      setSubmitted(true);
      setDepoimento('');
      setAutorizado(false);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Não foi possível enviar seu depoimento agora. Tente novamente em instantes.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <section
        aria-label="Depoimento enviado"
        className="rounded-xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/70 dark:bg-emerald-950/20 p-5 sm:p-6 space-y-2.5"
      >
        <div className="flex items-start gap-3">
          <CheckCircle2 className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Obrigado por compartilhar sua experiência
            </h3>
            <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              Seu relato foi recebido como pendente de revisão. Ele só será publicado no site após a confirmação da equipe D&amp;M Integra Chile.
            </p>
            <button
              type="button"
              onClick={() => setSubmitted(false)}
              className="pt-1 text-xs font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline underline-offset-4"
            >
              Enviar outro relato
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-labelledby="portal-testimonial-heading"
      className="rounded-xl border border-[#E5E7EB] dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] p-5 sm:p-6 space-y-4"
    >
      <div className="flex items-start gap-3">
        <MessageSquareQuote
          className="w-5 h-5 text-[#0F3D91] dark:text-[#60A5FA] shrink-0 mt-0.5"
          aria-hidden="true"
        />
        <div className="space-y-1">
          <h3 id="portal-testimonial-heading" className="text-sm sm:text-base font-bold text-[#0B1628] dark:text-white">
            Avaliar o atendimento (opcional)
          </h3>
          <p className="text-xs sm:text-sm text-[#4B5563] dark:text-slate-400 leading-relaxed">
            Se quiser relatar como foi seu processo migratório, seu depoimento vai para revisão interna e só aparece no site público se você autorizar abaixo e nossa equipe aprovar.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="space-y-1">
            <label htmlFor="dep-nome" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Nome ou iniciais *
            </label>
            <input
              id="dep-nome"
              type="text"
              value={nome}
              maxLength={140}
              onChange={(e) => setNome(e.target.value)}
              placeholder="Ex.: Mariana C."
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#111C30] text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#0F3D91] dark:focus:border-[#60A5FA]"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="dep-origem" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Cidade de origem
            </label>
            <input
              id="dep-origem"
              type="text"
              value={cidadeOrigem}
              maxLength={120}
              onChange={(e) => setCidadeOrigem(e.target.value)}
              placeholder="Ex.: Curitiba - PR"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#111C30] text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#0F3D91] dark:focus:border-[#60A5FA]"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="dep-destino" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Cidade no Chile
            </label>
            <input
              id="dep-destino"
              type="text"
              value={cidadeDestino}
              maxLength={120}
              onChange={(e) => setCidadeDestino(e.target.value)}
              placeholder="Ex.: Santiago"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#111C30] text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#0F3D91] dark:focus:border-[#60A5FA]"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="dep-visto" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Tipo de visto
            </label>
            <input
              id="dep-visto"
              type="text"
              value={tipoVisto}
              maxLength={120}
              onChange={(e) => setTipoVisto(e.target.value)}
              placeholder="Ex.: Mercosul"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#111C30] text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#0F3D91] dark:focus:border-[#60A5FA]"
            />
          </div>
        </div>

        <fieldset className="space-y-1.5">
          <legend className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            Avaliação do acompanhamento
          </legend>
          <div className="inline-flex items-center gap-1" role="radiogroup" aria-label="Nota de 1 a 5">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                role="radio"
                aria-checked={avaliacao === star}
                aria-label={`${star} estrela${star > 1 ? 's' : ''}`}
                onClick={() => setAvaliacao(star)}
                className="p-1 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F3D91]"
              >
                <Star
                  className={`w-5 h-5 transition-colors ${
                    star <= avaliacao
                      ? 'fill-amber-400 text-amber-400'
                      : 'text-slate-300 dark:text-slate-600'
                  }`}
                />
              </button>
            ))}
            <span className="ml-2 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {avaliacao}/5
            </span>
          </div>
        </fieldset>

        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="dep-texto" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Seu relato *
            </label>
            <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {depoimento.length}/1200
            </span>
          </div>
          <textarea
            id="dep-texto"
            rows={3}
            maxLength={1200}
            value={depoimento}
            onChange={(e) => setDepoimento(e.target.value)}
            placeholder="Conte como foi o suporte na organização dos documentos, protocolo SERMIG ou emissão do RUT..."
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#111C30] text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#0F3D91] dark:focus:border-[#60A5FA]"
          />
        </div>

        <label className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={autorizado}
            onChange={(e) => setAutorizado(e.target.checked)}
            className="mt-0.5 rounded border-slate-300 dark:border-[#2C3F5E]"
          />
          <span className="leading-relaxed">
            Autorizo voluntariamente a D&amp;M Integra Chile a publicar este relato (com o nome/iniciais acima) no site após revisão interna. Posso solicitar a remoção quando quiser.
          </span>
        </label>

        {error && (
          <p role="alert" className="text-xs font-medium text-[#C82333] dark:text-red-400">
            {error}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            Não exibimos depoimentos automaticamente sem aprovação da equipe.
          </span>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center justify-center px-4 py-2 rounded-lg bg-[#0F3D91] hover:bg-[#0B2E6F] disabled:opacity-60 text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            {submitting ? 'Enviando...' : 'Enviar para revisão'}
          </button>
        </div>
      </form>
    </section>
  );
};
