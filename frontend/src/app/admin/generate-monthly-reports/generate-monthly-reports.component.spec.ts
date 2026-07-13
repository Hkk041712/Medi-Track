import { ComponentFixture, TestBed } from '@angular/core/testing';

import { GenerateMonthlyReportsComponent } from './generate-monthly-reports.component';

describe('GenerateMonthlyReportsComponent', () => {
  let component: GenerateMonthlyReportsComponent;
  let fixture: ComponentFixture<GenerateMonthlyReportsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GenerateMonthlyReportsComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(GenerateMonthlyReportsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
