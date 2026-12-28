import {
  FEE_SITUATION_LABELS,
  FEE_STATUS_LABELS,
  OCCURRENCE_CATEGORY_LABELS,
  OCCURRENCE_PRIORITY_LABELS,
  OCCURRENCE_STATUS_LABELS,
  RESIDENT_LINK_TYPE_LABELS,
  RESIDENT_STATUS_LABELS,
  ROLE_LABELS,
  UNIT_STATUS_LABELS,
} from "@/lib/labels";

describe("labels", () => {
  it("mapeia papéis e status de unidade", () => {
    expect(ROLE_LABELS).toEqual({
      ADMIN: "Administrador",
      FUNCIONARIO: "Funcionário",
      MORADOR: "Morador",
    });
    expect(UNIT_STATUS_LABELS).toEqual({ ATIVA: "Ativa", INATIVA: "Inativa" });
  });

  it("mapeia status de morador e tipos de vínculo", () => {
    expect(RESIDENT_STATUS_LABELS).toEqual({
      CONVITE_PENDENTE: "Convite pendente",
      ATIVO: "Ativo",
      INATIVO: "Inativo",
    });
    expect(RESIDENT_LINK_TYPE_LABELS).toEqual({
      PROPRIETARIO: "Proprietário",
      LOCATARIO: "Locatário",
      RESPONSAVEL: "Responsável",
    });
  });

  it("mapeia status, prioridade e categoria de ocorrência", () => {
    expect(OCCURRENCE_STATUS_LABELS).toEqual({
      ABERTA: "Aberta",
      EM_ANDAMENTO: "Em andamento",
      RESOLVIDA: "Resolvida",
      CANCELADA: "Cancelada",
    });
    expect(OCCURRENCE_PRIORITY_LABELS).toEqual({
      BAIXA: "Baixa",
      MEDIA: "Média",
      ALTA: "Alta",
    });
    expect(OCCURRENCE_CATEGORY_LABELS).toEqual({
      MANUTENCAO: "Manutenção",
      LIMPEZA: "Limpeza",
      SEGURANCA: "Segurança",
      BARULHO: "Barulho",
      OUTROS: "Outros",
    });
  });

  it("mapeia status e situação de taxas", () => {
    expect(FEE_STATUS_LABELS).toEqual({
      PENDENTE: "Pendente",
      PAGA: "Paga",
      CANCELADA: "Cancelada",
    });
    expect(FEE_SITUATION_LABELS).toEqual({
      PENDENTE: "Pendente",
      VENCIDA: "Vencida",
      PAGA: "Paga",
      CANCELADA: "Cancelada",
    });
  });
});
