import { Modal } from '../common/ui';
import { StatGrid, Donut, FormBars } from './StatsPanel';
import { HistoryList } from '../lobby/History';
import { useHistory } from '../../hooks/useHistory';

export default function StatsModal({ open, onClose, uid, profile }) {
  const { items, error } = useHistory(open ? uid : null, 30);
  const won = profile?.gamesWon ?? 0, lost = profile?.gamesLost ?? 0;
  return (
    <Modal open={open} onClose={onClose} title="Statistika" size="xl">
      <div className="space-y-6">
        <section><h3 className="mb-2.5 text-xs font-extrabold uppercase tracking-widest text-muted">Umumiy ko'rsatkichlar</h3><StatGrid profile={profile} /></section>
        <div className="grid gap-4 md:grid-cols-[auto_1fr]">
          <section className="panel-inset flex flex-col items-center gap-3 p-4">
            <h3 className="self-start text-xs font-extrabold uppercase tracking-widest text-muted">G'alaba foizi</h3>
            <Donut won={won} lost={lost} />
            <div className="flex gap-4 text-xs font-bold"><span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-emerald-500" />G'alaba {won}</span><span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-rose-500" />Mag'lubiyat {lost}</span></div>
          </section>
          <section className="panel-inset p-4">
            <h3 className="mb-3 text-xs font-extrabold uppercase tracking-widest text-muted">Oxirgi o'yinlar</h3>
            <FormBars items={items} uid={uid} />
            <div className="mt-3 flex flex-wrap gap-3 text-[.7rem] font-bold text-muted"><span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-sm bg-emerald-500" />G'alaba</span><span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-sm bg-rose-500" />Mag'lubiyat</span><span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-sm bg-slate-500" />Tugatilgan</span></div>
          </section>
        </div>
        <section><h3 className="mb-2.5 text-xs font-extrabold uppercase tracking-widest text-muted">O'yin tarixi</h3><HistoryList items={items} uid={uid} error={error} /></section>
      </div>
    </Modal>
  );
}
