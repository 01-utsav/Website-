/**
 * @file server.js
 * @description Local Express server for offline development and testing.
 * Serves static assets, routes wildcard requests to index.html, and mocks the contact form endpoint.
 */

const path = require('path');
const express = require('express');
const nodemailer = require('nodemailer');
const dotenv = require('dotenv');

// Load settings from local configuration
dotenv.config();

const app = express();
const port = process.env.PORT || 3000;
const siteRoot = __dirname;

// Express Middleware Setup
app.use(express.static(siteRoot));
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

/**
 * Initializes and returns a Nodemailer SMTP transporter.
 * @returns {import('nodemailer').Transporter|null} SMTP transporter or null.
 */
function getSmtpTransporter() {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT || 587);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (!host || !user || !pass) {
    return null;
  }

  const secure = process.env.SMTP_SECURE === 'true' || port === 465;

  return nodemailer.createTransport({
    host,
    port,
    secure,
    auth: { user, pass },
  });
}

/**
 * Mapped POST endpoint for contact form submissions.
 * Handles both '/contact' and '/api/contact' to match client fetches.
 */
app.post(['/contact', '/api/contact'], async (req, res) => {
  const { name, email, message } = req.body || {};

  // Form Field Validations (Aligned with production serverless checks)
  if (!name || !email || !message) {
    return res.status(400).json({ error: 'Name, email, and message are required.' });
  }

  if (typeof name !== 'string' || name.length > 100) {
    return res.status(400).json({ error: 'Name is invalid or too long.' });
  }

  if (typeof email !== 'string' || email.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'Email is invalid, too long, or poorly formatted.' });
  }

  if (typeof message !== 'string' || message.length > 5000) {
    return res.status(400).json({ error: 'Message is invalid or too long (maximum 5000 characters).' });
  }

  if (!process.env.CONTACT_EMAIL) {
    return res.status(500).json({ error: 'Server contact email is not configured.' });
  }

  const transporter = getSmtpTransporter();
  if (!transporter) {
    return res.status(500).json({ error: 'SMTP_HOST, SMTP_USER, and SMTP_PASS must be configured.' });
  }

  const fromAddress = process.env.FROM_EMAIL || process.env.SMTP_USER || `no-reply@${req.hostname}`;

  /**
   * Escapes HTML content for safe inclusion in the email template.
   */
  const escapeHtml = (value) =>
    String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

  const mailOptions = {
    from: fromAddress,
    to: process.env.CONTACT_EMAIL,
    subject: `New message from ${escapeHtml(name)} via your website`,
    replyTo: email,
    text: `Name: ${name}\nEmail: ${email}\n\nMessage:\n${message}`,
    html: `<p><strong>Name:</strong> ${escapeHtml(name)}</p><p><strong>Email:</strong> ${escapeHtml(email)}</p><p><strong>Message:</strong></p><p>${escapeHtml(message).replace(/\n/g, '<br/>')}</p>`,
  };

  try {
    await transporter.sendMail(mailOptions);
    res.json({ message: 'Your message has been sent successfully.' });
  } catch (error) {
    console.error('Email send failed:', error);
    res.status(500).json({ error: 'Unable to send message at the moment. Please try again later.' });
  }
});

// Wildcard routing fallback to support SPA routing (routes all remaining GET requests to index.html)
app.get('*', (req, res) => {
  res.sendFile(path.join(siteRoot, 'index.html'));
});

// Start Express Server
app.listen(port, () => {
  console.log(`Website server running at http://localhost:${port}`);
});
