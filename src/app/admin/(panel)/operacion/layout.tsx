import { OperationTabs } from "@/components/admin/operation-tabs";

export default function AdminOperationLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div>
      <OperationTabs />
      {children}
    </div>
  );
}
