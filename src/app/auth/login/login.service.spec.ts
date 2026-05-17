import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { LoginService } from './login.service';

describe('LoginService', () => {
  let service: LoginService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [LoginService]
    });
    service = TestBed.inject(LoginService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  describe('login', () => {
    it('should send login request with credentials', () => {
      const mockCredentials = {
        email: 'test@example.com',
        password: 'password123',
        referralCode: 'REF123',
        rememberMe: true
      };

      const mockResponse = {
        token: 'auth_token_123',
        user: { _id: '1', email: 'test@example.com', name: 'Test User' }
      };

      service.login(mockCredentials).subscribe((response) => {
        expect(response.token).toBe('auth_token_123');
        expect(response.user.email).toBe('test@example.com');
      });

      const req = httpMock.expectOne('http://localhost:3000/api/auth/login');
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual(mockCredentials);
      req.flush(mockResponse);
    });

    it('should handle login error', () => {
      const mockCredentials = {
        email: 'test@example.com',
        password: 'wrongpassword'
      };

      const mockError = { error: 'Invalid credentials' };

      service.login(mockCredentials).subscribe(
        () => fail('should have failed with 401 error'),
        (error) => {
          expect(error.status).toBe(401);
        }
      );

      const req = httpMock.expectOne('http://localhost:3000/api/auth/login');
      req.flush(mockError, { status: 401, statusText: 'Unauthorized' });
    });
  });

  describe('createProfile', () => {
    it('should send profile creation request with FormData', () => {
      const formData = new FormData();
      formData.append('name', 'John Doe');
      formData.append('email', 'john@example.com');
      formData.append('phone', '1234567890');
      formData.append('password', 'password123');

      const mockResponse = {
        message: 'Profile created successfully',
        profile: { _id: '1', name: 'John Doe', email: 'john@example.com' }
      };

      service.createProfile(formData).subscribe((response) => {
        expect(response.message).toBe('Profile created successfully');
        expect(response.profile.name).toBe('John Doe');
      });

      const req = httpMock.expectOne('http://localhost:3000/api/profile');
      expect(req.request.method).toBe('POST');
      req.flush(mockResponse);
    });

    it('should handle profile creation error', () => {
      const formData = new FormData();
      formData.append('name', '');

      const mockError = { error: 'Invalid form data' };

      service.createProfile(formData).subscribe(
        () => fail('should have failed with 400 error'),
        (error) => {
          expect(error.status).toBe(400);
        }
      );

      const req = httpMock.expectOne('http://localhost:3000/api/profile');
      req.flush(mockError, { status: 400, statusText: 'Bad Request' });
    });
  });
});
