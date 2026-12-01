import { Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { roleHomes } from '../../core/access';
import { SESSION_API } from '../../core/api/session';

@Component({
  imports: [RouterLink],
  template: `<section class="surface"><h1>{{ title }}</h1>
    @if (message) { <p>{{ message }}</p><a [routerLink]="home">Return to workspace</a> }
  </section>`,
})
export class Workspace {
  private readonly data = inject(ActivatedRoute).snapshot.data;
  private readonly session = inject(SESSION_API).current();
  protected readonly title = this.data['title'] as string;
  protected readonly message = this.data['message'] as string | undefined;
  protected readonly home = this.session ? roleHomes[this.session.role] : '/login';
}
