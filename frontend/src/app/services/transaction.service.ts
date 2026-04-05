import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { map, Observable } from 'rxjs';
import { API_BASE_URL } from './api.config';

export interface Transaction {
  id: number;
  fromAccountId: number;
  toAccountId: number;
  amountCents: number;
  label: string;
  executedAt: string;
}

export interface TransferRequest {
  fromAccountId: number;
  toEmail: string;
  amountCents: number;
  label: string;
}

export interface TransferVerificationRequest {
  code: string;
}

export interface TransferInitiationResponse {
  message: string;
  email: string;
}

type ApiEnvelope<T> = T | { data?: T };

@Injectable({ providedIn: 'root' })
export class TransactionService {
  constructor(private readonly http: HttpClient) {}

  private unwrap<T>(res: ApiEnvelope<T>, fallback: T): T {
    if (typeof res === 'object' && res !== null && 'data' in res) {
      return res.data ?? fallback;
    }
    return res as T;
  }

  getHistory(accountId: number): Observable<Transaction[]> {
    return this.http.get<ApiEnvelope<Transaction[]>>(`${API_BASE_URL}/transactions/history/${accountId}`).pipe(
      map((res) => this.unwrap(res, []))
    );
  }

  transfer(payload: TransferRequest): Observable<TransferInitiationResponse> {
    return this.http.post<ApiEnvelope<TransferInitiationResponse>>(`${API_BASE_URL}/transactions/transfer`, payload).pipe(
      map((res) => this.unwrap(res, { message: '', email: '' }))
    );
  }

  confirmTransfer(payload: TransferVerificationRequest): Observable<Transaction> {
    return this.http.post<ApiEnvelope<Transaction>>(`${API_BASE_URL}/transactions/transfer/confirm`, payload).pipe(
      map((res) => this.unwrap(res, {
        id: 0,
        fromAccountId: 0,
        toAccountId: 0,
        amountCents: 0,
        label: '',
        executedAt: ''
      }))
    );
  }
}
