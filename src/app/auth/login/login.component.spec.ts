import { ComponentFixture, TestBed } from '@angular/core/testing';
import { LoginComponent } from './login.component';
import { LoginService } from './login.service';
import { Router } from '@angular/router';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { FormsModule } from '@angular/forms';
import { of, throwError } from 'rxjs';

describe('LoginComponent', () => {
  let component: LoginComponent;
  let fixture: ComponentFixture<LoginComponent>;
  let loginService: jasmine.SpyObj<LoginService>;
  let router: jasmine.SpyObj<Router>;

  beforeEach(async () => {
    const loginServiceSpy = jasmine.createSpyObj('LoginService', ['login']);
    const routerSpy = jasmine.createSpyObj('Router', ['navigate']);

    await TestBed.configureTestingModule({
      declarations: [LoginComponent],
      imports: [HttpClientTestingModule, FormsModule],
      providers: [
        { provide: LoginService, useValue: loginServiceSpy },
        { provide: Router, useValue: routerSpy }
      ]
    }).compileComponents();

    loginService = TestBed.inject(LoginService) as jasmine.SpyObj<LoginService>;
    router = TestBed.inject(Router) as jasmine.SpyObj<Router>;
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(LoginComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('initialization', () => {
    it('should initialize with empty user object', () => {
      expect(component.user.email).toBe('');
      expect(component.user.password).toBe('');
      expect(component.user.referralCode).toBe('');
      expect(component.user.rememberMe).toBe(false);
    });

    it('should initialize passwordVisible as false', () => {
      expect(component.passwordVisible).toBe(false);
    });

    it('should initialize errorMessage as empty string', () => {
      expect(component.errorMessage).toBe('');
    });

    it('should initialize isLoading as false', () => {
      expect(component.isLoading).toBe(false);
    });
  });

  describe('onSubmit', () => {
    it('should call loginService.login with user credentials when form is valid', () => {
      const mockResponse = {
        token: 'test_token',
        user: { _id: '1', email: 'test@example.com', name: 'Test User' }
      };

      loginService.login.and.returnValue(of(mockResponse));

      component.user = {
        email: 'test@example.com',
        password: 'password123',
        referralCode: '',
        rememberMe: false
      };

      const mockForm = { valid: true };
      component.onSubmit(mockForm);

      expect(loginService.login).toHaveBeenCalledWith(component.user);
    });

    it('should store token and user in localStorage on successful login', () => {
      const mockResponse = {
        token: 'test_token',
        user: { _id: '1', email: 'test@example.com', name: 'Test User' }
      };

      loginService.login.and.returnValue(of(mockResponse));
      spyOn(localStorage, 'setItem');

      component.user = {
        email: 'test@example.com',
        password: 'password123',
        referralCode: '',
        rememberMe: false
      };

      const mockForm = { valid: true };
      component.onSubmit(mockForm);

      expect(localStorage.setItem).toHaveBeenCalledWith('authToken', 'test_token');
      expect(localStorage.setItem).toHaveBeenCalledWith(
        'currentUser',
        JSON.stringify({ _id: '1', email: 'test@example.com', name: 'Test User' })
      );
    });

    it('should navigate to home on successful login', () => {
      const mockResponse = {
        token: 'test_token',
        user: { _id: '1', email: 'test@example.com' }
      };

      loginService.login.and.returnValue(of(mockResponse));

      component.user = {
        email: 'test@example.com',
        password: 'password123',
        referralCode: '',
        rememberMe: false
      };

      const mockForm = { valid: true };
      component.onSubmit(mockForm);

      expect(router.navigate).toHaveBeenCalledWith(['/home']);
    });

    it('should set isLoading to false after successful login', () => {
      const mockResponse = {
        token: 'test_token',
        user: { _id: '1', email: 'test@example.com' }
      };

      loginService.login.and.returnValue(of(mockResponse));

      component.user = {
        email: 'test@example.com',
        password: 'password123',
        referralCode: '',
        rememberMe: false
      };

      const mockForm = { valid: true };
      component.onSubmit(mockForm);

      expect(component.isLoading).toBe(false);
    });

    it('should display error message on login failure', () => {
      const mockError = { error: { error: 'Invalid credentials' } };
      loginService.login.and.returnValue(throwError(mockError));

      component.user = {
        email: 'test@example.com',
        password: 'wrongpassword',
        referralCode: '',
        rememberMe: false
      };

      const mockForm = { valid: true };
      component.onSubmit(mockForm);

      expect(component.errorMessage).toBe('Invalid credentials');
    });

    it('should display generic error message when no error details provided', () => {
      const mockError = { error: {} };
      loginService.login.and.returnValue(throwError(mockError));

      component.user = {
        email: 'test@example.com',
        password: 'wrongpassword',
        referralCode: '',
        rememberMe: false
      };

      const mockForm = { valid: true };
      component.onSubmit(mockForm);

      expect(component.errorMessage).toBe('Login failed. Please try again.');
    });

    it('should set isLoading to false on login error', () => {
      const mockError = { error: { error: 'Login failed' } };
      loginService.login.and.returnValue(throwError(mockError));

      component.user = {
        email: 'test@example.com',
        password: 'wrongpassword',
        referralCode: '',
        rememberMe: false
      };

      const mockForm = { valid: true };
      component.onSubmit(mockForm);

      expect(component.isLoading).toBe(false);
    });

    it('should not call loginService when form is invalid', () => {
      const mockForm = { valid: false };
      component.onSubmit(mockForm);

      expect(loginService.login).not.toHaveBeenCalled();
    });

    it('should clear error message before attempting login', () => {
      component.errorMessage = 'Previous error';
      const mockResponse = {
        token: 'test_token',
        user: { _id: '1', email: 'test@example.com' }
      };

      loginService.login.and.returnValue(of(mockResponse));

      component.user = {
        email: 'test@example.com',
        password: 'password123',
        referralCode: '',
        rememberMe: false
      };

      const mockForm = { valid: true };
      component.onSubmit(mockForm);

      expect(component.errorMessage).toBe('');
    });
  });

  describe('togglePasswordVisibility', () => {
    it('should toggle passwordVisible property', () => {
      expect(component.passwordVisible).toBe(false);
      component.togglePasswordVisibility();
      expect(component.passwordVisible).toBe(true);
      component.togglePasswordVisibility();
      expect(component.passwordVisible).toBe(false);
    });

    it('should change input type to text when password is visible', () => {
      const passwordInput = fixture.nativeElement.querySelector('#password') as HTMLInputElement;
      const passwordIcon = fixture.nativeElement.querySelector('#password-icon') as HTMLElement;

      component.togglePasswordVisibility();

      expect(passwordInput.type).toBe('text');
      expect(passwordIcon.className).toContain('fa-eye-slash');
    });

    it('should change input type back to password when hidden', () => {
      const passwordInput = fixture.nativeElement.querySelector('#password') as HTMLInputElement;
      const passwordIcon = fixture.nativeElement.querySelector('#password-icon') as HTMLElement;

      component.passwordVisible = true;
      passwordInput.type = 'text';
      passwordIcon.className = 'fas fa-eye-slash';
      component.togglePasswordVisibility();

      expect(passwordInput.type).toBe('password');
      expect(passwordIcon.className).toContain('fa-eye');
    });
  });

  describe('navigateToCreateAccount', () => {
    it('should prevent default event', () => {
      const mockEvent = new Event('click');
      spyOn(mockEvent, 'preventDefault');

      component.navigateToCreateAccount(mockEvent);

      expect(mockEvent.preventDefault).toHaveBeenCalled();
    });

    it('should navigate to profile with create mode', () => {
      const mockEvent = new Event('click');

      component.navigateToCreateAccount(mockEvent);

      expect(router.navigate).toHaveBeenCalledWith(['/profile'], {
        queryParams: { mode: 'create' }
      });
    });
  });
});
