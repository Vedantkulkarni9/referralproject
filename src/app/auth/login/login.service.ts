import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class LoginService {
  private authUrl = 'http://localhost:3000/api/auth';

  constructor(private http: HttpClient) {}

  login(credentials: {
    email: string;
    password: string;
    referralCode?: string;
    rememberMe?: boolean;
  }): Observable<any> {
    return this.http.post(`${this.authUrl}/login`, credentials);
  }
}
