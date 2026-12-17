// Applies Sarhad's sign-in settings to a hosted Supabase project through the
// Management API: site address, allowed redirects, guest (anonymous) sign-ins,
// password rules, the bilingual email templates and, when a Resend key is
// given, the email sender. Run by .github/workflows/database.yml.
//
// Env: SUPABASE_ACCESS_TOKEN, SUPABASE_PROJECT_REF, SITE_URL, ADMIN_URL,
//      optional RESEND_API_KEY and EMAIL_FROM (e.g. no-reply@example.com).
import { readFileSync } from "node:fs";

const {
  SUPABASE_ACCESS_TOKEN,
  SUPABASE_PROJECT_REF,
  SITE_URL,
  ADMIN_URL,
  RESEND_API_KEY,
  EMAIL_FROM,
} = process.env;
for (const [k, v] of Object.entries({
  SUPABASE_ACCESS_TOKEN,
  SUPABASE_PROJECT_REF,
  SITE_URL,
  ADMIN_URL,
})) {
  if (!v) throw new Error(`${k} is not set`);
}

const site = SITE_URL.replace(/\/$/, "");
const admin = ADMIN_URL.replace(/\/$/, "");
const template = (name) =>
  readFileSync(new URL(`../supabase/templates/${name}.html`, import.meta.url), "utf8");

const body = {
  site_url: site,
  uri_allow_list: [`${site}/**`, `${admin}/**`, "sarhad://**"].join(","),
  disable_signup: false,
  external_email_enabled: true,
  mailer_autoconfirm: false,
  external_anonymous_users_enabled: true,
  password_min_length: 8,
  password_required_characters: "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ:0123456789",
};

if (RESEND_API_KEY && EMAIL_FROM) {
  Object.assign(body, {
    smtp_host: "smtp.resend.com",
    smtp_port: "465",
    smtp_user: "resend",
    smtp_pass: RESEND_API_KEY,
    smtp_admin_email: EMAIL_FROM,
    smtp_sender_name: "Anwar Sarhad",
    rate_limit_email_sent: 100,
    // Supabase only accepts custom templates together with a custom sender.
    mailer_subjects_confirmation: "Confirm your Anwar Sarhad account | تأكيد حسابك",
    mailer_templates_confirmation_content: template("confirmation"),
    mailer_subjects_recovery: "Reset your Anwar Sarhad password | إعادة تعيين كلمة المرور",
    mailer_templates_recovery_content: template("recovery"),
  });
}

const res = await fetch(
  `https://api.supabase.com/v1/projects/${SUPABASE_PROJECT_REF}/config/auth`,
  {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${SUPABASE_ACCESS_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  },
);
if (!res.ok) throw new Error(`Supabase auth config failed: ${res.status} ${await res.text()}`);
console.log(
  `Auth settings applied (site ${site}, email sender: ${RESEND_API_KEY && EMAIL_FROM ? "Resend" : "Supabase default"}).`,
);
