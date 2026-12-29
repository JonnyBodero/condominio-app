import { relations, sql } from "drizzle-orm";
import {
  check,
  date,
  index,
  integer,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const userRoleEnum = pgEnum("user_role", [
  "ADMIN",
  "MORADOR",
  "FUNCIONARIO",
]);

export const userStatusEnum = pgEnum("user_status", [
  "CONVITE_PENDENTE",
  "ATIVO",
  "INATIVO",
]);

export const unitStatusEnum = pgEnum("unit_status", ["ATIVA", "INATIVA"]);

export const residentLinkTypeEnum = pgEnum("resident_link_type", [
  "PROPRIETARIO",
  "LOCATARIO",
  "RESPONSAVEL",
]);

export const noticeStatusEnum = pgEnum("notice_status", [
  "RASCUNHO",
  "PUBLICADO",
  "DESPUBLICADO",
]);

export const occurrenceCategoryEnum = pgEnum("occurrence_category", [
  "MANUTENCAO",
  "LIMPEZA",
  "SEGURANCA",
  "BARULHO",
  "OUTROS",
]);

export const occurrencePriorityEnum = pgEnum("occurrence_priority", [
  "BAIXA",
  "MEDIA",
  "ALTA",
]);

export const occurrenceStatusEnum = pgEnum("occurrence_status", [
  "ABERTA",
  "EM_ANDAMENTO",
  "RESOLVIDA",
  "CANCELADA",
]);

export const feeStatusEnum = pgEnum("fee_status", [
  "PENDENTE",
  "PAGA",
  "CANCELADA",
]);

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date()),
};

/**
 * Perfil de aplicação com credenciais de autenticação local (scrypt) e id
 * próprio. Usuários criados com senha nascem ATIVO; convites por e-mail não
 * estão configurados no modo local.
 */
export const profiles = pgTable(
  "profiles",
  {
    id: uuid("id").primaryKey(),
    name: text("name").notNull(),
    email: text("email").notNull(),
    passwordHash: text("password_hash"),
    phone: text("phone"),
    role: userRoleEnum("role").default("MORADOR").notNull(),
    status: userStatusEnum("status").default("CONVITE_PENDENTE").notNull(),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("profiles_email_lower_unique").on(sql`lower(${table.email})`),
    index("profiles_role_idx").on(table.role),
    index("profiles_status_idx").on(table.status),
  ],
);

/**
 * Sessões de autenticação própria. O `token_hash` é o SHA-256 do token
 * aleatório enviado ao cliente em cookie HttpOnly; o token em claro nunca é
 * persistido no banco.
 */
export const sessions = pgTable(
  "sessions",
  {
    tokenHash: text("token_hash").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("sessions_user_id_idx").on(table.userId),
    index("sessions_expires_at_idx").on(table.expiresAt),
  ],
);

export const units = pgTable(
  "units",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    block: text("block"),
    identification: text("identification").notNull(),
    floor: integer("floor"),
    notes: text("notes"),
    status: unitStatusEnum("status").default("ATIVA").notNull(),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("units_block_identification_unique").on(
      sql`coalesce(lower(${table.block}), '')`,
      sql`lower(${table.identification})`,
    ),
    index("units_status_idx").on(table.status),
  ],
);

export const residentUnits = pgTable(
  "resident_units",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    residentId: uuid("resident_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "restrict" }),
    unitId: uuid("unit_id")
      .notNull()
      .references(() => units.id, { onDelete: "restrict" }),
    linkType: residentLinkTypeEnum("link_type").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("resident_units_resident_unit_type_unique").on(
      table.residentId,
      table.unitId,
      table.linkType,
    ),
    index("resident_units_resident_idx").on(table.residentId),
    index("resident_units_unit_idx").on(table.unitId),
  ],
);

