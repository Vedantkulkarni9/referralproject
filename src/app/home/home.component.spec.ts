import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HomeComponent } from './home.component';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { ChatNotificationService } from '../chat/chat-notification.service';
import { OpeningNotificationService } from '../opening-post/opening-notification.service';

describe('HomeComponent', () => {
  let component: HomeComponent;
  let fixture: ComponentFixture<HomeComponent>;

  afterEach(() => {
    localStorage.removeItem('currentUser');
  });

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [
        { provide: ChatNotificationService, useValue: { count: 0 } },
        { provide: OpeningNotificationService, useValue: { count: 0 } }
      ],
      declarations: [HomeComponent],
      imports: [HttpClientTestingModule],
      schemas: [CUSTOM_ELEMENTS_SCHEMA]
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(HomeComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should show welcome message with logged in user name', () => {
    localStorage.setItem('currentUser', JSON.stringify({ name: 'Vedant', email: 'vedant@example.com' }));

    fixture = TestBed.createComponent(HomeComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(component.currentUserName).toBe('Vedant');
    expect(compiled.textContent).toContain('Welcome Vedant');
  });

  it('should use email username when saved user has no name', () => {
    localStorage.setItem('currentUser', JSON.stringify({ email: 'vedant@example.com' }));

    fixture = TestBed.createComponent(HomeComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();

    expect(component.currentUserName).toBe('vedant');
  });

  it('should ignore invalid saved user data', () => {
    localStorage.setItem('currentUser', 'invalid-json');

    fixture = TestBed.createComponent(HomeComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();

    expect(component.currentUserName).toBe('');
  });
});
