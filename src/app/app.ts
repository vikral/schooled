import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

@Component({
  imports: [RouterOutlet],
  selector: 'app-root',
  template: `
    <header class="border-b border-line bg-white">
      <div class="mx-auto flex max-w-6xl items-center px-5 py-4 sm:px-8">
        <span class="font-heading text-xl font-bold text-accent">Schooled</span>
      </div>
    </header>
    <main class="mx-auto max-w-6xl px-5 py-8 sm:px-8 sm:py-12">
      <section class="rounded-2xl border border-line bg-white p-6 sm:p-10">
        <h1 class="font-heading text-3xl font-bold sm:text-5xl">School Management System</h1>
      </section>
      <router-outlet />
    </main>
  `,
})
export class App {}
