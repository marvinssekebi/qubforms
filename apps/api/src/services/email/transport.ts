import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import nodemailer, { type Transporter } from "nodemailer";
import { env } from "../../env";
import { logger } from "../../lib/logger";

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
}

/**
 * The email transport is real and configurable (spec §2): in dev we use a
 * console or file transport that exercises the exact same send code path as
 * SMTP — never a no-op stub.
 */
export interface EmailTransport {
  send(message: EmailMessage): Promise<void>;
}

class ConsoleTransport implements EmailTransport {
  async send(message: EmailMessage): Promise<void> {
    logger.info(
      { to: message.to, subject: message.subject },
      `📧 [email:console]\n--- ${message.subject} ---\nTo: ${message.to}\n${message.text}`,
    );
  }
}

class FileTransport implements EmailTransport {
  constructor(private readonly dir: string) {}
  async send(message: EmailMessage): Promise<void> {
    const dir = resolve(this.dir);
    await mkdir(dir, { recursive: true });
    const file = join(
      dir,
      `${Date.now()}-${message.to.replace(/[^a-z0-9]/gi, "_")}.html`,
    );
    await writeFile(
      file,
      `<!-- To: ${message.to} | Subject: ${message.subject} -->\n${message.html}`,
      "utf8",
    );
    logger.info({ to: message.to, file }, "📧 [email:file] written");
  }
}

class SmtpTransport implements EmailTransport {
  private readonly transporter: Transporter;
  constructor() {
    this.transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE,
      auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
    });
  }
  async send(message: EmailMessage): Promise<void> {
    await this.transporter.sendMail({
      from: env.MAIL_FROM,
      to: message.to,
      subject: message.subject,
      html: message.html,
      text: message.text,
    });
  }
}

export function createTransport(): EmailTransport {
  switch (env.MAIL_TRANSPORT) {
    case "smtp":
      return new SmtpTransport();
    case "file":
      return new FileTransport(env.MAIL_FILE_DIR);
    case "console":
    default:
      return new ConsoleTransport();
  }
}
