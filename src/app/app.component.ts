import { Component } from '@angular/core';
import { Router } from '@angular/router';

@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css']
})
export class AppComponent {
  title = 'ReferralProject';

  constructor(private router: Router) {}

  get showNav(): boolean {
    return !this.router.url.startsWith('/login');
  }

  get showLoginLink(): boolean {
    return !this.router.url.startsWith('/openings');
  }

  get showMainNavLinks(): boolean {
    return !this.router.url.startsWith('/openings');
  }
}