export const notices = pgTable(
  "notices",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    title: text("title").notNull(),
    content: text("content").notNull(),
    status: noticeStatusEnum("status").default("RASCUNHO").notNull(),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    authorId: uuid("author_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "restrict" }),
    ...timestamps,
  },
  (table) => [
    index("notices_status_idx").on(table.status),
    index("notices_published_at_idx").on(table.publishedAt),
    index("notices_expires_at_idx").on(table.expiresAt),
  ],
);

export const occurrences = pgTable(
  "occurrences",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    category: occurrenceCategoryEnum("category").notNull(),
    unitId: uuid("unit_id").references(() => units.id, {
      onDelete: "restrict",
    }),
    priority: occurrencePriorityEnum("priority").default("MEDIA").notNull(),
    status: occurrenceStatusEnum("status").default("ABERTA").notNull(),
    authorId: uuid("author_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "restrict" }),
    ...timestamps,
  },
  (table) => [
    index("occurrences_status_idx").on(table.status),
    index("occurrences_unit_idx").on(table.unitId),
    index("occurrences_author_idx").on(table.authorId),
    index("occurrences_updated_at_idx").on(table.updatedAt),
  ],
);

export const occurrenceComments = pgTable(
  "occurrence_comments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    occurrenceId: uuid("occurrence_id")
      .notNull()
      .references(() => occurrences.id, { onDelete: "restrict" }),
    authorId: uuid("author_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "restrict" }),
    content: text("content").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("occurrence_comments_occurrence_idx").on(table.occurrenceId),
  ],
);

