import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class OpeningPostService {
  private apiUrl = 'http://localhost:3000/api/openings';

  constructor(private http: HttpClient) {}

  deleteOpening(id: string): Observable<any> {
    return this.http.delete(`${this.apiUrl}/${id}`);
  }

  getOpenings(): Observable<any> {
    return this.http.get(this.apiUrl);
  }

  createOpening(formData: FormData): Observable<any> {
    return this.http.post(this.apiUrl, formData, {
      headers: new HttpHeaders({ Authorization: `Bearer ${localStorage.getItem('authToken') || ''}` })
    });
  }

  likeOpening(id: string): Observable<any> {
    return this.http.post(`${this.apiUrl}/${id}/like`, {});
  }

  unlikeOpening(id: string): Observable<any> {
    return this.http.post(`${this.apiUrl}/${id}/unlike`, {});
  }

  addComment(id: string, comment: string): Observable<any> {
    return this.http.post(`${this.apiUrl}/${id}/comments`, { comment });
  }

  updateOpening(id: string, text: string): Observable<any> {
    return this.http.put(`${this.apiUrl}/${id}`, { text });
  }
}
