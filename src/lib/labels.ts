import type {
  FeeStatus,
  OccurrenceCategory,
  OccurrencePriority,
  OccurrenceStatus,
  ResidentLinkType,
  UnitStatus,
  UserRole,
  UserStatus,
} from "@/db/schema";

export type FeeSituation = FeeStatus | "VENCIDA";

export const ROLE_LABELS: Record<UserRole, string> = {
  ADMIN: "Administrador",
  FUNCIONARIO: "Funcionário",
  MORADOR: "Morador",
};

export const UNIT_STATUS_LABELS: Record<UnitStatus, string> = {
  ATIVA: "Ativa",
  INATIVA: "Inativa",
};

export const RESIDENT_STATUS_LABELS: Record<UserStatus, string> = {
  CONVITE_PENDENTE: "Convite pendente",
  ATIVO: "Ativo",
  INATIVO: "Inativo",
};

export const RESIDENT_LINK_TYPE_LABELS: Record<ResidentLinkType, string> = {
  PROPRIETARIO: "Proprietário",
  LOCATARIO: "Locatário",
  RESPONSAVEL: "Responsável",
};

export const OCCURRENCE_STATUS_LABELS: Record<OccurrenceStatus, string> = {
  ABERTA: "Aberta",
  EM_ANDAMENTO: "Em andamento",
  RESOLVIDA: "Resolvida",
  CANCELADA: "Cancelada",
};

export const OCCURRENCE_PRIORITY_LABELS: Record<OccurrencePriority, string> = {
  BAIXA: "Baixa",
  MEDIA: "Média",
  ALTA: "Alta",
};

export const OCCURRENCE_CATEGORY_LABELS: Record<OccurrenceCategory, string> = {
  MANUTENCAO: "Manutenção",
  LIMPEZA: "Limpeza",
  SEGURANCA: "Segurança",
  BARULHO: "Barulho",
  OUTROS: "Outros",
};

export const FEE_STATUS_LABELS: Record<FeeStatus, string> = {
  PENDENTE: "Pendente",
  PAGA: "Paga",
  CANCELADA: "Cancelada",
};

export const FEE_SITUATION_LABELS: Record<FeeSituation, string> = {
  PENDENTE: "Pendente",
  VENCIDA: "Vencida",
  PAGA: "Paga",
  CANCELADA: "Cancelada",
};
