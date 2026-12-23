import type { AuthUser, PdfNotifyPayload, SupportMessagePayload } from '../src/types/trip.js';

export interface EmailAttachment {
  content: string; // Base64
  filename: string;
  type: string;
  disposition: 'attachment' | 'inline';
}

export interface OutgoingEmail {
  to: string;
  replyTo?: string;
  subject: string;
  html: string;
  text: string;
  attachments?: EmailAttachment[];
}

export interface EmailDeliveryResult {
  delivered: boolean;
  recipient?: string;
  messageId?: string;
  error?: string;
}

export interface EmailSender {
  send(email: OutgoingEmail): Promise<EmailDeliveryResult>;
}

export const SUPPORT_EMAIL = 'support@fairtryp.com';

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function createConsoleEmailSender(): EmailSender {
  return {
    async send(email: OutgoingEmail): Promise<EmailDeliveryResult> {
      const attInfo = email.attachments?.length
        ? ` | attachments=[${email.attachments.map((a) => `${a.filename} (${Math.round((a.content.length * 3) / 4 / 1024)} KB)`).join(', ')}]`
        : '';
      console.log(
        `[FairTryp Mailer Local] To: ${email.to}${email.replyTo ? ` | Reply-To: ${email.replyTo}` : ''} | Subject: ${email.subject}${attInfo}`
      );
      return { delivered: true, recipient: email.to, messageId: `local-${Date.now()}` };
    },
  };
}

export async function sendSupportEmail(
  sender: EmailSender,
  payload: SupportMessagePayload,
  messageIdRef: string
): Promise<EmailDeliveryResult> {
  const safeName = escapeHtml(payload.name);
  const safeEmail = escapeHtml(payload.email);
  const safeCat = escapeHtml(payload.category);
  const safeSubject = escapeHtml(payload.subject);
  const safeMessage = escapeHtml(payload.message).replace(/\n/g, '<br/>');
  const lang = (payload.lang || 'pt').toUpperCase();

  return sender.send({
    to: SUPPORT_EMAIL,
    replyTo: payload.email,
    subject: `[Suporte FairTryp · ${payload.category}] ${payload.subject}`,
    text: [
      `Nova mensagem recebida na aba de Suporte FairTryp (${messageIdRef})`,
      `Nome: ${payload.name}`,
      `Email: ${payload.email}`,
      `Categoria: ${payload.category}`,
      `Idioma: ${lang}`,
      `Assunto: ${payload.subject}`,
      '',
      'Mensagem:',
      payload.message,
    ].join('\n'),
    html: `
      <div style="font-family:Arial,sans-serif;color:#0f2440;max-width:620px;line-height:1.55;">
        <h2 style="margin:0 0 8px;color:#0f2440;">Nova mensagem de suporte — FairTryp</h2>
        <p style="margin:0 0 14px;color:#516170;font-size:13px;">Referência: ${escapeHtml(messageIdRef)} · Idioma: ${lang}</p>
        <table style="border-collapse:collapse;width:100%;margin-bottom:16px;font-size:14px;">
          <tr><td style="padding:6px 0;font-weight:bold;width:120px;">Nome:</td><td>${safeName}</td></tr>
          <tr><td style="padding:6px 0;font-weight:bold;">Email:</td><td><a href="mailto:${safeEmail}">${safeEmail}</a></td></tr>
          <tr><td style="padding:6px 0;font-weight:bold;">Categoria:</td><td>${safeCat}</td></tr>
          <tr><td style="padding:6px 0;font-weight:bold;">Assunto:</td><td>${safeSubject}</td></tr>
        </table>
        <div style="background:#f7f4ef;border:1px solid #e3dcd0;border-radius:10px;padding:14px;font-size:14px;">
          ${safeMessage}
        </div>
        <p style="margin-top:16px;font-size:12px;color:#516170;">Enviado automaticamente a partir de fairtryp.com (responda diretamente a este email para responder ao utilizador).</p>
      </div>
    `,
  });
}

