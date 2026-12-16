import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, FileDown } from 'lucide-react';
import MonthlyReport from './MonthlyReport';
import { addMonths, monthLabel, monthOf } from '../lib/stats';
import { previousMonth } from '../lib/monthlyReport';
import { useStore } from '../store/store';
import { todayISO } from '../lib/dates';
import { Button, IconButton, Modal } from './ui';

/**
 * Aperçu du bilan mensuel et export PDF.
 * L'export utilise l'impression du navigateur (« Enregistrer au format PDF ») : aucune
 * bibliothèque, graphiques vectoriels nets ; le titre du document devient le nom du fichier.
 */
export default function ReportModal({ ym: initial, onClose }) {
  const current = monthOf(todayISO());
  const [ym, setYm] = useState(initial || current);
  const savedTitle = useRef(null);
  const { state, actions } = useStore();

  // Ouvrir le bilan du mois écoulé vaut lecture : le rappel de fin de mois s'arrête (sur tous les appareils).
  useEffect(() => {
    if (ym === previousMonth() && (state.settings.reportSeenMonth || '') < ym) actions.updateSettings({ reportSeenMonth: ym });
  }, [ym]); // eslint-disable-line react-hooks/exhaustive-deps

  // Remet la page dans son état normal après l'impression (ou à la fermeture de la fenêtre).
  useEffect(() => {
    const restore = () => {
      document.body.classList.remove('printing-report');
      if (savedTitle.current != null) document.title = savedTitle.current;
      savedTitle.current = null;
    };
    window.addEventListener('afterprint', restore);
    return () => {
      window.removeEventListener('afterprint', restore);
      restore();
    };
  }, []);

  const exportPdf = () => {
    if (savedTitle.current == null) savedTitle.current = document.title;
    // Le titre du document devient le nom de fichier proposé pour le PDF.
    document.title = `Jalons – Bilan ${monthLabel(ym)}`;
    document.body.classList.add('printing-report');
    requestAnimationFrame(() => requestAnimationFrame(() => window.print()));
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Bilan mensuel"
      width="max-w-4xl"
      footer={
        <>
          <span className="mr-auto hidden text-xs text-zinc-500 sm:block">Dans la fenêtre d'impression, choisissez « Enregistrer au format PDF ».</span>
          <Button onClick={onClose}>Fermer</Button>
          <Button variant="primary" onClick={exportPdf}>
            <FileDown className="h-4 w-4" /> Exporter en PDF
          </Button>
        </>
      }
    >
      <div className="mb-3 flex items-center justify-center gap-1">
        <IconButton title="Mois précédent" onClick={() => setYm((x) => addMonths(x, -1))}>
          <ChevronLeft />
        </IconButton>
        <span className="w-40 text-center text-sm font-semibold capitalize">{monthLabel(ym)}</span>
        <IconButton title="Mois suivant" disabled={ym >= current} onClick={() => setYm((x) => addMonths(x, 1))}>
          <ChevronRight />
        </IconButton>
      </div>
      {/* Aperçu : feuille blanche, quel que soit le thème */}
      <div className="max-h-[62vh] overflow-auto rounded-lg bg-zinc-200 p-3 dark:bg-zinc-800">
        <div className="mx-auto w-fit rounded bg-white p-6 shadow">
          <MonthlyReport ym={ym} />
        </div>
      </div>
      {/* Exemplaire destiné à l'impression : invisible à l'écran, seul visible sur la page imprimée. */}
      {createPortal(
        <div id="print-report">
          <MonthlyReport ym={ym} />
        </div>,
        document.body
      )}
    </Modal>
  );
}
