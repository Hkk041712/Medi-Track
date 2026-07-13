import { ComponentFixture, TestBed } from '@angular/core/testing';

import { MedicineOrderStatsComponent } from './medicine-order-stats.component';

describe('MedicineOrderStatsComponent', () => {
  let component: MedicineOrderStatsComponent;
  let fixture: ComponentFixture<MedicineOrderStatsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MedicineOrderStatsComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(MedicineOrderStatsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
