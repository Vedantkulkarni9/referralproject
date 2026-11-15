import { Injectable, OnDestroy } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Subscription } from 'rxjs';
import { ChatRealtimeService } from './chat-realtime.service';

export interface ChatNotification {
  senderId: string;
  senderName: string;
  messageId: string;
  count: number;
}

@Injectable({ providedIn: 'root' })
export class ChatNotificationService implements OnDestroy {
  unread: ChatNotification[] = [];
  notice?: ChatNotification;
  private session = '';
  private seen = new Set<string>();
  private pending = false;
  private updates: Subscription;
  private url = 'http://localhost:3000/api/chat';

  private refreshAgain = false;

  constructor(private http: HttpClient, realtime: ChatRealtimeService) {
    this.updates = realtime.events$.subscribe(() => this.refresh());
  }

  get count(): number { return this.unread.reduce((sum, item) => sum + item.count, 0); }
  countFor(userId: string): number { return this.unread.find(item => item.senderId === userId)?.count || 0; }

  refresh(): void {
    const token = localStorage.getItem('authToken') || '';
    if (token !== this.session) {
      this.session = token;
      this.unread = [];
      this.notice = undefined;
      this.seen.clear();
    }
    if (!token) return;
    if (this.pending) { this.refreshAgain = true; return; }
    this.pending = true;
    this.http.get<{ data: ChatNotification[] }>(`${this.url}/notifications`, {
      headers: new HttpHeaders({ Authorization: `Bearer ${token}` })
    }).subscribe({
      next: response => {
        this.pending = false;
        if (localStorage.getItem('authToken') !== token) { this.finishRefresh(); return; }
        this.unread = response.data;
        const newest = [...response.data].sort((a, b) => b.messageId.localeCompare(a.messageId))[0];
        if (newest && !this.seen.has(newest.messageId)) this.notice = newest;
        response.data.forEach(item => this.seen.add(item.messageId));
        if (this.notice && !response.data.some(item => item.senderId === this.notice?.senderId)) this.notice = undefined;
        this.finishRefresh();
      },
      error: () => { this.pending = false; this.finishRefresh(); }
    });
  }

  private finishRefresh(): void {
    if (this.refreshAgain) { this.refreshAgain = false; this.refresh(); }
  }

  markRead(userId: string, through: string): void {
    const token = localStorage.getItem('authToken');
    if (!token) return;
    this.http.post(`${this.url}/messages/${userId}/read`, { through }, {
      headers: new HttpHeaders({ Authorization: `Bearer ${token}` })
    }).subscribe({ next: () => this.refresh(), error: () => {} });
  }

  dismiss(): void { this.notice = undefined; }
  ngOnDestroy(): void { this.updates.unsubscribe(); }
}
