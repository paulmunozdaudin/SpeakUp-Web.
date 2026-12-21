import { AdminTools } from "@/components/admin/admin-tools";

export const metadata = {
  title: "Admin",
};

/** Founder-only tools. The page itself holds no data: every tool asks our
 *  server, which checks who is asking (api/admin, api/transcribe/selftest). */
export default function AdminPage() {
  return <AdminTools />;
}
