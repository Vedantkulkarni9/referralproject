import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class LoginService {
  private apiUrl = 'http://localhost:3000/api/profile';
  private authUrl = 'http://localhost:3000/api/auth';

  constructor(private http: HttpClient) {}

  createProfile(formData: FormData): Observable<any> {
    return this.http.post(this.apiUrl, formData);
  }

  login(credentials: {
    email: string;
    password: string;
    referralCode?: string;
    rememberMe?: boolean;
  }): Observable<any> {
    return this.http.post(`${this.authUrl}/login`, credentials);
  }
}
