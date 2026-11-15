import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { ProfileService } from './profile.service';

describe('ProfileService', () => {
  let service: ProfileService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [ProfileService]
    });
    service = TestBed.inject(ProfileService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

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
