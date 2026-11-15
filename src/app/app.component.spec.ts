/// <reference types="jasmine" />

import { TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { Router } from '@angular/router';
import { AppComponent } from './app.component';
import { LogoutComponent } from './auth/logout/logout.component';
import { Component, Input } from '@angular/core';
import { ChatNotificationService } from './chat/chat-notification.service';
import { OpeningNotificationService } from './opening-post/opening-notification.service';

@Component({ selector: 'app-chat-dock', template: '' })
class ChatDockStubComponent { @Input() active = true; }

describe('AppComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [
        { provide: ChatNotificationService, useValue: { count: 0 } },
        { provide: OpeningNotificationService, useValue: { count: 0 } }
      ],
      imports: [
        RouterTestingModule
      ],
      declarations: [
        AppComponent,
        LogoutComponent,
        ChatDockStubComponent
      ],
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(AppComponent);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it(`should have as title 'ReferralProject'`, () => {
    const fixture = TestBed.createComponent(AppComponent);
    const app = fixture.componentInstance;
    expect(app.title).toEqual('ReferralProject');
  });

  it('should hide nav on login page', () => {
    const fixture = TestBed.createComponent(AppComponent);
    const app = fixture.componentInstance;
    const router = TestBed.inject(Router);

    spyOnProperty(router, 'url', 'get').and.returnValue('/login');

    expect(app.showNav).toBe(false);
  });

  it('should show nav outside login page', () => {
    const fixture = TestBed.createComponent(AppComponent);
    const app = fixture.componentInstance;
    const router = TestBed.inject(Router);

    spyOnProperty(router, 'url', 'get').and.returnValue('/home');

    expect(app.showNav).toBe(true);
  });

  it('should hide login link on openings page', () => {
    const fixture = TestBed.createComponent(AppComponent);
    const app = fixture.componentInstance;
    const router = TestBed.inject(Router);

    spyOnProperty(router, 'url', 'get').and.returnValue('/openings');

    expect(app.showLoginLink).toBe(false);
  });

  it('should show login link outside openings page', () => {
    const fixture = TestBed.createComponent(AppComponent);
    const app = fixture.componentInstance;
    const router = TestBed.inject(Router);

    spyOnProperty(router, 'url', 'get').and.returnValue('/home');

    expect(app.showLoginLink).toBe(true);
  });

  it('should hide profile and openings links on openings page', () => {
    const fixture = TestBed.createComponent(AppComponent);
    const app = fixture.componentInstance;
    const router = TestBed.inject(Router);

    spyOnProperty(router, 'url', 'get').and.returnValue('/openings');

    expect(app.showMainNavLinks).toBe(false);
  });

  it('should show profile and openings links outside openings page', () => {
    const fixture = TestBed.createComponent(AppComponent);
    const app = fixture.componentInstance;
    const router = TestBed.inject(Router);

    spyOnProperty(router, 'url', 'get').and.returnValue('/home');

    expect(app.showMainNavLinks).toBe(true);
  });
});
