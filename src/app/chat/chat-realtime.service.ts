import { Injectable, OnDestroy } from '@angular/core';
import { Subject, Subscription, timer } from 'rxjs';
import { ChatMessage } from './chat.service';

export type ChatEvent = { type: 'ready' | 'session' | 'auth-error' } |
  { type: 'message'; data: ChatMessage } |
  { type: 'read'; readerId: string; senderId: string };

@Injectable({ providedIn: 'root' })
export class ChatRealtimeService implements OnDestroy {
  private events = new Subject<ChatEvent>();
  readonly events$ = this.events.asObservable();
  private socket?: WebSocket;
  private token = '';
  private stopped = false;
  private retry?: ReturnType<typeof setTimeout>;
  private attempt = 0;
  private sessionWatch: Subscription;

  constructor() {
    // Watch local login/logout state only; this timer makes no network requests.
    this.sessionWatch = timer(0, 1000).subscribe(() => {
      const token = localStorage.getItem('authToken') || '';
      if (token === this.token) return;
      this.token = token;
      this.disconnect();
      this.attempt = 0;
      this.events.next({ type: 'session' });
      if (token) this.connect();
    });
  }

  private connect(): void {
    if (this.stopped || !this.token) return;
    const token = this.token;
    const url = new URL('http://localhost:3000/api/chat/socket');
    url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
    const socket = this.socket = new WebSocket(url.toString());
    socket.onopen = () => {
      // Send the token in a frame so it is never included in a URL/access log.
      if (socket === this.socket) socket.send(JSON.stringify({ type: 'authenticate', token }));
    };
    socket.onmessage = event => {
      if (socket !== this.socket || localStorage.getItem('authToken') !== token) return;
      try {
        const data = JSON.parse(event.data) as ChatEvent;
        if (data.type === 'ready') this.attempt = 0;
        this.events.next(data);
      } catch { /* Ignore malformed events. */ }
    };
    socket.onerror = () => socket.close();
    socket.onclose = event => {
      if (socket !== this.socket || this.stopped) return;
      this.socket = undefined;
      if (event.code === 4401) {
        this.events.next({ type: 'auth-error' });
        return;
      }
      const delay = Math.min(1000 * 2 ** this.attempt++, 30000);
      this.retry = setTimeout(() => this.connect(), delay);
    };
  }

  private disconnect(): void {
    clearTimeout(this.retry);
    const socket = this.socket;
    this.socket = undefined;
    socket?.close();
  }

  ngOnDestroy(): void {
    this.stopped = true;
    this.sessionWatch.unsubscribe();
    this.disconnect();
    this.events.complete();
  }
}
