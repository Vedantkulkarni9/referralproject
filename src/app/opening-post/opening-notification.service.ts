import { Injectable, OnDestroy } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Subscription, timer } from 'rxjs';

export interface OpeningNotification { _id: string; authorName: string; text: string; }

@Injectable({ providedIn: 'root' })
export class OpeningNotificationService implements OnDestroy {
  count = 0;
  latest?: OpeningNotification;
  notice?: OpeningNotification;
  private session = '';
  private seen = new Set<string>();
  private pending = false;
  private polling: Subscription;
  private url = 'http://localhost:3000/api/openings/notifications';

  constructor(private http: HttpClient) {
    this.polling = timer(0, 3000).subscribe(() => this.refresh());
  }

  refresh(): void {
    const token = localStorage.getItem('authToken') || '';
    if (token !== this.session) {
      this.session = token;
      this.count = 0;
      this.latest = this.notice = undefined;
      this.seen.clear();
    }
    if (!token || this.pending) return;
    this.pending = true;
    this.http.get<{ data: OpeningNotification[]; count: number }>(this.url, {
      headers: new HttpHeaders({ Authorization: `Bearer ${token}` })
    }).subscribe({
      next: response => {
        this.pending = false;
        if (localStorage.getItem('authToken') !== token) return;
        this.count = response.count;
        this.latest = response.data[0];
        if (this.latest && !this.seen.has(this.latest._id)) this.notice = this.latest;
        response.data.forEach(item => this.seen.add(item._id));
        if (!response.data.some(item => item._id === this.notice?._id)) this.notice = undefined;
      },
      error: () => { this.pending = false; }
    });
  }

  read(through = this.latest?._id): void {
    const token = localStorage.getItem('authToken');
    if (!token || !through) return;
    this.notice = undefined;
    this.http.post(`${this.url}/read`, { through }, {
      headers: new HttpHeaders({ Authorization: `Bearer ${token}` })
    }).subscribe({ next: () => this.refresh(), error: () => {} });
  }

  dismiss(): void { this.notice = undefined; }
  ngOnDestroy(): void { this.polling.unsubscribe(); }
}
