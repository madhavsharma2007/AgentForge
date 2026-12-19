import { Resend } from "resend";
import nodemailer from "nodemailer";

export async function sendEmailNotification(opts: {
  to: string;
  subject: string;
  html: string;
  text: string;
}): Promise<{ sent: boolean; provider?: string; reason?: string }> {
  const from = process.env.EMAIL_FROM?.trim() || "AgentForge <noreply@agentforge.local>";
  const resendKey = process.env.RESEND_API_KEY?.trim();

  if (resendKey) {
    try {
      const resend = new Resend(resendKey);
      const { error } = await resend.emails.send({
        from,
        to: opts.to,
        subject: opts.subject,
        html: opts.html,
        text: opts.text,
      });
      if (error) {
        return { sent: false, provider: "resend", reason: error.message };
      }
      return { sent: true, provider: "resend" };
    } catch (err) {
      return {
        sent: false,
        provider: "resend",
        reason: err instanceof Error ? err.message : "Resend send failed",
      };
    }
  }

  const host = process.env.SMTP_HOST?.trim();
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();
  const port = Number(process.env.SMTP_PORT || "587");

  if (host && user && pass) {
    try {
      const transporter = nodemailer.createTransport({
        host,
        port,
        secure: port === 465,
        auth: { user, pass },
      });
      await transporter.sendMail({
        from,
        to: opts.to,
        subject: opts.subject,
        html: opts.html,
        text: opts.text,
      });
      return { sent: true, provider: "smtp" };
    } catch (err) {
      return {
        sent: false,
        provider: "smtp",
        reason: err instanceof Error ? err.message : "SMTP send failed",
      };
    }
  }

  return {
    sent: false,
    reason:
      "Email provider not configured. Add RESEND_API_KEY or SMTP_HOST/SMTP_USER/SMTP_PASS in .env.local. Handoff saved in dashboard.",
  };
}
