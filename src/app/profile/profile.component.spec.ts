import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ProfileComponent } from './profile.component';
import { ProfileService } from './profile.service';
import { ActivatedRoute } from '@angular/router';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { FormsModule } from '@angular/forms';
import { of, throwError } from 'rxjs';

describe('ProfileComponent', () => {
  let component: ProfileComponent;
  let fixture: ComponentFixture<ProfileComponent>;
  let profileService: jasmine.SpyObj<ProfileService>;
  let activatedRoute: any;

  beforeEach(async () => {
    const profileServiceSpy = jasmine.createSpyObj('ProfileService', ['createProfile']);
    const activatedRouteMock = {
      queryParams: of({})
    };

    await TestBed.configureTestingModule({
      declarations: [ProfileComponent],
      imports: [HttpClientTestingModule, FormsModule],
      providers: [
        { provide: ProfileService, useValue: profileServiceSpy },
        { provide: ActivatedRoute, useValue: activatedRouteMock }
      ]
    }).compileComponents();

    profileService = TestBed.inject(ProfileService) as jasmine.SpyObj<ProfileService>;
    activatedRoute = TestBed.inject(ActivatedRoute);
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(ProfileComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('initialization', () => {
    it('should initialize profile with empty values', () => {
      expect(component.profile.name).toBe('');
      expect(component.profile.email).toBe('');
      expect(component.profile.phone).toBe('');
      expect(component.profile.password).toBe('');
    });

    it('should initialize submitted as false', () => {
      expect(component.submitted).toBe(false);
    });

    it('should initialize isSubmitting as false', () => {
      expect(component.isSubmitting).toBe(false);
    });

    it('should initialize success and error messages as empty', () => {
      expect(component.successMsg).toBe('');
      expect(component.errorMsg).toBe('');
    });

    it('should check create mode from query params', () => {
      activatedRoute.queryParams = of({ mode: 'create' });
      component.ngOnInit();
      expect(component.isCreateMode).toBe(true);
    });

    it('should not be in create mode by default', () => {
      activatedRoute.queryParams = of({});
      component.ngOnInit();
      expect(component.isCreateMode).toBe(false);
    });
  });

  describe('onFileChange', () => {
    it('should set resume file when file is selected for resume', () => {
      const mockFile = new File(['resume content'], 'resume.pdf');
      const event = new Event('change');
      const input = document.createElement('input');
      input.type = 'file';
      Object.defineProperty(input, 'files', {
        value: [mockFile],
        writable: false
      });
      Object.defineProperty(event, 'target', { value: input, enumerable: true });

      component.onFileChange(event, 'resume');

      expect(component.resumeFile).toBe(mockFile);
    });

    it('should set cover letter file when file is selected', () => {
      const mockFile = new File(['cover letter content'], 'cover.pdf');
      const event = new Event('change');
      const input = document.createElement('input');
      input.type = 'file';
      Object.defineProperty(input, 'files', {
        value: [mockFile],
        writable: false
      });
      Object.defineProperty(event, 'target', { value: input, enumerable: true });

      component.onFileChange(event, 'coverLetter');

      expect(component.coverLetterFile).toBe(mockFile);
    });

    it('should not set file if no file is selected', () => {
      const event = new Event('change');
      const input = document.createElement('input');
      input.type = 'file';
      Object.defineProperty(input, 'files', {
        value: [],
        writable: false
      });
      Object.defineProperty(event, 'target', { value: input, enumerable: true });

      component.onFileChange(event, 'resume');

      expect(component.resumeFile).toBeUndefined();
    });
  });

  describe('onSubmit', () => {
    beforeEach(() => {
      component.profile = {
        name: 'John Doe',
        email: 'john@example.com',
        phone: '1234567890',
        password: 'password123'
      };
    });

    it('should not submit if form is invalid', () => {
      const mockForm = { valid: false };
      component.onSubmit(mockForm);

      expect(profileService.createProfile).not.toHaveBeenCalled();
    });

    it('should require name, email, and password after trimming', () => {
      const mockForm = {
        valid: true,
        invalid: false,
        control: {
          markAllAsTouched: jasmine.createSpy('markAllAsTouched')
        }
      };

      component.profile = {
        name: '   ',
        email: 'john@example.com',
        phone: '1234567890',
        password: 'password123'
      };

      component.onSubmit(mockForm);

      expect(profileService.createProfile).not.toHaveBeenCalled();
      expect(mockForm.control.markAllAsTouched).toHaveBeenCalled();
      expect(component.errorMsg).toBe('Name, Email Id, and Password are required.');
    });

    it('should set submitted to true', () => {
      const mockForm = { valid: true, resetForm: jasmine.createSpy('resetForm') };
      const mockResponse = { message: 'Profile created successfully' };

      profileService.createProfile.and.returnValue(of(mockResponse));

      component.onSubmit(mockForm);

      expect(component.submitted).toBe(true);
    });

    it('should clear messages before submission', () => {
      component.successMsg = 'Old success';
      component.errorMsg = 'Old error';

      const mockForm = { valid: true, resetForm: jasmine.createSpy('resetForm') };
      const mockResponse = { message: 'Profile created successfully' };

      profileService.createProfile.and.returnValue(of(mockResponse));

      component.onSubmit(mockForm);

      expect(component.successMsg).toBe('Profile created successfully');
      expect(component.errorMsg).toBe('');
    });

    it('should submit profile with basic information', () => {
      const mockForm = { valid: true, resetForm: jasmine.createSpy('resetForm') };
      const mockResponse = { message: 'Profile created successfully' };

      profileService.createProfile.and.returnValue(of(mockResponse));

      component.profile = {
        name: 'John Doe',
        email: 'john@example.com',
        phone: '1234567890',
        password: 'password123'
      };

      component.onSubmit(mockForm);

      expect(profileService.createProfile).toHaveBeenCalled();
      const call = profileService.createProfile.calls.mostRecent();
      const formData = call.args[0];
      expect(formData.get('name')).toBe('John Doe');
      expect(formData.get('email')).toBe('john@example.com');
    });

    it('should submit profile with resume file', () => {
      const mockForm = { valid: true, resetForm: jasmine.createSpy('resetForm') };
      const mockResponse = { message: 'Profile created successfully' };
      const mockFile = new File(['resume content'], 'resume.pdf');

      profileService.createProfile.and.returnValue(of(mockResponse));

      component.profile = {
        name: 'John Doe',
        email: 'john@example.com',
        phone: '1234567890',
        password: 'password123'
      };
      component.resumeFile = mockFile;

      component.onSubmit(mockForm);

      const call = profileService.createProfile.calls.mostRecent();
      const formData = call.args[0];
      expect(formData.get('resume')).toBe(mockFile);
    });

    it('should submit profile with cover letter file', () => {
      const mockForm = { valid: true, resetForm: jasmine.createSpy('resetForm') };
      const mockResponse = { message: 'Profile created successfully' };
      const mockFile = new File(['cover letter content'], 'cover.pdf');

      profileService.createProfile.and.returnValue(of(mockResponse));

      component.profile = {
        name: 'John Doe',
        email: 'john@example.com',
        phone: '1234567890',
        password: 'password123'
      };
      component.coverLetterFile = mockFile;

      component.onSubmit(mockForm);

      const call = profileService.createProfile.calls.mostRecent();
      const formData = call.args[0];
      expect(formData.get('coverLetter')).toBe(mockFile);
    });

    it('should display success message on successful submission', () => {
      const mockForm = { valid: true, resetForm: jasmine.createSpy('resetForm') };
      const mockResponse = { message: 'Profile submitted successfully!' };

      profileService.createProfile.and.returnValue(of(mockResponse));

      component.profile = {
        name: 'John Doe',
        email: 'john@example.com',
        phone: '1234567890',
        password: 'password123'
      };

      component.onSubmit(mockForm);

      expect(component.successMsg).toBe('Profile submitted successfully!');
    });

    it('should reset form after successful submission', () => {
      const mockForm = { valid: true, resetForm: jasmine.createSpy('resetForm') };
      const mockResponse = { message: 'Profile created' };

      profileService.createProfile.and.returnValue(of(mockResponse));

      component.onSubmit(mockForm);

      expect(mockForm.resetForm).toHaveBeenCalled();
    });

    it('should clear files after successful submission', () => {
      const mockForm = { valid: true, resetForm: jasmine.createSpy('resetForm') };
      const mockResponse = { message: 'Profile created' };

      profileService.createProfile.and.returnValue(of(mockResponse));

      component.resumeFile = new File(['resume'], 'resume.pdf');
      component.coverLetterFile = new File(['cover'], 'cover.pdf');

      component.onSubmit(mockForm);

      expect(component.resumeFile).toBeUndefined();
      expect(component.coverLetterFile).toBeUndefined();
    });

    it('should set isSubmitting to false after successful submission', () => {
      const mockForm = { valid: true, resetForm: jasmine.createSpy('resetForm') };
      const mockResponse = { message: 'Profile created' };

      profileService.createProfile.and.returnValue(of(mockResponse));

      component.onSubmit(mockForm);

      expect(component.isSubmitting).toBe(false);
    });

    it('should display error message on submission failure', () => {
      const mockForm = { valid: true, resetForm: jasmine.createSpy('resetForm') };
      const mockError = { error: { error: 'Email already exists' } };

      profileService.createProfile.and.returnValue(throwError(mockError));

      component.profile = {
        name: 'John Doe',
        email: 'john@example.com',
        phone: '1234567890',
        password: 'password123'
      };

      component.onSubmit(mockForm);

      expect(component.errorMsg).toBe('Email already exists');
    });

    it('should display generic error on submission failure without details', () => {
      const mockForm = { valid: true, resetForm: jasmine.createSpy('resetForm') };
      const mockError = { error: {} };

      profileService.createProfile.and.returnValue(throwError(mockError));

      component.profile = {
        name: 'John Doe',
        email: 'john@example.com',
        phone: '1234567890',
        password: 'password123'
      };

      component.onSubmit(mockForm);

      expect(component.errorMsg).toBe('Submission failed.');
    });

    it('should set isSubmitting to false on submission error', () => {
      const mockForm = { valid: true, resetForm: jasmine.createSpy('resetForm') };
      const mockError = { error: { error: 'Error' } };

      profileService.createProfile.and.returnValue(throwError(mockError));

      component.onSubmit(mockForm);

      expect(component.isSubmitting).toBe(false);
    });
  });
});
