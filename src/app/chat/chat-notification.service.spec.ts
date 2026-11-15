import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { ChatNotificationService } from './chat-notification.service';
import { Subject } from 'rxjs';
import { ChatEvent, ChatRealtimeService } from './chat-realtime.service';

describe('ChatNotificationService', () => {
  let service: ChatNotificationService;
  let http: HttpTestingController;
  let events: Subject<ChatEvent>;
  const url = 'http://localhost:3000/api/chat';
  const unread = { senderId: 'bob', senderName: 'Bob', messageId: '001', count: 2 };

  beforeEach(() => {
    localStorage.setItem('authToken', 'alice-token');
    events = new Subject<ChatEvent>();
    TestBed.configureTestingModule({ imports: [HttpClientTestingModule],
      providers: [{ provide: ChatRealtimeService, useValue: { events$: events } }] });
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => {
    service.ngOnDestroy();
    http.verify();
    localStorage.removeItem('authToken');
  });

  it('updates unread counts on socket events without repeating dismissed notifications', fakeAsync(() => {
    service = TestBed.inject(ChatNotificationService);
    events.next({ type: 'ready' });
    const request = http.expectOne(`${url}/notifications`);
    expect(request.request.headers.get('Authorization')).toBe('Bearer alice-token');
    request.flush({ data: [unread] });
    expect(service.count).toBe(2);
    expect(service.notice?.senderName).toBe('Bob');
    service.dismiss();
    tick(3000);
    http.expectNone(`${url}/notifications`);
    events.next({ type: 'ready' });
    http.expectOne(`${url}/notifications`).flush({ data: [unread] });
    expect(service.notice).toBeUndefined();
    events.next({ type: 'ready' });
    http.expectOne(`${url}/notifications`).flush({ data: [{ ...unread, messageId: '002', count: 3 }] });
    expect(service.notice?.messageId).toBe('002');
    service.ngOnDestroy();
  }));

  it('clears private notification state after logout and ignores an old session response', fakeAsync(() => {
    service = TestBed.inject(ChatNotificationService);
    events.next({ type: 'ready' });
    http.expectOne(`${url}/notifications`).flush({ data: [unread] });
    events.next({ type: 'ready' });
    const pending = http.expectOne(`${url}/notifications`);
    localStorage.removeItem('authToken');
    events.next({ type: 'session' });
    pending.flush({ data: [unread] });
    expect(service.count).toBe(0);
    expect(service.notice).toBeUndefined();
    service.ngOnDestroy();
  }));
});
