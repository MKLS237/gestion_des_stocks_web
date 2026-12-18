import { Component, Input } from '@angular/core';
@Component({
  selector: 'ico',
  template:
    '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path [attr.d]="paths[name]"/></svg>',
})
export class Icon {
  @Input() name = '';
  paths: Record<string, string> = {
    home: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
    package: 'M12 2 2 7v10l10 5 10-5V7z M2 7l10 5 10-5M12 12v10M7 4.5l10 5',
    cart: 'M2 3h3l3 12h11l3-9H6M10 20a1 1 0 1 1-2 0 1 1 0 1 1 2 0M20 20a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
    truck:
      'M2 17V5h13v12H9M5 17H2M15 9h4l3 5v3h-2M7 19a2 2 0 1 0 0-4 2 2 0 1 0 0 4M18 19a2 2 0 1 0 0-4 2 2 0 1 0 0 4',
    wallet: 'M21 9V6H5a2 2 0 0 1 0-4h13v4M3 4v15q0 2 2 2h16v-6h-5a3 3 0 0 1 0-6h5v6M16 12h1',
    'chart-column': 'M3 3v18h18M8 16v-5M13 16V5M18 16V8',
    settings: 'M3 6h4m4 0h10M3 18h10m4 0h4M9 3v6M15 15v6M3 12h12m4 0h2M17 9v6',
    bell: 'M3 18q3-3 3-9a6 6 0 0 1 12 0q0 6 3 9z M10 21q2 2 4 0',
    down: 'M6 9l6 6 6-6',
    menu: 'M3 5h18M3 12h18M3 19h18',
    exit: 'M10 3H4v18h6M9 12h13m-5-5 5 5-5 5',
    refresh: 'M20 10A8 8 0 1 0 19 17M20 4v6h-6',
    plus: 'M12 4v16M4 12h16',
    close: 'M5 5l14 14M5 19 19 5',
    search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',
    user: 'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21v-2a6 6 0 0 1 6-5h4a6 6 0 0 1 6 5v2',
    receipt: 'M5 3h14v18l-4-2-3 2-3-2-4 2z M9 7h6M9 11h6M9 15h3',
    trash: 'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7',
    check: 'M4 12l5 5L20 6',
    edit: 'M4 16 17 3l4 4-13 13-5 1zM15 5l4 4',
    eye: 'M2 12Q12-3 22 12 12 27 2 12z M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
    back: 'M15 5l-7 7 7 7',
    next: 'M9 5l7 7-7 7',
    place: 'M12 22Q4 14 4 10a8 8 0 1 1 16 0q0 4-8 12zM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
    lock: 'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3',
    arrow: 'M4 12h16M14 6l6 6-6 6',
  };
  constructor() {
    this.paths['shopping-cart'] = this.paths.cart;
  }
}
