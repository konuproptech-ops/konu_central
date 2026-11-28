import DashboardLayout from "@/app/(dashboard)/layout";
import OverviewPage from "@/app/(dashboard)/overview/page";

export default function Root() {
  return (
    <DashboardLayout>
      <OverviewPage />
    </DashboardLayout>
  );
}

