import { create } from "zustand";

const useThemeStore = create((set) => ({
  dark: false,
  toggle: () =>
    set((s) => {
      const next = !s.dark;
      document.documentElement.classList.toggle("dark", next);
      localStorage.setItem("theme", next ? "dark" : "light");
      return { dark: next };
    }),
  init: () => {
    const saved = localStorage.getItem("theme") === "dark";
    document.documentElement.classList.toggle("dark", saved);
    set({ dark: saved });
  },
}));

export default useThemeStore;