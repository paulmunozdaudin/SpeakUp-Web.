import { redirect } from "next/navigation";

/** The French oral exams were retired: old links land on Practise. */
export default function RetiredExamPage() {
  redirect("/practice");
}
