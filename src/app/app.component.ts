import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { ChatNotificationService } from './chat/chat-notification.service';
import { OpeningNotificationService } from './opening-post/opening-notification.service';

@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css']
})
export class AppComponent {
  title = 'ReferralProject';

  constructor(private router: Router, public notifications: ChatNotificationService,
    public openingNotifications: OpeningNotificationService) {}

  get showNav(): boolean {
    return !this.router.url.startsWith('/login');
  }

  get showChatDock(): boolean {
    return this.showNav && !!localStorage.getItem('authToken');
  }

  get onChatPage(): boolean {
    return this.router.url.split('?')[0] === '/chat';
  }

  get welcomeName(): string {
    const page = this.router.url.split(/[?#]/)[0];
    if (!['/chat', '/openings'].includes(page) || !localStorage.getItem('authToken')) return '';
    try {
      const user = JSON.parse(localStorage.getItem('currentUser') || 'null');
      const name = typeof user?.name === 'string' ? user.name.trim() : '';
      if (name) return name.split(/\s+/)[0];
      return typeof user?.email === 'string' ? user.email.split('@')[0].trim() : '';
    } catch {
      return '';
    }
  }

  get showLoginLink(): boolean {
    return !this.router.url.startsWith('/openings');
  }

  get showMainNavLinks(): boolean {
    return !this.router.url.startsWith('/openings');
  }
}
