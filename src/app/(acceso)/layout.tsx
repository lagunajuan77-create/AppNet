import { WelcomeShell } from "@/components/welcome-shell";

export default function AccessLayout({ children }: LayoutProps<"/">) {
  return <WelcomeShell>{children}</WelcomeShell>;
}
