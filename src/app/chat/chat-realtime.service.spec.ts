import { fakeAsync, tick } from '@angular/core/testing';
import { ChatEvent, ChatRealtimeService } from './chat-realtime.service';

class FakeSocket {
  onopen?: () => void;
  onmessage?: (event: { data: string }) => void;
  onerror?: () => void;
  onclose?: (event: { code: number }) => void;
  send = jasmine.createSpy('send');
  close = jasmine.createSpy('close');
  receive(event: ChatEvent): void { this.onmessage?.({ data: JSON.stringify(event) }); }
}

describe('ChatRealtimeService', () => {
  let service: ChatRealtimeService;
  let sockets: FakeSocket[];
  let events: ChatEvent[];

  beforeEach(() => {
    localStorage.setItem('authToken', 'alice-token');
    sockets = [];
    events = [];
    spyOn(window, 'WebSocket').and.callFake((function () {
      const socket = new FakeSocket();
      sockets.push(socket);
      return socket;
    }) as any);
  });

  afterEach(() => {
    service.ngOnDestroy();
    localStorage.removeItem('authToken');
  });

  function start(): void {
    service = new ChatRealtimeService();
    service.events$.subscribe(event => events.push(event));
    tick(0);
  }

  it('authenticates in a frame and delivers pushed events without HTTP polling', fakeAsync(() => {
    start();
    expect(window.WebSocket).toHaveBeenCalledWith('ws://localhost:3000/api/chat/socket');
    sockets[0].onopen?.();
    expect(sockets[0].send).toHaveBeenCalledWith(JSON.stringify({ type: 'authenticate', token: 'alice-token' }));
    sockets[0].receive({ type: 'ready' });
    expect(events).toContain({ type: 'ready' });
    tick(6000);
    expect(sockets.length).toBe(1);
    service.ngOnDestroy();
  }));

  it('reconnects after a lost connection and stops retrying after destruction', fakeAsync(() => {
    start();
    sockets[0].onclose?.({ code: 1006 });
    tick(1000);
    expect(sockets.length).toBe(2);
    sockets[1].onclose?.({ code: 1006 });
    service.ngOnDestroy();
    tick(30000);
    expect(sockets.length).toBe(2);
  }));

  it('closes on logout and ignores messages from the old session', fakeAsync(() => {
    start();
    localStorage.removeItem('authToken');
    sockets[0].receive({ type: 'ready' });
    expect(events.filter(event => event.type === 'ready')).toEqual([]);
    tick(1000);
    expect(sockets[0].close).toHaveBeenCalled();
    expect(events.filter(event => event.type === 'session').length).toBe(2);
    service.ngOnDestroy();
  }));

  it('reports rejected authentication without retrying the expired token', fakeAsync(() => {
    start();
    sockets[0].onclose?.({ code: 4401 });
    tick(30000);
    expect(events).toContain({ type: 'auth-error' });
    expect(sockets.length).toBe(1);
    service.ngOnDestroy();
  }));
});
