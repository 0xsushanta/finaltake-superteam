import { create } from "zustand";

type ProjectFilters = {
  status: string | null;
  search: string;
};

type ProjectState = {
  filters: ProjectFilters;
  setStatusFilter: (status: string | null) => void;
  setSearch: (search: string) => void;
  resetFilters: () => void;
};

const initialFilters: ProjectFilters = { status: null, search: "" };

export const useProjectStore = create<ProjectState>((set) => ({
  filters: initialFilters,
  setStatusFilter: (status) => set((s) => ({ filters: { ...s.filters, status } })),
  setSearch: (search) => set((s) => ({ filters: { ...s.filters, search } })),
  resetFilters: () => set({ filters: initialFilters }),
}));
