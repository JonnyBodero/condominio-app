jest.mock("next/cache", () => ({
  revalidatePath: jest.fn(),
}));

import {
  classifyResidentInviteError,
  getResidentInviteErrorMessage,
  isEmailAlreadyRegisteredError,
  RESIDENT_INVITE_FAILED_MESSAGE,
  RESIDENT_INVITE_INVALID_EMAIL_MESSAGE,
  RESIDENT_INVITE_RATE_LIMIT_MESSAGE,
  RESIDENT_INVITE_SMTP_FAILED_MESSAGE,
} from "@/app/(painel)/moradores/_actions/shared";

describe("tratamento de erros do convite de morador", () => {
  it("identifica e-mail/domínio inválido", () => {
    expect(
      classifyResidentInviteError({
        code: "email_address_invalid",
        message: "Email address is invalid",
        status: 400,
      }),
    ).toBe("invalid_email");

    expect(
      classifyResidentInviteError({
        message: "550 5.1.1 Recipient address rejected: User unknown",
        status: 500,
      }),
    ).toBe("invalid_email");

    expect(
      getResidentInviteErrorMessage({ message: "domain not found" }),
    ).toBe(RESIDENT_INVITE_INVALID_EMAIL_MESSAGE);
  });

  it("identifica limite de envio", () => {
    expect(
      classifyResidentInviteError({
        code: "over_email_send_rate_limit",
        message: "email rate limit exceeded",
        status: 429,
      }),
    ).toBe("rate_limit");

    expect(
      getResidentInviteErrorMessage({ status: 429 }),
    ).toBe(RESIDENT_INVITE_RATE_LIMIT_MESSAGE);
  });

  it("identifica falha de envio de e-mail/SMTP", () => {
    expect(
      classifyResidentInviteError({
        message: "Error sending invite email",
        status: 500,
      }),
    ).toBe("smtp");

    expect(
      getResidentInviteErrorMessage({ message: "SMTP connection timeout" }),
    ).toBe(RESIDENT_INVITE_SMTP_FAILED_MESSAGE);
  });

  it("usa mensagem genérica sem expor detalhes internos", () => {
    expect(
      getResidentInviteErrorMessage({
        code: "unexpected",
        message: "internal stack trace details",
        status: 400,
      }),
    ).toBe(RESIDENT_INVITE_FAILED_MESSAGE);
    expect(getResidentInviteErrorMessage(null)).toBe(
      RESIDENT_INVITE_FAILED_MESSAGE,
    );
  });

  it("mantém a detecção de e-mail já cadastrado", () => {
    expect(
      isEmailAlreadyRegisteredError({
        code: "email_exists",
        message: "A user with this email address has already been registered",
      }),
    ).toBe(true);
  });
});