export const occurrenceHistory = pgTable(
  "occurrence_history",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    occurrenceId: uuid("occurrence_id")
      .notNull()
      .references(() => occurrences.id, { onDelete: "restrict" }),
    fromStatus: occurrenceStatusEnum("from_status"),
    toStatus: occurrenceStatusEnum("to_status").notNull(),
    changedById: uuid("changed_by_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "restrict" }),
    note: text("note"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [index("occurrence_history_occurrence_idx").on(table.occurrenceId)],
);

export const fees = pgTable(
  "fees",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    unitId: uuid("unit_id")
      .notNull()
      .references(() => units.id, { onDelete: "restrict" }),
    // Competência no formato YYYY-MM.
    competence: text("competence").notNull(),
    amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
    dueDate: date("due_date", { mode: "date" }).notNull(),
    status: feeStatusEnum("status").default("PENDENTE").notNull(),
    paidAt: date("paid_at", { mode: "date" }),
    paidAmount: numeric("paid_amount", { precision: 12, scale: 2 }),
    cancelReason: text("cancel_reason"),
    notes: text("notes"),
    createdById: uuid("created_by_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "restrict" }),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("fees_unit_competence_active_unique")
      .on(table.unitId, table.competence)
      .where(sql`${table.status} <> 'CANCELADA'`),
    index("fees_unit_idx").on(table.unitId),
    index("fees_status_idx").on(table.status),
    index("fees_due_date_idx").on(table.dueDate),
    check(
      "fees_competence_format",
      sql`${table.competence} ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'`,
    ),
    check("fees_amount_positive", sql`${table.amount} > 0`),
    check(
      "fees_payment_consistency",
      sql`(${table.status} = 'PAGA' and ${table.paidAt} is not null and ${table.paidAmount} is not null and ${table.paidAmount} = ${table.amount}) or (${table.status} <> 'PAGA' and ${table.paidAt} is null and ${table.paidAmount} is null)`,
    ),
  ],
);

export const profilesRelations = relations(profiles, ({ many }) => ({
  sessions: many(sessions),
  linkedUnits: many(residentUnits),
  authoredNotices: many(notices),
  authoredOccurrences: many(occurrences),
  occurrenceComments: many(occurrenceComments),
  occurrenceStatusChanges: many(occurrenceHistory),
  createdFees: many(fees),
}));

export const sessionsRelations = relations(sessions, ({ one }) => ({
  user: one(profiles, {
    fields: [sessions.userId],
    references: [profiles.id],
  }),
}));

export const unitsRelations = relations(units, ({ many }) => ({
  residents: many(residentUnits),
  occurrences: many(occurrences),
  fees: many(fees),
}));

export const residentUnitsRelations = relations(residentUnits, ({ one }) => ({
  resident: one(profiles, {
    fields: [residentUnits.residentId],
    references: [profiles.id],
  }),
  unit: one(units, {
    fields: [residentUnits.unitId],
    references: [units.id],
  }),
}));

export const noticesRelations = relations(notices, ({ one }) => ({
  author: one(profiles, {
    fields: [notices.authorId],
    references: [profiles.id],
  }),
}));

export const occurrencesRelations = relations(occurrences, ({ one, many }) => ({
  unit: one(units, {
    fields: [occurrences.unitId],
    references: [units.id],
  }),
  author: one(profiles, {
    fields: [occurrences.authorId],
    references: [profiles.id],
  }),
  comments: many(occurrenceComments),
  history: many(occurrenceHistory),
}));

export const occurrenceCommentsRelations = relations(
  occurrenceComments,
  ({ one }) => ({
    occurrence: one(occurrences, {
      fields: [occurrenceComments.occurrenceId],
      references: [occurrences.id],
    }),
    author: one(profiles, {
      fields: [occurrenceComments.authorId],
      references: [profiles.id],
    }),
  }),
);

export const occurrenceHistoryRelations = relations(
  occurrenceHistory,
  ({ one }) => ({
    occurrence: one(occurrences, {
      fields: [occurrenceHistory.occurrenceId],
      references: [occurrences.id],
    }),
    changedBy: one(profiles, {
      fields: [occurrenceHistory.changedById],
      references: [profiles.id],
    }),
  }),
);

export const feesRelations = relations(fees, ({ one }) => ({
  unit: one(units, {
    fields: [fees.unitId],
    references: [units.id],
  }),
  createdBy: one(profiles, {
    fields: [fees.createdById],
    references: [profiles.id],
  }),
}));

export type UserRole = (typeof userRoleEnum.enumValues)[number];
export type UserStatus = (typeof userStatusEnum.enumValues)[number];
export type UnitStatus = (typeof unitStatusEnum.enumValues)[number];
export type ResidentLinkType = (typeof residentLinkTypeEnum.enumValues)[number];
export type NoticeStatus = (typeof noticeStatusEnum.enumValues)[number];
export type OccurrenceCategory =
  (typeof occurrenceCategoryEnum.enumValues)[number];
export type OccurrencePriority =
  (typeof occurrencePriorityEnum.enumValues)[number];
export type OccurrenceStatus = (typeof occurrenceStatusEnum.enumValues)[number];
export type FeeStatus = (typeof feeStatusEnum.enumValues)[number];

export type Profile = typeof profiles.$inferSelect;
export type NewProfile = typeof profiles.$inferInsert;
export type Session = typeof sessions.$inferSelect;
export type NewSession = typeof sessions.$inferInsert;
export type Unit = typeof units.$inferSelect;
export type NewUnit = typeof units.$inferInsert;
export type ResidentUnit = typeof residentUnits.$inferSelect;
export type NewResidentUnit = typeof residentUnits.$inferInsert;
export type Notice = typeof notices.$inferSelect;
export type NewNotice = typeof notices.$inferInsert;
export type Occurrence = typeof occurrences.$inferSelect;
export type NewOccurrence = typeof occurrences.$inferInsert;
export type OccurrenceComment = typeof occurrenceComments.$inferSelect;
export type NewOccurrenceComment = typeof occurrenceComments.$inferInsert;
export type OccurrenceHistory = typeof occurrenceHistory.$inferSelect;
export type NewOccurrenceHistory = typeof occurrenceHistory.$inferInsert;
export type Fee = typeof fees.$inferSelect;
export type NewFee = typeof fees.$inferInsert;
