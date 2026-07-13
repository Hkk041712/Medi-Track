import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { DashboardComponent } from './dashboard.component';
import { HttpErrorResponse } from '@angular/common/http';

describe('DashboardComponent', () => {
  let component: DashboardComponent;
  let fixture: ComponentFixture<DashboardComponent>;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        DashboardComponent,
        HttpClientTestingModule
      ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(DashboardComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should have medicines array initialized', () => {
    expect(component.medicines).toBeTruthy();
    expect(Array.isArray(component.medicines)).toBe(true);
  });

  it('should have categories array initialized', () => {
    expect(component.categories).toBeTruthy();
    expect(Array.isArray(component.categories)).toBe(true);
  });

  it('should have filteredMedicines array initialized', () => {
    expect(component.filteredMedicines).toBeTruthy();
    expect(Array.isArray(component.filteredMedicines)).toBe(true);
  });

  it('should have default category set to "all"', () => {
    expect(component.selectedCategory).toBe('all');
  });

  it('should have isLoading boolean', () => {
    expect(typeof component.isLoading).toBe('boolean');
  });

  it('should have errorMessage string', () => {
    expect(typeof component.errorMessage).toBe('string');
  });

  it('should have API URLs defined', () => {
    expect(component.apiUrl).toBeTruthy();
    expect(component.medicinesApiUrl).toBeTruthy();
    expect(component.categoriesApiUrl).toBeTruthy();
  });

  describe('filterMedicines', () => {
    beforeEach(() => {
      // Setup test data
      component.medicines = [
        { MCode: 'MED001', MName: 'Paracetamol', MCategory: 'Analgesics', MStock: 50, MPrice: 5.99 },
        { MCode: 'MED002', MName: 'Amoxicillin', MCategory: 'Antibiotics', MStock: 30, MPrice: 12.75 },
        { MCode: 'MED003', MName: 'Aspirin', MCategory: 'Analgesics', MStock: 100, MPrice: 6.99 }
      ];
      component.categories = ['Analgesics', 'Antibiotics'];
    });

    it('should show all medicines when category is "all"', () => {
      component.filterMedicines('all');
      expect(component.filteredMedicines.length).toBe(3);
    });

    it('should filter medicines by category', () => {
      component.filterMedicines('Analgesics');
      expect(component.filteredMedicines.length).toBe(2);
      expect(component.filteredMedicines[0].MName).toBe('Paracetamol');
      expect(component.filteredMedicines[1].MName).toBe('Aspirin');
    });

    it('should update selectedCategory', () => {
      component.filterMedicines('Antibiotics');
      expect(component.selectedCategory).toBe('Antibiotics');
    });
  });

  describe('extractCategoriesFromMedicines', () => {
    it('should extract unique categories from medicines', () => {
      component.medicines = [
        { MCode: 'MED001', MName: 'Paracetamol', MCategory: 'Analgesics', MStock: 50, MPrice: 5.99 },
        { MCode: 'MED002', MName: 'Amoxicillin', MCategory: 'Antibiotics', MStock: 30, MPrice: 12.75 },
        { MCode: 'MED003', MName: 'Aspirin', MCategory: 'Analgesics', MStock: 100, MPrice: 6.99 },
        { MCode: 'MED004', MName: 'Vitamin C', MCategory: 'Vitamins', MStock: 200, MPrice: 8.99 }
      ];
      
      const categories = component.extractCategoriesFromMedicines();
      expect(categories).toEqual(['Analgesics', 'Antibiotics', 'Vitamins']);
    });

    it('should return empty array if no medicines', () => {
      component.medicines = [];
      const categories = component.extractCategoriesFromMedicines();
      expect(categories).toEqual([]);
    });

    it('should sort categories alphabetically', () => {
      component.medicines = [
        { MCode: 'MED001', MName: 'Medicine Z', MCategory: 'Zebra', MStock: 50, MPrice: 5.99 },
        { MCode: 'MED002', MName: 'Medicine A', MCategory: 'Apple', MStock: 30, MPrice: 12.75 },
        { MCode: 'MED003', MName: 'Medicine M', MCategory: 'Monkey', MStock: 100, MPrice: 6.99 }
      ];
      
      const categories = component.extractCategoriesFromMedicines();
      expect(categories).toEqual(['Apple', 'Monkey', 'Zebra']);
    });
  });

  describe('getStockClass', () => {
    it('should return "stock-low" for stock <= 20', () => {
      expect(component.getStockClass(10)).toBe('stock-low');
      expect(component.getStockClass(20)).toBe('stock-low');
    });

    it('should return "stock-medium" for stock between 21 and 100', () => {
      expect(component.getStockClass(21)).toBe('stock-medium');
      expect(component.getStockClass(50)).toBe('stock-medium');
      expect(component.getStockClass(100)).toBe('stock-medium');
    });

    it('should return "stock-high" for stock > 100', () => {
      expect(component.getStockClass(101)).toBe('stock-high');
      expect(component.getStockClass(200)).toBe('stock-high');
    });
  });

  describe('formatPrice', () => {
    it('should format price with 2 decimal places', () => {
      expect(component.formatPrice(5.99)).toBe('$5.99');
      expect(component.formatPrice(12.5)).toBe('$12.50');
      expect(component.formatPrice(0)).toBe('$0.00');
    });

    it('should handle string numbers', () => {
      expect(component.formatPrice('5.99' as any)).toBe('$5.99');
    });
  });

  describe('API endpoints', () => {
    it('should have correct medicines API URL', () => {
      expect(component.medicinesApiUrl).toBe('http://127.0.0.1:8000/api/guest/medicines');
    });

    it('should have correct categories API URL', () => {
      expect(component.categoriesApiUrl).toBe('http://127.0.0.1:8000/api/guest/medicines/categories');
    });
  });
});