import { useState } from 'react';
import { CalendarPlus, CalendarRange, Layers, Trash2, X } from 'lucide-react';
import { useStore } from '../store/store';
import { RECURRENCE, TASK_STATUS } from '../lib/constants';
import { addDays, fmtDate, fmtMinutes, minToTime, parseISO, slotLabel, timeToMin } from '../lib/dates';
import { uid } from '../store/store';
import { frequencyLabel, timeLabel } from '../lib/habits';
import { ANCHORS, anchorError, anchorOf, anchorPeriod, nextAnchorSlot, overloadWarning, windowLabel } from '../lib/taskAnchor';
import { Button, DurationInput, Field, Modal, cx, inputCls } from './ui';

export default function TaskFormModal({ task, defaults = {}, onClose }) {
  const { state, idx, actions } = useStore();
  const editing = Boolean(task);
  const [form, setForm] = useState(
    task ? { ...task, anchor: anchorOf(task), commitmentId: task.commitmentId || '' } : {
      title: '', notes: '', goalId: defaults.goalId || '', milestoneId: defaults.milestoneId || null, habitId: defaults.habitId || '',
      anchor: defaults.anchor ?? (defaults.habitId ? 'habit' : ''), commitmentId: defaults.commitmentId || '',
      date: defaults.date || null, startTime: defaults.startTime || null, estimatedMinutes: defaults.estimatedMinutes || 60, status: 'planned', recurrence: 'none', until: null,
    }
  );
  const [error, setError] = useState('');
  // Autres créneaux : la même tâche est créée une fois par créneau (tâches distinctes, reliées par seriesId).
  const [extra, setExtra] = useState([]);
  const series = task?.seriesId ? state.tasks.filter((t) => t.seriesId === task.seriesId).sort((a, b) => `${a.date}${a.startTime || ''}`.localeCompare(`${b.date}${b.startTime || ''}`)) : [];
  const slotMinutes = (x) => {
    if (!x.startTime || !x.endTime) return Number(form.estimatedMinutes) || 0;
    let d = timeToMin(x.endTime) - timeToMin(x.startTime);
    if (d <= 0) d += 1440;
    return d;
  };
  const addSlot = () =>
    setExtra((l) => {
      const last = l[l.length - 1] || { date: form.date, startTime: form.startTime, endTime: form.startTime ? minToTime((timeToMin(form.startTime) + (Number(form.estimatedMinutes) || 0)) % 1440) : '' };
      return [...l, { key: uid(), date: last.date ? addDays(last.date, 1) : form.date, startTime: last.startTime || '', endTime: last.endTime || '' }];
    });
  // Créneaux en un geste : jours de la semaine × nombre de semaines, aux heures du créneau 1.
  const [multi, setMulti] = useState(false);
  const [wdays, setWdays] = useState(null); // null : jour du créneau 1 à l'ouverture du choix
  const [weeks, setWeeks] = useState(4);
  const genDates = () => {
    if (!form.date) return [];
    const taken = new Set([form.date, ...extra.map((x) => x.date), ...series.filter((t) => t.startTime === form.startTime).map((t) => t.date)]);
    const out = [];
    for (let k = 0; k < (Number(weeks) || 1) * 7; k++) {
      const d = addDays(form.date, k);
      if ((wdays || []).includes(parseISO(d).getDay()) && !taken.has(d)) out.push(d);
    }
    return out;
  };
  const generate = () => {
    const end = form.startTime ? minToTime((timeToMin(form.startTime) + (Number(form.estimatedMinutes) || 0)) % 1440) : '';
    const ds = genDates();
    setExtra((l) => [...l, ...ds.map((d) => ({ key: uid(), date: d, startTime: form.startTime || '', endTime: end }))].sort((a, b) => a.date.localeCompare(b.date)));
    setMulti(false);
  };
  // Tâche sur plusieurs créneaux : la modification et la suppression portent sur ce créneau ou sur toute la série.
  const [scope, setScope] = useState('one');
  const all = editing && scope === 'all' && series.length > 1;
  const setSlot = (key, k) => (e) => setExtra((l) => l.map((x) => (x.key === key ? { ...x, [k]: e.target.value } : x)));
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e?.target ? e.target.value : e }));
  const milestones = idx.milestonesByGoal[form.goalId] || [];
  const goal = form.goalId ? idx.goalById[form.goalId] : null;
  const goals = state.goals.filter((g) => idx.goalStats[g.id]?.health !== 'done' || g.id === form.goalId);
  const habits = (state.habits || []).filter((h) => !h.archived || h.id === form.habitId);
  const commitments = state.commitments || [];
  const anchorKinds = Object.keys(ANCHORS).filter((k) => !k || (k === 'habit' ? habits.length : k === 'commitment' ? commitments.length : true));
  const period = anchorPeriod(state, form);
  const win = period?.window || null;
  const anchorMsg = anchorError(state, form);
  const overMsg = anchorMsg ? '' : overloadWarning(state, form, task?.id);
  // Place la tâche au début du créneau du prochain jour où l'élément a lieu (durée réduite si besoin).
  const slot = form.anchor && form.anchor !== 'goal' ? nextAnchorSlot(state, form) : null;
  const putInSlot = () => {
    if (!slot?.window) return;
    const len = slot.window.b - slot.window.a;
    setForm((f) => ({ ...f, date: slot.date, startTime: minToTime(slot.window.a), estimatedMinutes: Math.min(Number(f.estimatedMinutes) || len, len) }));
  };
  const endTime = form.startTime ? minToTime((timeToMin(form.startTime) + (Number(form.estimatedMinutes) || 0)) % 1440) : '';
  const setEnd = (v) => {
    if (!v || !form.startTime) return;
    let d = timeToMin(v) - timeToMin(form.startTime);
    if (d <= 0) d += 1440;
    setForm((f) => ({ ...f, estimatedMinutes: d }));
  };
  // Bornes des champs heure (créneau du même jour uniquement).
  const tMin = win && win.b <= 1440 ? minToTime(win.a) : undefined;
  const tMax = win && win.b <= 1440 ? minToTime(win.b % 1440 || 1439) : undefined;

  const submit = (e) => {
    e.preventDefault();
    if (!form.title.trim()) return setError('Le titre est obligatoire.');
    if (form.recurrence !== 'none' && !form.date) return setError('Une tâche récurrente doit avoir une date de départ.');
    if (form.recurrence !== 'none' && form.until && form.until < form.date) return setError('La fin de la récurrence précède la date de départ.');
    if (anchorMsg) return setError(anchorMsg);
    if (extra.length && !form.date) return setError('Choisissez d’abord la date du premier créneau.');
    for (const [i, x] of extra.entries()) {
      if (!x.date) return setError(`Créneau ${i + 2} : la date est obligatoire.`);
      const m = anchorError(state, { ...form, date: x.date, startTime: x.startTime || null, estimatedMinutes: slotMinutes(x) });
      if (m) return setError(`Créneau ${i + 2} (${fmtDate(x.date)}) : ${m}`);
    }
    const data = {
      title: form.title.trim(), notes: form.notes, goalId: form.goalId || null, milestoneId: (form.goalId && form.milestoneId) || null, 
      anchor: form.anchor || null, habitId: (form.anchor === 'habit' && form.habitId) || null, commitmentId: (form.anchor === 'commitment' && form.commitmentId) || null,
      until: form.recurrence !== 'none' ? form.until || null : null,
      date: form.date || null, startTime: form.date && form.startTime ? form.startTime : null,
      estimatedMinutes: Number(form.estimatedMinutes) || 0, recurrence: form.recurrence,
    };
    // Toute la série : mêmes titre, objectif, étape, « à faire pendant », notes ; horaire et durée s'ils ont changé.
    // Chaque créneau garde sa date (et son état).
    let siblings = [];
    if (all) {
      const timeChanged = (form.startTime || null) !== (task.startTime || null) || Number(form.estimatedMinutes) !== Number(task.estimatedMinutes);
      const common = { title: data.title, notes: data.notes, goalId: data.goalId, milestoneId: data.milestoneId, anchor: data.anchor, habitId: data.habitId, commitmentId: data.commitmentId };
      siblings = series
        .filter((t) => t.id !== task.id)
        .map((t) => ({ t, patch: { ...common, ...(timeChanged ? { startTime: t.date ? data.startTime : null, estimatedMinutes: data.estimatedMinutes } : {}) } }));
      for (const { t, patch } of siblings) {
        const m = anchorError(state, { ...t, ...patch, anchor: form.anchor, commitmentId: patch.commitmentId || '', habitId: patch.habitId || '' });
        if (m) return setError(`Créneau du ${fmtDate(t.date)} : ${m}`);
      }
    }
    for (const { t, patch } of siblings) actions.updateTask(t.id, patch);
    const seriesId = extra.length ? task?.seriesId || uid() : task?.seriesId || null;
    if (seriesId) data.seriesId = seriesId;
    for (const x of extra) {
      actions.addTask({ ...data, date: x.date, startTime: x.startTime || null, estimatedMinutes: slotMinutes(x), status: 'planned' });
    }
    if (editing) {
      actions.updateTask(task.id, data);
      if (form.status !== task.status) actions.setTaskStatus(task.id, form.status);
    } else {
      const id = actions.addTask({ ...data, status: form.status === 'done' ? 'planned' : form.status });
      if (form.status === 'done') actions.setTaskStatus(id, 'done');
    }
    onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={editing ? 'Modifier la tâche' : 'Nouvelle tâche'}
      footer={
        <>
          {editing && (
            <Button
              variant="ghost"
              className="mr-auto !px-2.5 !text-red-600 hover:!bg-red-50 dark:!text-red-400 dark:hover:!bg-red-500/10"
              onClick={() => {
                if (all) {
                  const spentAll = series.reduce((s2, t) => s2 + (idx.actualByTask?.[t.id] || 0), 0);
                  if (!window.confirm(`Supprimer les ${series.length} créneaux de « ${task.title} » ?${spentAll ? `\nLe temps déjà saisi (${fmtMinutes(spentAll)}) sera aussi supprimé.` : ''}`)) return;
                  series.forEach((t) => actions.deleteTask(t.id));
                  onClose();
                  return;
                }
                const spent = idx.actualByTask?.[task.id] || 0;
                const others = series.length - 1;
                const what = others > 0 ? `ce créneau de « ${task.title} »${task.date ? ` (${fmtDate(task.date)}${task.startTime ? ` à ${task.startTime}` : ''})` : ''}` : `la tâche « ${task.title} »`;
                const keep = others > 0 ? `\nLes ${others} autre${others > 1 ? 's' : ''} créneau${others > 1 ? 'x' : ''} de cette tâche ne change${others > 1 ? 'nt' : ''} pas.` : '';
                if (!window.confirm(`Supprimer ${what} ?${spent ? `\nLe temps déjà saisi (${fmtMinutes(spent)}) sera aussi supprimé.` : ''}${keep}`)) return;
                actions.deleteTask(task.id);
                onClose();
              }}
            >
              <Trash2 className="h-4 w-4" /> <span className="max-sm:sr-only">{all ? 'Supprimer la série' : 'Supprimer'}</span>
            </Button>
          )}
          <Button onClick={onClose}>Annuler</Button>
          <Button variant="primary" type="submit" form="task-form" className="max-sm:flex-1 max-sm:justify-center">
            {editing ? (all ? `Enregistrer (${series.length} créneaux)` : 'Enregistrer') : extra.length ? `Ajouter (${extra.length + 1} créneaux)` : 'Ajouter la tâche'}
          </Button>
        </>
      }
    >
      <form id="task-form" onSubmit={submit} className="space-y-4">
        <Field label="Titre">
          <input autoFocus className={inputCls} value={form.title} onChange={set('title')} placeholder="Ex. : Lire le chapitre 4" />
        </Field>
        {series.length > 1 && (
          <div className="space-y-2 rounded-lg bg-indigo-50 px-3 py-2.5 text-xs text-indigo-800 dark:bg-indigo-500/10 dark:text-indigo-200">
            <p className="flex items-start gap-2">
              <Layers className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>
                Créneau {series.findIndex((t) => t.id === task.id) + 1} sur {series.length} de cette tâche
                {task.date ? ` (${fmtDate(task.date, { weekday: 'short', day: 'numeric', month: 'short' })}${task.startTime ? ` · ${slotLabel(task.startTime, task.estimatedMinutes)}` : ''})` : ''}.
              </span>
            </p>
            <div role="radiogroup" aria-label="Appliquer à" className="grid grid-cols-2 gap-1 rounded-lg bg-white/70 p-1 dark:bg-zinc-900/60">
              {[
                ['one', 'Ce créneau seulement'],
                ['all', `Toute la série (${series.length})`],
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
            <p className="text-[11px] text-indigo-700/80 dark:text-indigo-300/80">
              {all
                ? 'Titre, objectif, étape, « à faire pendant », notes, et l’horaire ou la durée s’ils sont modifiés, s’appliquent à tous les créneaux ; chaque créneau garde sa date et son état. Supprimer efface toute la série.'
                : 'Les modifications et la suppression ne concernent que ce créneau.'}
            </p>
          </div>
        )}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Objectif (facultatif)">
            <select
              className={inputCls}
              value={form.goalId || ''}
              onChange={(e) => setForm((f) => ({ ...f, goalId: e.target.value, milestoneId: null }))}
            >
              <option value="">Aucun (tâche libre)</option>
              {goals.map((g) => (
                <option key={g.id} value={g.id}>{g.title}</option>
              ))}
            </select>
          </Field>
          <Field label="Étape">
            <select className={inputCls} value={form.milestoneId || ''} onChange={(e) => set('milestoneId')(e.target.value || null)} disabled={!form.goalId}>
              <option value="">{form.goalId ? "— Directement sur l'objectif —" : '— Choisir un objectif —'}</option>
              {milestones.map((m, i) => (
                <option key={m.id} value={m.id}>{i + 1}. {m.title}</option>
              ))}
            </select>
          </Field>
          <div className="rounded-lg border border-zinc-200 p-3 sm:col-span-2 dark:border-zinc-800">
            <p className="mb-2 text-xs font-medium text-zinc-600 dark:text-zinc-300">À faire pendant (facultatif)</p>
            <div role="radiogroup" aria-label="À faire pendant" className="grid grid-cols-2 gap-1 sm:grid-cols-4">
              {anchorKinds.map((k) => (
                <button
                  key={k || 'none'}
                  type="button"
                  role="radio"
                  aria-checked={form.anchor === k}
                  onClick={() => setForm((f) => ({ ...f, anchor: k }))}
                  className={cx('rounded-md px-2 py-2 text-xs font-medium transition sm:py-1.5', form.anchor === k ? 'bg-indigo-600 text-white' : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700')}
                >
                  {ANCHORS[k]}
                </button>
              ))}
            </div>
            {form.anchor === 'habit' && (
              <select
                aria-label="Événement"
                className={cx(inputCls, 'mt-2')}
                value={form.habitId || ''}
                onChange={(e) => {
                  const h = habits.find((x) => x.id === e.target.value);
                  setForm((f) => ({ ...f, habitId: e.target.value, ...(h?.goalId && !f.goalId ? { goalId: h.goalId, milestoneId: null } : {}) }));
                }}
              >
                <option value="">— Choisir un événement —</option>
                {habits.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.title} — {[frequencyLabel(h), timeLabel(h)].filter(Boolean).join(', ')}
                  </option>
                ))}
              </select>
            )}
            {form.anchor === 'commitment' && (
              <select aria-label="Activité obligatoire" className={cx(inputCls, 'mt-2')} value={form.commitmentId || ''} onChange={set('commitmentId')}>
                <option value="">— Choisir une activité obligatoire —</option>
                {commitments.map((c) => (
                  <option key={c.id} value={c.id}>{c.title} — {c.start}–{c.end}</option>
                ))}
              </select>
            )}
            {form.anchor === 'goal' && (
              <p className="mt-2 text-xs text-zinc-500">
                {goal && period
                  ? <>La date doit être dans la période de {period.label}{period.dateMin || period.dateMax ? <> : {period.dateMin ? `du ${fmtDate(period.dateMin)} ` : ''}{period.dateMax ? `au ${fmtDate(period.dateMax)}` : '(sans échéance)'}</> : ''}.</>
                  : "Choisissez l'objectif dans le champ « Objectif » ci-dessus (et éventuellement l'étape, dont l'échéance limite aussi la date)."}
              </p>
            )}
            {form.anchor && form.anchor !== 'goal' && period && (
              <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                {win && <span className="text-zinc-500">Créneau le {fmtDate(form.date)} : <span className="font-medium tabular-nums text-zinc-700 dark:text-zinc-200">{windowLabel(win)}</span></span>}
                {slot?.window && (form.date !== slot.date || form.startTime !== minToTime(slot.window.a)) && (
                  <Button size="sm" type="button" onClick={putInSlot}>
                    Placer au début du créneau ({fmtDate(slot.date)}, {windowLabel(slot.window)})
                  </Button>
                )}
              </div>
            )}
            {form.anchor && (anchorMsg ? (
              <p className="mt-2 text-xs text-amber-700 dark:text-amber-400">⚠ {anchorMsg}</p>
            ) : period && (form.date || form.anchor === 'goal') ? (
              <p className="mt-2 text-xs text-emerald-700 dark:text-emerald-400">✓ La tâche est bien pendant {period.label}.</p>
            ) : null)}
            {overMsg && <p className="mt-1 text-xs text-red-600 dark:text-red-400">⚠ {overMsg}</p>}
          </div>
          <div className="grid grid-cols-2 gap-3 rounded-lg border border-zinc-200 p-3 sm:col-span-2 dark:border-zinc-800">
          <p className="col-span-2 -mb-1 text-xs font-medium text-zinc-600 dark:text-zinc-300">{extra.length ? 'Créneau 1' : 'Quand'}</p>
          <Field label="Date planifiée" hint="Laisser vide pour « à programmer »" className="col-span-2 sm:col-span-1">
            <input
              type="date"
              className={inputCls}
              value={form.date || ''}
              min={(form.anchor === 'goal' && period?.dateMin) || undefined}
              max={(form.anchor === 'goal' && period?.dateMax) || undefined}
              onChange={(e) => set('date')(e.target.value || null)}
            />
          </Field>
          <Field label="Heure de début" hint={form.startTime ? `Créneau : ${slotLabel(form.startTime, form.estimatedMinutes)}` : undefined}>
            <input
              type="time"
              className={inputCls}
              disabled={!form.date}
              value={form.startTime || ''}
              min={tMin}
              max={tMax}
              onChange={(e) => set('startTime')(e.target.value || null)}
            />
          </Field>
          <Field label="Heure de fin">
            <input type="time" aria-label="Heure de fin" className={inputCls} disabled={!form.startTime} value={endTime} min={tMin} max={tMax} onChange={(e) => setEnd(e.target.value)} />
          </Field>
          <Field label="Durée estimée" className="col-span-2 sm:col-span-1">
            <DurationInput value={form.estimatedMinutes} onChange={set('estimatedMinutes')} />
          </Field>
          {extra.map((x, i) => (
            <div key={x.key} className="col-span-2 grid grid-cols-2 gap-2 border-t border-dashed border-zinc-200 pt-3 sm:grid-cols-[1fr_7rem_7rem_auto] dark:border-zinc-700">
              <p className="col-span-2 -mb-1 flex items-center justify-between text-xs font-medium text-zinc-600 sm:hidden dark:text-zinc-300">
                Créneau {i + 2}
                <button type="button" aria-label={`Retirer le créneau ${i + 2}`} onClick={() => setExtra((l) => l.filter((y) => y.key !== x.key))} className="rounded-md p-1.5 text-zinc-400 hover:text-red-600">
                  <X className="h-4 w-4" />
                </button>
              </p>
              <input type="date" aria-label={`Date du créneau ${i + 2}`} className={cx(inputCls, 'col-span-2 sm:col-span-1')} value={x.date || ''} onChange={setSlot(x.key, 'date')} />
              <input type="time" aria-label={`Début du créneau ${i + 2}`} className={inputCls} value={x.startTime} onChange={setSlot(x.key, 'startTime')} />
              <input type="time" aria-label={`Fin du créneau ${i + 2}`} className={inputCls} value={x.endTime} disabled={!x.startTime} onChange={setSlot(x.key, 'endTime')} />
              <button type="button" aria-label={`Retirer le créneau ${i + 2}`} onClick={() => setExtra((l) => l.filter((y) => y.key !== x.key))} className="hidden rounded-md px-1.5 text-zinc-400 hover:text-red-600 sm:block">
                <X className="h-4 w-4" />
              </button>
              <span className="col-span-2 text-[11px] text-zinc-400 sm:col-span-4">
                {x.date ? fmtDate(x.date, { weekday: 'long', day: 'numeric', month: 'long' }) : 'Date à choisir'}
                {x.startTime ? ` · ${slotLabel(x.startTime, slotMinutes(x))}` : ` · ${fmtMinutes(slotMinutes(x))}`}
              </span>
            </div>
          ))}
          {multi && form.date && (
            <div className="col-span-2 space-y-2.5 rounded-lg bg-zinc-50 p-3 dark:bg-zinc-800/60">
              <p className="text-xs font-medium text-zinc-600 dark:text-zinc-300">
                Mêmes heures {form.startTime ? `(${slotLabel(form.startTime, form.estimatedMinutes)})` : `(${fmtMinutes(Number(form.estimatedMinutes) || 0)})`}, les jours :
              </p>
              <div role="group" aria-label="Jours de la semaine" className="grid grid-cols-7 gap-1">
                {[1, 2, 3, 4, 5, 6, 0].map((w) => {
                  const on = (wdays || []).includes(w);
                  return (
                    <button
                      key={w}
                      type="button"
                      aria-pressed={on}
                      aria-label={['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'][w]}
                      onClick={() => setWdays((l) => (on ? (l || []).filter((x) => x !== w) : [...(l || []), w]))}
                      className={cx('rounded-lg py-2 text-xs font-semibold transition', on ? 'bg-indigo-600 text-white' : 'bg-white text-zinc-600 ring-1 ring-zinc-200 dark:bg-zinc-900 dark:text-zinc-300 dark:ring-zinc-700')}
                    >
                      {['D', 'L', 'M', 'M', 'J', 'V', 'S'][w]}
                    </button>
                  );
                })}
              </div>
              <label className="flex items-center gap-2 text-xs text-zinc-600 dark:text-zinc-300">
                Pendant
                <input type="number" min="1" max="52" aria-label="Nombre de semaines" className={cx(inputCls, '!w-20')} value={weeks} onChange={(e) => setWeeks(e.target.value)} />
                semaine{Number(weeks) > 1 ? 's' : ''} à partir du {fmtDate(form.date, { day: 'numeric', month: 'short' })}
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <Button type="button" size="sm" variant="primary" disabled={!genDates().length} onClick={generate}>
                  Ajouter {genDates().length} créneau{genDates().length > 1 ? 'x' : ''}
                </Button>
                <Button type="button" size="sm" variant="ghost" onClick={() => setMulti(false)}>
                  Fermer
                </Button>
              </div>
            </div>
          )}
          <div className="col-span-2 flex flex-wrap gap-2">
            {!multi && (
              <Button type="button" size="sm" onClick={() => { setWdays((l) => l || [parseISO(form.date).getDay()]); setMulti(true); }} disabled={!form.date} className="max-sm:w-full max-sm:justify-center">
                <CalendarRange className="h-3.5 w-3.5" /> Plusieurs jours de la semaine…
              </Button>
            )}
            <Button type="button" size="sm" onClick={addSlot} disabled={!form.date} className="max-sm:w-full max-sm:justify-center">
              <CalendarPlus className="h-3.5 w-3.5" /> {editing ? 'Programmer aussi sur une autre date' : 'Ajouter une autre date / un autre créneau'}
            </Button>
            {!form.date && <p className="w-full text-[11px] text-zinc-400">Choisissez d’abord une date pour ajouter d’autres créneaux.</p>}
            {extra.length > 0 && (
              <p className="w-full text-[11px] text-zinc-500">
                {editing ? `${extra.length} nouveau${extra.length > 1 ? 'x' : ''} créneau${extra.length > 1 ? 'x' : ''} sera ajouté${extra.length > 1 ? 's' : ''}` : `La tâche sera créée ${extra.length + 1} fois, une par créneau`} : chaque créneau se modifie et se supprime seul, ou toute la série à la fois.
              </p>
            )}
          </div>
          </div>
          <Field label="Statut">
            <select className={inputCls} value={form.status} onChange={set('status')}>
              {Object.entries(TASK_STATUS).map(([k, v]) => (
                <option key={k} value={k}>{v.label}</option>
              ))}
            </select>
          </Field>
          <Field label="Récurrence" hint={form.recurrence !== 'none' ? 'La prochaine occurrence est créée quand la tâche est terminée.' : undefined}>
            <select
              className={inputCls}
              value={form.recurrence}
              onChange={(e) => {
                const v = e.target.value;
                setForm((f) => ({ ...f, recurrence: v, until: v !== 'none' && !f.until && goal?.deadline ? goal.deadline : f.until }));
              }}
            >
              {Object.entries(RECURRENCE).map(([k, v]) => (
                <option key={k} value={k}>{v.label}</option>
              ))}
            </select>
          </Field>
          {form.recurrence !== 'none' && (
            <Field
              label="Jusqu'au (facultatif)"
              hint={goal?.deadline ? (form.until === goal.deadline ? "Échéance de l'objectif." : `Échéance de l'objectif : ${fmtDate(goal.deadline)}.`) : 'Vide : sans fin.'}
            >
              <input type="date" className={inputCls} value={form.until || ''} min={form.date || undefined} onChange={(e) => set('until')(e.target.value || null)} />
            </Field>
          )}
        </div>
        <Field label="Notes">
          <textarea rows={2} className={inputCls} value={form.notes} onChange={set('notes')} />
        </Field>
        {error && <p className="text-sm text-red-600">{error}</p>}
      </form>
    </Modal>
  );
}
