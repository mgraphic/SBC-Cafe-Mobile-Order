import { TestBed } from '@angular/core/testing';
import { AppComponent } from './app.component';
import { AuthService } from './shared/services/auth.service';
import { BehaviorSubject } from 'rxjs';
import { JwtUserPayload } from 'sbc-cafe-shared-module';

describe('AppComponent', () => {
  let mockAuthService: jasmine.SpyObj<AuthService>;
  let isLoggedInSubject: BehaviorSubject<boolean>;

  beforeEach(async () => {
    isLoggedInSubject = new BehaviorSubject<boolean>(false);

    mockAuthService = jasmine.createSpyObj('AuthService', ['getUser'], {
      isLoggedIn$: isLoggedInSubject.asObservable(),
    });

    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [{ provide: AuthService, useValue: mockAuthService }],
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(AppComponent);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should update user signal when logging in', (done) => {
    const mockUser: JwtUserPayload = {
      sub: '123',
      firstName: 'John',
      lastName: 'Doe',
    } as JwtUserPayload;

    mockAuthService.getUser.and.returnValue(mockUser);

    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();

    // Simulate login
    isLoggedInSubject.next(true);

    setTimeout(() => {
      expect(fixture.componentInstance.user()).toEqual(mockUser);
      done();
    }, 0);
  });

  it('should clear user signal when logging out', (done) => {
    const mockUser: JwtUserPayload = {
      sub: '123',
      firstName: 'John',
      lastName: 'Doe',
    } as JwtUserPayload;

    mockAuthService.getUser.and.returnValue(mockUser);

    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();

    // Simulate login
    isLoggedInSubject.next(true);

    setTimeout(() => {
      // Simulate logout
      mockAuthService.getUser.and.returnValue(null);
      isLoggedInSubject.next(false);

      setTimeout(() => {
        expect(fixture.componentInstance.user()).toBeNull();
        done();
      }, 0);
    }, 0);
  });
});
