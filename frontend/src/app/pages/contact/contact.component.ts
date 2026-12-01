import { Component, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';

@Component({
  selector: 'app-contact',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './contact.component.html',
  styleUrl: './contact.component.css'
})
export class ContactComponent {
  fullName = signal('');
  email = signal('');
  organization = signal('');
  subject = signal('general');
  message = signal('');

  submitting = signal(false);
  successMessage = signal<string | null>(null);
  errorMessage = signal<string | null>(null);

  sendMessage() {
    if (!this.fullName().trim() || !this.email().trim() || !this.message().trim()) {
      this.errorMessage.set('Please provide your name, email, and message inquiry.');
      return;
    }

    this.submitting.set(true);
    this.errorMessage.set(null);

    // Simulate sending message
    setTimeout(() => {
      this.submitting.set(false);
      this.successMessage.set('Thank you for contacting PharmaVerify. Your inquiry has been routed to our clinical regulatory team.');
      this.fullName.set('');
      this.email.set('');
      this.organization.set('');
      this.message.set('');
    }, 800);
  }
}
