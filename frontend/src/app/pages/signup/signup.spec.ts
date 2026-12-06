// Runtime validation coverage for signup request loading and error states.
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '../../services/auth.service';
import { SignupComponent } from './signup';

describe('SignupComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SignupComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
  });

  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
    sessionStorage.removeItem('evently_session');
    vi.restoreAllMocks();
  });

  it('resets loading and shows the success state after registration', async () => {
    const fixture = createValidSignupFixture();
    const router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);

    submitForm(fixture);

    const http = TestBed.inject(HttpTestingController);
    http.expectOne('http://localhost:8084/api/auth/register').flush({
      id: 1,
      fullName: 'Test User',
      email: 'test@example.com',
      role: 'USER',
      token: 'test-token',
      message: 'Account created',
    });

    await fixture.whenStable();

    expect(fixture.componentInstance.isLoading).toBe(false);
    expect(fixture.nativeElement.textContent).toContain('Account created!');
    expect(fixture.nativeElement.textContent).toContain('Test User');
  });

  it('resets loading and displays the backend message after HTTP 409', async () => {
    const fixture = createValidSignupFixture();
    const backendMessage = 'An account with this email address already exists';

    submitForm(fixture);
    submitForm(fixture);

    const http = TestBed.inject(HttpTestingController);
    http.expectOne('http://localhost:8084/api/auth/register').flush(
      { success: false, status: 409, message: backendMessage },
      { status: 409, statusText: 'Conflict' }
    );

    await fixture.whenStable();

    const submitButton = fixture.nativeElement.querySelector(
      '#signup-submit-btn'
    ) as HTMLButtonElement;
    expect(fixture.componentInstance.isLoading).toBe(false);
    expect(submitButton.disabled).toBe(false);
    expect(fixture.nativeElement.textContent).toContain(backendMessage);
  });

  it('resets loading and surfaces unexpected synchronous registration errors', async () => {
    const fixture = createValidSignupFixture();
    vi.spyOn(TestBed.inject(AuthService), 'register').mockImplementation(() => {
      throw new Error('Unexpected signup failure');
    });

    submitForm(fixture);
    await fixture.whenStable();

    const submitButton = fixture.nativeElement.querySelector(
      '#signup-submit-btn'
    ) as HTMLButtonElement;
    expect(fixture.componentInstance.isLoading).toBe(false);
    expect(submitButton.disabled).toBe(false);
    expect(fixture.nativeElement.textContent).toContain(
      'Unexpected signup failure'
    );
  });
});

function createValidSignupFixture() {
  const fixture = TestBed.createComponent(SignupComponent);
  fixture.componentInstance.fullName = 'Test User';
  fixture.componentInstance.email = 'test@example.com';
  fixture.componentInstance.password = 'Password123!';
  fixture.componentInstance.confirmPassword = 'Password123!';
  fixture.detectChanges();
  return fixture;
}

function submitForm(fixture: ReturnType<typeof createValidSignupFixture>): void {
  const form = fixture.nativeElement.querySelector('form') as HTMLFormElement;
  form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
}
