import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'fill' },
  { path: 'fill', loadComponent: () => import('./features/fill-carts/fill-carts.page').then((m) => m.FillCartsPage) },
];
