import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Ramyashree V & Mythili — Notes",
  description:
    "Student Notes by Ramyashree V & Mythili — browse class notes read-only, or upload and manage them as faculty or administrator.",
};

export default function NotesLayout({ children }: { children: ReactNode }) {
  return children;
}
