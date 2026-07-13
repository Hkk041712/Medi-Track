import { ComponentFixture, TestBed } from '@angular/core/testing';

import { UserOrderStatsComponent } from './user-order-stats.component';

describe('UserOrderStatsComponent', () => {
  let component: UserOrderStatsComponent;
  let fixture: ComponentFixture<UserOrderStatsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [UserOrderStatsComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(UserOrderStatsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
