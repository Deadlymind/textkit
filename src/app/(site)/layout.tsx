import type { ReactNode } from "react";
import { DeskProvider } from "@/components/desk/desk";
import { Footer } from "@/components/shell/footer";
import { Header } from "@/components/shell/header";

export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <a href="#content" className="skip">
        Skip to the content
      </a>
      <Header />
      <main id="content" tabIndex={-1}>
        <DeskProvider>{children}</DeskProvider>
      </main>
      <Footer />
    </>
  );
}
