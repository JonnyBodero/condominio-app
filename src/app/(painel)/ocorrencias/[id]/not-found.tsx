import { ClipboardList } from "lucide-react";
import Link from "next/link";

export default function OccurrenceNotFound() {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed bg-card px-4 py-16 text-center">
      <span className="flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <ClipboardList className="size-5" aria-hidden="true" />
      </span>
      <h1 className="text-base font-semibold">Ocorrência não encontrada</h1>
      <p className="max-w-md text-sm text-muted-foreground">
        A ocorrência não existe ou você não tem permissão para acessá-la.
      </p>
      <Link
        href="/ocorrencias"
        className="mt-2 rounded-sm text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
      >
        Voltar para ocorrências
      </Link>
    </div>
  );
}
