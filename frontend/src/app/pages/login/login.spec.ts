import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '../../services/auth.service';
import { LoginComponent } from './login';

describe('LoginComponent successful navigation', () => {
  let router: Router;
  let isAdmin: ReturnType<typeof vi.fn>;
  let userRole: string;

  beforeEach(() => {
    isAdmin = vi.fn(() => false);
    userRole = 'USER';
    TestBed.configureTestingModule({
      imports: [LoginComponent],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            isAdmin,
            login: () =>
              of({
                id: 1,
                fullName: 'Test User',
                email: 'test@example.invalid',
                role: userRole,
                token: 'test-token',
                message: '',
              }),
          },
        },
      ],
    });
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('sends an administrator to the admin dashboard', async () => {
    isAdmin.mockReturnValue(true);
    const fixture = TestBed.createComponent(LoginComponent);
    fixture.componentInstance.email = 'admin@example.invalid';
    fixture.componentInstance.password = 'test-password';

    fixture.componentInstance.onSubmit();
    await vi.advanceTimersByTimeAsync(1500);

    expect(router.navigate).toHaveBeenCalledWith(['/admin/dashboard']);
    fixture.destroy();
  });

  it.each(['USER', 'ORGANIZER'])(
    'keeps %s login navigation on the public home page',
    async (role) => {
      userRole = role;
      const fixture = TestBed.createComponent(LoginComponent);
      fixture.componentInstance.email = 'user@example.invalid';
      fixture.componentInstance.password = 'test-password';

      fixture.componentInstance.onSubmit();
      await vi.advanceTimersByTimeAsync(1500);

      expect(router.navigate).toHaveBeenCalledWith(['/']);
      fixture.destroy();
    }
  );
});
