import { Routes } from '@angular/router';
import { HomeComponent } from './pages/home/home';
import { EventDetailsComponent } from './pages/event-details/event-details';
import { RegisterComponent } from './pages/register/register';
import { RegistrationSuccessComponent } from './pages/registration-success/registration-success';
import { LoginComponent } from './pages/login/login';
import { SignupComponent } from './pages/signup/signup';
import { OrganizerDashboardComponent } from './pages/organizer/dashboard/dashboard';
import { ManageEventsComponent } from './pages/organizer/manage-events/manage-events';
import { EventFormComponent } from './pages/organizer/event-form/event-form';
import { AdminRequestsComponent } from './pages/admin/admin-requests/admin-requests';
import { AdminLayoutComponent } from './pages/admin/admin-layout';
import { AdminDashboardComponent } from './pages/admin/admin-dashboard';
import { AdminUsersComponent } from './pages/admin/admin-users';
import { AdminEventsComponent } from './pages/admin/admin-events';
import { AdminRegistrationsComponent } from './pages/admin/admin-registrations';
import { AdminPaymentsComponent } from './pages/admin/admin-payments';
import { AdminReportsComponent } from './pages/admin/admin-reports';
import { AdminAnalyticsComponent } from './pages/admin/admin-analytics';
import { AdminSettingsComponent } from './pages/admin/admin-settings';
import { AdminAuditLogsComponent } from './pages/admin/admin-audit-logs';
import { AdminProfileComponent } from './pages/admin/admin-profile';
import { RequestOrganizerComponent } from './pages/request-organizer/request-organizer';
import { MyRegistrationsComponent } from './pages/my-registrations/my-registrations';
import { MyTicketsComponent } from './pages/my-tickets/my-tickets';
import { OrganizerCheckInComponent } from './pages/organizer/check-in/check-in';
import { PaymentResultComponent } from './pages/payment-result/payment-result';
import { authGuard, organizerGuard, adminGuard } from './guards/auth.guard';

export const routes: Routes = [
  {
    path: '',
    component: HomeComponent,
    title: 'Evently — Discover Events That Inspire You',
  },
  {
    path: 'events',
    component: HomeComponent,
    title: 'Evently — Explore Events',
  },
  {
    path: 'events/:id/register',
    component: RegisterComponent,
    title: 'Register for Event — Evently',
  },
  {
    path: 'events/:id',
    component: EventDetailsComponent,
    title: 'Event Details — Evently',
  },
  {
    path: 'register/:id',
    redirectTo: 'events/:id/register',
  },
  {
    path: 'registration-success',
    component: RegistrationSuccessComponent,
    title: 'Registration Confirmation — Evently',
  },
  {
    path: 'payment/result',
    component: PaymentResultComponent,
    title: 'Payment Status — Evently',
  },
  {
    path: 'login',
    component: LoginComponent,
    title: 'Sign In — Evently',
  },
  {
    path: 'signup',
    component: SignupComponent,
    title: 'Create Account — Evently',
  },

  // Attendee Features
  {
    path: 'my-registrations',
    component: MyRegistrationsComponent,
    canActivate: [authGuard],
    title: 'My Registrations — Evently',
  },
  {
    path: 'my-tickets',
    component: MyTicketsComponent,
    canActivate: [authGuard],
    title: 'My Tickets — Evently',
  },
  {
    path: 'request-organizer',
    component: RequestOrganizerComponent,
    canActivate: [authGuard],
    title: 'Become an Organizer — Evently',
  },

  // Organizer Features
  {
    path: 'organizer/dashboard',
    component: OrganizerDashboardComponent,
    canActivate: [organizerGuard],
    title: 'Organizer Dashboard — Evently',
  },
  {
    path: 'organizer/events',
    component: ManageEventsComponent,
    canActivate: [organizerGuard],
    title: 'Manage My Events — Evently',
  },
  {
    path: 'organizer/events/create',
    component: EventFormComponent,
    canActivate: [organizerGuard],
    title: 'Create Event — Evently',
  },
  {
    path: 'organizer/events/:id/edit',
    component: EventFormComponent,
    canActivate: [organizerGuard],
    title: 'Edit Event — Evently',
  },
  {
    path: 'organizer/events/:id/check-in',
    component: OrganizerCheckInComponent,
    canActivate: [organizerGuard],
    title: 'Event Check-in — Evently',
  },
  {
    path: 'organizer/check-in',
    component: OrganizerCheckInComponent,
    canActivate: [organizerGuard],
    title: 'Event Check-in — Evently',
  },

  // Administrator Features
  {
    path: 'admin',
    component: AdminLayoutComponent,
    canActivate: [adminGuard],
    canActivateChild: [adminGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'dashboard',
        component: AdminDashboardComponent,
        title: 'Admin Dashboard — Evently',
      },
      {
        path: 'users',
        component: AdminUsersComponent,
        title: 'User Management — Evently Admin',
      },
      {
        path: 'requests',
        component: AdminRequestsComponent,
        title: 'Organizer Requests — Evently Admin',
      },
      {
        path: 'events',
        component: AdminEventsComponent,
        title: 'Event Management — Evently Admin',
      },
      {
        path: 'registrations',
        component: AdminRegistrationsComponent,
        title: 'Registration Management — Evently Admin',
      },
      {
        path: 'payments',
        component: AdminPaymentsComponent,
        title: 'Payment Management — Evently Admin',
      },
      {
        path: 'reports',
        component: AdminReportsComponent,
        title: 'Reports & Moderation — Evently Admin',
      },
      {
        path: 'analytics',
        component: AdminAnalyticsComponent,
        title: 'Reports & Analytics — Evently Admin',
      },
      {
        path: 'audit-logs',
        component: AdminAuditLogsComponent,
        title: 'Audit Logs — Evently Admin',
      },
      {
        path: 'settings',
        component: AdminSettingsComponent,
        title: 'Platform Settings — Evently Admin',
      },
      {
        path: 'profile',
        component: AdminProfileComponent,
        title: 'Admin Profile — Evently Admin',
      },
    ],
  },

  {
    path: '**',
    redirectTo: '',
  },
];
