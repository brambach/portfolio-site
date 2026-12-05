import { useEffect, useState } from 'react';
import { scrollToY } from '../avenue/feel';
import { askHatch, labelOf, liveNow, noteLine, onLive, type Live } from './specimenStore';
import { BUTTERFLY } from './copy';
import { saveCard } from './specimenCard';

/* The field note in the footer's small print: what hatched, when, and how far it has come with you, with a button to
   hatch another and one to save its card (specimenCard.ts, drawn only when asked). Shown only once there's a
   butterfly, so a page without the field says nothing about one. */

export default function FieldNote() {
  const [live, setLive] = useState<Live>(liveNow);
  const [saving, setSaving] = useState(false);
  useEffect(() => onLive(setLive), []);
  if (!live.specimen) return null;
  const again = () => { scrollToY(0); askHatch(); };
  const save = async () => {
    if (!live.specimen || saving) return;
    setSaving(true);
    try { await saveCard(live.specimen); }
    catch { /* the share sheet was closed, or the browser said no */ }
    finally { setSaving(false); }
  };
  return <div className="wd-note">
    <p className="wd-note-k av-mono" aria-label={labelOf(live.specimen)}>{BUTTERFLY.note} · {labelOf(live.specimen)}</p>
    <p>{noteLine(live)}</p>
    <p className="wd-note-do">
      <button type="button" onClick={again}>{BUTTERFLY.again}</button>
      <span aria-hidden="true"> · </span>
      <button type="button" onClick={save} aria-busy={saving}>{saving ? BUTTERFLY.saving : BUTTERFLY.save}</button>
    </p>
  </div>;
}
