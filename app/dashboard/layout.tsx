import TopBar from "../components/TopBar";

// Wraps every page under /dashboard: same top bar, same page width.
export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <TopBar />
      <main className="mx-auto max-w-360 px-5 pt-6 pb-20 md:px-14">{children}</main>
    </>
  );
}