import { COLOR_HEX, COLOR_NAMES } from '../../constants/game';
import { Modal } from '../common/ui';

export default function ColorPicker({ open, onPick, onClose }) {
  return (
    <Modal open={open} onClose={onClose} title="Rangni tanlang">
      <div className="grid grid-cols-2 gap-3">
        {Object.keys(COLOR_NAMES).map((c) => (
          <button key={c} onClick={() => onPick(c)} style={{ background: COLOR_HEX[c] }} className="h-24 rounded-2xl text-lg font-black text-white shadow-lg transition active:scale-95 hover:brightness-110">
            {COLOR_NAMES[c]}
          </button>
        ))}
      </div>
    </Modal>
  );
}
