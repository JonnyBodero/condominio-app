import { Megaphone } from "lucide-react";

import { getRecentValidNotices } from "../_data-access/get-notices";
import { EmptyState, NoticeList } from "./dashboard-ui";

type RecentNoticesListProps = {
  emptyTitle: string;
  emptyDescription: string;
  emptyAction?: { href: string; label: string };
};

/**
 * Busca e renderiza os 5 avisos publicados vigentes mais recentes.
 * Deve ser usado dentro de um bloco com `<Suspense>` e limite de erro próprios.
 */
export async function RecentNoticesList({
  emptyTitle,
  emptyDescription,
  emptyAction,
}: RecentNoticesListProps) {
  const notices = await getRecentValidNotices();

  if (notices.length === 0) {
    return (
      <EmptyState
        icon={Megaphone}
        title={emptyTitle}
        description={emptyDescription}
        action={emptyAction}
      />
    );
  }

  return <NoticeList notices={notices} />;
}
