// Plusieurs créneaux pour une même tâche ou un même événement : liste des créneaux supplémentaires,
// « Plusieurs jours de la semaine… » (créneaux en un geste) et choix « ce créneau / toute la série ».
import { useState } from 'react';
import { CalendarPlus, CalendarRange, Layers, X } from 'lucide-react';
import { addDays, fmtDate, fmtMinutes, minToTime, parseISO, slotLabel, timeToMin } from '../lib/dates';
import { uid } from '../store/store';
import { Button, cx, inputCls } from './ui';

/** Durée d'un créneau : début → fin, sinon la durée du créneau 1. */
export function slotMinutes(x, fallback = 0) {
  if (!x.startTime || !x.endTime) return Number(fallback) || 0;
  let d = timeToMin(x.endTime) - timeToMin(x.startTime);
  if (d <= 0) d += 1440;
  return d;
}

const WD = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];

/**
 * base : créneau 1 { date, startTime, minutes } ; extra / setExtra : [{ key, date, startTime, endTime }] ;
 * taken : dates déjà occupées par la série (sans doublon) ; editing : libellés en modification ;
 * what : « La tâche sera créée » / « L’événement sera créé ».
 */
export function SlotList({ base, extra, setExtra, taken = [], editing = false, what = 'La tâche sera créée' }) {
  const [multi, setMulti] = useState(false);
  const [wdays, setWdays] = useState(null); // null : jour du créneau 1 à l'ouverture du choix
  const [weeks, setWeeks] = useState(4);
  const end = base.startTime ? minToTime((timeToMin(base.startTime) + (Number(base.minutes) || 0)) % 1440) : '';
  const setSlot = (key, k) => (e) => setExtra((l) => l.map((x) => (x.key === key ? { ...x, [k]: e.target.value } : x)));
  const remove = (key) => setExtra((l) => l.filter((y) => y.key !== key));
  const addSlot = () =>
    setExtra((l) => {
      const last = l[l.length - 1] || { date: base.date, startTime: base.startTime, endTime: end };
      return [...l, { key: uid(), date: last.date ? addDays(last.date, 1) : base.date, startTime: last.startTime || '', endTime: last.endTime || '' }];
    });
  const genDates = () => {
    if (!base.date) return [];
    const used = new Set([base.date, ...extra.map((x) => x.date), ...taken]);
    const out = [];
    for (let k = 0; k < (Number(weeks) || 1) * 7; k++) {
      const d = addDays(base.date, k);
      if ((wdays || []).includes(parseISO(d).getDay()) && !used.has(d)) out.push(d);
    }
    return out;
  };
  const generate = () => {
    const ds = genDates();
    setExtra((l) => [...l, ...ds.map((d) => ({ key: uid(), date: d, startTime: base.startTime || '', endTime: end }))].sort((a, b) => a.date.localeCompare(b.date)));
    setMulti(false);
  };
  const n = genDates().length;
  return (
    <>
      {extra.map((x, i) => (
        <div key={x.key} className="col-span-full grid grid-cols-2 gap-2 border-t border-dashed border-zinc-200 pt-3 sm:grid-cols-[1fr_7rem_7rem_auto] dark:border-zinc-700">
          <p className="col-span-2 -mb-1 flex items-center justify-between text-xs font-medium text-zinc-600 sm:hidden dark:text-zinc-300">
            Créneau {i + 2}
            <button type="button" aria-label={`Retirer le créneau ${i + 2}`} onClick={() => remove(x.key)} className="rounded-md p-1.5 text-zinc-400 hover:text-red-600">
              <X className="h-4 w-4" />
            </button>
          </p>
          <input type="date" aria-label={`Date du créneau ${i + 2}`} className={cx(inputCls, 'col-span-2 sm:col-span-1')} value={x.date || ''} onChange={setSlot(x.key, 'date')} />
          <input type="time" aria-label={`Début du créneau ${i + 2}`} className={inputCls} value={x.startTime} onChange={setSlot(x.key, 'startTime')} />
          <input type="time" aria-label={`Fin du créneau ${i + 2}`} className={inputCls} value={x.endTime} disabled={!x.startTime} onChange={setSlot(x.key, 'endTime')} />
          <button type="button" aria-label={`Retirer le créneau ${i + 2}`} onClick={() => remove(x.key)} className="hidden rounded-md px-1.5 text-zinc-400 hover:text-red-600 sm:block">
            <X className="h-4 w-4" />
          </button>
          <span className="col-span-2 text-[11px] text-zinc-400 sm:col-span-4">
            {x.date ? fmtDate(x.date, { weekday: 'long', day: 'numeric', month: 'long' }) : 'Date à choisir'}
            {x.startTime ? ` · ${slotLabel(x.startTime, slotMinutes(x, base.minutes))}` : ` · ${fmtMinutes(slotMinutes(x, base.minutes))}`}
          </span>
        </div>
      ))}
      {multi && base.date && (
        <div className="col-span-full space-y-2.5 rounded-lg bg-zinc-50 p-3 dark:bg-zinc-800/60">
          <p className="text-xs font-medium text-zinc-600 dark:text-zinc-300">
            Mêmes heures {base.startTime ? `(${slotLabel(base.startTime, base.minutes)})` : `(${fmtMinutes(Number(base.minutes) || 0)})`}, les jours :
          </p>
          <div role="group" aria-label="Jours de la semaine" className="grid grid-cols-7 gap-1">
            {[1, 2, 3, 4, 5, 6, 0].map((w) => {
              const on = (wdays || []).includes(w);
              return (
                <button
                  key={w}
                  type="button"
                  aria-pressed={on}
                  aria-label={WD[w]}
                  onClick={() => setWdays((l) => (on ? (l || []).filter((y) => y !== w) : [...(l || []), w]))}
                  className={cx('rounded-lg py-2 text-xs font-semibold transition', on ? 'bg-indigo-600 text-white' : 'bg-white text-zinc-600 ring-1 ring-zinc-200 dark:bg-zinc-900 dark:text-zinc-300 dark:ring-zinc-700')}
                >
                  {'DLMMJVS'[w]}
                </button>
              );
            })}
          </div>
          <label className="flex items-center gap-2 text-xs text-zinc-600 dark:text-zinc-300">
            Pendant
            <input type="number" min="1" max="52" aria-label="Nombre de semaines" className={cx(inputCls, '!w-20')} value={weeks} onChange={(e) => setWeeks(e.target.value)} />
            semaine{Number(weeks) > 1 ? 's' : ''} à partir du {fmtDate(base.date, { day: 'numeric', month: 'short' })}
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" size="sm" variant="primary" disabled={!n} onClick={generate}>
              Ajouter {n} créneau{n > 1 ? 'x' : ''}
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setMulti(false)}>
              Fermer
            </Button>
          </div>
        </div>
      )}
      <div className="col-span-full flex flex-wrap gap-2">
        {!multi && (
          <Button
            type="button"
            size="sm"
            onClick={() => {
              setWdays((l) => l || [parseISO(base.date).getDay()]);
              setMulti(true);
            }}
            disabled={!base.date}
            className="max-sm:w-full max-sm:justify-center"
          >
            <CalendarRange className="h-3.5 w-3.5" /> Plusieurs jours de la semaine…
          </Button>
        )}
        <Button type="button" size="sm" onClick={addSlot} disabled={!base.date} className="max-sm:w-full max-sm:justify-center">
          <CalendarPlus className="h-3.5 w-3.5" /> {editing ? 'Programmer aussi sur une autre date' : 'Ajouter une autre date / un autre créneau'}
        </Button>
        {!base.date && <p className="w-full text-[11px] text-zinc-400">Choisissez d’abord une date pour ajouter d’autres créneaux.</p>}
        {extra.length > 0 && (
          <p className="w-full text-[11px] text-zinc-500">
            {editing
              ? `${extra.length} nouveau${extra.length > 1 ? 'x' : ''} créneau${extra.length > 1 ? 'x' : ''} sera ajouté${extra.length > 1 ? 's' : ''}`
              : `${what} ${extra.length + 1} fois, une par créneau`}{' '}
            : chaque créneau se modifie et se supprime seul, ou toute la série à la fois.
          </p>
        )}
      </div>
    </>
  );
}