export async function sendNewAccountEmail(
  sender: EmailSender,
  user: AuthUser,
  lang = 'pt'
): Promise<EmailDeliveryResult> {
  const safeName = escapeHtml(user.name);
  const safeEmail = escapeHtml(user.email);
  const when = user.createdAt || new Date().toISOString();

  return sender.send({
    to: SUPPORT_EMAIL,
    replyTo: user.email,
    subject: `[Nova Conta FairTryp] ${user.name} (${user.email})`,
    text: [
      'Um novo utilizador criou conta na FairTryp (fairtryp.com).',
      `ID: ${user.id}`,
      `Nome: ${user.name}`,
      `Email: ${user.email}`,
      `Idioma: ${lang.toUpperCase()}`,
      `Data/Hora (UTC): ${when}`,
    ].join('\n'),
    html: `
      <div style="font-family:Arial,sans-serif;color:#0f2440;max-width:580px;line-height:1.55;">
        <h2 style="margin:0 0 10px;color:#0f2440;">Nova conta registada na FairTryp</h2>
        <div style="background:#f7f4ef;border:1px solid #e3dcd0;border-radius:10px;padding:14px;font-size:14px;">
          <p style="margin:4px 0;"><strong>Nome:</strong> ${safeName}</p>
          <p style="margin:4px 0;"><strong>Email:</strong> <a href="mailto:${safeEmail}">${safeEmail}</a></p>
          <p style="margin:4px 0;"><strong>ID:</strong> ${escapeHtml(user.id)}</p>
          <p style="margin:4px 0;"><strong>Idioma:</strong> ${escapeHtml(lang.toUpperCase())}</p>
          <p style="margin:4px 0;"><strong>Registado em:</strong> ${escapeHtml(when)}</p>
        </div>
        <p style="margin-top:14px;font-size:12px;color:#516170;">Notificação automática · fairtryp.com</p>
      </div>
    `,
  });
}

export async function sendPdfGeneratedEmail(
  sender: EmailSender,
  payload: PdfNotifyPayload
): Promise<EmailDeliveryResult> {
  const safeFilename = (payload.filename || 'fairtryp-guia.pdf').replace(/[^a-zA-Z0-9._-]/g, '-');
  const finalFilename = safeFilename.toLowerCase().endsWith('.pdf') ? safeFilename : `${safeFilename}.pdf`;
  const userLine = payload.userEmail
    ? `${payload.userName || 'Utilizador'} (${payload.userEmail})`
    : 'Visitante (sem sessão iniciada)';

  return sender.send({
    to: SUPPORT_EMAIL,
    replyTo: payload.userEmail || undefined,
    subject: `[PDF Gerado FairTryp] ${payload.title}`,
    text: [
      'Um guia de viagem em PDF foi gerado na FairTryp (fairtryp.com).',
      `Título: ${payload.title}`,
      `Detalhes: ${payload.subtitle}`,
      payload.routeLabel ? `Rota: ${payload.routeLabel}` : '',
      payload.totalPrice != null ? `Total estimado: ${payload.totalPrice} EUR` : '',
      `Utilizador: ${userLine}`,
      `Idioma: ${(payload.lang || 'pt').toUpperCase()}`,
      `Ficheiro anexo: ${finalFilename}`,
    ]
      .filter(Boolean)
      .join('\n'),
    html: `
      <div style="font-family:Arial,sans-serif;color:#0f2440;max-width:600px;line-height:1.55;">
        <h2 style="margin:0 0 10px;color:#0f2440;">Novo guia PDF gerado na FairTryp</h2>
        <div style="background:#f7f4ef;border:1px solid #e3dcd0;border-radius:10px;padding:14px;font-size:14px;">
          <p style="margin:4px 0;"><strong>Guia:</strong> ${escapeHtml(payload.title)}</p>
          <p style="margin:4px 0;"><strong>Datas/Viajantes:</strong> ${escapeHtml(payload.subtitle)}</p>
          ${payload.routeLabel ? `<p style="margin:4px 0;"><strong>Rota:</strong> ${escapeHtml(payload.routeLabel)}</p>` : ''}
          ${payload.totalPrice != null ? `<p style="margin:4px 0;"><strong>Custo estimado:</strong> ${escapeHtml(String(payload.totalPrice))} EUR</p>` : ''}
          <p style="margin:4px 0;"><strong>Utilizador:</strong> ${escapeHtml(userLine)}</p>
          <p style="margin:4px 0;"><strong>Idioma:</strong> ${escapeHtml((payload.lang || 'pt').toUpperCase())}</p>
        </div>
        <p style="margin-top:14px;font-size:12px;color:#516170;">O guia PDF completo segue em anexo (${escapeHtml(finalFilename)}).</p>
      </div>
    `,
    attachments: [
      {
        content: payload.pdfBase64,
        filename: finalFilename,
        type: 'application/pdf',
        disposition: 'attachment',
      },
    ],
  });
}
