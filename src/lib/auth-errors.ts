export type AuthEmailErrorLike = {
  code?: string;
  message?: string;
  status?: number;
  name?: string;
};

export type AuthEmailErrorKind =
  | "invalid_email"
  | "rate_limit"
  | "smtp"
  | "unknown";

export const AUTH_INVITE_FAILED_MESSAGE =
  "Não foi possível enviar o convite. Tente novamente.";

export const AUTH_INVITE_NOT_CONFIGURED_MESSAGE =
  "Convite por e-mail não está configurado no modo local. Crie o acesso diretamente com uma senha inicial.";

export const AUTH_EMAIL_INVALID_MESSAGE =
  "Não foi possível enviar o convite. Verifique se o e-mail é válido e se o domínio existe e aceita receber mensagens.";

export const AUTH_RATE_LIMIT_MESSAGE =
  "Limite de envio de convites atingido. Aguarde alguns minutos e tente novamente.";

export const AUTH_EMAIL_SEND_FAILED_MESSAGE =
  "Não foi possível enviar o convite por e-mail. O serviço de envio de e-mails pode estar indisponível ou mal configurado. Tente novamente mais tarde.";

export const AUTH_USER_CREATE_FAILED_MESSAGE =
  "Não foi possível criar o usuário. Verifique os dados e tente novamente.";

export const AUTH_WEAK_PASSWORD_MESSAGE =
  "A senha não atende à política de segurança. Informe uma senha mais forte.";

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isEmailAlreadyRegisteredError(
  error: AuthEmailErrorLike | null,
): boolean {
  if (!error) {
    return false;
  }

  if (
    error.code === "email_exists" ||
    error.status === 422 ||
    error.status === 409
  ) {
    return true;
  }

  return error.message?.toLowerCase().includes("already") ?? false;
}

export function classifyAuthEmailError(
  error: AuthEmailErrorLike | null,
): AuthEmailErrorKind {
  if (!error) {
    return "unknown";
  }

  const code = (error.code ?? "").toLowerCase();
  const message = (error.message ?? "").toLowerCase();
  const status = error.status ?? 0;

  if (
    code.includes("rate_limit") ||
    status === 429 ||
    message.includes("rate limit") ||
    message.includes("too many requests") ||
    message.includes("too many attempts") ||
    message.includes("limit exceeded") ||
    message.includes("limite de envio")
  ) {
    return "rate_limit";
  }

  if (
    code.includes("email_address_invalid") ||
    code.includes("invalid_email") ||
    message.includes("invalid email") ||
    message.includes("email address is invalid") ||
    message.includes("email address not valid") ||
    message.includes("invalid format") ||
    message.includes("invalid domain") ||
    message.includes("domain not found") ||
    message.includes("nxdomain") ||
    message.includes("host not found") ||
    message.includes("no such user") ||
    message.includes("user unknown") ||
    message.includes("mailbox not found") ||
    message.includes("mailbox unavailable") ||
    message.includes("recipient address rejected") ||
    message.includes("address rejected") ||
    message.includes("recipient not found") ||
    message.includes("does not exist")
  ) {
    return "invalid_email";
  }

  if (
    code.includes("smtp") ||
    code.includes("email_provider") ||
    code.includes("error_sending") ||
    status >= 500 ||
    message.includes("smtp") ||
    message.includes("error sending") ||
    message.includes("sending invite") ||
    message.includes("sending confirmation") ||
    message.includes("sending email") ||
    message.includes("mail server") ||
    message.includes("connection refused") ||
    message.includes("econnrefused") ||
    message.includes("etimedout") ||
    message.includes("timeout") ||
    message.includes("network")
  ) {
    return "smtp";
  }

  return "unknown";
}

export function getAuthEmailErrorMessage(
  error: AuthEmailErrorLike | null,
): string {
  switch (classifyAuthEmailError(error)) {
    case "invalid_email":
      return AUTH_EMAIL_INVALID_MESSAGE;
    case "rate_limit":
      return AUTH_RATE_LIMIT_MESSAGE;
    case "smtp":
      return AUTH_EMAIL_SEND_FAILED_MESSAGE;
    default:
      return AUTH_INVITE_FAILED_MESSAGE;
  }
}

export function isAuthUserNotFoundError(
  error: AuthEmailErrorLike | null,
): boolean {
  if (!error) {
    return false;
  }

  return (
    (error.code ?? "").toLowerCase() === "user_not_found" ||
    (error.message?.toLowerCase().includes("not found") ?? false)
  );
}

export function getAuthUserCreateErrorMessage(
  error: AuthEmailErrorLike | null,
): string {
  const code = (error?.code ?? "").toLowerCase();

  if (code.includes("weak_password")) {
    return AUTH_WEAK_PASSWORD_MESSAGE;
  }

  if (classifyAuthEmailError(error) === "invalid_email") {
    return "Não foi possível criar o usuário. Verifique se o e-mail é válido.";
  }

  return AUTH_USER_CREATE_FAILED_MESSAGE;
}
