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
  selector: 'app-login',
  imports: [CommonModule, ReactiveFormsModule, RouterLink, HttpClientModule],
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.css']
})
export class LoginComponent {
  loginForm: FormGroup;
  showPassword = false;
  isLoading = false;
  errorMessage = '';

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private http: HttpClient
  ) {
    this.loginForm = this.fb.group({
      email: ['', [Validators.required, Validators.email, this.gmailValidator]],
      password: ['', Validators.required]
    });
  }


  gmailValidator(control: AbstractControl): ValidationErrors | null {
    const email = control.value;
    if (email && !email.toLowerCase().endsWith('@gmail.com')) {
      return { gmailDomain: true };
    }
    return null;
  }


  togglePasswordVisibility(): void {
    this.showPassword = !this.showPassword;
  }


  get email() { return this.loginForm.get('email'); }
  get password() { return this.loginForm.get('password'); }

async onSubmit(): Promise<void> {
  if (this.loginForm.valid) {
    this.isLoading = true;
    this.errorMessage = '';
    
    const loginData = {
      email: this.loginForm.value.email,
      password: this.loginForm.value.password
    };

    try {
      const response: any = await this.http.post('http://localhost:8000/api/login', loginData).toPromise();
      
      console.log('Login response:', response);
      
      if (response.success) {
        localStorage.setItem('token', response.token);
        localStorage.setItem('currentUser', JSON.stringify(response.user));
        alert('Login successful! Welcome to MEDITRACK.');

        if (response.user.role === '1') {
          this.router.navigate(['/admin-dashboard']); 
        } else {
          this.router.navigate(['/customer-dashboard']); 
        }
      } else {
        this.errorMessage = response.message || 'Login failed';
        alert('❌ ' + (response.message || 'Login failed'));
      }
    } catch (error: any) {
      console.error('Login error:', error);
      
      if (error.status === 401) {
        this.errorMessage = 'Invalid email or password. Please try again.';
        alert('❌ Login failed: Invalid credentials');
      } else if (error.status === 404) {
        this.errorMessage = 'User not found. Please register first.';
        alert('❌ User not found. Please check your email or register.');
      } else if (error.status === 422) {
        this.errorMessage = 'Please check your email format.';
        alert('⚠️ Validation error: Please check your email format.');
      } else if (error.status === 500) {
        this.errorMessage = 'Server error. Please try again later.';
        alert('❌ Server error occurred. Check Laravel logs.');
      } else {
        this.errorMessage = 'An error occurred. Please try again.';
        alert('⚠️ Unknown error occurred.');
      }
    } finally {
      this.isLoading = false;
    }
  } else {
    this.loginForm.markAllAsTouched();
  }
}

  continueAsGuest(): void {
    alert('Continuing as guest. You will have limited access.');
    localStorage.setItem('guest_mode', 'true');
    this.router.navigate(['/guest-dashboard']);
  }

  resetForm(): void {
    this.loginForm.reset();
    this.showPassword = false;
    this.errorMessage = '';
  }
}