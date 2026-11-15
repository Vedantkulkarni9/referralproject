import { fakeAsync, tick } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { ChatNotificationService } from './chat-notification.service';
import { of, Subject, throwError } from 'rxjs';
import { ChatComponent } from './chat.component';
import { ChatService } from './chat.service';
import { ChatEvent, ChatRealtimeService } from './chat-realtime.service';

describe('ChatComponent', () => {
  let component: ChatComponent;
  let service: jasmine.SpyObj<ChatService>;
  let router: jasmine.SpyObj<Router>;
  let events: Subject<ChatEvent>;
  const bob = { id: 'bob', name: 'Bob' };
  const carol = { id: 'carol', name: 'Carol' };
  const message = { _id: '001', senderId: 'alice', recipientId: 'bob', text: 'Hello', createdAt: '2026-11-07T10:00:00Z' };

  beforeEach(() => {
    localStorage.setItem('authToken', 'test-token');
    localStorage.setItem('currentUser', JSON.stringify({ id: 'alice' }));
    service = jasmine.createSpyObj('ChatService', ['users', 'messages', 'send']);
    service.users.and.returnValue(of({ data: [bob, carol] }));
    service.messages.and.returnValue(of({ data: [], hasMore: false }));
    router = jasmine.createSpyObj('Router', ['navigate']);
    events = new Subject<ChatEvent>();
    component = new ChatComponent(service, router,
      jasmine.createSpyObj('ChatNotificationService', ['markRead', 'countFor']),
      { queryParamMap: of(convertToParamMap({})), snapshot: { queryParamMap: convertToParamMap({}) } } as ActivatedRoute,
      { events$: events } as unknown as ChatRealtimeService);
  });

  afterEach(() => {
    component.ngOnDestroy();
    localStorage.removeItem('authToken');
    localStorage.removeItem('currentUser');
  });

  it('redirects visitors without a login before requesting private data', () => {
    localStorage.removeItem('authToken');
    component.ngOnInit();
    expect(router.navigate).toHaveBeenCalledWith(['/login']);
    expect(service.users).not.toHaveBeenCalled();
  });

  it('ignores a delayed conversation response after switching contacts', () => {
    const delayed = new Subject<{ data: typeof message[]; hasMore: boolean }>();
    service.messages.and.returnValue(delayed);
    component.select(bob);
    service.messages.and.returnValue(of({ data: [], hasMore: false }));
    component.select(carol);
    delayed.next({ data: [message], hasMore: false });
    expect(component.selected).toEqual(carol);
    expect(component.messages).toEqual([]);
  });

  it('keeps the draft after a failed send so it can be retried', () => {
    component.select(bob);
    component.draft = 'Hello';
    service.send.and.returnValue(throwError({ status: 500, error: { error: 'Try again' } }));
    component.send();
    expect(component.draft).toBe('Hello');
    expect(component.sending).toBe(false);
    expect(component.error).toBe('Try again');
  });

  it('sends on Enter and keeps Shift+Enter available for a new line', () => {
    component.select(bob);
    component.draft = 'Hello';
    service.send.and.returnValue(of({ data: message }));
    const newline = new KeyboardEvent('keydown', { key: 'Enter', shiftKey: true, cancelable: true });
    component.onMessageKeydown(newline);
    expect(service.send).not.toHaveBeenCalled();
    expect(newline.defaultPrevented).toBe(false);
    const enter = new KeyboardEvent('keydown', { key: 'Enter', cancelable: true });
    component.onMessageKeydown(enter);
    expect(service.send).toHaveBeenCalledWith(bob.id, 'Hello');
    expect(enter.defaultPrevented).toBe(true);
  });

  it('does not send Enter while composing text with an input method', () => {
    component.onMessageKeydown(new KeyboardEvent('keydown', { key: 'Enter', isComposing: true }));
    expect(service.send).not.toHaveBeenCalled();
  });

  it('rejects stale responses even after returning to the same contact', () => {
    const delayed = new Subject<{ data: typeof message[]; hasMore: boolean }>();
    service.messages.and.returnValue(delayed);
    component.select(bob);
    component.backToPeople();
    service.messages.and.returnValue(of({ data: [], hasMore: false }));
    component.select(bob);
    delayed.next({ data: [message], hasMore: false });
    expect(component.messages).toEqual([]);
  });

  it('does not duplicate a sent message when its socket event arrives', () => {
    component.ngOnInit();
    component.select(bob);
    component.draft = 'Hello';
    service.send.and.returnValue(of({ data: message }));
    component.send();
    events.next({ type: 'message', data: message });
    expect(component.messages).toEqual([message]);
    expect(component.draft).toBe('');
    component.ngOnDestroy();
  });

  it('does not poll and stops consuming socket events when destroyed', fakeAsync(() => {
    component.ngOnInit();
    component.select(bob);
    const calls = service.messages.calls.count();
    tick(6000);
    expect(service.messages.calls.count()).toBe(calls);
    component.ngOnDestroy();
    events.next({ type: 'message', data: message });
    expect(component.messages).toEqual([]);
  }));

  it('immediately displays incoming socket messages only for the selected conversation', () => {
    component.ngOnInit();
    component.select(bob);
    events.next({ type: 'message', data: { ...message, senderId: 'carol', recipientId: 'alice' } });
    expect(component.messages).toEqual([]);
    const incoming = { ...message, senderId: 'bob', recipientId: 'alice' };
    events.next({ type: 'message', data: incoming });
    expect(component.messages).toEqual([incoming]);
    expect(component.notifications.markRead).toHaveBeenCalledWith('bob', incoming._id);
  });

  it('recovers multiple pages of missed messages when the socket reconnects', () => {
    component.ngOnInit();
    component.select(bob);
    component.messages = [message];
    const second = { ...message, _id: '002' };
    const third = { ...message, _id: '003' };
    service.messages.and.returnValues(of({ data: [second], hasMore: true }), of({ data: [third], hasMore: false }));
    events.next({ type: 'ready' });
    expect(service.messages).toHaveBeenCalledWith('bob', undefined, '001');
    expect(service.messages).toHaveBeenCalledWith('bob', undefined, '002');
    expect(component.messages).toEqual([message, second, third]);
  });
});
