import { LegalPage } from "@/components/legal/legal-page";
import { parentsContent } from "@/content/legal/parents";

export const metadata = {
  title: "Eloq para padres",
  description: "Qué es Eloq, cuánto cuesta y cómo se paga.",
};

export default function ParentsPage() {
  return <LegalPage content={parentsContent} />;
}
