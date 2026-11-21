import { Routes } from '@angular/router';

export const AUTH_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./auth-layout/auth-layout.component').then((c) => c.AuthLayoutComponent),
    children: [
      { path: 'login', loadComponent: () => import('./login/login.component').then((c) => c.LoginComponent) },
      { path: 'register', loadComponent: () => import('./register/register.component').then((c) => c.RegisterComponent) },
      {
        path: 'account-created/:usr_email',
        loadComponent: () =>
          import('./account-created/account-created.component').then((c) => c.AccountCreatedComponent),
      },
      {
        path: 'account-confirmed/:usr_ConfirmationToken',
        loadComponent: () =>
          import('./account-confirmed/account-confirmed.component').then((c) => c.AccountConfirmedComponent),
      },
      {
        path: 'forgot-password',
        loadComponent: () =>
          import('./forgot-password/forgot-password.component').then((c) => c.ForgotPasswordComponent),
      },
      {
        path: 'reset-password/:usr_ResetPasswordToken',
        loadComponent: () =>
          import('./reset-password/reset-password.component').then((c) => c.ResetPasswordComponent),
      },
      {
        path: 'sso',
        loadComponent: () =>
          import('./sso-callback/sso-callback.component').then((c) => c.SsoCallbackComponent),
      },
    ],
  },
];
