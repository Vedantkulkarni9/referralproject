import { Component, ElementRef, HostListener, Input, ViewChild } from '@angular/core';
import { ChatNotificationService } from './chat-notification.service';

@Component({
  selector: 'app-chat-dock',
  templateUrl: './chat-dock.component.html',
  styleUrls: ['./chat-dock.component.css']
})
export class ChatDockComponent {
  @Input() active = true;
  @ViewChild('launcher') launcher?: ElementRef<HTMLButtonElement>;
  opened = false;
  minimized = false;

  constructor(private element: ElementRef<HTMLElement>, public notifications: ChatNotificationService) {}

  toggle(): void {
    if (this.opened && !this.minimized) this.minimized = true;
    else this.open();
  }

  @HostListener('document:click', ['$event'])
  onOutsideClick(event: MouseEvent): void {
    if (this.opened && !this.element.nativeElement.contains(event.target as Node)) this.minimized = true;
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (!this.opened || this.minimized) return;
    this.minimized = true;
    this.launcher?.nativeElement.focus();
  }

  open(): void {
    this.opened = true;
    this.minimized = false;
  }

  close(): void {
    this.opened = false;
    this.minimized = false;
  }
}
