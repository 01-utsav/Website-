# Website Contact Form Backend

This repository now includes a small Express backend to deliver messages from the contact form to your email.

## Setup

1. Copy `.env.example` to `.env`.
2. Set `CONTACT_EMAIL` to the email address that should receive contact messages.
3. Set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, and `SMTP_PASS` to your SMTP provider credentials.
4. Optionally set `FROM_EMAIL` and `SMTP_SECURE=true` if required by your provider.

## Run

    npm install
    npm start

Then open `http://localhost:3000` and test the contact form.
