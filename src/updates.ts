import { create } from 'zustand';
import { desktop, type UpdateStatus } from './platform';

/** Situação da atualização automática (vem do processo principal). */
export const useUpdate = create<Partial<UpdateStatus>>(() => ({}));
desktop?.update.onStatus((s) => useUpdate.setState(s, true));
