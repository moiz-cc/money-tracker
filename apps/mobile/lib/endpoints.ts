import { api } from "./api";
import {
  Purpose,
  Summary,
  Transaction,
  TransactionType,
  User,
} from "../types";

export interface AuthResponse {
  token: string;
  user: User;
}

export const authApi = {
  register: (name: string, email: string, password: string) =>
    api
      .post<AuthResponse>("/auth/register", { name, email, password })
      .then((r) => r.data),
  login: (email: string, password: string) =>
    api.post<AuthResponse>("/auth/login", { email, password }).then((r) => r.data),
};

export const meApi = {
  get: () => api.get<User>("/me").then((r) => r.data),
  update: (data: { name?: string; currencySymbol?: string }) =>
    api.patch<User>("/me", data).then((r) => r.data),
};

export const purposesApi = {
  list: () => api.get<Purpose[]>("/purposes").then((r) => r.data),
  create: (name: string, color?: string) =>
    api.post<Purpose>("/purposes", { name, color }).then((r) => r.data),
  update: (id: string, data: { name?: string; color?: string }) =>
    api.patch<Purpose>(`/purposes/${id}`, data).then((r) => r.data),
  remove: (id: string) =>
    api.delete<{ success: boolean; reassignedTo: string }>(`/purposes/${id}`).then((r) => r.data),
};

export interface ListTransactionsParams {
  type?: TransactionType;
  purposeId?: string;
  month?: string;
}

export const transactionsApi = {
  list: (params?: ListTransactionsParams) =>
    api.get<Transaction[]>("/transactions", { params }).then((r) => r.data),
  get: (id: string) => api.get<Transaction>(`/transactions/${id}`).then((r) => r.data),
  create: (data: {
    purposeId: string;
    type: TransactionType;
    amount: number;
    note?: string | null;
    recipient?: string | null;
    date?: string;
  }) => api.post<Transaction>("/transactions", data).then((r) => r.data),
  update: (
    id: string,
    data: Partial<{
      purposeId: string;
      type: TransactionType;
      amount: number;
      note: string | null;
      recipient: string | null;
      date: string;
    }>
  ) => api.patch<Transaction>(`/transactions/${id}`, data).then((r) => r.data),
  remove: (id: string) => api.delete<{ success: boolean }>(`/transactions/${id}`).then((r) => r.data),
};

export const summaryApi = {
  get: () => api.get<Summary>("/summary").then((r) => r.data),
};
