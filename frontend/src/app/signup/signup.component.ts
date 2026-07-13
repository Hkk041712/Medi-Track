import { Component } from '@angular/core';
import { 
  FormBuilder, 
  FormGroup, 
  Validators, 
  ReactiveFormsModule,
  AbstractControl,
  ValidationErrors 
} from '@angular/forms';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { HttpClient, HttpClientModule } from '@angular/common/http';

@Component({
  selector: 'app-signup',
  imports: [CommonModule, ReactiveFormsModule, RouterLink, HttpClientModule], 
  templateUrl: './signup.component.html',
  styleUrls: ['./signup.component.css']
})
export class SignupComponent {
  signupForm: FormGroup;
  showPassword = false;
  showConfirmPassword = false;
  isLoading = false;
  errorMessage = '';

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private http: HttpClient 
  ) {
    this.signupForm = this.fb.group({
      firstName: ['', [Validators.required, Validators.minLength(2), Validators.pattern('^[a-zA-Z ]*$')]],
      lastName: ['', [Validators.required, Validators.minLength(2), Validators.pattern('^[a-zA-Z ]*$')]],
      email: ['', [Validators.required, Validators.email, this.gmailValidator]],
      password: ['', [
        Validators.required,
        Validators.minLength(8),
        Validators.pattern('^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[@$!%*?&])[A-Za-z\\d@$!%*?&]{8,}$')
      ]],
      confirmPassword: ['', Validators.required]
    }, { validators: this.passwordMatchValidator });
  }

  gmailValidator(control: AbstractControl): ValidationErrors | null {
    const email = control.value;
    if (email && !email.toLowerCase().endsWith('@gmail.com')) {
      return { gmailDomain: true };
    }
    return null;
  }

  passwordMatchValidator(group: AbstractControl): ValidationErrors | null {
    const password = group.get('password')?.value;
    const confirmPassword = group.get('confirmPassword')?.value;
    return password === confirmPassword ? null : { passwordMismatch: true };
  }

  togglePasswordVisibility(): void {
    this.showPassword = !this.showPassword;
  }

  toggleConfirmPasswordVisibility(): void {
    this.showConfirmPassword = !this.showConfirmPassword;
  }

  getPasswordRequirements() {
    const password = this.signupForm.get('password')?.value || '';
    return {
      length: password.length >= 8,
      lowercase: /[a-z]/.test(password),
      uppercase: /[A-Z]/.test(password),
      number: /\d/.test(password),
      special: /[@$!%*?&]/.test(password)
    };
  }

  get firstName() { return this.signupForm.get('firstName'); }
  get lastName() { return this.signupForm.get('lastName'); }
  get email() { return this.signupForm.get('email'); }
  get password() { return this.signupForm.get('password'); }
  get confirmPassword() { return this.signupForm.get('confirmPassword'); }

  onSubmit(): void {
    if (this.signupForm.valid) {
      this.isLoading = true;
      this.errorMessage = '';
      
      const formData = {
        firstName: this.signupForm.value.firstName,
        lastName: this.signupForm.value.lastName,
        email: this.signupForm.value.email,
        password: this.signupForm.value.password,
        password_confirmation: this.signupForm.value.confirmPassword 
      };

      this.http.post('http://localhost:8000/api/register', formData)
        .subscribe({
          next: (response: any) => {
            console.log('Registration successful:', response);
            this.isLoading = false;
            
            if (response.success) {
              alert('Registration successful! Please sign in with your credentials.');
              this.router.navigate(['/login']);
            } else {
              this.errorMessage = response.message || 'Registration failed';
            }
          },
          error: (error) => {
            this.isLoading = false;
            console.error('Registration error:', error);
            
            if (error.status === 422) {
              
              const errors = error.error.errors;
              if (errors.email) {
                this.errorMessage = errors.email[0];
              } else if (errors.password) {
                this.errorMessage = errors.password[0];
              } else {
                this.errorMessage = 'Validation failed. Please check your input.';
              }
            } else if (error.status === 409) {
              this.errorMessage = 'Email already exists';
            } else {
              this.errorMessage = 'An error occurred. Please try again.';
            }
          }
        });
    } else {
      this.signupForm.markAllAsTouched();
    }
  }

  resetForm(): void {
    this.signupForm.reset();
    this.showPassword = false;
    this.showConfirmPassword = false;
    this.isLoading = false;
    this.errorMessage = '';
  }
}