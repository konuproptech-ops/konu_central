import Sidebar from "@/components/layout/Sidebar";
import MockDataBanner from "@/components/shared/MockDataBanner";
import GlobalFilterBar from "@/components/filters/GlobalFilterBar";
import FirebaseProvider from "@/components/firebase/FirebaseProvider";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <FirebaseProvider>
      <div className="flex min-h-screen bg-surface-subtle">
        <Sidebar />
        <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
          <MockDataBanner />
          <GlobalFilterBar />
          <main className="flex-1 overflow-y-auto px-4 py-6 sm:px-6 lg:px-8 lg:py-7">
            {children}
          </main>
        </div>
      </div>
    </FirebaseProvider>
  );
}
