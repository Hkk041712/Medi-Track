import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClientModule, HttpClient, HttpErrorResponse } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, HttpClientModule, RouterLink],
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.css']
})
export class DashboardComponent implements OnInit {
  
  medicines: any[] = [];
  categories: string[] = [];
  filteredMedicines: any[] = [];
  selectedCategory: string = 'all';
  isLoading: boolean = true;
  errorMessage: string = '';
  

  apiUrl = 'http://127.0.0.1:8000/api/guest/medicines';
  medicinesApiUrl = 'http://127.0.0.1:8000/api/guest/medicines';
  categoriesApiUrl = 'http://127.0.0.1:8000/api/guest/medicines/categories';
  
  constructor(private http: HttpClient) { }

  ngOnInit(): void {
    this.addFontAwesome();
    this.fetchAllData();
  }

  private addFontAwesome(): void {
    if (!document.querySelector('link[href*="font-awesome"]')) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = 'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css';
      link.integrity = 'sha512-iecdLmaskl7CVkqkXNQ/ZH/XLlvWZOJyj7Yy7tcenmpD1ypASozpmT/E0iPtmFIB46ZmdtAc9eNBvH0H/ZpiBw==';
      link.crossOrigin = 'anonymous';
      link.referrerPolicy = 'no-referrer';
      document.head.appendChild(link);
    }
  }

  fetchAllData(): void {
    this.isLoading = true;
    this.errorMessage = '';
    
    console.log('Fetching data from APIs...');
    console.log('Medicines URL:', this.medicinesApiUrl);
    console.log('Categories URL:', this.categoriesApiUrl);
    forkJoin({
      medicines: this.http.get<any>(this.medicinesApiUrl).pipe(
        catchError(error => {
          console.error('Error fetching medicines:', error);
          return of({ success: false, data: [], message: 'Failed to fetch medicines: ' + (error.status === 0 ? 'Cannot connect to server' : error.message) });
        })
      ),
      categories: this.http.get<any>(this.categoriesApiUrl).pipe(
        catchError(error => {
          console.error('Error fetching categories:', error);
          return of({ success: false, data: [], message: 'Failed to fetch categories: ' + (error.status === 0 ? 'Cannot connect to server' : error.message) });
        })
      )
    }).subscribe({
      next: (responses) => {
        console.log('API Responses:', responses);
        if (responses.medicines.success) {
          this.medicines = responses.medicines.data || [];
          this.filteredMedicines = [...this.medicines];
          console.log(`Loaded ${this.medicines.length} medicines`);
        } else {
          console.error('Medicines API Error:', responses.medicines.message);
          this.medicines = [];
          this.filteredMedicines = [];
          this.errorMessage = responses.medicines.message;
        }

        if (responses.categories.success) {
          this.categories = responses.categories.data || [];
          console.log(`Loaded ${this.categories.length} categories:`, this.categories);
        } else {
          console.error('Categories API Error:', responses.categories.message);
          this.categories = [];
          if (this.medicines.length > 0) {
            this.categories = this.extractCategoriesFromMedicines();
            console.log('Extracted categories from medicines:', this.categories);
          }
        }
        
        this.isLoading = false;
      },
      error: (error: HttpErrorResponse) => {
        console.error('HTTP Error:', error);
        this.errorMessage = this.getErrorMessage(error);
        this.medicines = [];
        this.categories = [];
        this.filteredMedicines = [];
        this.isLoading = false;
      }
    });
  }

  fetchMedicines(): void {
    this.isLoading = true;
    this.errorMessage = '';
    console.log('Fetching medicines from:', this.medicinesApiUrl);
    
    this.http.get<any>(this.medicinesApiUrl).subscribe({
      next: (response) => {
        console.log('Medicines API Response:', response);
        if (response.success) {
          this.medicines = response.data || [];
          this.filteredMedicines = [...this.medicines];
          if (this.categories.length === 0) {
            this.categories = this.extractCategoriesFromMedicines();
          }
          console.log('Medicines loaded:', this.medicines.length);
        } else {
          this.errorMessage = response.message || 'Failed to fetch medicines';
          console.error('API Error:', this.errorMessage);
          this.medicines = [];
          this.filteredMedicines = [];
        }
        this.isLoading = false;
      },
      error: (error: HttpErrorResponse) => {
        console.error('HTTP Error:', error);
        this.errorMessage = this.getErrorMessage(error);
        this.medicines = [];
        this.filteredMedicines = [];
        this.isLoading = false;
      }
    });
  }

  private getErrorMessage(error: HttpErrorResponse): string {
    console.error('Full error object:', error);
    
    if (error.error instanceof ErrorEvent) {
      return `Client error: ${error.error.message}`;
    } else {
      let errorMsg = `Server error: ${error.status} ${error.statusText}`;
      
      if (error.error && error.error.message) {
        errorMsg += `\nMessage: ${error.error.message}`;
      }
      
      if (error.status === 0) {
        errorMsg = 'Cannot connect to server. Please check if Laravel backend is running (php artisan serve).';
      } else if (error.status === 404) {
        errorMsg = 'API endpoint not found. The guest medicine endpoints should be working.';
      }
      
      return errorMsg;
    }
  }


  scrollToSection(sectionId: string): void {
    const element = document.getElementById(sectionId);
    if (element) {
      const navbarHeight = document.querySelector('.meditrack-navbar')?.clientHeight || 76;
      const elementPosition = element.getBoundingClientRect().top;
      const offsetPosition = elementPosition + window.pageYOffset - navbarHeight;
      
      window.scrollTo({
        top: offsetPosition,
        behavior: 'smooth'
      });
    }
  }
  onCategoryChange(event: Event): void {
    const selectElement = event.target as HTMLSelectElement;
    this.filterMedicines(selectElement.value);
  }

  filterMedicines(category: string): void {
    this.selectedCategory = category;
    
    if (category === 'all') {
      this.filteredMedicines = [...this.medicines];
    } else {
      this.filteredMedicines = this.medicines.filter(medicine => 
        medicine.MCategory === category
      );
    }
    console.log(`Filtered to ${this.filteredMedicines.length} medicines in category: ${category}`);
  }


  extractCategoriesFromMedicines(): string[] {
    const categoriesSet = new Set<string>();
    this.medicines.forEach(medicine => {
      if (medicine.MCategory) {
        categoriesSet.add(medicine.MCategory);
      }
    });
    return Array.from(categoriesSet).sort();
  }


  testConnection(): void {
    console.log('Testing connection to:', this.medicinesApiUrl);
    
    this.http.get<any>(this.medicinesApiUrl).subscribe({
      next: (response) => {
        console.log('Test connection successful:', response);
        alert(`Connection successful!\n\nLoaded ${response.count || response.data?.length || 0} medicines.\n\nCheck browser console for more details.`);
      },
      error: (error) => {
        console.error('Test connection failed:', error);
        let errorMsg = `Connection failed:\n\n${error.message}`;
        
        if (error.status === 0) {
          errorMsg += '\n\nPossible issues:';
          errorMsg += '\n1. Laravel server not running (php artisan serve)';
          errorMsg += '\n2. CORS error (check browser console)';
          errorMsg += '\n3. Wrong port (make sure Laravel is on port 8000)';
        } else if (error.status === 404) {
          errorMsg += '\n\nEndpoint not found. Check:';
          errorMsg += '\n1. Laravel routes in api.php';
          errorMsg += '\n2. Guest medicine controller exists';
        }
        
        alert(errorMsg);
      }
    });
  }

  getStockClass(stock: number): string {
    if (stock <= 20) return 'stock-low';
    if (stock <= 100) return 'stock-medium';
    return 'stock-high';
  }

  formatPrice(price: number): string {
    return `$${parseFloat(price.toString()).toFixed(2)}`;
  }
}