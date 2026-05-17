import { Component, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { LoginService } from '../auth/login/login.service';

@Component({
  selector: 'app-profile',
  templateUrl: './profile.component.html',
  styleUrls: ['./profile.component.css']
})
export class ProfileComponent implements OnInit {

  profile = {
    name: '',
    email: '',
    phone: '',
    password: ''
  };

  resumeFile?: File;
  coverLetterFile?: File;
  submitted = false;
  isSubmitting = false;
  successMsg = '';
  errorMsg = '';
  isCreateMode = false;

  constructor(
    private loginService: LoginService,
    private route: ActivatedRoute
  ) {}

  ngOnInit(): void {
    this.route.queryParams.subscribe(params => {
      this.isCreateMode = params['mode'] === 'create';
    });
  }

  onFileChange(event: Event, type: 'resume' | 'coverLetter'): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      if (type === 'resume') {
        this.resumeFile = input.files[0];
      } else {
        this.coverLetterFile = input.files[0];
      }
    }
  }

  onSubmit(form: any): void {

    this.submitted = true;
    this.successMsg = '';
    this.errorMsg = '';

    if (form.invalid || !this.hasRequiredProfileFields()) {
      form.control?.markAllAsTouched();
      this.errorMsg = 'Name, Email Id, and Password are required.';
      return;
    }

    if (form.valid) {
      this.isSubmitting = true;

      const formData = new FormData();

      formData.append('name', this.profile.name.trim());
      formData.append('email', this.profile.email.trim());
      formData.append('phone', this.profile.phone);
      formData.append('password', this.profile.password);

      if (this.resumeFile) {
        formData.append('resume', this.resumeFile);
      }

      if (this.coverLetterFile) {
        formData.append('coverLetter', this.coverLetterFile);
      }
      this.loginService.createProfile(formData).subscribe({

        next: (res: any) => {
          this.successMsg = res?.message || 'Profile submitted successfully!';
          this.isSubmitting = false;
          form.resetForm();
          this.resumeFile = undefined;
          this.coverLetterFile = undefined;
        },

        error: (err: any) => {
          this.errorMsg = err?.error?.error || 'Submission failed.';
          this.isSubmitting = false;
        }

      });
    }
  }

  private hasRequiredProfileFields(): boolean {
    return Boolean(
      this.profile.name.trim() &&
      this.profile.email.trim() &&
      this.profile.password.trim()
    );
  }
}
