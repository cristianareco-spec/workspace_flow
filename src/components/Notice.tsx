import { AnimatePresence, motion } from 'motion/react';
import { create } from 'zustand';
import { Icon } from './ui';

/** Avisos curtos que aparecem no canto da tela, de qualquer lugar do app. */
const useNotice = create<{ text: string; key: number }>(() => ({ text: '', key: 0 }));
let timer = 0;
export function notify(text: string) {
  useNotice.setState((s) => ({ text, key: s.key + 1 }));
  window.clearTimeout(timer);
  timer = window.setTimeout(() => useNotice.setState({ text: '' }), 3200);
}

export function Notice() {
  const { text, key } = useNotice();
  return (
    <AnimatePresence>
      {text && (
        <motion.div key={key} className="toast notice" role="status" initial={{ opacity: 0, y: 10, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 10 }} transition={{ type: 'spring', stiffness: 460, damping: 34 }}>
          <Icon name="ok" />{text}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
