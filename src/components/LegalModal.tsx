import { useEffect, useState } from 'react';
import { FileText, Shield, X } from 'lucide-react';

interface LegalModalProps {
  open: boolean;
  initialSection?: 'terms' | 'privacy';
  onClose: () => void;
}

export function LegalModal({
  open,
  initialSection = 'terms',
  onClose,
}: LegalModalProps) {
  const [section, setSection] = useState<'terms' | 'privacy'>(initialSection);

  useEffect(() => {
    setSection(initialSection);
  }, [initialSection, open]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose, open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-modal-title"
    >
      <div
        className="w-full max-w-2xl max-h-[88vh] flex flex-col bg-[#14161B] border border-white/15 rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-5 sm:p-6 border-b border-white/10 flex items-start justify-between gap-4 shrink-0">
          <div className="space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-widest text-[#D4AF37]">
              El Pina d&apos;Or FC · Informação Legal
            </p>
            <h2
              id="legal-modal-title"
              className="font-display text-2xl font-bold text-[#F4F2EC]"
            >
              Termos de Utilização &amp; Privacidade
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar termos de utilização e privacidade"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg border border-white/10 text-[#A3A6AE] hover:text-[#F4F2EC] hover:border-white/25 transition-colors shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="px-5 sm:px-6 pt-4 flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setSection('terms')}
            className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-1.5 ${
              section === 'terms'
                ? 'bg-[#D4AF37] text-[#0B0C0E]'
                : 'bg-[#0B0C0E] text-[#A3A6AE] border border-white/10 hover:text-[#F4F2EC]'
            }`}
          >
            <FileText className="w-3.5 h-3.5" aria-hidden="true" />
            Termos de Utilização
          </button>
          <button
            type="button"
            onClick={() => setSection('privacy')}
            className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-1.5 ${
              section === 'privacy'
                ? 'bg-[#D4AF37] text-[#0B0C0E]'
                : 'bg-[#0B0C0E] text-[#A3A6AE] border border-white/10 hover:text-[#F4F2EC]'
            }`}
          >
            <Shield className="w-3.5 h-3.5" aria-hidden="true" />
            Política de Privacidade (RGPD)
          </button>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto space-y-4 text-xs sm:text-sm text-[#A3A6AE] leading-relaxed">
          {section === 'terms' ? (
            <>
              <div className="space-y-1.5">
                <h3 className="font-display text-base font-bold text-[#F4F2EC]">
                  1. Objeto da Aplicação
                </h3>
                <p>
                  A aplicação oficial do <strong className="text-[#F4F2EC]">El Pina d&apos;Or FC</strong> destina-se aos adeptos, atletas e equipa técnica para consultar resultados, classificações, estatísticas do plantel, melhores momentos em vídeo, cânticos do clube, galeria fotográfica e reservas de merchandising.
                </p>
              </div>

              <div className="space-y-1.5">
                <h3 className="font-display text-base font-bold text-[#F4F2EC]">
                  2. Utilização Responsável e Votação
                </h3>
                <p>
                  Os adeptos comprometem-se a utilizar a votação de <strong className="text-[#F4F2EC]">Homem do Jogo (MVP)</strong> e os pedidos de reserva de forma honesta. O clube reserva-se o direito de anular reservas com dados inválidos ou duplicados.
                </p>
              </div>

              <div className="space-y-1.5">
                <h3 className="font-display text-base font-bold text-[#F4F2EC]">
                  3. Reservas na Loja do Clube
                </h3>
                <p>
                  Os pedidos efetuados na Loja do Clube constituem reservas para levantamento presencial e pagamento em mão nos dias de jogo em Ermesinde, Porto ou Trofa, sem processamento automático de pagamentos online.
                </p>
              </div>

              <div className="space-y-1.5">
                <h3 className="font-display text-base font-bold text-[#F4F2EC]">
                  4. Contas de Administração
                </h3>
                <p>
                  O acesso ao Backoffice é exclusivo à direção e equipa técnica autorizada do clube, que assume a responsabilidade pela atualização correta de resultados, fichas de plantel e vídeos dos encontros.
                </p>
              </div>

              <div className="space-y-1.5">
                <h3 className="font-display text-base font-bold text-[#F4F2EC]">
                  5. Propriedade e Conteúdos
                </h3>
                <p>
                  O emblema, fotografias de jogo e cânticos pertencem ao El Pina d&apos;Or FC. Os vídeos de lances são disponibilizados através de ligações e transmissões oficiais da plataforma SPORT.VIDEO.
                </p>
              </div>
            </>
          ) : (
            <>
              <div className="space-y-1.5">
                <h3 className="font-display text-base font-bold text-[#F4F2EC]">
                  1. Dados Pessoais Recolhidos
                </h3>
                <p>
                  A aplicação apenas recolhe os dados estritamente necessários ao funcionamento das suas funcionalidades: nome, endereço de email (quando inicias sessão) e número de telemóvel quando submetes uma reserva na Loja do Clube.
                </p>
              </div>

              <div className="space-y-1.5">
                <h3 className="font-display text-base font-bold text-[#F4F2EC]">
                  2. Finalidade do Tratamento
                </h3>
                <p>
                  Os dados das reservas destinam-se exclusivamente a confirmar e entregar os artigos reservados no campo. O voto no Homem do Jogo e os aplausos na galeria não expõem informações pessoais publicamente.
                </p>
              </div>

              <div className="space-y-1.5">
                <h3 className="font-display text-base font-bold text-[#F4F2EC]">
                  3. Armazenamento e Partilha
                </h3>
                <p>
                  Os dados do clube são armazenados de forma segura através dos serviços Firebase/Google Cloud e armazenamento local do navegador. O El Pina d&apos;Or FC não vende nem cede dados pessoais a terceiros para fins comerciais.
                </p>
              </div>

              <div className="space-y-1.5">
                <h3 className="font-display text-base font-bold text-[#F4F2EC]">
                  4. Direitos do Utilizador (RGPD)
                </h3>
                <p>
                  Podes solicitar a consulta, correção ou eliminação dos teus dados de reserva ou conta junto da direção do El Pina d&apos;Or FC a qualquer momento.
                </p>
              </div>
            </>
          )}
        </div>

        <div className="p-4 sm:p-5 border-t border-white/10 bg-[#0B0C0E] flex items-center justify-between gap-3 shrink-0">
          <span className="text-[11px] text-[#A3A6AE]">
            Última atualização: Novembro de 2026
          </span>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-4 py-2 rounded-lg bg-[#D4AF37] text-[#0B0C0E] hover:bg-[#E5C158] text-xs font-semibold transition-colors"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
}
