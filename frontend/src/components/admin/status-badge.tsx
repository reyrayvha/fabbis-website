import { PUBLISH_STATUS_LABEL, type PublishStatus } from "@/lib/types";

const STYLE: Record<PublishStatus, string> = {
  draf: "bg-emas text-arang",
  terbit: "bg-merah text-white",
  arsip: "bg-garis text-arang",
};

export function StatusBadge({ status }: { status: PublishStatus }) {
  return <span className={`rounded-md px-2.5 py-1 text-[13px] font-semibold ${STYLE[status]}`}>{PUBLISH_STATUS_LABEL[status]}</span>;
}
