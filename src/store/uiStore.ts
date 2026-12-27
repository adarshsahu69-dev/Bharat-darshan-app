import { create } from 'zustand';

type UiState = {
  message: string | null;
  showMessage: (message: string) => void;
  clearMessage: () => void;
};

export const useUiStore = create<UiState>((set) => ({
  message: null,
  showMessage: (message) => set({ message }),
  clearMessage: () => set({ message: null }),
}));
