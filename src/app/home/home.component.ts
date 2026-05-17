import { Component, OnInit } from '@angular/core';

@Component({
  selector: 'app-home',
  templateUrl: './home.component.html',
  styleUrls: ['./home.component.css']
})
export class HomeComponent implements OnInit {
  currentUserName = '';

  constructor() { }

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
        return name;
      }

      return user?.email?.split('@')[0]?.trim() || '';
    } catch {
      return '';
    }
  }
}
