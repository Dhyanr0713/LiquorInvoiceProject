import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface StoreState {
  activeStoreId: number | null;
  setActiveStoreId: (id: number) => void;
}

export const useStoreContext = create<StoreState>()(
  persist(
    (set) => ({
      activeStoreId: null,
      setActiveStoreId: (id) => set({ activeStoreId: id }),
    }),
    {
      name: 'store-context',
    }
  )
);
