import { Component, Input } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { ChatDockComponent } from './chat-dock.component';
import { ChatNotificationService } from './chat-notification.service';

@Component({ selector: 'app-chat', template: '<textarea aria-label="Draft"></textarea>' })
class ChatStubComponent { @Input() floating = false; @Input() active = true; }

describe('ChatDockComponent', () => {
  let fixture: ComponentFixture<ChatDockComponent>;
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [{ provide: ChatNotificationService, useValue: { count: 0 } }],
      imports: [RouterTestingModule], declarations: [ChatDockComponent, ChatStubComponent]
    }).compileComponents();
    fixture = TestBed.createComponent(ChatDockComponent);
    fixture.detectChanges();
  });

  it('opens the dropdown from the navigation chat icon', () => {
    fixture.nativeElement.querySelector('.chat-launcher').click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.chat-dock').hidden).toBe(false);
    expect(fixture.nativeElement.querySelector('app-chat')).toBeTruthy();
  });

  it('dismisses the dropdown when clicking outside and preserves its draft', () => {
    fixture.componentInstance.open();
    fixture.detectChanges();
    const textarea = fixture.nativeElement.querySelector('textarea');
    textarea.value = 'Keep this draft';
    document.body.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.chat-dock').hidden).toBe(true);
    fixture.nativeElement.querySelector('.chat-launcher').click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('textarea').value).toBe('Keep this draft');
  });

  it('toggles with the icon and closes with Escape', () => {
    const icon = fixture.nativeElement.querySelector('.chat-launcher');
    icon.click();
    fixture.detectChanges();
    expect(icon.getAttribute('aria-expanded')).toBe('true');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    fixture.detectChanges();
    expect(icon.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(icon);
    icon.click();
    fixture.detectChanges();
    icon.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.chat-dock').hidden).toBe(true);
  });

  it('keeps the conversation and draft mounted when minimized and resumed', () => {
    fixture.componentInstance.open();
    fixture.detectChanges();
    const textarea = fixture.nativeElement.querySelector('textarea');
    textarea.value = 'My unfinished message';
    fixture.nativeElement.querySelector('[aria-label="Minimize chat"]').click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.chat-dock').hidden).toBe(true);
    fixture.nativeElement.querySelector('.chat-launcher').click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('textarea')).toBe(textarea);
    expect(textarea.value).toBe('My unfinished message');
  });

  it('destroys the conversation when closed', () => {
    fixture.componentInstance.open();
    fixture.detectChanges();
    fixture.nativeElement.querySelector('[aria-label="Close chat"]').click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('app-chat')).toBeNull();
    expect(fixture.nativeElement.querySelector('.chat-launcher')).toBeTruthy();
  });
});
