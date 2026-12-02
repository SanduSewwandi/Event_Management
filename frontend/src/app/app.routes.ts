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
import { RequestOrganizerComponent } from './pages/request-organizer/request-organizer';
import { MyRegistrationsComponent } from './pages/my-registrations/my-registrations';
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

  // Administrator Features
  {
    path: 'admin/requests',
    component: AdminRequestsComponent,
    canActivate: [adminGuard],
    title: 'Organizer Access Requests — Evently Admin',
  },

  {
    path: '**',
    redirectTo: '',
  },
];
