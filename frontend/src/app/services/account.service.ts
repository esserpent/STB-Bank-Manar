import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { map, Observable } from 'rxjs';
import { API_BASE_URL } from './api.config';

export interface Account {
  id: number;
  iban: string;
  balanceCents: number;
  type: 'savings' | 'checking';
  typeLabel: string;
}

@Injectable({ providedIn: 'root' })
export class AccountService {
  constructor(private readonly http: HttpClient) {}

  getAccounts(): Observable<Account[]> {
    return this.http.get<Account[] | { data?: Account[] }>(`${API_BASE_URL}/accounts`).pipe(
      map((res) => Array.isArray(res) ? res : (res.data ?? []))
    );
  }
}
