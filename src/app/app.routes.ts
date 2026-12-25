import { Routes } from '@angular/router';
import { AboutComponent } from './pages/about.component';
import { HomeComponent } from './pages/home.component';

export const routes: Routes = [
  { path: '', component: HomeComponent },
  {
    path: 'topics',
    loadComponent: () => import('./pages/topics.component').then((m) => m.TopicsComponent),
  },
  { path: 'topics/cloud', redirectTo: 'topics/cloud-devops', pathMatch: 'full' },
  { path: 'topics/devops', redirectTo: 'topics/cloud-devops', pathMatch: 'full' },
  {
    path: 'topics/:slug',
    loadComponent: () =>
      import('./pages/topic-detail.component').then((m) => m.TopicDetailComponent),
  },
  {
    path: 'videos',
    loadComponent: () => import('./pages/videos.component').then((m) => m.VideosComponent),
  },
  {
    path: 'notes',
    loadComponent: () => import('./pages/notes.component').then((m) => m.NotesComponent),
  },
  { path: 'notes/cloud-sql-in-production', redirectTo: 'notes/gcp-cloud-sql-common-problems', pathMatch: 'full' },
  { path: 'notes/gcp-cloud-sql-in-production', redirectTo: 'notes/gcp-cloud-sql-common-problems', pathMatch: 'full' },
  { path: 'notes/docker-artifact-registry-gke-guide', redirectTo: 'notes/gcp-docker-artifact-registry-gke-guide', pathMatch: 'full' },
  { path: 'notes/gke-fundamentals', redirectTo: 'notes/gcp-gke-fundamentals', pathMatch: 'full' },
  { path: 'notes/gke-in-production', redirectTo: 'notes/gcp-gke-deployment-failures', pathMatch: 'full' },
  { path: 'notes/gcp-gke-in-production', redirectTo: 'notes/gcp-gke-deployment-failures', pathMatch: 'full' },
  { path: 'notes/google-cloud-pubsub-short-guide', redirectTo: 'notes/gcp-pubsub-short-guide', pathMatch: 'full' },
  { path: 'notes/google-cloud-storage-complete-guide', redirectTo: 'notes/gcp-cloud-storage-complete-guide', pathMatch: 'full' },
  { path: 'notes/service-accounts-in-production', redirectTo: 'notes/gcp-service-accounts-common-problems', pathMatch: 'full' },
  { path: 'notes/gcp-service-accounts-in-production', redirectTo: 'notes/gcp-service-accounts-common-problems', pathMatch: 'full' },
  {
    path: 'notes/:slug',
    loadComponent: () =>
      import('./pages/note-detail.component').then((m) => m.NoteDetailComponent),
  },
  { path: 'about', component: AboutComponent },
  {
    path: '**',
    loadComponent: () =>
      import('./pages/not-found.component').then((m) => m.NotFoundComponent),
  },
];