/** Bandeau « Créneau 2 sur 3 » avec le choix « ce créneau seulement / toute la série ». */
export function SeriesScope({ index, total, when, scope, setScope, one = 'Ce créneau seulement', allText, oneText = 'Les modifications et la suppression ne concernent que ce créneau.' }) {
  return (
    <div className="space-y-2 rounded-lg bg-indigo-50 px-3 py-2.5 text-xs text-indigo-800 dark:bg-indigo-500/10 dark:text-indigo-200">
      <p className="flex items-start gap-2">
        <Layers className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        <span>
          Créneau {index + 1} sur {total}
          {when ? ` (${when})` : ''}.
        </span>
      </p>
      <div role="radiogroup" aria-label="Appliquer à" className="grid grid-cols-2 gap-1 rounded-lg bg-white/70 p-1 dark:bg-zinc-900/60">
        {[
          ['one', one],
          ['all', `Toute la série (${total})`],
        ].map(([k, l]) => (
          <button
            key={k}
            type="button"
            role="radio"
            aria-checked={scope === k}
            onClick={() => setScope(k)}
            className={cx('rounded-md px-2 py-2 text-xs font-semibold transition sm:py-1.5', scope === k ? 'bg-indigo-600 text-white shadow-sm' : 'text-indigo-700 hover:bg-indigo-100 dark:text-indigo-300 dark:hover:bg-indigo-500/20')}
          >
            {l}
          </button>
        ))}
      </div>
      <p className="text-[11px] text-indigo-700/80 dark:text-indigo-300/80">{scope === 'all' ? allText : oneText}</p>
    </div>
  );
}
