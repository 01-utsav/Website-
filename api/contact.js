/**
 * @file api/contact.js
 * @description Vercel Serverless Function that handles contact form submissions.
 * It validates input payloads and forwards messages to the owner via SMTP.
 */

const nodemailer = require('nodemailer');
const dotenv = require('dotenv');

// Load environment variables for local testing
dotenv.config();

/**
 * Initializes and returns a Nodemailer SMTP transporter.
 * Reads SMTP server settings from environment variables.
 * @returns {import('nodemailer').Transporter|null} The transporter instance, or null if unconfigured.
 */
function getSmtpTransporter() {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT || 587);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  // Strict check for required SMTP credentials
  if (!host || !user || !pass) {
    return null;
  }

  // Secure connection if port is 465 or SMTP_SECURE is explicitly true
  const secure = process.env.SMTP_SECURE === 'true' || port === 465;
  return nodemailer.createTransport({
    host,
    port,
    secure,
    auth: { user, pass },
  });
}

/**
 * Escapes HTML characters to prevent simple XSS injections in HTML-formatted emails.
 * @param {string} value - The raw string to escape.
 * @returns {string} The HTML-safe string.
 */
function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Main serverless request handler.
 * Validates request payload and triggers SMTP transmission.
 */
module.exports = async (req, res) => {
  // Enforce POST method
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed. Use POST.' });
    return;
  }

  const { name, email, message } = req.body || {};

  // Payload validations
  if (!name || !email || !message) {
    res.status(400).json({ error: 'Name, email, and message are required.' });
    return;
  }

  if (typeof name !== 'string' || name.length > 100) {
    res.status(400).json({ error: 'Name is invalid or too long.' });
    return;
  }

  // Basic regex check for RFC 5322 email validation
  if (typeof email !== 'string' || email.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: 'Email is invalid, too long, or poorly formatted.' });
    return;
  }

  if (typeof message !== 'string' || message.length > 5000) {
    res.status(400).json({ error: 'Message is invalid or too long (maximum 5000 characters).' });
    return;
  }

  // Recipient email configuration check
  if (!process.env.CONTACT_EMAIL) {
    res.status(500).json({ error: 'Server contact email is not configured.' });
    return;
  }

  const transporter = getSmtpTransporter();
  if (!transporter) {
    res.status(500).json({ error: 'SMTP_HOST, SMTP_USER, and SMTP_PASS must be configured.' });
    return;
  }

  // Derive sender address (fallback to SMTP user or fallback host-based address)
  const fromAddress = process.env.FROM_EMAIL || process.env.SMTP_USER || `no-reply@${req.headers.host}`;
  const mailOptions = {
    from: fromAddress,
    to: process.env.CONTACT_EMAIL,
    subject: `New message from ${escapeHtml(name)} via your website`,
    replyTo: email, // Direct replies back to the form submitter
    text: `Name: ${name}\nEmail: ${email}\n\nMessage:\n${message}`,
    html: `<p><strong>Name:</strong> ${escapeHtml(name)}</p><p><strong>Email:</strong> ${escapeHtml(email)}</p><p><strong>Message:</strong></p><p>${escapeHtml(message).replace(/\n/g, '<br/>')}</p>`,
  };

  try {
    await transporter.sendMail(mailOptions);
    res.status(200).json({ message: 'Your message has been sent successfully.' });
  } catch (error) {
    console.error('Email send failed:', error);
    res.status(500).json({ error: 'Unable to send message at the moment. Please try again later.' });
  }
};