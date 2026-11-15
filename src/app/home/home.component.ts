import { Component, OnInit } from '@angular/core';
import { ChatNotificationService } from '../chat/chat-notification.service';
import { OpeningNotificationService } from '../opening-post/opening-notification.service';

@Component({
  selector: 'app-home',
  templateUrl: './home.component.html',
  styleUrls: ['./home.component.css']
})
export class HomeComponent implements OnInit {
  currentUserName = '';

  constructor(public notifications: ChatNotificationService, public openingNotifications: OpeningNotificationService) { }

  ngOnInit(): void {
    this.currentUserName = this.getCurrentUserName();
  }

  private getCurrentUserName(): string {
    const savedUser = localStorage.getItem('currentUser');

    if (!savedUser) {
      return '';
    }

    try {
      const user = JSON.parse(savedUser);
      const name = user?.name?.trim();

      if (name) {
        return name.split(/\s+/)[0];
      }

      return user?.email?.split('@')[0]?.trim() || '';
    } catch {
      return '';
    }
  }
}
