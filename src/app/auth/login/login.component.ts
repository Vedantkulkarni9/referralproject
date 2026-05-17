import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { LoginService } from './login.service';

@Component({
  selector: 'app-login',
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.css']
})
export class LoginComponent {

  user = {
    email: '',
    password: '',
    referralCode: '',
    rememberMe: false
  };

  passwordVisible = false;
  errorMessage = '';
  isLoading = false;

  constructor(
    private loginService: LoginService,
    private router: Router
  ) {}

  onSubmit(form: any) {
    if (form.valid) {
      this.errorMessage = '';
      this.isLoading = true;

      this.loginService.login(this.user).subscribe({
        next: (response) => {
          localStorage.setItem('authToken', response.token);
          localStorage.setItem('currentUser', JSON.stringify(response.user));
          this.isLoading = false;
          this.router.navigate(['/home']);
        },
        error: (error) => {
          this.errorMessage = error.error?.error || 'Login failed. Please try again.';
          this.isLoading = false;
        }
      });
    }
  }

  togglePasswordVisibility() {
    this.passwordVisible = !this.passwordVisible;
    const passwordInput = document.getElementById('password') as HTMLInputElement;
    const passwordIcon = document.getElementById('password-icon') as HTMLElement;

    if (this.passwordVisible) {
      passwordInput.type = 'text';
      passwordIcon.className = 'fas fa-eye-slash';
    } else {
      passwordInput.type = 'password';
      passwordIcon.className = 'fas fa-eye';
    }
  }

  navigateToCreateAccount(event: Event) {
    event.preventDefault();
    this.router.navigate(['/profile'], { queryParams: { mode: 'create' } });
  }
}
