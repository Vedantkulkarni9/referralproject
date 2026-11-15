import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';

export interface ChatUser { id: string; name: string; }
export interface ChatMessage {
  _id: string;
  senderId: string;
  recipientId: string;
  text: string;
  createdAt: string;
  readAt?: string | null;
}

@Injectable({ providedIn: 'root' })
export class ChatService {
  private url = 'http://localhost:3000/api/chat';
  constructor(private http: HttpClient) {}

  private get headers(): HttpHeaders {
    return new HttpHeaders({ Authorization: `Bearer ${localStorage.getItem('authToken') || ''}` });
  }

  users() {
    return this.http.get<{ data: ChatUser[] }>(`${this.url}/users`, { headers: this.headers });
  }

  messages(userId: string, before?: string, after?: string) {
    let params = before ? new HttpParams().set('before', before) : new HttpParams();
    if (after) params = params.set('after', after);
    return this.http.get<{ data: ChatMessage[]; hasMore: boolean }>(`${this.url}/messages/${userId}`, {
      headers: this.headers, params
    });
  }

  send(userId: string, text: string) {
    return this.http.post<{ data: ChatMessage }>(`${this.url}/messages/${userId}`, { text }, { headers: this.headers });
  }
}
