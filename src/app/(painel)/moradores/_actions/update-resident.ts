"use server";

import { and, eq, ne, sql } from "drizzle-orm";

import { getDb } from "@/db";
import { profiles } from "@/db/schema";
import { isUniqueViolation } from "@/lib/db-errors";
import { requireAdminFresh } from "@/lib/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { toFieldErrors } from "@/lib/zod-errors";

import {
  residentUpdateSchema,
  type ResidentActionResult,
  type ResidentUpdateInput,
} from "../schema";
import {
  isEmailAlreadyRegisteredError,
  normalizeEmail,
  normalizePhone,
  revalidateResidentPaths,
  RESIDENT_CONFLICT_MESSAGE,
  RESIDENT_EMAIL_EXISTS_MESSAGE,
} from "./shared";

const AUTH_EMAIL_UPDATE_FAILED_ERROR = "AUTH_EMAIL_UPDATE_FAILED";

type UpdateOutcome =
  | { kind: "ok"; updatedAt: string }
  | { kind: "not-found" }
  | { kind: "conflict" }
  | { kind: "duplicate-email" };

export async function updateResidentAction(
  input: ResidentUpdateInput,
): Promise<ResidentActionResult<{ updatedAt: string }>> {
  await requireAdminFresh();

  const validation = residentUpdateSchema.safeParse(input);

  if (!validation.success) {
    return {
      success: false,
      message: "Verifique os campos informados.",
      code: "VALIDATION",
      errors: toFieldErrors(validation.error),
    };
  }

  const { id, expectedUpdatedAt } = validation.data;
  const name = validation.data.name.trim();
  const email = normalizeEmail(validation.data.email);
  const phone = normalizePhone(validation.data.phone);
  const expectedDate = new Date(expectedUpdatedAt);
  const database = getDb();

  try {
    const outcome = await database.transaction<UpdateOutcome>(
      async (transaction) => {
        const [current] = await transaction
          .select({
            id: profiles.id,
            email: profiles.email,
            updatedAt: profiles.updatedAt,
          })
          .from(profiles)
          .where(
            and(eq(profiles.id, id), eq(profiles.role, "MORADOR")),
          )
          .for("update");

        if (!current) {
          return { kind: "not-found" };
        }

        if (current.updatedAt.getTime() !== expectedDate.getTime()) {
          return { kind: "conflict" };
        }

        const emailChanged = email !== normalizeEmail(current.email);
        const supabaseAdmin = emailChanged ? createAdminClient() : null;

        if (emailChanged) {
          const [duplicate] = await transaction
            .select({ id: profiles.id })
            .from(profiles)
            .where(
              and(
                sql`lower(${profiles.email}) = ${email}`,
                ne(profiles.id, id),
              ),
            )
            .limit(1);

          if (duplicate) {
            return { kind: "duplicate-email" };
          }

          const { error: authError } =
            await supabaseAdmin!.auth.admin.updateUserById(id, {
              email,
              email_confirm: true,
            });

          if (authError) {
            if (isEmailAlreadyRegisteredError(authError)) {
              return { kind: "duplicate-email" };
            }

            throw new Error(AUTH_EMAIL_UPDATE_FAILED_ERROR);
          }
        }

        try {
          const [updated] = await transaction
            .update(profiles)
            .set({ name, phone, email })
            .where(eq(profiles.id, id))
            .returning({ updatedAt: profiles.updatedAt });

          return {
            kind: "ok",
            updatedAt: updated.updatedAt.toISOString(),
          };
        } catch (databaseError) {
          if (emailChanged && supabaseAdmin) {
            await supabaseAdmin.auth.admin
              .updateUserById(id, {
                email: current.email,
                email_confirm: true,
              })
              .catch(() => undefined);
          }

          throw databaseError;
        }
      },
    );

    if (outcome.kind === "not-found") {
      return {
        success: false,
        message: "Morador não encontrado. Recarregue a página.",
        code: "NOT_FOUND",
      };
    }

    if (outcome.kind === "conflict") {
      return {
        success: false,
        message: RESIDENT_CONFLICT_MESSAGE,
        code: "CONFLICT",
      };
    }

    if (outcome.kind === "duplicate-email") {
      return {
        success: false,
        message: "Verifique os campos informados.",
        code: "DUPLICATE",
        errors: { email: [RESIDENT_EMAIL_EXISTS_MESSAGE] },
      };
    }

    revalidateResidentPaths();

    return {
      success: true,
      message: "Dados do morador atualizados com sucesso.",
      data: { updatedAt: outcome.updatedAt },
    };
  } catch (error) {
    if (isUniqueViolation(error)) {
      return {
        success: false,
        message: "Verifique os campos informados.",
        code: "DUPLICATE",
        errors: { email: [RESIDENT_EMAIL_EXISTS_MESSAGE] },
      };
    }

    return {
      success: false,
      message: "Não foi possível atualizar o morador. Tente novamente.",
    };
  }
}
