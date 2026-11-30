import { LegalPage } from "@/components/legal/legal-page";
import { supportContent } from "@/content/legal/support";

export const metadata = {
  title: "Help and support",
};

export default function SupportPage() {
  return <LegalPage content={supportContent} />;
}
