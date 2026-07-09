export interface User {
  id: string;
  name: string;
  email: string;
  currencySymbol: string;
  createdAt?: string;
}

export interface Purpose {
  id: string;
  userId: string;
  name: string;
  color: string;
  isDefault: boolean;
  createdAt: string;
  received: number;
  sent: number;
  remaining: number;
  isOverspent: boolean;
}

export type TransactionType = "IN" | "OUT";

export interface Transaction {
  id: string;
  userId: string;
  purposeId: string;
  type: TransactionType;
  amount: number;
  note: string | null;
  recipient: string | null;
  date: string;
  createdAt: string;
  purpose?: { id: string; name: string; color: string };
}

export interface SummaryPurposeBreakdown {
  id: string;
  name: string;
  color: string;
  isDefault: boolean;
  received: number;
  sent: number;
  remaining: number;
  isOverspent: boolean;
}

export interface Summary {
  balance: number;
  totalReceived: number;
  totalSent: number;
  currentMonth: {
    month: string;
    received: number;
    sent: number;
    remaining: number;
  };
  purposes: SummaryPurposeBreakdown[];
}

export interface ApiErrorDetail {
  path: string;
  message: string;
}

export interface ApiErrorShape {
  error: string;
  details?: ApiErrorDetail[] | unknown;
}
