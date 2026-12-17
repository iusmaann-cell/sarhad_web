// Applies Sarhad's sign-in settings to a hosted Supabase project through the
// Management API: site address, allowed redirects, guest (anonymous) sign-ins,
// password rules, the bilingual email templates and, when a Resend key is
// given, the email sender. Run by .github/workflows/database.yml.
//
// Env: SUPABASE_ACCESS_TOKEN, SUPABASE_PROJECT_REF, SITE_DOMAIN,
//      optional RESEND_API_KEY.
import { readFileSync } from "node:fs";

const { SUPABASE_ACCESS_TOKEN, SUPABASE_PROJECT_REF, SITE_DOMAIN, RESEND_API_KEY } = process.env;
for (const [k, v] of Object.entries({ SUPABASE_ACCESS_TOKEN, SUPABASE_PROJECT_REF, SITE_DOMAIN })) {
  if (!v) throw new Error(`${k} is not set`);
}

const site = `https://${SITE_DOMAIN}`;
const admin = `https://admin.${SITE_DOMAIN}`;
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
  mailer_subjects_confirmation: "Confirm your Anwar Sarhad account | تأكيد حسابك",
  mailer_templates_confirmation_content: template("confirmation"),
  mailer_subjects_recovery: "Reset your Anwar Sarhad password | إعادة تعيين كلمة المرور",
  mailer_templates_recovery_content: template("recovery"),
};

if (RESEND_API_KEY) {
  Object.assign(body, {
    smtp_host: "smtp.resend.com",
    smtp_port: "465",
    smtp_user: "resend",
    smtp_pass: RESEND_API_KEY,
    smtp_admin_email: `no-reply@${SITE_DOMAIN}`,
    smtp_sender_name: "Anwar Sarhad",
    rate_limit_email_sent: 100,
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
  `Auth settings applied (site ${site}, email sender: ${RESEND_API_KEY ? "Resend" : "Supabase default"}).`,
);
