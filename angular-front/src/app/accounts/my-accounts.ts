import {Component, inject, signal} from '@angular/core';
import {HttpClient} from '@angular/common/http';
import {DatePipe, DecimalPipe} from '@angular/common';
import {Account} from '../model/account.model';

/** Espace client: sa fiche et ses comptes. L'identifiant de client vient du jeton Keycloak (customer_id). */
@Component({
  selector: 'app-my-accounts',
  imports: [DatePipe, DecimalPipe],
  templateUrl: './my-accounts.html'
})
export class MyAccounts {
  private http = inject(HttpClient);
  customer = signal<{ id: number; name: string; email: string } | undefined>(undefined);
  accounts = signal<Account[] | undefined>(undefined);
  error = signal<string | undefined>(undefined);

  constructor() {
    this.http.get<{ id: number; name: string; email: string }>('/CUSTOMER-SERVICE/customers/me').subscribe({
      next: c => this.customer.set(c),
      error: () => this.error.set('Votre compte n\'est pas relié à un client de la banque.')
    });
    this.http.get<Account[]>('/EBANK-SERVICE/accounts/mine').subscribe({
      next: a => this.accounts.set(a),
      error: () => this.accounts.set([])
    });
  }

  total(): number {
    return (this.accounts() ?? []).reduce((sum, a) => sum + (a.balance ?? 0), 0);
  }
}
