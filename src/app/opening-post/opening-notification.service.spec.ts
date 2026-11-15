import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { OpeningNotificationService } from './opening-notification.service';

describe('OpeningNotificationService', () => {
  let service: OpeningNotificationService;
  let http: HttpTestingController;
  const url = 'http://localhost:3000/api/openings/notifications';
  const opening = { _id: '001', authorName: 'Bob', text: 'Developer wanted' };
  beforeEach(() => {
    localStorage.setItem('authToken', 'alice-token');
    TestBed.configureTestingModule({ imports: [HttpClientTestingModule] });
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => {
    service.ngOnDestroy();
    http.verify();
    localStorage.removeItem('authToken');
  });

  it('shows opening alerts without repeating dismissed alerts and persists acknowledgement', fakeAsync(() => {
    service = TestBed.inject(OpeningNotificationService);
    tick(0);
    const request = http.expectOne(url);
    expect(request.request.headers.get('Authorization')).toBe('Bearer alice-token');
    request.flush({ data: [opening], count: 1 });
    expect(service.notice?.authorName).toBe('Bob');
    expect(service.count).toBe(1);
    service.dismiss();
    tick(3000);
    http.expectOne(url).flush({ data: [opening], count: 1 });
    expect(service.notice).toBeUndefined();
    service.read();
    const read = http.expectOne(`${url}/read`);
    expect(read.request.body).toEqual({ through: '001' });
    read.flush({ success: true });
    http.expectOne(url).flush({ data: [], count: 0 });
    expect(service.count).toBe(0);
    service.ngOnDestroy();
  }));

  it('clears notifications on logout and ignores responses for the previous account', fakeAsync(() => {
    service = TestBed.inject(OpeningNotificationService);
    tick(0);
    http.expectOne(url).flush({ data: [opening], count: 1 });
    tick(3000);
    const request = http.expectOne(url);
    localStorage.removeItem('authToken');
    tick(3000);
    request.flush({ data: [opening], count: 1 });
    expect(service.count).toBe(0);
    expect(service.notice).toBeUndefined();
    service.ngOnDestroy();
  }));
});
